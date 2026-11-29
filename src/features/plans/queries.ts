import "server-only";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { todayISO } from "@/lib/time";
import { planState } from "./status";

const p = schema.adminPlans;
const u = schema.users;
const n = schema.planNotices;

export async function listAdminsWithPlans() {
  const today = todayISO();
  const rows = await db
    .select({
      userId: u.id, name: u.name, email: u.email, phone: u.phone, createdAt: u.createdAt,
      planId: p.id, catalogId: p.catalogId, billing: p.billing, features: p.features, paidOffAt: p.paidOffAt, plan: p.plan, priceCents: p.priceCents, cycleMonths: p.cycleMonths, billingDay: p.billingDay, startedOn: p.startedOn, nextDueOn: p.nextDueOn, status: p.status, notes: p.notes,
      lastPaidOn: sql<string | null>`(select max(paid_on) from plan_payments where plan_payments.plan_id = admin_plans.id)`,
      paidTotal: sql<number>`coalesce((select sum(amount_cents) from plan_payments where plan_payments.plan_id = admin_plans.id), 0)`.mapWith(Number),
      lastSeen: sql<number | null>`(select extract(epoch from max(created_at)) * 1000 from events where events.user_id = users.id)`.mapWith(Number),
    })
    .from(u)
    .leftJoin(p, eq(p.userId, u.id))
    .where(eq(u.role, "admin"))
    .orderBy(sql`${p.nextDueOn} is null`, p.nextDueOn);
  return rows.map((r) => {
    let features: string[] = [];
    try { features = JSON.parse(r.features ?? "[]"); } catch { /* vacío */ }
    return {
      ...r, features, paidOffAt: r.paidOffAt?.toISOString() ?? null,
      state: r.planId && r.nextDueOn && r.status ? planState({ status: r.status, nextDueOn: r.nextDueOn, billing: r.billing ?? "subscription", paidOffAt: r.paidOffAt }, today) : null,
    };
  });
}

export async function listNotices(limit = 30, since?: Date) {
  return db
    .select({ id: n.id, kind: n.kind, message: n.message, whatsapp: n.whatsapp, error: n.error, at: n.createdAt, name: u.name, phone: u.phone })
    .from(n)
    .innerJoin(p, eq(p.id, n.planId))
    .innerJoin(u, eq(u.id, p.userId))
    .where(since ? gt(n.createdAt, since) : undefined)
    .orderBy(desc(n.createdAt))
    .limit(limit);
}

export async function listPlanPayments(limit = 20) {
  return db
    .select({ id: schema.planPayments.id, amountCents: schema.planPayments.amountCents, method: schema.planPayments.method, months: schema.planPayments.months, paidOn: schema.planPayments.paidOn, coversTo: schema.planPayments.coversTo, name: u.name })
    .from(schema.planPayments)
    .innerJoin(p, eq(p.id, schema.planPayments.planId))
    .innerJoin(u, eq(u.id, p.userId))
    .orderBy(desc(schema.planPayments.createdAt))
    .limit(limit);
}

/** Plan del admin con sesión (para el aviso dentro de su panel). */
export async function getMyPlan(userId: string) {
  const [row] = await db.select({
    plan: p.plan, priceCents: p.priceCents, nextDueOn: p.nextDueOn, status: p.status, billing: p.billing, paidOffAt: p.paidOffAt,
    balanceCents: sql<number>`${p.priceCents} - coalesce((select sum(amount_cents) from plan_payments where plan_payments.plan_id = admin_plans.id), 0)`.mapWith(Number),
  }).from(p).where(eq(p.userId, userId)).limit(1);
  return row ? { ...row, state: planState(row, todayISO()) } : null;
}

/** Cuántos planes necesitan atención (para la campanita de /dev). */
export async function countPlanAlerts() {
  const today = todayISO();
  const rows = await db.select({ status: p.status, nextDueOn: p.nextDueOn, billing: p.billing, paidOffAt: p.paidOffAt }).from(p).where(and(eq(p.status, "active")));
  return rows.filter((r) => planState(r, today).tone !== "ok").length;
}

export type CatalogItem = {
  id: string; billing: "subscription" | "one_time"; name: string; tagline: string | null; description: string | null; priceCents: number; cycleMonths: number;
  trialDays: number; setupCents: number; features: string[]; highlight: boolean; active: boolean; inUse: number;
};

/** Catálogo de planes con cuántos admins usa cada uno. */
export async function listCatalog(): Promise<CatalogItem[]> {
  const c = schema.planCatalog;
  const rows = await db
    .select({
      id: c.id, billing: c.billing, name: c.name, tagline: c.tagline, description: c.description, priceCents: c.priceCents, cycleMonths: c.cycleMonths,
      trialDays: c.trialDays, setupCents: c.setupCents, features: c.features, highlight: c.highlight, active: c.active,
      inUse: sql<number>`(select count(*) from admin_plans where admin_plans.catalog_id = plan_catalog.id)`.mapWith(Number),
    })
    .from(c)
    .orderBy(c.sortOrder, c.createdAt);
  return rows.map((r) => {
    let features: string[] = [];
    try { features = JSON.parse(r.features); } catch { /* vacío */ }
    return { ...r, features, inUse: Number(r.inUse) };
  });
}
