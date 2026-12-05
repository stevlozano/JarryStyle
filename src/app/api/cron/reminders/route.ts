import { dispatchDueReminders, purgeExpired } from "@/features/notifications/dispatch";
import { runPlanReminders } from "@/features/plans/reminders";
import { purgeExpiredFaceAnalyses } from "@/features/face/queries";
import { purgeOlderThan } from "@/server/storage/r2";

// Siempre al momento (nunca en caché) y con margen para enviar muchas notificaciones
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Despacha recordatorios y avisos de planes. Lo llaman:
 * - Vercel Cron (vercel.json): manda «Authorization: Bearer CRON_SECRET» solo.
 * - Supabase pg_cron cada 5 min (supabase/cron.sql), para que los avisos de 2 h lleguen a tiempo.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("No autorizado", { status: 401 });
  const [sent, planNotices] = await Promise.all([dispatchDueReminders(), runPlanReminders()]);
  await purgeExpired();
  // Análisis faciales vencidos: se borran solos (Ley 29733, plazo elegido en el analizador)
  const faceExpired = await purgeExpiredFaceAnalyses();
  // Fotos que se subieron solo para la IA y quedaron sueltas (se cerró la app antes de terminar)
  const faceTmp = await purgeOlderThan("face-tmp/", 24 * 3_600_000).catch((e) => { console.error("Limpieza face-tmp:", e); return -1; });
  return Response.json({ sent, planNotices, faceExpired, faceTmp }, { headers: { "Cache-Control": "no-store" } });
}
