"use client";

import { useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { cancelMyBooking } from "@/features/booking/actions";
import { notify } from "@/lib/notify";
import { formatPEN } from "@/lib/money";
import { minToLabel } from "@/lib/time";
import { cn } from "@/lib/cn";
import { ease } from "@/components/motion/reveal";

export type MyBooking = {
  id: string;
  service: string;
  startMin: number;
  endMin: number;
  totalCents: number;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  relative?: string;
};

/** Mis reservas como lista de tareas minimal. */
export function BookingTasks({ title, items, cancellable }: { title: string; items: MyBooking[]; cancellable?: boolean }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold first-letter:uppercase">{title}</h2>
      <ul>
        <AnimatePresence initial={false}>
          {items.map((b, i) => (
            <motion.li key={b.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease, delay: i * 0.04 }}>
              <Task b={b} cancellable={cancellable} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

function Task({ b, cancellable }: { b: MyBooking; cancellable?: boolean }) {
  const [pending, start] = useTransition();
  const done = b.status === "completed";
  const off = b.status === "cancelled" || b.status === "no_show";
  return (
    <div className={cn("flex items-center gap-3 py-3.5", pending && "opacity-50")}>
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", done ? "border-foreground bg-foreground text-background" : off ? "border-foreground/20 text-muted" : "border-foreground")}>
        {done && <Check className="size-3" strokeWidth={3} />}
        {off && <X className="size-3" strokeWidth={3} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate font-medium", (done || off) && "text-muted line-through decoration-foreground/30")}>{b.service}</p>
        <p className="text-xs text-muted tabular-nums">
          {minToLabel(b.startMin)} – {minToLabel(b.endMin)} · {formatPEN(b.totalCents)}
          {b.status === "cancelled" && " · cancelada"}
          {b.status === "no_show" && " · no asististe"}
        </p>
      </div>
      {b.relative && <span className="shrink-0 rounded-full bg-default px-2.5 py-1 text-[11px] font-medium">{b.relative}</span>}
      {cancellable && !done && !off && (
        <button
          disabled={pending}
          onClick={() => { if (confirm("¿Cancelar esta reserva? El horario quedará libre.")) start(async () => { notify(await cancelMyBooking(b.id)); }); }}
          className="shrink-0 rounded-full px-3 py-1.5 text-xs text-muted transition-colors hover:bg-default hover:text-foreground"
        >
          Cancelar
        </button>
      )}
    </div>
  );
}
