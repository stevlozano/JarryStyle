"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { getCurrentDev } from "@/server/auth/dal";
import { hashPassword } from "@/server/auth/password";
import { phoneSchema } from "@/features/booking/schemas";
import { isStrongPassword } from "@/lib/password-policy";
import { accountEmail } from "@/lib/account-email";
import { todayISO } from "@/lib/time";
import { toCents } from "@/lib/money";
import type { ActionResult } from "@/lib/action-result";
import { createNotice } from "./reminders";
import { addMonths } from "./status";

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida");
const soles = z.coerce.number().min(0, "Monto inválido").max(100_000);
const done = (message: string) => { revalidatePath("/dev", "layout"); return { ok: true as const, message }; };
const deny = { ok: false as const, error: "Inicia sesión en /dev" };

/** Compra única: marca «pagada» cuando la suma de pagos cubre el precio (o la desmarca si el precio subió). */
async function refreshPaidOff(planId: string) {
  const [r] = await db.select({
    billing: schema.adminPlans.billing, price: schema.adminPlans.priceCents, paidOffAt: schema.adminPlans.paidOffAt,
    paid: sql<number>`coalesce((select sum(amount_cents) from plan_payments where plan_payments.plan_id = admin_plans.id), 0)`.mapWith(Number),
  }).from(schema.adminPlans).where(eq(schema.adminPlans.id, planId));
  if (!r || r.billing !== "one_time") return { balance: 0 };
  const balance = Math.max(0, r.price - r.paid);
  const paidOff = balance === 0;
  if (paidOff !== !!r.paidOffAt) await db.update(schema.adminPlans).set({ paidOffAt: paidOff ? new Date() : null }).where(eq(schema.adminPlans.id, planId));
  return { balance };
}

const createSchema = z.object({
  name: z.string().trim().min(2, "Nombre muy corto").max(60),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email("Correo inválido").or(z.literal("")),
  password: z.string().refine(isStrongPassword, "La contraseña no cumple la política"),
  catalogId: z.string().min(1, "Elige un plan de Mis planes"),
  plan: z.string().optional(),
  price: soles,
  setup: soles.optional(),
  cycleMonths: z.coerce.number().int().min(1).max(12),
  firstDueOn: iso,
  paidNow: z.boolean(),
  method: z.enum(["yape", "cash", "transfer"]),
});

/** Crea una cuenta de barbero admin con su plan mensual. */
export async function createAdmin(input: z.input<typeof createSchema>): Promise<ActionResult<{ email: string }>> {
  if (!(await getCurrentDev())) return deny;
  const p = createSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  if (await db.query.users.findFirst({ where: eq(schema.users.phone, d.phone) })) return { ok: false, error: "Ese celular ya tiene una cuenta" };
  let email = d.email || accountEmail(d.name, d.phone);
  if (d.email && (await db.query.users.findFirst({ where: eq(schema.users.email, email) }))) return { ok: false, error: "Ese correo ya existe" };
  for (let i = 2; !d.email && (await db.query.users.findFirst({ where: eq(schema.users.email, email) })); i++) email = accountEmail(d.name, d.phone, String(i));

  const cat = await db.query.planCatalog.findFirst({ where: eq(schema.planCatalog.id, d.catalogId) });
  if (!cat) return { ok: false, error: "Ese plan ya no existe en Mis planes" };
  d.plan = cat.name; // el nombre siempre es el del catálogo
  // Compra única: el total es precio + instalación; suscripción: el precio de cada cobro
  const priceCents = toCents(d.price) + (cat.billing === "one_time" ? toCents(d.setup ?? 0) : 0);
  // El primer cobro lo elige el dev en el calendario (hoy, en 2 meses…); desde ahí se repite cada N meses
  const nextDueOn = d.firstDueOn;
  const oneTime = cat.billing === "one_time";
  const planId = await db.transaction(async (tx) => {
    const [user] = await tx.insert(schema.users).values({ name: d.name, phone: d.phone, email, role: "admin", passwordHash: await hashPassword(d.password) }).returning({ id: schema.users.id });
    const [plan] = await tx.insert(schema.adminPlans).values({
      userId: user.id, catalogId: cat.id, billing: cat.billing, features: cat.features, plan: cat.name, priceCents,
      cycleMonths: oneTime ? 1 : d.cycleMonths, billingDay: Number(nextDueOn.slice(8)), startedOn: todayISO(), nextDueOn,
    }).returning({ id: schema.adminPlans.id });
    if (d.paidNow) {
      await tx.insert(schema.planPayments).values({
        planId: plan.id, amountCents: oneTime ? priceCents : priceCents + toCents(d.setup ?? 0), method: d.method,
        months: oneTime ? 0 : d.cycleMonths, paidOn: todayISO(), coversTo: nextDueOn,
      });
    }
    return plan.id;
  });
  await refreshPaidOff(planId);
  revalidatePath("/dev", "layout");
  return { ok: true, data: { email }, message: "Admin creado" };
}

const planSchema = z.object({ userId: z.string().min(1), catalogId: z.string().optional(), plan: z.string().trim().max(40).default(""), price: soles, cycleMonths: z.coerce.number().int().min(1).max(12), nextDueOn: iso, notes: z.string().max(300).optional() });

