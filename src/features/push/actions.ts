"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { getSessionUser } from "@/server/auth/dal";
import { sendPush } from "@/server/notify/push";
import type { ActionResult } from "@/lib/action-result";

const subSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
});
const portalSchema = z.enum(["client", "admin", "dev"]);

/** Guarda este dispositivo para recibir notificaciones del portal con sesión. */
export async function subscribePush(portal: string, sub: unknown): Promise<ActionResult> {
  const pt = portalSchema.safeParse(portal);
  const me = pt.success ? await getSessionUser(pt.data) : null;
  if (!me || !pt.success) return { ok: false, error: "Inicia sesión" };
  const p = subSchema.safeParse(sub);
  if (!p.success) return { ok: false, error: "Suscripción inválida" };
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  const values = { userId: me.id, portal: pt.data, endpoint: p.data.endpoint, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth, userAgent: ua };
  // El mismo navegador puede pasar a otra cuenta: el endpoint manda
  await db.insert(schema.pushSubscriptions).values(values)
    .onConflictDoUpdate({ target: schema.pushSubscriptions.endpoint, set: values });
  return { ok: true, message: "Notificaciones activadas en este dispositivo" };
}

export async function unsubscribePush(endpoint: string): Promise<ActionResult> {
  await db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.endpoint, endpoint));
  return { ok: true, message: "Notificaciones desactivadas en este dispositivo" };
}

/** Prueba: manda una notificación a mis dispositivos. */
export async function testPush(portal: string): Promise<ActionResult> {
  const pt = portalSchema.safeParse(portal);
  const me = pt.success ? await getSessionUser(pt.data) : null;
  if (!me) return { ok: false, error: "Inicia sesión" };
  const n = await sendPush({ userIds: [me.id] }, { title: "Jarry Style", body: "¡Listo! Así te llegarán los avisos.", url: portal === "client" ? "/cliente" : portal === "admin" ? "/adminbarber" : "/dev", tag: "test" });
  return n ? { ok: true, message: `Enviada a ${n} dispositivo(s)` } : { ok: false, error: "No hay dispositivos activos o faltan las llaves VAPID" };
}
