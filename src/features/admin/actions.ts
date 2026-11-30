"use server";

import { and, eq, gt, inArray, lt, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { requireAdmin } from "@/server/auth/dal";
import type { ActionResult } from "@/lib/action-result";
import { formatDate, hhmmToMin, minToLabel, todayISO } from "@/lib/time";
import { pushSafe } from "@/server/notify/push";
import { bookingStatus } from "@/server/db/schema";

const refresh = () => {
  revalidatePath("/adminbarber", "layout");
  revalidatePath("/cliente", "layout");
  revalidatePath("/reservar");
  revalidatePath("/");
};

const opt = (v: unknown) => (v === "" || v === "none" || v == null ? null : String(v));

/* ───── Carpetas ───── */
const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nombre muy corto").max(40),
  parentId: z.string().nullable(),
});

export async function saveCategory(input: { id?: string; name: string; parentId?: string | null }): Promise<ActionResult> {
  await requireAdmin();
  const p = categorySchema.safeParse({ ...input, parentId: opt(input.parentId) });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  if (p.data.id && p.data.id === p.data.parentId) return { ok: false, error: "Una carpeta no puede estar dentro de sí misma" };
  if (p.data.id) await db.update(schema.categories).set({ name: p.data.name, parentId: p.data.parentId }).where(eq(schema.categories.id, p.data.id));
  else await db.insert(schema.categories).values({ name: p.data.name, parentId: p.data.parentId });
  refresh();
  return { ok: true, message: "Carpeta guardada" };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requireAdmin();
  await db.delete(schema.categories).where(eq(schema.categories.id, id));
  refresh();
  return { ok: true, message: "Carpeta eliminada" };
}

/* ───── Servicios / cortes ───── */
const serviceSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).nullable(),
  categoryId: z.string().nullable(),
  durationMin: z.coerce.number().int().min(5, "Mínimo 5 min").max(480),
  price: z.coerce.number().min(0).max(10000),
  imageUrl: z.string().trim().url().nullable().or(z.literal("").transform(() => null)),
  active: z.boolean(),
});

export async function saveService(input: Record<string, unknown>): Promise<ActionResult> {
  await requireAdmin();
  const p = serviceSchema.safeParse({
    ...input,
    categoryId: opt(input.categoryId),
    description: opt(input.description),
    imageUrl: opt(input.imageUrl),
  });
  if (!p.success) return { ok: false, error: `${p.error.issues[0].path.join(".")}: ${p.error.issues[0].message}` };
  const { id, price, ...rest } = p.data;
  const values = { ...rest, priceCents: Math.round(price * 100) };
  if (id) await db.update(schema.services).set(values).where(eq(schema.services.id, id));
  else await db.insert(schema.services).values(values);
  refresh();
  return { ok: true, message: "Servicio guardado" };
}

export async function deleteService(id: string): Promise<ActionResult> {
  await requireAdmin();
  const used = await db.query.bookings.findFirst({ where: eq(schema.bookings.serviceId, id) });
  if (used) {
    await db.update(schema.services).set({ active: false }).where(eq(schema.services.id, id));
    refresh();
    return { ok: true, message: "Tiene reservas: se desactivó en lugar de eliminarse" };
  }
  await db.delete(schema.services).where(eq(schema.services.id, id));
  refresh();
  return { ok: true, message: "Servicio eliminado" };
}

/* ───── Promociones y descuentos ───── */
const promoSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).nullable(),
  kind: z.enum(["percent", "fixed"]),
  value: z.coerce.number().positive("El valor debe ser mayor a 0"),
  categoryId: z.string().nullable(),
  serviceId: z.string().nullable(),
  startsOn: z.string().nullable(),
  endsOn: z.string().nullable(),
  active: z.boolean(),
});

export async function savePromotion(input: Record<string, unknown>): Promise<ActionResult> {
  await requireAdmin();
  const p = promoSchema.safeParse({
    ...input,
    description: opt(input.description),
    categoryId: opt(input.categoryId),
    serviceId: opt(input.serviceId),
    startsOn: opt(input.startsOn),
    endsOn: opt(input.endsOn),
  });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const { id, value, ...rest } = p.data;
  if (rest.kind === "percent" && value > 100) return { ok: false, error: "Máximo 100%" };
  const values = { ...rest, value: rest.kind === "percent" ? Math.round(value) : Math.round(value * 100) };
  if (id) await db.update(schema.promotions).set(values).where(eq(schema.promotions.id, id));
  else await db.insert(schema.promotions).values(values);
  refresh();
  return { ok: true, message: "Promoción guardada" };
}

/** Pausar / activar una promoción con un toque (sin abrir el formulario). */
export async function togglePromotion(id: string, active: boolean): Promise<ActionResult> {
  await requireAdmin();
  await db.update(schema.promotions).set({ active }).where(eq(schema.promotions.id, id));
  refresh();
  return { ok: true, message: active ? "Promoción activada" : "Promoción pausada" };
}

export async function deletePromotion(id: string): Promise<ActionResult> {
  await requireAdmin();
  await db.delete(schema.promotions).where(eq(schema.promotions.id, id));
  refresh();
  return { ok: true, message: "Promoción eliminada" };
}

