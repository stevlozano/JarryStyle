import { Activity, AlertTriangle, CalendarCheck, Eye, Shield, Users, Wallet, Wifi } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHead, StatGrid } from "@/components/ui/sb";
import { MoreLink } from "@/components/ui/more-link";
import { AutoRefresh } from "@/features/dev/components/auto-refresh";
import { getOverview } from "@/features/dev/queries";
import { EVENT_LABEL, PORTAL_LABEL, ago } from "@/features/dev/format";
import { formatPEN } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/cn";

export default async function DevHome() {
  const d = await getOverview();
  const max = Math.max(1, ...d.days.map((x) => x.views));
  const totalViews = d.days.reduce((a, x) => a + x.views, 0);
  return (
    <>
      <PageHeader title="Resumen general" description="Toda la plataforma Jarry Style en tiempo real: visitas, usuarios, reservas, dinero y seguridad." action={<AutoRefresh seconds={15} />} />

      <StatGrid
        className="grid-cols-2 md:grid-cols-4"
        items={[
          { label: "En línea ahora", value: d.online, icon: Wifi, hint: "Visitas activas en 5 min" },
          { label: "Visitas hoy", value: d.visitorsToday, icon: Eye, hint: `${d.viewsToday} pantallas vistas` },
          { label: "Usuarios", value: d.clients + d.admins, icon: Users, hint: `${d.clients} clientes · ${d.admins} admin` },
          { label: "Intentos fallidos 24h", value: d.fails24, icon: d.fails24 > 10 ? AlertTriangle : Shield, hint: d.fails24 > 10 ? "Posible ataque: revisa Seguridad" : "Normal" },
          { label: "Reservas totales", value: d.bookings, icon: CalendarCheck },
          { label: "Reservas hoy", value: d.bookingsToday, icon: Activity },
          { label: "Dinero procesado", value: formatPEN(d.income), icon: Wallet },
          { label: "Pantallas 14 días", value: totalViews, icon: Eye },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <CardHead title="Visitas de los últimos 14 días"><span className="text-[11px] text-sb-variant">Barra = pantallas · número = visitantes</span></CardHead>
          <div className="flex h-56 items-end gap-1.5 px-5 pb-4 pt-6">
            {d.days.map((x, i) => (
              <div key={x.day} className="group flex h-full flex-1 flex-col items-center gap-1.5">
                <span className="text-[10px] font-semibold tabular-nums text-sb-variant opacity-0 transition-opacity group-hover:opacity-100">{x.visitors}</span>
                <div className="flex w-full flex-1 items-end">
                  <div className={cn("w-full rounded-md transition-colors", i === d.days.length - 1 ? "bg-sb-primary" : "bg-sb-primary/15 group-hover:bg-sb-primary/40")}
                    style={{ height: `${Math.max(3, (x.views / max) * 100)}%` }} title={`${x.views} pantallas · ${x.visitors} visitantes`} />
                </div>
                <span className="text-[9px] uppercase text-sb-variant/70">{formatDate(x.day, { weekday: "narrow", day: undefined, month: undefined })}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHead title="Pantallas más vistas · 7 días" />
          <ul className="flex flex-col gap-1 p-3">
            {d.topPages.length === 0 && <li className="p-4 text-sm text-sb-variant">Aún no hay visitas registradas.</li>}
            {d.topPages.map((p) => {
              const top = d.topPages[0]?.n ?? 1;
              return (
                <li key={p.path} className="relative overflow-hidden rounded-box px-3 py-2.5">
                  <span className="absolute inset-y-0 left-0 rounded-box bg-sb-low" style={{ width: `${(p.n / top) * 100}%` }} />
                  <span className="relative flex items-center justify-between gap-3 text-sm">
                    <code className="truncate text-[12px]">{p.path}</code>
                    <span className="font-semibold tabular-nums">{p.n}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <CardHead title="Últimos movimientos"><MoreLink href="/dev/actividad">Ver todo</MoreLink></CardHead>
        <ul className="flex flex-col gap-0.5 p-3">
          {d.feed.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-box px-3 py-2.5 hover:bg-sb-low">
              <span className={cn("size-2 shrink-0 rounded-full", f.type === "login_fail" ? "bg-red-500" : f.type === "login_ok" ? "bg-emerald-500" : "bg-sb-primary/40")} />
              <span className="w-28 shrink-0 text-xs font-medium">{EVENT_LABEL[f.type]}</span>
              <code className="min-w-0 flex-1 truncate text-[12px] text-sb-variant">{f.path ?? PORTAL_LABEL[f.portal ?? ""] ?? ""}</code>
              <span className="hidden w-32 truncate text-xs sm:block">{f.user ?? "Visitante"}</span>
              <span className="w-20 shrink-0 text-right text-[11px] text-sb-variant">{ago(f.at)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
