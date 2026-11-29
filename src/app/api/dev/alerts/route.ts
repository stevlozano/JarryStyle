import { getCurrentDev } from "@/server/auth/dal";
import { runPlanReminders } from "@/features/plans/reminders";
import { countPlanAlerts, listNotices } from "@/features/plans/queries";

/** Sondeo en vivo de la consola: genera los avisos que tocan y devuelve los nuevos desde `since`. */
export async function GET(req: Request) {
  if (!(await getCurrentDev())) return new Response("No autorizado", { status: 401 });
  const since = Number(new URL(req.url).searchParams.get("since")) || Date.now();
  await runPlanReminders();
  const [notices, pending] = await Promise.all([listNotices(10, new Date(since)), countPlanAlerts()]);
  return Response.json(
    { now: Date.now(), pending, notices: notices.map((n) => ({ id: n.id, kind: n.kind, name: n.name, message: n.message, whatsapp: n.whatsapp, at: n.at.getTime() })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
