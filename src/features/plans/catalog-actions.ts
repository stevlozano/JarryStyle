"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { getCurrentDev } from "@/server/auth/dal";
import { toCents } from "@/lib/money";
import type { ActionResult } from "@/lib/action-result";

const deny = { ok: false as const, error: "Inicia sesión en /dev" };
const done = (message: string) => { revalidatePath("/dev", "layout"); return { ok: true as const, message }; };

const catalogSchema = z.object({
  id: z.string().optional(),
  billing: z.enum(["subscription", "one_time"]).default("subscription"),
  name: z.string().trim().min(2, "Ponle nombre al plan").max(40),
  tagline: z.string().trim().max(60).optional(),
  description: z.string().trim().max(400).optional(),
  price: z.coerce.number().min(0, "Precio inválido").max(100_000),
  cycleMonths: z.coerce.number().int().min(1).max(12),
  trialDays: z.coerce.number().int().min(0).max(365),
  setup: z.coerce.number().min(0).max(100_000),
  features: z.array(z.string().trim().min(1).max(80)).max(20, "Máximo 20 beneficios"),
  highlight: z.boolean(),
  active: z.boolean(),
});

/** Crea o edita un plan del catálogo. Los admins que ya lo tienen conservan su precio pactado. */
export async function saveCatalogPlan(input: z.input<typeof catalogSchema>): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  const p = catalogSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  const values = {
    billing: d.billing, name: d.name, tagline: d.tagline || null, description: d.description || null,
    priceCents: toCents(d.price), cycleMonths: d.cycleMonths, trialDays: d.trialDays, setupCents: toCents(d.setup),
    features: JSON.stringify(d.features), highlight: d.highlight, active: d.active,
  };
  // Solo un plan «recomendado» a la vez
  if (d.highlight) await db.update(schema.planCatalog).set({ highlight: false });
  if (d.id) await db.update(schema.planCatalog).set(values).where(eq(schema.planCatalog.id, d.id));
  else {
    const [{ n }] = await db.select({ n: count() }).from(schema.planCatalog);
    await db.insert(schema.planCatalog).values({ ...values, sortOrder: n });
  }
  return done(d.id ? "Plan actualizado" : "Plan creado");
}

/** Borra el plan si nadie lo usa; si hay admins con él, solo lo oculta para nuevas ventas. */
export async function deleteCatalogPlan(id: string): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  const [{ n }] = await db.select({ n: count() }).from(schema.adminPlans).where(eq(schema.adminPlans.catalogId, id));
  if (n > 0) {
    await db.update(schema.planCatalog).set({ active: false }).where(eq(schema.planCatalog.id, id));
    return done(`Lo usan ${n} admin(s): se ocultó en vez de borrarse`);
  }
  await db.delete(schema.planCatalog).where(eq(schema.planCatalog.id, id));
  return done("Plan eliminado");
}

/** Mueve un plan una posición (orden en que se muestran). */
export async function moveCatalogPlan(id: string, dir: -1 | 1): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  const all = await db.select({ id: schema.planCatalog.id }).from(schema.planCatalog).orderBy(schema.planCatalog.sortOrder, schema.planCatalog.createdAt);
  const i = all.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= all.length) return { ok: true };
  [all[i], all[j]] = [all[j], all[i]];
  await db.transaction(async (tx) => {
    for (const [k, x] of all.entries()) await tx.update(schema.planCatalog).set({ sortOrder: k }).where(eq(schema.planCatalog.id, x.id));
  });
  revalidatePath("/dev", "layout");
  return { ok: true };
}

/** Punto de partida: tres planes de ejemplo que luego puedes editar. */
export async function seedCatalog(): Promise<ActionResult> {
  if (!(await getCurrentDev())) return deny;
  const [{ n }] = await db.select({ n: count() }).from(schema.planCatalog);
  if (n > 0) return { ok: false, error: "Ya tienes planes creados" };
  await db.insert(schema.planCatalog).values([
    { name: "Básico", tagline: "Para empezar", priceCents: 4900, cycleMonths: 1, trialDays: 7, sortOrder: 0,
      features: JSON.stringify(["Agenda online 24/7", "Reservas ilimitadas", "Recordatorios a clientes", "Soporte por WhatsApp"]) },
    { name: "Pro", tagline: "El más elegido", priceCents: 7900, cycleMonths: 1, trialDays: 7, highlight: true, sortOrder: 1,
      features: JSON.stringify(["Todo lo del Básico", "Promociones y descuentos", "Reporte de ingresos Yape/efectivo", "Libro de reclamaciones virtual"]) },
    { name: "Premium anual", tagline: "Paga 10, usa 12", priceCents: 79000, cycleMonths: 12, setupCents: 0, sortOrder: 2,
      features: JSON.stringify(["Todo lo del Pro", "2 meses gratis al pagar el año", "Configuración inicial incluida", "Soporte prioritario"]) },
  ]);
  return done("Planes de ejemplo creados");
}
