"use client";

import { motion } from "motion/react";
import { ScrollRow } from "@/components/ui/scroll-row";
import { LayoutGrid, Scissors, Sparkles, SprayCan, Tag, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type CategoryTab = { id: string; name: string; count?: number };

/** Ícono por nombre de carpeta (cortes, barba, spa…). */
function iconFor(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n === "todos") return LayoutGrid;
  if (n.includes("corte") || n.includes("fade") || n.includes("degrad")) return Scissors;
  if (n.includes("barba")) return SprayCan;
  if (n.includes("spa") || n.includes("facial")) return Sparkles;
  return Tag;
}

const SPRING = { type: "spring", stiffness: 480, damping: 36 } as const;

/**
 * Selector de categorías: grupo segmentado sobre una tarjeta suave; la opción activa es una píldora
 * que se desliza (layoutId) y cada opción muestra su ícono y cuántos servicios tiene.
 */
export function CategoryTabs({ tabs, value, onChange, layoutId, label = "Categorías" }: {
  tabs: CategoryTab[];
  value: string;
  onChange: (id: string) => void;
  layoutId: string;
  label?: string;
}) {
  return (
    <ScrollRow className="-mx-4 py-1 lg:mx-0" innerClassName="px-4 lg:px-0">
      <div role="tablist" aria-label={label} className="flex gap-2 lg:inline-flex lg:gap-1 lg:rounded-full lg:bg-sb-surface lg:p-1.5 lg:shadow-[var(--sb-shadow-card)] lg:ring-1 lg:ring-sb-line/60">
        {tabs.map((t) => {
          const on = t.id === value;
          const Icon = iconFor(t.name);
          return (
            <motion.button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.id)}
              whileTap={{ scale: 0.95 }}
              className={cn(
                "group relative flex h-10 shrink-0 items-center gap-2 rounded-full pl-3 pr-3.5 text-sm font-medium hover:pl-[15px] hover:pr-[17px]",
                on ? "text-sb-on-primary" : "bg-sb-surface text-sb-variant shadow-[var(--sb-shadow-card)] hover:bg-sb-container hover:text-sb-on lg:bg-transparent lg:shadow-none",
              )}
            >
              {on && <motion.span layoutId={layoutId} className="absolute inset-0 rounded-full bg-sb-primary shadow-[0_6px_18px_-8px_rgb(0_0_0/0.55)]" transition={SPRING} />}
              <Icon className={cn("relative size-4 transition-transform duration-300", on ? "scale-110" : "group-hover:-rotate-6")} strokeWidth={on ? 2.3 : 1.8} />
              <span className="relative">{t.name}</span>
              {t.count !== undefined && (
                <span className={cn("relative grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums transition-colors",
                  on ? "bg-sb-on-primary/20 text-sb-on-primary" : "bg-sb-container text-sb-variant group-hover:bg-sb-high")}>
                  {t.count}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </ScrollRow>
  );
}