/* ───── Reservas y pagos ───── */
export async function setBookingStatus(id: string, status: (typeof bookingStatus)[number]): Promise<ActionResult> {
  await requireAdmin();
  if (!bookingStatus.includes(status)) return { ok: false, error: "Estado inválido" };
  if (status === "confirmed") {
    // Reactivar: solo si ese horario sigue libre
    const b = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
    if (!b) return { ok: false, error: "Reserva no encontrada" };
    const clash = await db.query.bookings.findFirst({
      where: and(eq(schema.bookings.date, b.date), ne(schema.bookings.id, id), inArray(schema.bookings.status, ["confirmed", "pending", "completed"]), lt(schema.bookings.startMin, b.endMin), gt(schema.bookings.endMin, b.startMin)),
    });
    if (clash) return { ok: false, error: "Ese horario ya lo tomó otra reserva" };
  }
  await db.update(schema.bookings).set({ status }).where(eq(schema.bookings.id, id));
  if (status === "cancelled") {
    await db.delete(schema.reminders).where(eq(schema.reminders.bookingId, id));
    // Avisar al cliente con cuenta que el barbero canceló su cita
    const b = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, id), columns: { userId: true, date: true, startMin: true } });
    if (b?.userId) after(() => pushSafe({ userIds: [b.userId!] }, { title: "Tu cita fue cancelada", body: `La barbería canceló tu cita del ${formatDate(b.date, { month: "short" })} a las ${minToLabel(b.startMin)}. Reserva otro horario cuando quieras.`, url: "/cliente/reservar", tag: `bk-${id}` }));
  }
  refresh();
  return { ok: true, message: "Reserva actualizada" };
}

/** Cobrar: marca la reserva como completada y registra el ingreso (Yape o efectivo). */
export async function chargeBooking(id: string, method: "yape" | "cash"): Promise<ActionResult> {
  await requireAdmin();
  const b = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b) return { ok: false, error: "Reserva no encontrada" };
  const paid = await db.query.payments.findFirst({ where: eq(schema.payments.bookingId, id) });
  if (paid) return { ok: false, error: "Esta reserva ya fue cobrada" };
  await db.transaction(async (tx) => {
    await tx.insert(schema.payments).values({ bookingId: id, method, amountCents: b.priceCents - b.discountCents, paidOn: todayISO() });
    await tx.update(schema.bookings).set({ status: "completed" }).where(eq(schema.bookings.id, id));
  });
  refresh();
  return { ok: true, message: `Cobrado con ${method === "yape" ? "Yape" : "efectivo"}` };
}

/** Venta suelta (cliente sin reserva) */
export async function registerWalkIn(amount: number, method: "yape" | "cash"): Promise<ActionResult> {
  await requireAdmin();
  if (!(amount > 0)) return { ok: false, error: "Monto inválido" };
  await db.insert(schema.payments).values({ method, amountCents: Math.round(amount * 100), paidOn: todayISO() });
  refresh();
  return { ok: true, message: "Ingreso registrado" };
}

/* ───── Condiciones / horario ───── */
const settingsSchema = z.object({
  shopName: z.string().trim().min(2).max(40),
  open: z.string().regex(/^\d{2}:\d{2}$/),
  close: z.string().regex(/^\d{2}:\d{2}$/),
  workDays: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Elige al menos un día"),
  slotStepMin: z.coerce.number().int().min(5).max(120),
  bufferMin: z.coerce.number().int().min(0).max(60),
  maxDaysAhead: z.coerce.number().int().min(1).max(365),
  yapeNumber: z.string().trim().max(15).nullable(),
  whatsapp: z.string().trim().max(15).nullable(),
  address: z.string().trim().max(120).nullable(),
  legalName: z.string().trim().max(120).nullable(),
  ruc: z.string().trim().regex(/^\d{11}$/, "El RUC tiene 11 dígitos").nullable(),
  contactEmail: z.string().trim().email("Correo de contacto inválido").nullable(),
});

export async function saveSettings(input: Record<string, unknown>): Promise<ActionResult> {
  await requireAdmin();
  const p = settingsSchema.safeParse({
    ...input,
    yapeNumber: opt(input.yapeNumber),
    whatsapp: opt(input.whatsapp),
    address: opt(input.address),
    legalName: opt(input.legalName),
    ruc: opt(input.ruc),
    contactEmail: opt(input.contactEmail),
  });
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const { open, close, workDays, ...rest } = p.data;
  const openMin = hhmmToMin(open);
  const closeMin = hhmmToMin(close);
  if (closeMin <= openMin) return { ok: false, error: "La hora de cierre debe ser posterior a la apertura" };
  const values = { ...rest, openMin, closeMin, workDays: [...new Set(workDays)].sort().join(",") };
  await db.insert(schema.settings).values({ id: "main", ...values }).onConflictDoUpdate({ target: schema.settings.id, set: values });
  refresh();
  return { ok: true, message: "Condiciones guardadas" };
}

export async function addTimeOff(date: string, reason: string): Promise<ActionResult> {
  await requireAdmin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Fecha inválida" };
  await db.insert(schema.timeOff).values({ date, reason: reason.slice(0, 80) || null });
  refresh();
  return { ok: true, message: "Día bloqueado" };
}

export async function removeTimeOff(id: string): Promise<ActionResult> {
  await requireAdmin();
  await db.delete(schema.timeOff).where(eq(schema.timeOff.id, id));
  refresh();
  return { ok: true, message: "Día desbloqueado" };
}
