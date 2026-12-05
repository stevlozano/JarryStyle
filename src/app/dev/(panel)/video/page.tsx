import { MousePointerClick, Play, Repeat, Target, TrendingDown, Trophy } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHead, StatGrid } from "@/components/ui/sb";
import { AutoRefresh } from "@/features/dev/components/auto-refresh";
import { getVideoStats } from "@/features/dev/queries";

const sec = (pct: number, dur: number | null) => (dur ? `${Math.round((pct / 100) * dur)}s` : `${pct}%`);

/** Enganche del video de la portada: retención por cada 5 %, abandonos y puntos que la gente repite. */
export default async function DevVideo() {
  const v = await getVideoStats(30);
  const base = Math.max(1, v.starts);
  const ret = v.curve.map((c) => ({ ...c, rate: Math.min(100, Math.round((c.viewers / base) * 100)) }));
  const avgWatched = v.starts ? Math.round(ret.slice(1).reduce((a, c) => a + c.rate * 5, 0) / 100) : 0;
  // Mayor caída entre dos puntos seguidos y el tramo que mejor retiene
  let drop = { from: 0, to: 5, lost: 0 };
  let hold = { from: 0, to: 5, kept: -1 };
  for (let i = 1; i < ret.length; i++) {
    const lost = ret[i - 1].rate - ret[i].rate;
    if (lost > drop.lost) drop = { from: ret[i - 1].pct, to: ret[i].pct, lost };
    if (ret[i - 1].rate > 0 && 100 - lost > hold.kept && i > 1) hold = { from: ret[i - 1].pct, to: ret[i].pct, kept: 100 - lost };
  }
  const W = 640, H = 220, P = 28;
  const x = (pct: number) => P + (pct / 100) * (W - P * 2);
  const y = (rate: number) => H - P - (rate / 100) * (H - P * 2);
  const line = ret.map((c, i) => `${i ? "L" : "M"}${x(c.pct).toFixed(1)},${y(c.rate).toFixed(1)}`).join(" ");
  const area = `${line} L${x(100)},${H - P} L${x(0)},${H - P} Z`;

  return (
    <>
      <PageHeader title="Video · enganche" description="Cómo ven el video de la portada (últimos 30 días): dónde se quedan, dónde abandonan y qué partes repiten." action={<AutoRefresh seconds={30} />} />
      <StatGrid
        className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
        items={[
          { label: "Reproducciones", value: v.starts, icon: Play },
          { label: "Lo vieron completo", value: `${v.starts ? Math.round((v.completions / v.starts) * 100) : 0}%`, icon: Trophy, hint: `${v.completions} veces` },
          { label: "Promedio visto", value: `${avgWatched}%`, icon: Target },
          { label: "Mayor abandono", value: v.starts ? `${sec(drop.from, v.duration)}–${sec(drop.to, v.duration)}` : "—", icon: TrendingDown, hint: v.starts ? `se va el ${drop.lost}%` : undefined },
          { label: "Más repetido", value: v.rewinds[0] ? `${v.rewinds[0].sec}s` : "—", icon: Repeat, hint: v.rewinds[0] ? `${v.rewinds[0].n} veces` : undefined },
          { label: "Clic en «Reservar»", value: v.ctaClicks, icon: MousePointerClick },
        ]}
      />

      <Card className="mt-4 overflow-hidden">
        <CardHead title="Curva de retención"><span className="text-[11px] text-sb-variant">% de reproducciones que siguen viendo en cada punto</span></CardHead>
        <div className="p-4">
          {v.starts === 0 ? (
            <p className="py-12 text-center text-sm text-sb-variant">Aún no hay reproducciones. Cuando la gente vea el video en la portada, aquí verás dónde se engancha.</p>
          ) : (
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Curva de retención del video">
              {[0, 25, 50, 75, 100].map((r) => (
                <g key={r}>
                  <line x1={P} x2={W - P} y1={y(r)} y2={y(r)} stroke="currentColor" strokeOpacity={0.08} />
                  <text x={4} y={y(r) + 3} fontSize={9} fill="currentColor" opacity={0.5}>{r}%</text>
                </g>
              ))}
              <rect x={x(drop.from)} y={P} width={x(drop.to) - x(drop.from)} height={H - P * 2} fill="#ef4444" opacity={0.08} />
              <path d={area} fill="currentColor" opacity={0.08} />
              <path d={line} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" />
              {ret.map((c) => <circle key={c.pct} cx={x(c.pct)} cy={y(c.rate)} r={2.5} fill="currentColor"><title>{`${sec(c.pct, v.duration)}: ${c.rate}%`}</title></circle>)}
              {[0, 25, 50, 75, 100].map((p) => <text key={p} x={x(p)} y={H - 8} fontSize={9} textAnchor="middle" fill="currentColor" opacity={0.5}>{sec(p, v.duration)}</text>)}
            </svg>
          )}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-sm font-semibold">Lectura del enganche</h3>
          <ul className="mt-3 flex flex-col gap-3 text-sm text-sb-variant">
            <li>• <b className="text-sb-on">Gancho inicial:</b> {ret[1] ? `${ret[1].rate}% sigue después de ${sec(5, v.duration)}.` : "—"} Si baja de 70%, cambia los primeros 2 segundos (más movimiento o el precio).</li>
            <li>• <b className="text-sb-on">Mejor tramo:</b> {v.starts ? `${sec(hold.from, v.duration)}–${sec(hold.to, v.duration)} casi no pierde gente;` : "—"} ahí está lo que más engancha.</li>
            <li>• <b className="text-sb-on">Abandono:</b> {v.starts ? `entre ${sec(drop.from, v.duration)} y ${sec(drop.to, v.duration)} se va el ${drop.lost}%;` : "—"} acorta o reemplaza esa parte.</li>
            <li>• <b className="text-sb-on">Repeticiones:</b> {v.rewinds.length ? `los segundos ${v.rewinds.map((r) => r.sec).join(", ")} se vuelven a ver: es lo que más interesa.` : "aún nadie retrocede el video."}</li>
          </ul>
        </Card>
        <Card className="overflow-hidden">
          <CardHead title="Segundos que más se repiten" />
          <ul className="flex flex-col gap-1 p-3">
            {v.rewinds.length === 0 && <li className="p-4 text-sm text-sb-variant">Sin repeticiones aún.</li>}
            {v.rewinds.map((r) => (
              <li key={r.sec} className="relative overflow-hidden rounded-box px-4 py-3">
                <span className="absolute inset-y-0 left-0 rounded-box bg-sb-low" style={{ width: `${(r.n / v.rewinds[0].n) * 100}%` }} />
                <span className="relative flex justify-between text-sm"><span>Segundo {r.sec}</span><span className="font-semibold tabular-nums">{r.n}×</span></span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
