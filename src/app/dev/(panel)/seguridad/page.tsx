import { ShieldAlert, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHead, StatGrid } from "@/components/ui/sb";
import { getSecurity } from "@/features/dev/queries";
import { PORTAL_LABEL, fmtTime } from "@/features/dev/format";

const REASON: Record<string, string> = { no_user: "Correo que no existe", bad_password: "Contraseña incorrecta", wrong_door: "Entrada equivocada (ej. cliente en /adminbarber)" };

export default async function DevSecurity() {
  const s = await getSecurity();
  const lastHour = s.lastHour;
  const agg = new Map<string, number>();
  for (const r of s.byReason) {
    const reason = (JSON.parse(r.meta ?? "{}") as { reason?: string }).reason ?? "otro";
    agg.set(reason, (agg.get(reason) ?? 0) + Number(r.n));
  }
  return (
    <>
      <PageHeader title="Seguridad" description="Intentos de ingreso en las tres entradas: /ingresar (clientes), /adminbarber y /dev. 5 fallos seguidos bloquean 15 minutos." />
      <StatGrid
        className="grid-cols-2 md:grid-cols-4"
        items={[
          { label: "Fallidos última hora", value: lastHour, icon: lastHour > 10 ? ShieldAlert : ShieldCheck, hint: lastHour > 10 ? "Ráfaga: posible ataque" : "Normal" },
          { label: "Fallidos (últimos 60)", value: s.fails.length, icon: ShieldAlert },
          { label: "Ingresos correctos", value: s.oks.length, icon: ShieldCheck, hint: "Últimos 30" },
          { label: "Causa principal · 7 días", value: <span className="block truncate text-base">{[...agg.entries()].sort((a, b) => b[1] - a[1])[0] ? REASON[[...agg.entries()].sort((a, b) => b[1] - a[1])[0][0]] ?? "—" : "—"}</span>, icon: ShieldAlert },
        ]}
      />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHead title="Intentos fallidos" />
          <ul className="flex flex-col gap-0.5 p-3">
            {s.fails.length === 0 && <li className="p-4 text-sm text-sb-variant">Sin intentos fallidos.</li>}
            {s.fails.map((f, i) => {
              const m = JSON.parse(f.meta ?? "{}") as { reason?: string; domain?: string };
              return (
                <li key={i} className="flex items-center gap-3 rounded-box px-3 py-2.5 hover:bg-sb-low">
                  <span className="size-2 shrink-0 rounded-full bg-red-500" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{REASON[m.reason ?? ""] ?? "Fallido"}</p>
                    <p className="text-xs text-sb-variant">Entrada {PORTAL_LABEL[f.portal ?? ""] ?? f.portal}{m.domain ? ` · correo @${m.domain}` : ""}</p>
                  </div>
                  <span className="whitespace-nowrap text-[11px] text-sb-variant">{fmtTime(f.at)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card className="overflow-hidden">
          <CardHead title="Ingresos correctos" />
          <ul className="flex flex-col gap-0.5 p-3">
            {s.oks.length === 0 && <li className="p-4 text-sm text-sb-variant">Sin ingresos registrados aún.</li>}
            {s.oks.map((o, i) => (
              <li key={i} className="flex items-center gap-3 rounded-box px-3 py-2.5 hover:bg-sb-low">
                <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
                <p className="min-w-0 flex-1 truncate text-sm">{o.user ?? "—"} <span className="text-xs text-sb-variant">· {PORTAL_LABEL[o.portal ?? ""] ?? o.portal}</span></p>
                <span className="whitespace-nowrap text-[11px] text-sb-variant">{fmtTime(o.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
