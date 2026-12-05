"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { ScrollRow } from "@/components/ui/scroll-row";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Button, Dropdown, Label } from "@heroui/react";
import {
  Banknote, CalendarCheck, Check, CircleDashed, Clock, MessageCircle, MoreHorizontal, Search, Smartphone, StickyNote, Tag, UserCheck, UserX, Wallet, X,
} from "lucide-react";
import { setBookingStatus } from "../actions";
import { chargeOrQueue } from "@/features/offline/offline-actions";
import type { AgendaRow, Phase } from "../agenda";
import { StatGrid } from "@/components/ui/sb";
import { DetailList, DetailSheet } from "@/components/ui/detail-sheet";
import { formatPEN } from "@/lib/money";
import { formatDate, minToLabel } from "@/lib/time";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { ease } from "@/components/motion/reveal";

const PHASE: Record<Phase, { label: string; tone: "solid" | "soft" | "line" | "muted" | "warn" }> = {
  now: { label: "En curso", tone: "solid" },
  next: { label: "Siguiente", tone: "line" },
  upcoming: { label: "Confirmada", tone: "soft" },
  overdue: { label: "Por cobrar", tone: "warn" },
  paid: { label: "Cobrada", tone: "solid" },
  done: { label: "Completada", tone: "soft" },
  no_show: { label: "No asistió", tone: "muted" },
  cancelled: { label: "Cancelada", tone: "muted" },
};

const FILTERS = [
  { id: "all", label: "Todas" },
  { id: "pending", label: "Pendientes", match: (p: Phase) => p === "now" || p === "next" || p === "upcoming" },
  { id: "overdue", label: "Por cobrar", match: (p: Phase) => p === "overdue" || p === "done" },
  { id: "paid", label: "Cobradas", match: (p: Phase) => p === "paid" },
  { id: "lost", label: "No asistió / canceladas", match: (p: Phase) => p === "no_show" || p === "cancelled" },
] as const;

const SPRING = { type: "spring", stiffness: 480, damping: 36 } as const;
const isOpen = (p: Phase) => p === "now" || p === "next" || p === "upcoming" || p === "overdue" || p === "done";
const isLost = (p: Phase) => p === "no_show" || p === "cancelled";