/** Asigna o edita el plan de un admin (también sirve para el admin original). */
export async function savePlan(input: z.input<typeof planSchema>): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  const p = planSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const admin = await db.query.users.findFirst({ where: eq(schema.users.id, p.data.userId), columns: { role: true } });
  if (admin?.role !== "admin") return { ok: false, error: "No es un admin" };
  // Vinculado a Mis planes: el nombre sale del catálogo. Sin vínculo solo se acepta para conservar un plan antiguo.
  const cat = p.data.catalogId ? await db.query.planCatalog.findFirst({ where: eq(schema.planCatalog.id, p.data.catalogId) }) : null;
  if (p.data.catalogId && !cat) return { ok: false, error: "Ese plan ya no existe en Mis planes" };
  const current = await db.query.adminPlans.findFirst({ where: eq(schema.adminPlans.userId, p.data.userId), columns: { id: true } });
  if (!cat && !current) return { ok: false, error: "Elige un plan de Mis planes" };
  // Al cambiar de plan del catálogo se copia su tipo y lo que incluye
  const values = { ...(cat ? { billing: cat.billing, features: cat.features } : {}), catalogId: cat?.id ?? null, plan: cat?.name ?? p.data.plan, priceCents: toCents(p.data.price), cycleMonths: p.data.cycleMonths, billingDay: Number(p.data.nextDueOn.slice(8)), nextDueOn: p.data.nextDueOn, notes: p.data.notes || null };
  const [saved] = await db.insert(schema.adminPlans).values({ userId: p.data.userId, startedOn: todayISO(), ...values })
    .onConflictDoUpdate({ target: schema.adminPlans.userId, set: values })
    .returning({ id: schema.adminPlans.id });
  await refreshPaidOff(saved.id);
  return done("Plan guardado");
}

const paySchema = z.object({ planId: z.string().min(1), months: z.coerce.number().int().min(0).max(12), amount: soles, method: z.enum(["yape", "cash", "transfer"]) });

/** Registra un pago de N cobros: corre el vencimiento N × ciclo meses desde el vencimiento actual (si debía, salda lo pendiente). */
export async function registerPlanPayment(input: z.input<typeof paySchema>): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  const p = paySchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const plan = await db.query.adminPlans.findFirst({ where: eq(schema.adminPlans.id, p.data.planId) });
  if (!plan) return { ok: false, error: "Plan no encontrado" };
  if (!(p.data.amount > 0)) return { ok: false, error: "Monto inválido" };
  const oneTime = plan.billing === "one_time";
  // Suscripción: el pago corre el vencimiento N ciclos · Compra única: abona al saldo (la fecha límite no cambia)
  const months = oneTime ? 0 : Math.max(1, p.data.months);
  const coversTo = oneTime ? plan.nextDueOn : addMonths(plan.nextDueOn, months * plan.cycleMonths, plan.billingDay);
  await db.transaction(async (tx) => {
    await tx.insert(schema.planPayments).values({ planId: plan.id, amountCents: toCents(p.data.amount), method: p.data.method, months: months * plan.cycleMonths, paidOn: todayISO(), coversTo });
    await tx.update(schema.adminPlans).set({ nextDueOn: coversTo, status: "active" }).where(eq(schema.adminPlans.id, plan.id));
  });
  const { balance } = await refreshPaidOff(plan.id);
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, plan.userId), columns: { name: true, phone: true } });
  const n = user ? await createNotice({ ...plan, ...user, nextDueOn: coversTo, balanceCents: balance }, "paid") : null;
  return done(n?.whatsapp === "sent" ? "Pago registrado y confirmación enviada por WhatsApp" : "Pago registrado");
}

/** Suspender bloquea el ingreso del admin a /adminbarber hasta reactivarlo. */
export async function setPlanStatus(planId: string, status: "active" | "suspended"): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  await db.update(schema.adminPlans).set({ status }).where(eq(schema.adminPlans.id, planId));
  return done(status === "suspended" ? "Panel del admin suspendido" : "Admin reactivado");
}

/** Aviso manual (además del automático). Devuelve el texto para abrirlo en WhatsApp si la API no está configurada. */
export async function sendPlanNotice(planId: string): Promise<ActionResult<{ message: string; sent: boolean }>> {
  if (!(await getCurrentDev())) return deny;
  const plan = await db.query.adminPlans.findFirst({ where: eq(schema.adminPlans.id, planId) });
  const user = plan && (await db.query.users.findFirst({ where: eq(schema.users.id, plan.userId), columns: { name: true, phone: true } }));
  if (!plan || !user) return { ok: false, error: "Plan no encontrado" };
  const { balance } = await refreshPaidOff(plan.id);
  const n = await createNotice({ ...plan, ...user, balanceCents: balance }, "manual");
  revalidatePath("/dev", "layout");
  if (!n) return { ok: false, error: "No se pudo crear el aviso" };
  const sent = n.whatsapp === "sent";
  return { ok: true, data: { message: n.message, sent }, message: sent ? "Aviso enviado por WhatsApp" : n.whatsapp === "failed" ? `La API de WhatsApp falló (${n.error}); se abre el chat` : undefined };
}
