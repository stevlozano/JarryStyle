import "server-only";
import { and, gt, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";

/**
 * Freno a intentos de contraseña: 5 fallos en 15 min bloquean 15 min (por correo y por IP).
 * Vive en Postgres para que funcione igual con varias instancias (Vercel).
 */
const WINDOW = 15 * 60_000;
const MAX = 5;
const t = schema.rateLimits;

export async function isBlocked(...keys: string[]) {
  const rows = await db.select({ hits: t.hits }).from(t)
    .where(and(inArray(t.key, keys), gt(t.until, new Date())));
  return rows.some((r) => r.hits >= MAX);
}

export async function registerFail(...keys: string[]) {
  const until = new Date(Date.now() + WINDOW);
  for (const key of keys) {
    // Si la ventana venció se reinicia la cuenta; si no, suma uno y alarga el bloqueo
    await db.insert(t).values({ key, hits: 1, until }).onConflictDoUpdate({
      target: t.key,
      set: { hits: sql`case when ${t.until} > now() then ${t.hits} + 1 else 1 end`, until },
    });
  }
}

export async function clearFails(...keys: string[]) {
  await db.delete(t).where(inArray(t.key, keys));
}