export function AgendaBoard({ rows, today, tomorrow }: { rows: AgendaRow[]; today: string; tomorrow: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter);
    const term = q.trim().toLowerCase();
    return rows.filter((r) =>
      (!f || !("match" in f) || f.match(r.phase)) &&
      (!term || `${r.clientName} ${r.clientPhone ?? ""} ${r.service}`.toLowerCase().includes(term)),
    );
  }, [rows, filter, q]);

  const sum = useMemo(() => {
    const active = rows.filter((r) => !isLost(r.phase));
    const paid = rows.filter((r) => r.phase === "paid");
    return {
      total: active.length,
      paid: paid.length,
      yape: paid.filter((r) => r.paidWith === "yape").reduce((a, r) => a + (r.paidCents ?? 0), 0),
      cash: paid.filter((r) => r.paidWith === "cash").reduce((a, r) => a + (r.paidCents ?? 0), 0),
      due: rows.filter((r) => isOpen(r.phase)).reduce((a, r) => a + r.totalCents, 0),
      dueCount: rows.filter((r) => isOpen(r.phase)).length,
      lost: rows.filter((r) => isLost(r.phase)).length,
      minutes: active.reduce((a, r) => a + (r.endMin - r.startMin), 0),
    };
  }, [rows]);

  const groups = useMemo(() => [...Map.groupBy(shown, (r) => r.date).entries()], [shown]);
  const dayLabel = (d: string) => (d === today ? "Hoy" : d === tomorrow ? "Mañana" : formatDate(d));
  const counts = (id: string) => {
    const f = FILTERS.find((x) => x.id === id);
    return !f || !("match" in f) ? rows.length : rows.filter((r) => f.match(r.phase)).length;
  };

  return (
    <LayoutGroup>
      <StatGrid
        className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
        items={[
          { label: "Citas", value: sum.total, icon: CalendarCheck, hint: `${Math.floor(sum.minutes / 60)} h ${sum.minutes % 60} min de trabajo` },
          { label: "Cobradas", value: `${sum.paid}/${sum.total}`, icon: Check },
          { label: "Cobrado Yape", value: formatPEN(sum.yape), icon: Smartphone },
          { label: "Cobrado efectivo", value: formatPEN(sum.cash), icon: Banknote },
          { label: "Por cobrar", value: formatPEN(sum.due), icon: Wallet, hint: `${sum.dueCount} ${sum.dueCount === 1 ? "cita abierta" : "citas abiertas"}` },
          { label: "No asistió / canc.", value: sum.lost, icon: UserX },
        ]}
      />

      {/* Filtros y búsqueda */}
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <ScrollRow className="-mx-4 py-1 lg:mx-0" innerClassName="px-4 lg:px-0">
          <div role="tablist" aria-label="Estado" className="flex gap-2 lg:gap-1 lg:rounded-full lg:bg-sb-surface lg:p-1 lg:shadow-[var(--sb-shadow-card)]">
            {FILTERS.map((f) => {
              const on = filter === f.id;
              return (
                <button key={f.id} role="tab" aria-selected={on} onClick={() => setFilter(f.id)}
                  className={cn("relative flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors lg:h-9 lg:px-3.5", on ? "text-sb-on-primary" : "bg-sb-surface text-sb-variant shadow-[var(--sb-shadow-card)] hover:text-sb-on lg:bg-transparent lg:shadow-none")}>
                  {on && <motion.span layoutId="agenda-filter" className="absolute inset-0 rounded-full bg-sb-primary" transition={SPRING} />}
                  <span className="relative">{f.label}</span>
                  <span className={cn("relative rounded-full px-1.5 text-[10px] font-semibold tabular-nums", on ? "bg-sb-on-primary/20" : "bg-sb-container")}>{counts(f.id)}</span>
                </button>
              );
            })}
          </div>
        </ScrollRow>
        <label className="sbf-search w-full lg:w-72">
          <Search className="size-4 text-sb-variant" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente, celular o servicio" aria-label="Buscar en la agenda" />
          {q && <button onClick={() => setQ("")} aria-label="Limpiar"><X className="size-4 text-sb-variant" /></button>}
        </label>
      </div>

      {shown.length === 0 && (
        <div className="sb-card mt-4 flex flex-col items-center gap-2 px-6 py-14 text-center">
          <CircleDashed className="size-8 text-sb-variant/50" />
          <p className="font-medium">No hay citas con estos filtros</p>
          <p className="text-sm text-sb-variant">Prueba otro rango de fechas o estado.</p>
        </div>
      )}

      {/* Escritorio: tabla agrupada por día */}
      {shown.length > 0 && (
        <div className="sb-card mt-4 hidden overflow-hidden xl:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className=" text-[10px] uppercase tracking-wider text-sb-variant/70">
                  <th className="py-3 pl-6 pr-3 font-semibold">Hora</th>
                  <th className="px-3 py-3 font-semibold">Cliente</th>
                  <th className="px-3 py-3 font-semibold">Servicio</th>
                  <th className="px-3 py-3 text-right font-semibold">Total</th>
                  <th className="px-3 py-3 font-semibold">Pago</th>
                  <th className="px-3 py-3 font-semibold">Estado</th>
                  <th className="py-3 pl-3 pr-6 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(([date, list]) => {
                  const live = list.filter((r) => !isLost(r.phase));
                  return (
                    <Fragment key={date}>
                      <tr className="bg-sb-low">
                        <td colSpan={7} className="px-6 py-2.5">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[13px] font-semibold first-letter:uppercase">{dayLabel(date)} <span className="font-normal text-sb-variant">· {formatDate(date, { weekday: "short", month: "short" })}</span></span>
                            <span className="text-xs text-sb-variant tabular-nums">
                              {live.length} {live.length === 1 ? "cita" : "citas"} · {formatPEN(live.reduce((a, r) => a + r.totalCents, 0))}
                            </span>
                          </div>
                        </td>
                      </tr>
                      <AnimatePresence initial={false}>
                        {list.map((r, i) => <TableRow key={r.id} r={r} i={i} />)}
                      </AnimatePresence>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Celular: tarjetas */}
      {shown.length > 0 && (
        <div className="mt-4 flex flex-col gap-5 xl:hidden">
          {groups.map(([date, list]) => (
            <section key={date}>
              <h3 className="mb-2 px-1 text-[13px] font-semibold first-letter:uppercase">{dayLabel(date)} <span className="font-normal text-sb-variant">· {(() => { const n = list.filter((r) => !isLost(r.phase)).length; return `${n} ${n === 1 ? "cita" : "citas"}`; })()}</span></h3>
              <div className="grid gap-2.5 md:grid-cols-2">
                {list.map((r) => <MobileCard key={r.id} r={r} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </LayoutGroup>
  );
}

function PhaseChip({ phase }: { phase: Phase }) {
  const p = PHASE[phase];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
      p.tone === "solid" && "bg-sb-primary text-sb-on-primary",
      p.tone === "soft" && "bg-sb-container text-sb-on",
      p.tone === "line" && "ring-1 ring-sb-on/25 text-sb-on",
      p.tone === "warn" && "bg-amber-500/15 text-amber-700 dark:text-amber-400",
      p.tone === "muted" && "bg-sb-container text-sb-variant line-through decoration-sb-variant/40",
    )}>
      {phase === "now" && <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-70" /><span className="relative size-1.5 rounded-full bg-current" /></span>}
      {p.label}
    </span>
  );
}

function PayCell({ r }: { r: AgendaRow }) {
  if (r.paidWith) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
        {r.paidWith === "yape" ? <Smartphone className="size-3.5" /> : <Banknote className="size-3.5" />}
        {r.paidWith === "yape" ? "Yape" : "Efectivo"}
      </span>
    );
  }
  if (isLost(r.phase)) return <span className="text-[13px] text-sb-variant/60">—</span>;
  return <span className="text-[13px] text-sb-variant">Pendiente</span>;
}

function useRowActions(r: AgendaRow) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Parameters<typeof notify>[0]>) => start(async () => { notify(await fn()); });
  return {
    pending,
    charge: (m: "yape" | "cash") => run(() => chargeOrQueue(r.id, m)),
    status: (s: "completed" | "no_show" | "cancelled" | "confirmed") => run(() => setBookingStatus(r.id, s)),
  };
}

function MoreMenu({ r, onStatus }: { r: AgendaRow; onStatus: (s: "completed" | "no_show" | "cancelled" | "confirmed") => void }) {
  return (
    <Dropdown>
      <Button isIconOnly size="sm" variant="ghost" aria-label="Más acciones" className="text-sb-variant"><MoreHorizontal className="size-4" /></Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          onAction={(k) => {
            if (k === "wa" && r.clientPhone) window.open(`https://wa.me/51${r.clientPhone}`, "_blank", "noopener");
            else if (k === "completed" || k === "no_show" || k === "cancelled" || k === "confirmed") onStatus(k);
          }}
        >
          {r.clientPhone ? <Dropdown.Item id="wa" textValue="Escribir por WhatsApp"><MessageCircle className="size-4" /><Label>Escribir por WhatsApp</Label></Dropdown.Item> : null}
          {isOpen(r.phase) && r.phase !== "done" ? <Dropdown.Item id="completed" textValue="Completar sin cobro"><Check className="size-4" /><Label>Completar sin cobro</Label></Dropdown.Item> : null}
          {isLost(r.phase) ? <Dropdown.Item id="confirmed" textValue="Reactivar cita"><UserCheck className="size-4" /><Label>Reactivar cita</Label></Dropdown.Item> : null}
          {!isLost(r.phase) && !r.paidWith ? <Dropdown.Item id="no_show" textValue="No asistió"><UserX className="size-4" /><Label>No asistió</Label></Dropdown.Item> : null}
          {r.phase !== "cancelled" && !r.paidWith ? <Dropdown.Item id="cancelled" textValue="Cancelar reserva" variant="danger"><X className="size-4" /><Label>Cancelar reserva</Label></Dropdown.Item> : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

function ClientCell({ r }: { r: AgendaRow }) {
  return (
    <div className="min-w-0">
      <p className={cn("truncate font-medium", isLost(r.phase) && "text-sb-variant line-through decoration-sb-variant/40")}>{r.clientName}</p>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-sb-variant">
        <span>{r.isMember ? (r.visits > 0 ? `Cliente · ${r.visits} ${r.visits === 1 ? "visita" : "visitas"}` : "Cliente nuevo") : "Invitado"}</span>
        {r.clientPhone && <a href={`https://wa.me/51${r.clientPhone}`} target="_blank" rel="noreferrer" className="tabular-nums underline-offset-2 hover:text-sb-on hover:underline">{r.clientPhone}</a>}
      </p>
      {r.note && <p className="mt-1 flex items-start gap-1 text-xs text-sb-variant"><StickyNote className="mt-px size-3 shrink-0" /><span className="line-clamp-1">{r.note}</span></p>}
    </div>
  );
}

function ChargeButtons({ r, charge, pending, compact }: { r: AgendaRow; charge: (m: "yape" | "cash") => void; pending: boolean; compact?: boolean }) {
  if (r.paidWith || isLost(r.phase)) return null;
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" disabled={pending} onClick={() => charge("yape")} className={cn("flex items-center gap-1.5 rounded-full bg-sb-primary px-3 py-1.5 text-xs font-semibold text-sb-on-primary", compact && "flex-1 justify-center py-2")}>
        <Smartphone className="size-3.5" /> Yape
      </button>
      <button type="button" disabled={pending} onClick={() => charge("cash")} className={cn("flex items-center gap-1.5 rounded-full bg-sb-container px-3 py-1.5 text-xs font-semibold", compact && "flex-1 justify-center py-2")}>
        <Banknote className="size-3.5" /> Efectivo
      </button>
    </div>
  );
}

function TableRow({ r, i }: { r: AgendaRow; i: number }) {
  const { pending, charge, status } = useRowActions(r);
  return (
    <motion.tr
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: pending ? 0.5 : 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease, delay: Math.min(i, 8) * 0.03 }}
      className={cn(" align-middle transition-colors hover:bg-sb-low/70", r.phase === "now" && "bg-sb-primary-soft")}
    >
      <td className="py-3.5 pl-6 pr-3">
        <div className="flex items-center gap-3">
          <span className={cn("h-9 w-1 shrink-0 rounded-full", r.phase === "now" || r.phase === "next" ? "bg-sb-primary" : r.phase === "overdue" ? "bg-amber-500" : "bg-sb-line")} />
          <div>
            <p className="font-semibold tabular-nums">{minToLabel(r.startMin)}</p>
            <p className="flex items-center gap-1 whitespace-nowrap text-xs text-sb-variant tabular-nums"><Clock className="size-3" /> {r.endMin - r.startMin} min · hasta {minToLabel(r.endMin)}</p>
          </div>
        </div>
      </td>
      <td className="max-w-[260px] px-3 py-3.5"><ClientCell r={r} /></td>
      <td className="px-3 py-3.5">
        <p className="font-medium">{r.service}</p>
        {r.promo && <p className="mt-0.5 flex items-center gap-1 text-xs text-sb-variant"><Tag className="size-3" /> {r.promo}</p>}
      </td>
      <td className="px-3 py-3.5 text-right tabular-nums">
        <p className="font-semibold">{formatPEN(r.totalCents)}</p>
        {r.discountCents > 0 && <p className="text-xs text-sb-variant line-through">{formatPEN(r.priceCents)}</p>}
      </td>
      <td className="px-3 py-3.5"><PayCell r={r} /></td>
      <td className="px-3 py-3.5"><PhaseChip phase={r.phase} /></td>
      <td className="py-3.5 pl-3 pr-6">
        <div className="flex items-center justify-end gap-1.5">
          <ChargeButtons r={r} charge={charge} pending={pending} />
          <MoreMenu r={r} onStatus={status} />
        </div>
      </td>
    </motion.tr>
  );
}

function MobileCard({ r }: { r: AgendaRow }) {
  const { pending, charge, status } = useRowActions(r);
  const [open, setOpen] = useState(false);
  // Tocar la tarjeta abre el detalle; los botones de dentro (cobrar, menú, WhatsApp) siguen funcionando solos
  const onCardClick = (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("button, a, [role='menu'], [role='menuitem']")) setOpen(true); };
  const act = (s: "completed" | "no_show" | "cancelled" | "confirmed") => { status(s); setOpen(false); };
  const btn = "flex-1 rounded-full px-3 py-2.5 text-center text-xs font-semibold";
  return (
    <>
      <motion.article layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: pending ? 0.5 : 1, y: 0 }} transition={{ duration: 0.3, ease }}
        onClick={onCardClick} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) setOpen(true); }}
        aria-label={`Ver detalle: ${r.clientName}, ${minToLabel(r.startMin)}`}
        className={cn("sb-card cursor-pointer p-4 transition-transform active:scale-[0.99]", r.phase === "now" && "ring-2 ring-sb-primary")}>
        <div className="flex items-start gap-3">
          <div className="w-[4.75rem] shrink-0">
            <p className="whitespace-nowrap font-semibold tabular-nums">{minToLabel(r.startMin)}</p>
            <p className="text-xs text-sb-variant tabular-nums">{r.endMin - r.startMin} min</p>
          </div>
          <div className="min-w-0 flex-1"><ClientCell r={r} /></div>
          <MoreMenu r={r} onStatus={status} />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-box bg-sb-low px-3.5 py-2.5 text-sm">
          <span className="min-w-0 truncate font-medium">{r.service}</span>
          <span className="shrink-0 font-semibold tabular-nums">{formatPEN(r.totalCents)}</span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <PhaseChip phase={r.phase} />
          {r.paidWith ? <PayCell r={r} /> : <span className="text-[11px] text-sb-variant">Toca para ver detalle</span>}
        </div>
        {!r.paidWith && !isLost(r.phase) && <div className="mt-3"><ChargeButtons r={r} charge={charge} pending={pending} compact /></div>}
      </motion.article>

      <DetailSheet open={open} onOpenChange={setOpen} title={r.clientName} subtitle={`${minToLabel(r.startMin)} – ${minToLabel(r.endMin)} · ${r.service}`}
        footer={
          <div className="flex w-full flex-col gap-2">
            {!r.paidWith && !isLost(r.phase) && <ChargeButtons r={r} charge={(m) => { charge(m); setOpen(false); }} pending={pending} compact />}
            <div className="flex flex-wrap gap-2">
              {r.clientPhone && <a href={`https://wa.me/51${r.clientPhone}`} target="_blank" rel="noreferrer" className={cn(btn, "bg-emerald-600 text-white")}>WhatsApp</a>}
              {isOpen(r.phase) && r.phase !== "done" && !r.paidWith && <button type="button" disabled={pending} onClick={() => act("completed")} className={cn(btn, "bg-sb-low")}>Completar sin cobro</button>}
              {!isLost(r.phase) && !r.paidWith && <button type="button" disabled={pending} onClick={() => act("no_show")} className={cn(btn, "bg-sb-low")}>No asistió</button>}
              {r.phase !== "cancelled" && !r.paidWith && <button type="button" disabled={pending} onClick={() => { if (confirm("¿Cancelar esta reserva?")) act("cancelled"); }} className={cn(btn, "bg-red-500/10 text-red-600 dark:text-red-400")}>Cancelar</button>}
              {isLost(r.phase) && <button type="button" disabled={pending} onClick={() => act("confirmed")} className={cn(btn, "bg-sb-low")}>Reactivar</button>}
            </div>
          </div>
        }>
        <DetailList items={[
          { label: "Estado", value: <PhaseChip phase={r.phase} /> },
          { label: "Hora", value: <span className="tabular-nums">{minToLabel(r.startMin)} – {minToLabel(r.endMin)} ({r.endMin - r.startMin} min)</span> },
          { label: "Fecha", value: <span className="first-letter:uppercase">{formatDate(r.date, { month: "long" })}</span> },
          { label: "Cliente", value: <>{r.clientName}<span className="block text-xs text-sb-variant">{r.isMember ? (r.visits > 0 ? `Cliente · ${r.visits} ${r.visits === 1 ? "visita" : "visitas"}` : "Cliente nuevo") : "Invitado"}</span></> },
          ...(r.clientPhone ? [{ label: "Celular", value: <a href={`tel:+51${r.clientPhone}`} className="tabular-nums underline underline-offset-2">{r.clientPhone}</a> }] : []),
          { label: "Servicio", value: r.service },
          ...(r.promo ? [{ label: "Promoción", value: r.promo }] : []),
          { label: "Total", value: <span className="font-semibold tabular-nums">{formatPEN(r.totalCents)}{r.discountCents > 0 && <span className="ml-1 text-xs font-normal text-sb-variant line-through">{formatPEN(r.priceCents)}</span>}</span> },
          { label: "Pago", value: <PayCell r={r} /> },
          ...(r.note ? [{ label: "Nota", value: r.note }] : []),
        ]} />
      </DetailSheet>
    </>
  );
}
