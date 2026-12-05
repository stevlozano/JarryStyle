import { AlertTriangle, BadgeCheck, Users, Wallet } from "lucide-react";
import { PushCard } from "@/features/push/push-card";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHead, StatGrid } from "@/components/ui/sb";
import { PlansBoard } from "@/features/plans/components/plans-board";
import { listAdminsWithPlans, listCatalog, listNotices, listPlanPayments } from "@/features/plans/queries";
import { runPlanReminders } from "@/features/plans/reminders";
import { whatsappEnabled } from "@/server/notify/whatsapp";
import { ago } from "@/features/dev/format";
import { formatPEN } from "@/lib/money";
import { formatDate, todayISO } from "@/lib/time";
import { cn } from "@/lib/cn";

const KIND: Record<string, string> = { due_soon: "Por vencer", due_today: "Vence hoy", overdue: "Vencido", paid: "Pago", manual: "Manual" };
const METHOD: Record<string, string> = { yape: "Yape", cash: "Efectivo", transfer: "Transferencia" };

export default async function DevAdmins() {
  await runPlanReminders();
  const [admins, notices, payments, catalog] = await Promise.all([listAdminsWithPlans(), listNotices(25), listPlanPayments(15), listCatalog()]);
  const today = todayISO();
  const active = admins.filter((a) => a.status === "active");
  // Equivalente mensual: un plan de S/ 120 cada 2 meses suma S/ 60 al mes
  // Solo suscripciones suman al ingreso mensual; las ventas únicas se cuentan aparte
  const mrr = Math.round(active.filter((a) => a.billing !== "one_time").reduce((s, a) => s + (a.priceCents ?? 0) / (a.cycleMonths ?? 1), 0));
  const oneTimeSales = admins.filter((a) => a.billing === "one_time");
  const late = admins.filter((a) => a.state?.tone === "overdue").length;
  const soon = admins.filter((a) => a.state?.tone === "soon" || a.state?.tone === "today").length;
  const wa = whatsappEnabled();

  return (
    <>
      <PageHeader
        title="Admins y cobros"
        description={<>Crea barberos admin, controla su plan mensual y avísales antes de que venza. Los avisos salen solos 3 días antes, el día del cobro y al vencer{wa ? " y se envían por WhatsApp." : "; conecta la API de WhatsApp para enviarlos solos (si no, se abren en tu WhatsApp con el texto listo)."}</>}
      />
      <PushCard portal="dev" className="mb-4" />
      <StatGrid
        className="grid-cols-2 md:grid-cols-4"
        items={[
          { label: "Admins", value: admins.length, icon: Users, hint: `${active.length} con plan activo` },
          { label: "Ingreso mensual", value: formatPEN(mrr), icon: Wallet, hint: oneTimeSales.length ? `Suscripciones · ${oneTimeSales.length} venta(s) única(s) aparte` : "Equivalente mensual de suscripciones" },
          { label: "Por vencer", value: soon, icon: BadgeCheck, hint: "Hoy o en 3 días" },
          { label: "Vencidos", value: late, icon: AlertTriangle, hint: late ? "Cobra o suspende" : "Nadie debe" },
        ]}
      />

      <div className="mt-4">
        <PlansBoard admins={admins} catalog={catalog} today={today} appUrl={process.env.APP_URL ?? "http://localhost:3000"} whatsappApi={wa} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHead title="Avisos enviados"><span className="text-[11px] text-sb-variant">WhatsApp {wa ? "API conectada" : "manual"}</span></CardHead>
          <ul className="flex flex-col gap-0.5 p-3">
            {notices.length === 0 && <li className="p-4 text-sm text-sb-variant">Aún no hay avisos.</li>}
            {notices.map((n) => (
              <li key={n.id} className="rounded-box px-3 py-2.5 hover:bg-sb-low">
                <div className="flex items-center gap-2 text-xs">
                  <span className={cn("size-2 rounded-full", n.kind === "overdue" ? "bg-red-500" : n.kind === "paid" ? "bg-emerald-500" : "bg-amber-500")} />
                  <span className="font-semibold">{KIND[n.kind]}</span>
                  <span className="text-sb-variant">· {n.name}</span>
                  <span className="ml-auto text-[11px] text-sb-variant">{n.whatsapp === "sent" ? "WhatsApp ✓" : n.whatsapp === "failed" ? "WhatsApp ✗" : "Panel"} · {ago(n.at)}</span>
                </div>
                <p className="mt-1 text-[12.5px] text-sb-variant">{n.message}</p>
                {n.error && <p className="mt-0.5 text-[11px] text-red-600">{n.error}</p>}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="overflow-hidden">
          <CardHead title="Últimos pagos" />
          <ul className="flex flex-col gap-0.5 p-3">
            {payments.length === 0 && <li className="p-4 text-sm text-sb-variant">Aún no hay pagos.</li>}
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-box px-3 py-2.5 text-sm hover:bg-sb-low">
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="text-xs text-sb-variant">{METHOD[p.method]} · {p.months === 0 ? "pago único (compra)" : <>{p.months} {p.months === 1 ? "mes" : "meses"} · próximo {formatDate(p.coversTo, { weekday: undefined, month: "short" })}</>}</span>
                <span className="w-20 text-right font-semibold tabular-nums">{formatPEN(p.amountCents)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
