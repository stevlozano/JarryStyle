import { dispatchDueReminders, purgeExpired } from "@/features/notifications/dispatch";
import { runPlanReminders } from "@/features/plans/reminders";
import { purgeExpiredFaceAnalyses } from "@/features/face/queries";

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
  return Response.json({ sent, planNotices, faceExpired }, { headers: { "Cache-Control": "no-store" } });
}
