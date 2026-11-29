import { Check, Gift, Wrench } from "lucide-react";
import { formatPEN } from "@/lib/money";
import { cn } from "@/lib/cn";
import { cycleLabel, cycleName, type Billing } from "../status";

export type PlanCardData = {
  billing?: Billing;
  name: string; tagline?: string | null; description?: string | null; priceCents: number; cycleMonths: number;
  trialDays: number; setupCents: number; features: string[]; highlight: boolean; active?: boolean;
};

/** Tarjeta de un plan tal como se le muestra al barbero (sirve también de vista previa en el editor). */
export function PlanCard({ p, footer, className }: { p: PlanCardData; footer?: React.ReactNode; className?: string }) {
  const oneTime = p.billing === "one_time";
  const monthly = !oneTime && p.cycleMonths > 1 ? Math.round(p.priceCents / p.cycleMonths) : null;
  return (
    <article className={cn("sb-card relative flex flex-col gap-4 p-5", p.highlight && "ring-2 ring-sb-primary", p.active === false && "opacity-60", className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold tracking-tight">{p.name || "Nombre del plan"}</h3>
          {p.tagline && <p className="text-xs text-sb-variant">{p.tagline}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {p.highlight && <span className="rounded-full bg-sb-primary px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-sb-on-primary">Recomendado</span>}
          {p.active === false && <span className="rounded-full bg-sb-low px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-sb-variant">Oculto</span>}
        </div>
      </div>

      <div>
        <p className="flex items-baseline gap-1.5">
          <span className="text-3xl font-bold tracking-tight tabular-nums">{formatPEN(p.priceCents)}</span>
          <span className="text-sm text-sb-variant">{oneTime ? "pago único" : cycleLabel(p.cycleMonths)}</span>
        </p>
        <p className="mt-0.5 text-[11.5px] text-sb-variant">
          {oneTime ? "Compra del sistema · sin mensualidades · sin código fuente" : <>{cycleName(p.cycleMonths)}{monthly !== null && ` · equivale a ${formatPEN(monthly)} al mes`}</>}
        </p>
      </div>

      {(p.trialDays > 0 || p.setupCents > 0) && (
        <div className="flex flex-wrap gap-1.5 text-[11.5px]">
          {p.trialDays > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300"><Gift className="size-3" /> {p.trialDays} {oneTime ? "días para pagar" : "días gratis"}</span>}
          {p.setupCents > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-sb-low px-2.5 py-1 font-medium"><Wrench className="size-3" /> Instalación {formatPEN(p.setupCents)}</span>}
        </div>
      )}

      {p.description && <p className="text-[12.5px] leading-relaxed text-sb-variant">{p.description}</p>}

      {p.features.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm">
          {p.features.map((f, i) => (
            <li key={`${f}-${i}`} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" /><span>{f}</span></li>
          ))}
        </ul>
      )}

      {footer && <div className="mt-auto pt-1">{footer}</div>}
    </article>
  );
}
