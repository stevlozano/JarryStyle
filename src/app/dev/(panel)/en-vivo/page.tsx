import { Wifi } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/sb";
import { AutoRefresh } from "@/features/dev/components/auto-refresh";
import { getOnlineNow } from "@/features/dev/queries";
import { ago } from "@/features/dev/format";

export default async function DevLive() {
  const rows = await getOnlineNow();
  return (
    <>
      <PageHeader title="En vivo" description="Visitas activas en los últimos 5 minutos y la pantalla en la que están." action={<AutoRefresh seconds={10} />} />
      <Card className="p-3">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center text-sm text-sb-variant"><Wifi className="size-6 opacity-40" /> Nadie conectado en este momento.</div>
        ) : (
          <ul className="flex flex-col gap-1">
            {rows.map((r) => (
              <li key={r.sid ?? ""} className="flex items-center gap-3 rounded-box px-3 py-3 hover:bg-sb-low">
                <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" /><span className="relative size-2 rounded-full bg-emerald-500" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.user ?? "Visitante anónimo"} <span className="text-xs font-normal text-sb-variant">{r.role ? `· ${r.role}` : ""}</span></p>
                  <code className="truncate text-[12px] text-sb-variant">{r.path}</code>
                </div>
                <span className="text-[11px] text-sb-variant">{ago(Number(r.last))}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
