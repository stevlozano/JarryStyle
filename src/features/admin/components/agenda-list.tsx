"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Dropdown, Label } from "@heroui/react";
import { Banknote, Check, MoreHorizontal, Phone, Smartphone, UserX, X } from "lucide-react";
import { setBookingStatus } from "../actions";
import { chargeOrQueue } from "@/features/offline/offline-actions";
import { notify } from "@/lib/notify";
import { formatPEN } from "@/lib/money";
import { minToLabel } from "@/lib/time";
import { cn } from "@/lib/cn";
import { ease } from "@/components/motion/reveal";

export type AgendaItem = {
  id: string;
  startMin: number;
  endMin: number;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  service: string;
  clientName: string;
  clientPhone: string | null;
  isMember: boolean;
  totalCents: number;
  paidWith: "yape" | "cash" | null;
};

/** Agenda minimal tipo lista de tareas: marca el círculo para cobrar y completar. */
export function AgendaList({ items, title, showProgress = true }: { items: AgendaItem[]; title?: string; showProgress?: boolean }) {
  const active = items.filter((i) => i.status !== "cancelled");
  const done = active.filter((i) => i.status === "completed" || i.status === "no_show").length;
  return (
    <div>
      {(title || showProgress) && (
        <div className="mb-3 flex items-end justify-between gap-4">
          {title && <h2 className="text-sm font-semibold first-letter:uppercase">{title}</h2>}
          {showProgress && active.length > 0 && (
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="tabular-nums">{done}/{active.length} hechas</span>
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-default">
                <motion.span className="block h-full rounded-full bg-foreground" initial={{ width: 0 }} animate={{ width: `${(done / active.length) * 100}%` }} transition={{ duration: 0.6, ease }} />
              </span>
            </div>
          )}
        </div>
      )}
      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {items.map((it, i) => (
            <motion.li key={it.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease, delay: i * 0.03 }}>
              <Row it={it} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function Row({ it }: { it: AgendaItem }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const done = it.status === "completed" || it.status === "no_show";
  const off = it.status === "cancelled";
  const run = (fn: () => Promise<Parameters<typeof notify>[0]>) => start(async () => { if (notify(await fn())) setOpen(false); });

  return (
    <div className={cn("group py-3", off && "opacity-40")}>
      <div className="flex items-center gap-3">
        <motion.button
          whileTap={{ scale: 0.85 }}
          disabled={done || off || pending}
          onClick={() => setOpen((v) => !v)}
          aria-label={done ? "Completada" : "Cobrar y completar"}
          aria-expanded={open}
          className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors", done ? "border-foreground bg-foreground text-background" : "border-foreground/30 hover:border-foreground", pending && "animate-pulse")}
        >
          <AnimatePresence>
            {done && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 25 }}>
                {it.status === "no_show" ? <X className="size-3.5" strokeWidth={3} /> : <Check className="size-3.5" strokeWidth={3} />}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <span className="w-[4.5rem] shrink-0 text-sm font-semibold tabular-nums">{minToLabel(it.startMin)}</span>

        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-medium transition-colors", (done || off) && "text-muted line-through decoration-foreground/40")}>
            {it.clientName} {!it.isMember && <span className="text-xs font-normal text-muted">· invitado</span>}
          </p>
          <p className="truncate text-xs text-muted">{it.service} · {formatPEN(it.totalCents)}{it.paidWith ? ` · ${it.paidWith === "yape" ? "Yape" : "Efectivo"}` : ""}{it.status === "no_show" ? " · no asistió" : ""}</p>
        </div>

        {it.clientPhone && (
          <a href={`https://wa.me/51${it.clientPhone}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${it.clientName}`} className="hidden size-8 place-items-center rounded-full text-muted hover:bg-default hover:text-foreground sm:grid">
            <Phone className="size-4" />
          </a>
        )}
        {!off && (
          <Dropdown>
            <Button isIconOnly size="sm" variant="ghost" aria-label="Más acciones" className="text-muted"><MoreHorizontal className="size-4" /></Button>
            <Dropdown.Popover>
              <Dropdown.Menu onAction={(k) => run(() => setBookingStatus(it.id, k === "cancel" ? "cancelled" : (k as "no_show" | "completed")))}>
                {!done ? <Dropdown.Item id="completed" textValue="Completar sin cobro"><Check className="size-4" /><Label>Completar sin cobro</Label></Dropdown.Item> : null}
                <Dropdown.Item id="no_show" textValue="No asistió"><UserX className="size-4" /><Label>No asistió</Label></Dropdown.Item>
                <Dropdown.Item id="cancel" textValue="Cancelar" variant="danger"><X className="size-4" /><Label>Cancelar reserva</Label></Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && !done && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease }} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 pl-10 pt-3">
              <span className="text-xs text-muted">Cobrar {formatPEN(it.totalCents)} con</span>
              <button disabled={pending} onClick={() => run(() => chargeOrQueue(it.id, "yape"))} className="flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-background"><Smartphone className="size-3.5" /> Yape</button>
              <button disabled={pending} onClick={() => run(() => chargeOrQueue(it.id, "cash"))} className="flex items-center gap-1.5 rounded-full bg-default px-4 py-2 text-xs font-semibold"><Banknote className="size-3.5" /> Efectivo</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
