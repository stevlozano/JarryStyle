import "server-only";
import { and, asc, count, desc, eq, gte, lte, ne, sql, sum } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { addDays, todayISO } from "@/lib/time";

const b = schema.bookings;

export async function getDashboard() {
  const today = todayISO();
  const monthStart = `${today.slice(0, 8)}01`;
  const weekAgo = addDays(today, -6);

  const [incomeToday, incomeMonth, todayBookings, upcoming, clients, newClients, topServices, last7] = await Promise.all([
    db.select({ method: schema.payments.method, total: sum(schema.payments.amountCents) }).from(schema.payments).where(eq(schema.payments.paidOn, today)).groupBy(schema.payments.method),
    db.select({ method: schema.payments.method, total: sum(schema.payments.amountCents) }).from(schema.payments).where(gte(schema.payments.paidOn, monthStart)).groupBy(schema.payments.method),
    db.select({ n: count() }).from(b).where(and(eq(b.date, today), ne(b.status, "cancelled"))),
    listBookings({ from: today, to: addDays(today, 7), limit: 20, excludeCancelled: true }),
    db.select({ n: count() }).from(schema.users).where(eq(schema.users.role, "client")),
    db.select({ n: count() }).from(schema.users).where(and(eq(schema.users.role, "client"), gte(schema.users.createdAt, new Date(`${monthStart}T00:00:00-05:00`)))),
    db
      .select({ name: schema.services.name, n: count() })
      .from(b)
      .innerJoin(schema.services, eq(b.serviceId, schema.services.id))
      .where(and(gte(b.date, monthStart), ne(b.status, "cancelled")))
      .groupBy(schema.services.name)
      .orderBy(desc(count()))
      .limit(4),
    db.select({ day: schema.payments.paidOn, total: sum(schema.payments.amountCents) }).from(schema.payments).where(gte(schema.payments.paidOn, weekAgo)).groupBy(schema.payments.paidOn),
  ]);

  const split = (rows: { method: string; total: string | null }[]) => {
    const yape = Number(rows.find((r) => r.method === "yape")?.total ?? 0);
    const cash = Number(rows.find((r) => r.method === "cash")?.total ?? 0);
    return { yape, cash, total: yape + cash };
  };

  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(weekAgo, i);
    return { day, total: Number(last7.find((r) => r.day === day)?.total ?? 0) };
  });

  return {
    today,
    incomeToday: split(incomeToday),
    incomeMonth: split(incomeMonth),
    bookingsToday: todayBookings[0].n,
    upcoming: upcoming.filter((b) => b.status === "confirmed" || b.status === "pending"),
    clients: clients[0].n,
    newClients: newClients[0].n,
    topServices,
    week,
  };
}

export async function listBookings(opts: { from?: string; to?: string; limit?: number; excludeCancelled?: boolean; status?: string }) {
  const where = [
    opts.from ? gte(b.date, opts.from) : undefined,
    opts.to ? lte(b.date, opts.to) : undefined,
    opts.excludeCancelled ? ne(b.status, "cancelled") : undefined,
    opts.status && opts.status !== "all" ? eq(b.status, opts.status as never) : undefined,
  ].filter(Boolean);
  return db
    .select({
      id: b.id,
      date: b.date,
      startMin: b.startMin,
      endMin: b.endMin,
      status: b.status,
      priceCents: b.priceCents,
      discountCents: b.discountCents,
      service: schema.services.name,
      clientName: sql<string>`coalesce(${schema.users.name}, ${b.guestName})`,
      clientPhone: sql<string>`coalesce(${schema.users.phone}, ${b.guestPhone})`,
      isMember: sql<boolean>`${b.userId} is not null`,
      paidWith: schema.payments.method,
      paidCents: schema.payments.amountCents,
      note: b.note,
      createdAt: b.createdAt,
      promo: schema.promotions.title,
      visits: sql<number>`(select count(*) from bookings v where v.user_id = ${b.userId} and v.status = 'completed')`.mapWith(Number),
    })
    .from(b)
    .innerJoin(schema.services, eq(b.serviceId, schema.services.id))
    .leftJoin(schema.users, eq(b.userId, schema.users.id))
    .leftJoin(schema.payments, eq(schema.payments.bookingId, b.id))
    .leftJoin(schema.promotions, eq(schema.promotions.id, b.promotionId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(b.date), asc(b.startMin))
    .limit(opts.limit ?? 200);
}

export async function listClients() {
  return db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      phone: schema.users.phone,
      email: schema.users.email,
      createdAt: schema.users.createdAt,
      visits: sql<number>`(select count(*) from bookings where bookings.user_id = ${schema.users.id} and bookings.status = 'completed')`.mapWith(Number),
      lastVisit: sql<string | null>`(select max(date) from bookings where bookings.user_id = ${schema.users.id} and bookings.status = 'completed')`,
    })
    .from(schema.users)
    .where(eq(schema.users.role, "client"))
    .orderBy(desc(schema.users.createdAt));
}

export async function listPayments(from: string) {
  return db
    .select({
      id: schema.payments.id,
      method: schema.payments.method,
      amountCents: schema.payments.amountCents,
      paidOn: schema.payments.paidOn,
      service: schema.services.name,
    })
    .from(schema.payments)
    .leftJoin(b, eq(schema.payments.bookingId, b.id))
    .leftJoin(schema.services, eq(b.serviceId, schema.services.id))
    .where(gte(schema.payments.paidOn, from))
    .orderBy(desc(schema.payments.createdAt))
    .limit(300);
}

export const listTimeOff = () =>
  db.select().from(schema.timeOff).where(gte(schema.timeOff.date, todayISO())).orderBy(asc(schema.timeOff.date));
