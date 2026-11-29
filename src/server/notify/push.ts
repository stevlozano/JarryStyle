import "server-only";
import webpush from "web-push";
import { eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/server/db";

/**
 * Notificaciones push reales (Web Push): llegan al celular o a la PC aunque la página esté cerrada,
 * como las de WhatsApp. En iPhone solo funcionan si la web está instalada en la pantalla de inicio.
 * Necesita NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y VAPID_SUBJECT.
 */
export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let ready: boolean | null = null;
export function pushEnabled() {
  if (ready !== null) return ready;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  ready = !!(pub && priv);
  if (ready) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:soporte@jarrystyle.pe", pub!, priv!);
  return ready;
}

type Target = { userIds?: string[]; roles?: ("client" | "admin" | "dev")[] };

/** Envía a todos los dispositivos de esos usuarios o roles. Borra los dispositivos que ya no existen. */
export async function sendPush(to: Target, payload: PushPayload): Promise<number> {
  if (!pushEnabled()) return 0;
  const s = schema.pushSubscriptions;
  const conds = [];
  if (to.userIds?.length) conds.push(inArray(s.userId, to.userIds));
  if (to.roles?.length) conds.push(inArray(s.portal, to.roles));
  if (!conds.length) return 0;
  const subs = await db.select().from(s).where(conds.length === 1 ? conds[0] : or(...conds));
  const body = JSON.stringify(payload);
  let sent = 0;
  await Promise.all(subs.map(async (sub) => {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body, { TTL: 60 * 60 * 24, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // 404/410: el navegador anuló la suscripción (desinstaló, borró datos…)
      if (code === 404 || code === 410) await db.delete(s).where(eq(s.id, sub.id));
      else console.error("[push]", code ?? "", e instanceof Error ? e.message : e);
    }
  }));
  return sent;
}

/** Nunca deja que un fallo de push rompa la acción principal (reservar, cobrar…). */
export async function pushSafe(to: Target, payload: PushPayload) {
  try { return await sendPush(to, payload); } catch (e) { console.error("[push]", e); return 0; }
}
