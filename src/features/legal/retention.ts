import "server-only";
import { and, inArray, isNotNull, isNull, lt, notInArray, or } from "drizzle-orm";
import { db, schema } from "@/server/db";

const b = schema.bookings, e = schema.events;
/** Nombre que queda en una reserva cuando ya no guardamos de quién fue. */
const NO_NAME = "Cliente anterior";

/**
 * Cumple los plazos de la Política de privacidad (12 meses). Lo llama el cron y repetirlo no hace daño.
 * - Reservas sin cuenta: se borra quién reservó; la cita y su cobro quedan para la contabilidad.
 * - Estadísticas y registros de ingreso: se borran.
 */
export async function purgeOldPersonalData(now = new Date()) {
  const limit = new Date(now);
  limit.setUTCFullYear(limit.getUTCFullYear() - 1);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(limit);
  const guests = await db.update(b).set({ guestName: NO_NAME, guestPhone: null, note: null })
    .where(and(isNull(b.userId), lt(b.date, day), or(isNotNull(b.guestPhone), isNotNull(b.note), notInArray(b.guestName, [NO_NAME, "Cliente eliminado"]))))
    .returning({ id: b.id });
  // Con el tipo en el filtro se usa el índice (tipo, fecha): el cron puede pasar cada 5 minutos
  const events = await db.delete(e).where(and(inArray(e.type, e.type.enumValues), lt(e.createdAt, limit))).returning({ id: e.id });
  return { guests: guests.length, events: events.length };
}
