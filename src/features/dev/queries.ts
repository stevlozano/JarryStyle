import "server-only";
import { and, count, desc, eq, gte, sql, sum } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { addDays, todayISO } from "@/lib/time";

const e = schema.events;
const since = (ms: number) => new Date(Date.now() - ms);
// Día en hora de Lima (YYYY-MM-DD) para agrupar las visitas
const limaDay = sql<string>`to_char(${e.createdAt} at time zone 'America/Lima', 'YYYY-MM-DD')`;
const distinctSessions = () => sql<number>`count(distinct ${e.sessionId})`.mapWith(Number);
/** max(timestamp) como milisegundos (los timestamps crudos llegan como texto) */
const lastMs = (col: unknown) => sql<number | null>`extract(epoch from max(${col})) * 1000`.mapWith(Number);

export async function getOverview() {
  const today = todayISO();
  const dayStart = new Date(`${today}T00:00:00-05:00`);
  const [online, viewsToday, visitorsToday, users, bookings, bookingsToday, [income], fails24, daily, topPages, feed] = await Promise.all([
    db.select({ n: distinctSessions() }).from(e).where(gte(e.createdAt, since(5 * 60_000))),
    db.select({ n: count() }).from(e).where(and(eq(e.type, "pageview"), gte(e.createdAt, dayStart))),
    db.select({ n: distinctSessions() }).from(e).where(and(eq(e.type, "pageview"), gte(e.createdAt, dayStart))),
    db.select({ role: schema.users.role, n: count() }).from(schema.users).groupBy(schema.users.role),
    db.select({ n: count() }).from(schema.bookings),
    db.select({ n: count() }).from(schema.bookings).where(eq(schema.bookings.date, today)),
    db.select({ total: sum(schema.payments.amountCents) }).from(schema.payments),
    db.select({ n: count() }).from(e).where(and(eq(e.type, "login_fail"), gte(e.createdAt, since(86_400_000)))),
    db.select({ day: limaDay, views: count(), visitors: distinctSessions() })
      .from(e).where(and(eq(e.type, "pageview"), gte(e.createdAt, new Date(`${addDays(today, -13)}T00:00:00-05:00`)))).groupBy(limaDay),
    db.select({ path: e.path, n: count() }).from(e).where(and(eq(e.type, "pageview"), gte(e.createdAt, since(7 * 86_400_000)))).groupBy(e.path).orderBy(desc(count())).limit(8),
    getActivity(14),
  ]);
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    const r = daily.find((d) => d.day === day);
    return { day, views: Number(r?.views ?? 0), visitors: Number(r?.visitors ?? 0) };
  });
  const byRole = (r: string) => users.find((u) => u.role === r)?.n ?? 0;
  return {
    online: Number(online[0].n),
    viewsToday: viewsToday[0].n,
    visitorsToday: Number(visitorsToday[0].n),
    clients: byRole("client"),
    admins: byRole("admin"),
    bookings: bookings[0].n,
    bookingsToday: bookingsToday[0].n,
    income: Number(income.total ?? 0),
    fails24: fails24[0].n,
    days,
    topPages,
    feed,
  };
}

export async function getActivity(limit = 100) {
  return db
    .select({ id: e.id, type: e.type, path: e.path, portal: e.portal, meta: e.meta, at: e.createdAt, user: schema.users.name, role: schema.users.role, sid: e.sessionId })
    .from(e)
    .leftJoin(schema.users, eq(schema.users.id, e.userId))
    .where(sql`${e.type} != 'heartbeat'`)
    .orderBy(desc(e.createdAt))
    .limit(limit);
}

export async function getOnlineNow() {
  return db
    // Postgres exige agregar todo lo que no está en GROUP BY
    .select({ sid: e.sessionId, path: sql<string>`max(${e.path})`, last: lastMs(e.createdAt), user: sql<string | null>`max(${schema.users.name})`, role: sql<string | null>`max(${schema.users.role})` })
    .from(e)
    .leftJoin(schema.users, eq(schema.users.id, e.userId))
    .where(gte(e.createdAt, since(5 * 60_000)))
    .groupBy(e.sessionId)
    .orderBy(desc(sql`max(${e.createdAt})`));
}

export async function getUsers() {
  return db
    .select({
      id: schema.users.id, name: schema.users.name, email: schema.users.email, phone: schema.users.phone, role: schema.users.role,
      totp: schema.users.totpEnabled, createdAt: schema.users.createdAt,
      lastSeen: sql<number | null>`(select extract(epoch from max(created_at)) * 1000 from events where events.user_id = ${schema.users.id})`.mapWith(Number),
      bookings: sql<number>`(select count(*) from bookings where bookings.user_id = ${schema.users.id})`.mapWith(Number),
    })
    .from(schema.users)
    .orderBy(desc(schema.users.createdAt));
}

