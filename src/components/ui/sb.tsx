import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Tarjeta suave: sin borde, muy redondeada y con sombra casi invisible. */
export const Card = ({ className, ...p }: React.ComponentProps<"div">) => <div className={cn("sb-card", className)} {...p} />;

export type Stat = { label: string; value: React.ReactNode; icon: LucideIcon; hint?: string };

/** Métricas unidas por líneas de 1px dentro de un bloque redondeado (StatGrid de System-Trackin). */
export function StatGrid({ items, className }: { items: Stat[]; className?: string }) {
  return (
    <div className={cn("grid gap-3", className)}>
      {items.map((m, i) => {
        const Icon = m.icon;
        return (
          <div key={m.label} className="sb-stat sb-card group flex flex-col gap-3 p-5" style={{ animationDelay: `${100 + i * 40}ms` }}>
            <Icon className="size-4 text-sb-variant/50 transition-colors group-hover:text-sb-on" />
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-sb-variant/60">{m.label}</p>
              <div className="mt-0.5 text-xl font-bold tracking-tight tabular-nums">{m.value}</div>
              {m.hint && <p className="mt-0.5 text-[11px] text-sb-variant/70">{m.hint}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Encabezado de tarjeta con línea fina abajo. */
export function CardHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}
