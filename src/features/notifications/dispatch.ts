import "server-only";
import { and, eq, isNull, lt, lte } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { pushSafe } from "@/server/notify/push";

const r = schema.reminders;

/**
 * Envía los recordatorios que ya tocan (confirmación, 24 h y 2 h antes) como notificación push.
 * Marcar y enviar va en un solo UPDATE … RETURNING: si el cron corre dos veces a la vez, nadie recibe doble aviso.
 */
export async function dispatchDueReminders(opts: { userId?: string } = {}) {
  const due = await db
    .update(r)
    .set({ sentAt: new Date() })
    .where(and(isNull(r.sentAt), lte(r.sendAt, new Date()), opts.userId ? eq(r.userId, opts.userId) : undefined))
    .returning({ id: r.id, userId: r.userId, message: r.message });
  await Promise.all(due.filter((d) => d.userId).map((d) =>
    pushSafe({ userIds: [d.userId!] }, { title: "Jarry Style", body: d.message, url: "/cliente/reservas", tag: `rem-${d.id}` })));
  return due.length;
}

/** Limpieza de datos técnicos vencidos (bloqueos de login y retos de huella). */
export async function purgeExpired() {
  const now = new Date();
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.until, now));
  await db.delete(schema.authChallenges).where(lt(schema.authChallenges.expiresAt, now));
}
