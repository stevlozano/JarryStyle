import "server-only";
import { db, schema } from "@/server/db";

type EventType = (typeof schema.events.$inferInsert)["type"];

/** Registra un evento de la plataforma (nunca contraseñas ni datos personales en meta). */
export async function logEvent(e: { type: EventType; path?: string; portal?: string; userId?: string | null; sessionId?: string | null; meta?: Record<string, unknown> }) {
  try {
    await db.insert(schema.events).values({
      type: e.type,
      path: e.path?.slice(0, 200),
      portal: e.portal,
      userId: e.userId ?? null,
      sessionId: e.sessionId?.slice(0, 64) ?? null,
      meta: e.meta ? JSON.stringify(e.meta).slice(0, 1000) : null,
    });
  } catch {
    // la telemetría nunca debe romper la app
  }
}
