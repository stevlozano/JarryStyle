"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { db, schema } from "@/server/db";
import { getCurrentUser } from "@/server/auth/dal";
import type { ActionResult } from "@/lib/action-result";
import { addDays, formatDate, limaToDate, minToLabel, nowMinutes, todayISO, weekday } from "@/lib/time";
import { freeStarts } from "./availability";
import { getSettings } from "./queries";
import { createBookingSchema, phoneSchema } from "./schemas";
import { bestDiscount, getActivePromotions } from "@/features/catalog/queries";
import { dispatchDueReminders } from "@/features/notifications/dispatch";
import { pushSafe } from "@/server/notify/push";

export async function createBooking(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = createBookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { serviceId, date, startMin, note } = parsed.data;

  const user = await getCurrentUser();
  let guestName: string | null = null;
  let guestPhone: string | null = null;
  if (!user) {
    if (!parsed.data.guestName || parsed.data.guestName.length < 2) return { ok: false, error: "Escribe tu nombre" };
    const phone = phoneSchema.safeParse(parsed.data.guestPhone);
    if (!phone.success) return { ok: false, error: phone.error.issues[0].message };
    guestName = parsed.data.guestName;
    guestPhone = phone.data;
  }

  const [settings, service] = await Promise.all([
    getSettings(),
    db.query.services.findFirst({ where: and(eq(schema.services.id, serviceId), eq(schema.services.active, true)) }),
  ]);
  if (!service) return { ok: false, error: "Servicio no disponible" };

  const today = todayISO();
  if (date < today || date > addDays(today, settings.maxDaysAhead)) return { ok: false, error: "Fecha fuera de rango" };
  if (!settings.workDays.split(",").map(Number).includes(weekday(date))) return { ok: false, error: "Ese día no atendemos" };
  const off = await db.query.timeOff.findFirst({ where: eq(schema.timeOff.date, date) });
  if (off) return { ok: false, error: "Ese día está bloqueado" };

  // Descuentos solo para clientes con cuenta
  let discountCents = 0;
  let promotionId: string | null = null;
  if (user) {
    const [promos, cats] = await Promise.all([getActivePromotions(), db.select().from(schema.categories)]);
    const best = bestDiscount(service, promos, cats);
    if (best) {
      discountCents = best.cents;
      promotionId = best.promo.id;
    }
  }

  try {
    const id = await db.transaction(async (tx) => {
      // Candado por día: dos reservas simultáneas del mismo día esperan su turno (evita la doble reserva)
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`booking:${date}`}))`);
      const busy = await tx
        .select({ start: schema.bookings.startMin, end: schema.bookings.endMin })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.date, date), ne(schema.bookings.status, "cancelled")));
      const free = freeStarts(settings, busy, service.durationMin, date === today ? nowMinutes() : -1);
      if (!free.includes(startMin)) throw new Error("SLOT_TAKEN");

      const [b] = await tx
        .insert(schema.bookings)
        .values({
          serviceId,
          userId: user?.id ?? null,
          guestName,
          guestPhone,
          date,
          startMin,
          endMin: startMin + service.durationMin,
          priceCents: service.priceCents,
          discountCents,
          promotionId,
          note: note || null,
          status: "confirmed",
        })
        .returning({ id: schema.bookings.id });

      if (user) {
        const at = limaToDate(date, startMin).getTime();
        const label = `${service.name} · ${formatDate(date)} a las ${minToLabel(startMin)}`;
        const items = [
          { sendAt: Date.now(), message: `Reserva confirmada: ${label}` },
          { sendAt: at - 24 * 3600_000, message: `Mañana tienes cita: ${label}` },
          { sendAt: at - 2 * 3600_000, message: `En 2 horas: ${label}. ¡Te esperamos!` },
        ].filter((r) => r.sendAt >= Date.now() - 1000);
        if (items.length)
          await tx.insert(schema.reminders).values(items.map((r) => ({ ...r, sendAt: new Date(r.sendAt), bookingId: b.id, userId: user.id })));
      }
      return b.id;
    });
    revalidatePath("/reservar");
    revalidatePath("/cliente", "layout");
    revalidatePath("/adminbarber", "layout");
    // Avisos push sin demorar la respuesta: al barbero «nueva reserva» y al cliente su confirmación
    const who = user?.name ?? guestName ?? "Cliente";
    const when = `${date === today ? "hoy" : formatDate(date, { month: "short" })} ${minToLabel(startMin)}`;
    after(async () => {
      await pushSafe({ roles: ["admin"] }, { title: "Nueva reserva", body: `${who} · ${service.name} · ${when}`, url: "/adminbarber/reservas", tag: `bk-${id}` });
      if (user) await dispatchDueReminders({ userId: user.id });
    });
    return { ok: true, data: { id }, message: "¡Reserva confirmada!" };
  } catch (e) {
    if (e instanceof Error && e.message === "SLOT_TAKEN")
      return { ok: false, error: "Ese horario acaba de ocuparse. Elige otro." };
    throw e;
  }
}

export async function cancelMyBooking(id: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Inicia sesión" };
  const b = await db.query.bookings.findFirst({ where: eq(schema.bookings.id, id) });
  if (!b || b.userId !== user.id) return { ok: false, error: "Reserva no encontrada" };
  if (b.status === "cancelled" || b.status === "completed") return { ok: false, error: "No se puede cancelar" };
  await db.update(schema.bookings).set({ status: "cancelled" }).where(eq(schema.bookings.id, id));
  await db.delete(schema.reminders).where(eq(schema.reminders.bookingId, id));
  revalidatePath("/cliente", "layout");
  revalidatePath("/reservar");
  revalidatePath("/adminbarber", "layout");
  after(() => pushSafe({ roles: ["admin"] }, { title: "Reserva cancelada", body: `${user.name} canceló ${formatDate(b.date, { month: "short" })} ${minToLabel(b.startMin)}. Ese horario quedó libre.`, url: "/adminbarber/reservas", tag: `bk-${id}` }));
  return { ok: true, message: "Reserva cancelada" };
}

/** Horarios libres de un día para un servicio (consulta pública, sin datos personales). */
export async function getFreeSlots(date: string, serviceId: string): Promise<number[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const [settings, service] = await Promise.all([
    getSettings(),
    db.query.services.findFirst({ where: eq(schema.services.id, serviceId) }),
  ]);
  if (!service) return [];
  const today = todayISO();
  if (date < today) return [];
  const busy = await db
    .select({ start: schema.bookings.startMin, end: schema.bookings.endMin })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.date, date), ne(schema.bookings.status, "cancelled")));
  return freeStarts(settings, busy, service.durationMin, date === today ? nowMinutes() : -1);
}
