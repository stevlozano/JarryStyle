"use client";

import { Calendar, Label } from "@heroui/react";
import { parseDate, type DateValue } from "@internationalized/date";
import { CalendarClock } from "lucide-react";
import { formatPEN } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/cn";
import { CYCLES, addMonths, cycleLabel, cycleName, schedule } from "../status";

const QUICK = [
  { label: "Hoy", months: 0 },
  { label: "En 1 mes", months: 1 },
  { label: "En 2 meses", months: 2 },
  { label: "En 3 meses", months: 3 },
];

const pill = (on: boolean) => cn("rounded-full px-3 py-1.5 text-xs font-medium", on ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low hover:bg-sb-container");

/**
 * Frecuencia de cobro + fecha del primer (o próximo) cobro en un calendario.
 * El calendario marca con un punto todos los cobros que vienen, así se ve el ritmo de un vistazo.
 */
export function BillingFields({ today, cycle, onCycle, due, onDue, priceCents, dueLabel = "Primer cobro" }: {
  today: string;
  cycle: number;
  onCycle: (m: number) => void;
  due: string;
  onDue: (iso: string) => void;
  priceCents: number;
  dueLabel?: string;
}) {
  const upcoming = schedule(due, cycle, 12);
  const marked = new Set(upcoming);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(due);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label>Cobrar cada</Label>
        <div className="flex flex-wrap gap-1.5">
          {CYCLES.map((m) => (
            <button key={m} type="button" className={pill(cycle === m)} onClick={() => onCycle(m)}>
              {m === 1 ? "1 mes" : m === 12 ? "1 año" : `${m} meses`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>{dueLabel}</Label>
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((q) => {
            const iso = addMonths(today, q.months);
            return <button key={q.label} type="button" className={pill(due === iso)} onClick={() => onDue(iso)}>{q.label}</button>;
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        <Calendar
          // Al elegir «En 2 meses» el calendario salta a ese mes
          key={valid ? due.slice(0, 7) : "x"}
          defaultFocusedValue={valid ? parseDate(due) : undefined}
          aria-label={dueLabel}
          className="rounded-2xl bg-sb-low p-2"
          value={valid ? parseDate(due) : null}
          onChange={(d: DateValue) => onDue(d.toString())}
          minValue={parseDate(addMonths(today, -12))}
        >
          <Calendar.Header>
            <Calendar.Heading />
            <Calendar.NavButton slot="previous" />
            <Calendar.NavButton slot="next" />
          </Calendar.Header>
          <Calendar.Grid>
            <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
            <Calendar.GridBody>
              {(date) => (
                <Calendar.Cell date={date}>
                  {({ formattedDate }) => (
                    <>
                      {formattedDate}
                      {marked.has(date.toString()) && <Calendar.CellIndicator />}
                    </>
                  )}
                </Calendar.Cell>
              )}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar>

        <div className="flex flex-col gap-2 rounded-2xl bg-sb-low p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="size-4" /> {cycleName(cycle)} · {formatPEN(priceCents)} {cycleLabel(cycle)}</p>
          <p className="text-[11.5px] text-sb-variant">Próximos cobros (se repiten solos):</p>
          <ol className="flex flex-col gap-1 text-[12.5px]">
            {upcoming.slice(0, 6).map((d, i) => (
              <li key={d} className="flex items-center justify-between gap-2">
                <span className={cn(i === 0 && "font-semibold")}>{formatDate(d, { weekday: "short", month: "short" })}{d.slice(0, 4) !== today.slice(0, 4) && ` ${d.slice(0, 4)}`}</span>
                <span className="tabular-nums text-sb-variant">{formatPEN(priceCents)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
