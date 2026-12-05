import { AlertTriangle, CalendarClock } from "lucide-react";
import { getMyPlan } from "../queries";
import { formatPEN } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/cn";

/** Aviso dentro del panel del barbero cuando su plan está por vencer o vencido. */
export async function PlanBanner({ userId }: { userId: string }) {
  const p = await getMyPlan(userId);
  if (!p || p.state.tone === "ok" || p.state.tone === "off") return null;
  const late = p.state.tone === "overdue";
  const Icon = late ? AlertTriangle : CalendarClock;
  return (
    <div role="status" className={cn("mb-4 flex items-start gap-3 rounded-box px-4 py-3 text-sm", late ? "bg-red-500/10 text-red-700 dark:text-red-300" : "bg-amber-500/10 text-amber-800 dark:text-amber-200")}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <p>
        {p.billing === "one_time"
          ? <><b>Compra del sistema: {p.state.label.toLowerCase()}</b> (saldo {formatPEN(Math.max(0, p.balanceCents))} · {formatDate(p.nextDueOn, { weekday: undefined })}).{" "}</>
          : <><b>Plan {p.plan}: {p.state.label.toLowerCase()}</b> ({formatPEN(p.priceCents)} · {formatDate(p.nextDueOn, { weekday: undefined })}).{" "}</>}
        {late ? "Regulariza tu pago para evitar la suspensión del panel." : "Paga a tiempo para que tu agenda siga activa."}
      </p>
    </div>
  );
}
