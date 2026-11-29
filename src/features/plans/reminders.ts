import "server-only";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { sendWhatsApp, whatsappEnabled } from "@/server/notify/whatsapp";
import { pushSafe } from "@/server/notify/push";
import { formatPEN } from "@/lib/money";
import { formatDate, todayISO } from "@/lib/time";
import { planMessage, planState, type Billing, type NoticeKind } from "./status";

type PlanRow = { id: string; userId: string; plan: string; priceCents: number; cycleMonths: number; nextDueOn: string; name: string; phone: string; billing?: Billing; balanceCents?: number };

/** Guarda el aviso y, si WhatsApp está configurado, lo envía. `key` evita repetir avisos automáticos. */
export async function createNotice(p: PlanRow, kind: NoticeKind, opts: { key?: string; dueOn?: string } = {}) {
  const dueOn = opts.dueOn ?? p.nextDueOn;
  const message = planMessage(kind, { name: p.name, plan: p.plan, priceCents: p.priceCents, cycleMonths: p.cycleMonths, dueOn, billing: p.billing, balanceCents: p.balanceCents });
  const [row] = await db.insert(schema.planNotices)
    .values({ planId: p.id, kind, dueOn, message, key: opts.key ?? null })
    .onConflictDoNothing()
    .returning({ id: schema.planNotices.id });
  if (!row) return null; // ya se avisó
  // Push al barbero dueño del plan y a la consola del dev
  const TITLE: Record<NoticeKind, string> = { due_soon: "Tu plan vence pronto", due_today: "Tu plan vence hoy", overdue: "Tu plan está vencido", paid: "Pago registrado", manual: "Recordatorio de tu plan" };
  await pushSafe({ userIds: [p.userId] }, { title: TITLE[kind], body: message, url: "/adminbarber", tag: `plan-${p.id}` });
  if (kind !== "manual") await pushSafe({ roles: ["dev"] }, { title: `${TITLE[kind].replace("Tu plan", "Plan")} · ${p.name}`, body: message, url: "/dev/admins", tag: `plan-dev-${p.id}` });
  if (whatsappEnabled()) {
    const r = await sendWhatsApp(p.phone, message, [p.name.split(" ")[0], p.plan, formatPEN(p.priceCents), formatDate(dueOn, { weekday: undefined })]);
    await db.update(schema.planNotices).set(r.ok ? { whatsapp: "sent" } : { whatsapp: "failed", error: r.error }).where(eq(schema.planNotices.id, row.id));
    return { id: row.id, message, whatsapp: r.ok ? "sent" : "failed", error: r.ok ? undefined : r.error };
  }
  return { id: row.id, message, whatsapp: "off" as const };
}

/**
 * Revisa los planes activos y crea los avisos que tocan: 3 días antes, el día del vencimiento y al vencer.
 * Es idempotente: se puede llamar desde el cron, al abrir la consola o en cada sondeo en vivo.
 */
export async function runPlanReminders() {
  const today = todayISO();
  const plans = await db
    .select({
      id: schema.adminPlans.id, userId: schema.adminPlans.userId, plan: schema.adminPlans.plan, priceCents: schema.adminPlans.priceCents,
      cycleMonths: schema.adminPlans.cycleMonths, nextDueOn: schema.adminPlans.nextDueOn, status: schema.adminPlans.status,
      billing: schema.adminPlans.billing, paidOffAt: schema.adminPlans.paidOffAt, name: schema.users.name, phone: schema.users.phone,
      balanceCents: sql<number>`${schema.adminPlans.priceCents} - coalesce((select sum(amount_cents) from plan_payments where plan_payments.plan_id = admin_plans.id), 0)`.mapWith(Number),
    })
    .from(schema.adminPlans)
    .innerJoin(schema.users, eq(schema.users.id, schema.adminPlans.userId))
    // Las compras únicas ya pagadas no generan avisos nunca
    .where(and(eq(schema.adminPlans.status, "active"), or(eq(schema.adminPlans.billing, "subscription"), isNull(schema.adminPlans.paidOffAt))));
  let created = 0;
  for (const p of plans) {
    const s = planState(p, today);
    const kind: NoticeKind | null = s.tone === "overdue" ? "overdue" : s.tone === "today" ? "due_today" : s.tone === "soon" ? "due_soon" : null;
    if (!kind) continue;
    if (await createNotice(p, kind, { key: `${p.id}:${kind}:${p.nextDueOn}` })) created++;
  }
  return created;
}
