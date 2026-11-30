import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/sb";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { AutoRefresh } from "@/features/dev/components/auto-refresh";
import { getActivity } from "@/features/dev/queries";
import { EVENT_LABEL, PORTAL_LABEL, ago, fmtTime } from "@/features/dev/format";
import { cn } from "@/lib/cn";

export default async function DevActivity() {
  const rows = await getActivity(200);
  return (
    <>
      <PageHeader title="Actividad" description="Las últimas 200 interacciones: pantallas vistas, ingresos, intentos fallidos y eventos del video." action={<AutoRefresh seconds={20} />} />
      <Card className="overflow-hidden">
        <ResponsiveTable
          minWidth={720}
          empty="Aún no hay actividad."
          columns={[
            { key: "at", label: "Cuándo", className: "whitespace-nowrap text-xs text-sb-variant tabular-nums" },
            { key: "event", label: "Evento" },
            { key: "path", label: "Pantalla", className: "max-w-[240px] truncate" },
            { key: "portal", label: "Zona", className: "text-xs" },
            { key: "user", label: "Usuario", className: "text-xs" },
          ]}
          rows={rows.map((r) => {
            const label = `${EVENT_LABEL[r.type]}${r.type === "video" && r.meta ? ` · ${JSON.parse(r.meta).action}` : ""}`;
            const chip = (
              <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
                r.type === "login_fail" ? "bg-red-500/10 text-red-600 dark:text-red-400" : r.type === "login_ok" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-sb-container")}>
                {label}
              </span>
            );
            return {
              id: r.id,
              title: <span className="font-mono text-[12.5px]">{r.path ?? PORTAL_LABEL[r.portal ?? ""] ?? "—"}</span>,
              subtitle: `${r.user ?? "Visitante"} · ${ago(r.at)}`,
              aside: chip,
              cells: {
                at: fmtTime(r.at),
                event: chip,
                path: <code className="break-all text-[12px]">{r.path ?? "—"}</code>,
                portal: PORTAL_LABEL[r.portal ?? ""] ?? r.portal ?? "—",
                user: r.user ?? <span className="text-sb-variant">Visitante</span>,
              },
            };
          })}
        />
      </Card>
    </>
  );
}
