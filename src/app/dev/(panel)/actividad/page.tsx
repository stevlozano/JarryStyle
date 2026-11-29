import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/sb";
import { AutoRefresh } from "@/features/dev/components/auto-refresh";
import { getActivity } from "@/features/dev/queries";
import { EVENT_LABEL, PORTAL_LABEL, fmtTime } from "@/features/dev/format";
import { cn } from "@/lib/cn";

export default async function DevActivity() {
  const rows = await getActivity(200);
  return (
    <>
      <PageHeader title="Actividad" description="Las últimas 200 interacciones: pantallas vistas, ingresos, intentos fallidos y eventos del video." action={<AutoRefresh seconds={20} />} />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-sb-variant/70">
                <th className="py-3 pl-6 pr-3 font-semibold">Cuándo</th>
                <th className="px-3 py-3 font-semibold">Evento</th>
                <th className="px-3 py-3 font-semibold">Pantalla</th>
                <th className="px-3 py-3 font-semibold">Zona</th>
                <th className="py-3 pl-3 pr-6 font-semibold">Usuario</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-sb-low/70">
                  <td className="whitespace-nowrap py-2.5 pl-6 pr-3 text-xs text-sb-variant tabular-nums">{fmtTime(r.at)}</td>
                  <td className="px-3 py-2.5">
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      r.type === "login_fail" ? "bg-red-500/10 text-red-600" : r.type === "login_ok" ? "bg-emerald-500/10 text-emerald-700" : "bg-sb-container")}>
                      {EVENT_LABEL[r.type]}{r.type === "video" && r.meta ? ` · ${JSON.parse(r.meta).action}` : ""}
                    </span>
                  </td>
                  <td className="max-w-[240px] truncate px-3 py-2.5"><code className="text-[12px]">{r.path ?? "—"}</code></td>
                  <td className="px-3 py-2.5 text-xs">{PORTAL_LABEL[r.portal ?? ""] ?? r.portal ?? "—"}</td>
                  <td className="py-2.5 pl-3 pr-6 text-xs">{r.user ?? <span className="text-sb-variant">Visitante</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