export async function getSecurity() {
  const [fails, oks, byReason] = await Promise.all([
    db.select({ at: e.createdAt, portal: e.portal, meta: e.meta }).from(e).where(eq(e.type, "login_fail")).orderBy(desc(e.createdAt)).limit(60),
    db.select({ at: e.createdAt, portal: e.portal, user: schema.users.name }).from(e).leftJoin(schema.users, eq(schema.users.id, e.userId))
      .where(eq(e.type, "login_ok")).orderBy(desc(e.createdAt)).limit(30),
    db.select({ meta: e.meta, portal: e.portal, n: count() }).from(e).where(and(eq(e.type, "login_fail"), gte(e.createdAt, since(7 * 86_400_000)))).groupBy(e.meta, e.portal),
  ]);
  const lastHour = fails.filter((f) => f.at.getTime() > Date.now() - 3600_000).length;
  return { fails, oks, byReason, lastHour };
}

export async function getDatabase() {
  const tables = ["users", "bookings", "services", "categories", "promotions", "payments", "reminders", "passkeys", "events", "time_off", "claims", "auth_challenges", "plan_catalog", "admin_plans", "plan_payments", "plan_notices", "push_subscriptions", "rate_limits"] as const;
  const one = async (q: string) => Number((await db.execute<{ n: number }>(sql.raw(q))).rows[0]?.n ?? 0);
  const [counts, clients] = await Promise.all([
    Promise.all(tables.map(async (t) => ({ table: t as string, n: await one(`select count(*)::int as n from ${t}`) }))),
    one("select count(*)::int as n from users where role = 'client'"),
  ]);
  const { rows: [size] } = await db.execute<{ bytes: number; version: string }>(sql`select pg_database_size(current_database())::float8 as bytes, current_setting('server_version') as version`);
  const host = (() => { try { return new URL(process.env.DATABASE_URL ?? "").hostname; } catch { return ""; } })();
  const engine = `Postgres ${size?.version?.split(" ")[0] ?? ""}${host.includes("supabase") ? " · Supabase" : ""}`;
  return { counts, clients, sizeBytes: size ? Number(size.bytes) : null, engine };
}

/**
 * Retención del video: de las visitas que lo iniciaron, cuántas llegaron a cada 5 % del video.
 * También los puntos donde más se adelanta/retrocede (picos de interés) y los abandonos.
 */
export async function getVideoStats(days = 30) {
  const rows = await db.select({ sid: e.sessionId, meta: e.meta, at: e.createdAt }).from(e)
    .where(and(eq(e.type, "video"), gte(e.createdAt, since(days * 86_400_000))));
  const parsed = rows.map((r) => ({ sid: r.sid ?? "", ...(JSON.parse(r.meta ?? "{}") as { action?: string; pct?: number; from?: number; to?: number; duration?: number }) }));
  const starters = new Set(parsed.filter((p) => p.action === "play").map((p) => p.sid));
  const reach = new Map<number, Set<string>>();
  for (const p of parsed) {
    if (p.action !== "progress" || typeof p.pct !== "number") continue;
    if (!reach.has(p.pct)) reach.set(p.pct, new Set());
    reach.get(p.pct)!.add(p.sid);
  }
  const buckets = Array.from({ length: 21 }, (_, i) => i * 5);
  const curve = buckets.map((pct) => ({ pct, viewers: pct === 0 ? starters.size : reach.get(pct)?.size ?? 0 }));
  // Rebobinados: segundo del video al que la gente vuelve (interés alto)
  const rewinds = new Map<number, number>();
  for (const p of parsed) if (p.action === "seek" && typeof p.to === "number" && typeof p.from === "number" && p.to < p.from) {
    const b = Math.round(p.to);
    rewinds.set(b, (rewinds.get(b) ?? 0) + 1);
  }
  const completions = parsed.filter((p) => p.action === "ended").length;
  const ctaClicks = parsed.filter((p) => p.action === "cta").length;
  const duration = parsed.find((p) => typeof p.duration === "number")?.duration ?? null;
  return {
    starts: starters.size,
    completions,
    ctaClicks,
    duration,
    curve,
    rewinds: [...rewinds.entries()].map(([sec, n]) => ({ sec, n })).sort((a, b) => b.n - a.n).slice(0, 5),
  };
}
