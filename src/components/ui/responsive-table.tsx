"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { DetailList, DetailSheet } from "./detail-sheet";

export type Column = { key: string; label: string; className?: string; headClassName?: string };
export type TableRowData = {
  id: string;
  /** Celdas por columna (pueden ser JSX hecho en el servidor) */
  cells: Record<string, React.ReactNode>;
  /** Tarjeta en celular: título, línea secundaria y algo a la derecha (estado, monto…) */
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  aside?: React.ReactNode;
  /** Acciones extra al pie del detalle (enlaces, botones) */
  actions?: React.ReactNode;
};

/**
 * Tabla que se adapta: en PC es tabla; en el celular son tarjetas táctiles y al tocar una se abre
 * el detalle completo en un modal que nace de la tarjeta. Nada se sale de la pantalla ni hay scroll lateral.
 */
export function ResponsiveTable({ columns, rows, empty = "Sin datos.", breakpoint = "md", minWidth }: {
  columns: Column[];
  rows: TableRowData[];
  empty?: string;
  breakpoint?: "md" | "lg";
  minWidth?: number;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = rows.find((r) => r.id === openId) ?? null;
  const showTable = breakpoint === "lg" ? "hidden lg:block" : "hidden md:block";
  const showCards = breakpoint === "lg" ? "lg:hidden" : "md:hidden";

  if (rows.length === 0) return <p className="sb-card p-6 text-center text-sm text-sb-variant">{empty}</p>;

  return (
    <>
      {/* PC: tabla dentro de una tarjeta */}
      <div className={cn(showTable, "sb-card overflow-x-auto")}>
        <table className="w-full text-left text-sm" style={minWidth ? { minWidth } : undefined}>
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-sb-variant/70">
              {columns.map((c, i) => (
                <th key={c.key} className={cn("px-3 py-3 font-semibold", i === 0 && "pl-6", i === columns.length - 1 && "pr-6", c.headClassName)}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-sb-low/70">
                {columns.map((c, i) => (
                  <td key={c.key} className={cn("px-3 py-2.5", i === 0 && "pl-6", i === columns.length - 1 && "pr-6", c.className)}>{r.cells[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular: cada fila es su propia tarjeta en forma de píldora (bordes de 56 px) */}
      <ul className={cn(showCards, "flex flex-col gap-2.5")}>
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => setOpenId(r.id)} style={{ borderRadius: 56 }}
              className="sb-card flex w-full items-center gap-3 py-3.5 pl-6 pr-4 text-left outline-none transition-transform focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.98]">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{r.title}</div>
                {r.subtitle && <div className="mt-0.5 truncate text-xs text-sb-variant">{r.subtitle}</div>}
              </div>
              {r.aside && <div className="shrink-0 text-right text-xs">{r.aside}</div>}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sb-low"><ChevronRight className="size-4 text-sb-variant" /></span>
            </button>
          </li>
        ))}
      </ul>

      <DetailSheet open={!!open} onOpenChange={(v) => !v && setOpenId(null)} title={open?.title} subtitle={open?.subtitle} footer={open?.actions}>
        {open && <DetailList items={columns.map((c) => ({ label: c.label, value: open.cells[c.key] ?? "—" }))} />}
      </DetailSheet>
    </>
  );
}
