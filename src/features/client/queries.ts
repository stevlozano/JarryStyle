import "server-only";
import { and, asc, desc, eq, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/server/db";

const b = schema.bookings;

export async function getMyBookings(userId: string) {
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
      durationMin: schema.services.durationMin,
    })
    .from(b)
    .innerJoin(schema.services, eq(b.serviceId, schema.services.id))
    .where(eq(b.userId, userId))
    .orderBy(desc(b.date), desc(b.startMin));
}

/** Recordatorios que ya "llegaron" (sendAt <= ahora) + próximos programados */
export async function getMyReminders(userId: string) {
  const all = await db
    .select()
    .from(schema.reminders)
    .where(eq(schema.reminders.userId, userId))
    .orderBy(asc(schema.reminders.sendAt));
  const now = Date.now();
  return {
    delivered: all.filter((r) => r.sendAt.getTime() <= now).reverse(),
    scheduled: all.filter((r) => r.sendAt.getTime() > now),
  };
}

export async function countUnreadReminders(userId: string) {
  const rows = await db
    .select({ id: schema.reminders.id })
    .from(schema.reminders)
    .where(and(eq(schema.reminders.userId, userId), isNull(schema.reminders.readAt), lte(schema.reminders.sendAt, new Date())));
  return rows.length;
}

export const getMyPasskeys = (userId: string) =>
  db
    .select({ id: schema.passkeys.id, deviceName: schema.passkeys.deviceName, createdAt: schema.passkeys.createdAt })
    .from(schema.passkeys)
    .where(eq(schema.passkeys.userId, userId));
