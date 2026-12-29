"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Button, Input, Label, Modal, TextField, TextArea } from "@heroui/react";
import { Freeze } from "@/components/ui/freeze";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Grid3x3, Lock, ShieldCheck } from "lucide-react";
import { createBooking, getFreeSlots } from "../actions";
import type { PublicBusy, PublicDay } from "../queries";
import { formatPEN } from "@/lib/money";
import { formatDate, minToLabel } from "@/lib/time";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { ease } from "@/components/motion/reveal";
import { CategoryTabs } from "@/components/ui/category-tabs";
import { BookingDock, flyToDock, useWide } from "./booking-dock";

export type FlowService = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  categoryId: string | null;
  image: string;
  discountCents: number;
};
export type FlowCategory = { id: string; name: string; parentId: string | null };

type Props = {
  categories: FlowCategory[];
  services: FlowService[];
  month: { year: number; month: number; days: PublicDay[]; today: string; maxDate: string; nowMin: number };
  hours: { openMin: number; closeMin: number; stepMin: number };
  user: { name: string } | null;
  initialServiceId?: string;
  successHref: string;
};

const WD = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const spring = { type: "spring", stiffness: 500, damping: 38 } as const;

export function BookingFlow({ categories, services, month, hours, user, initialServiceId, successHref }: Props) {
  const router = useRouter();
  const roots = categories.filter((c) => !c.parentId);
  const [rootId, setRootId] = useState("all");
  const [serviceId, setServiceId] = useState<string | undefined>(initialServiceId ?? services[0]?.id);
  const [tab, setTab] = useState<"book" | "detail">("book");
  const [showMonth, setShowMonth] = useState(false);
  const [picked, setDate] = useState<string | undefined>();
  const date = picked && month.days.some((d) => d.date === picked) ? picked : month.days.find((d) => d.open)?.date;
  const key = date && serviceId ? `${date}|${serviceId}` : null;
  const [slotData, setSlotData] = useState<{ key: string; slots: number[] } | null>(null);
  const free = key && slotData?.key === key ? slotData.slots : null;
  const [pick, setPick] = useState<{ key: string; min: number } | null>(null);
  const slot = pick && pick.key === key ? pick.min : undefined;
  const [submitting, startSubmit] = useTransition();
  const [guest, setGuest] = useState({ name: "", phone: "", note: "" });
  const wide = useWide();
  const [openDock, setOpenDock] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const timesRef = useRef<HTMLDivElement>(null);

  // Servicios de una carpeta y todas sus subcarpetas
  const servicesIn = (rootCat: string) => {
    const ids = new Set([rootCat]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of categories) if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
    }
    return services.filter((s) => s.categoryId && ids.has(s.categoryId));
  };
  const visibleServices = rootId === "all" ? services : servicesIn(rootId);

  const service = services.find((s) => s.id === serviceId);
  const day = month.days.find((d) => d.date === date);

  useEffect(() => {
    if (!key || !date || !serviceId) return;
    let alive = true;
    getFreeSlots(date, serviceId).then((s) => alive && setSlotData({ key, slots: s }));
    return () => { alive = false; };
  }, [key, date, serviceId]);

  // Mantiene el día elegido visible en la tira
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`);
    if (el && stripRef.current) stripRef.current.scrollTo({ left: el.offsetLeft - stripRef.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [date, showMonth, wide, openDock]);

  // Todas las horas posibles del día: libres y ocupadas (calendario universal)
  const allTimes = useMemo(() => {
    if (!service || !date) return [];
    const out: number[] = [];
    for (let s = hours.openMin; s + service.durationMin <= hours.closeMin; s += hours.stepMin) {
      if (date === month.today && s <= month.nowMin) continue;
      out.push(s);
    }
    return out;
  }, [service, date, hours, month.today, month.nowMin]);

  // La lista de horas empieza en la elegida o en la primera libre, no en las ya ocupadas
  useEffect(() => {
    const box = timesRef.current, el = box?.querySelector<HTMLElement>("[aria-pressed=true]") ?? box?.querySelector<HTMLElement>("button:not(:disabled)");
    if (box && el) box.scrollLeft += el.getBoundingClientRect().left - box.getBoundingClientRect().left - 20;
  }, [free, wide, openDock, tab, showMonth]);

  const goMonth = (delta: number) => {
    const d = new Date(Date.UTC(month.year, month.month + delta, 1));
    router.push(`?m=${d.toISOString().slice(0, 7)}${serviceId ? `&s=${serviceId}` : ""}`, { scroll: false });
  };
  const ym = `${month.year}-${String(month.month + 1).padStart(2, "0")}`;
  const canPrev = ym > month.today.slice(0, 7);
  const canNext = ym < month.maxDate.slice(0, 7);
  const firstOffset = (new Date(Date.UTC(month.year, month.month, 1)).getUTCDay() + 6) % 7;

  const submit = () =>
    startSubmit(async () => {
      if (!service || !date || slot === undefined) return;
      const r = await createBooking({ serviceId: service.id, date, startMin: slot, guestName: guest.name, guestPhone: guest.phone, note: guest.note });
      if (notify(r)) {
        router.push(successHref);
        router.refresh();
      }
    });

  const discount = user && service ? service.discountCents : 0;
  const ready = !!service && !!date && slot !== undefined;
  // Sin cuenta hace falta el nombre y el celular: si faltan, la barra abre la hoja para completarlos
  const complete = ready && (!!user || (guest.name.trim().length > 1 && guest.phone.length === 9));

  // Las mismas piezas van en la hoja del costado (PC) o dentro de la barra (celular), nunca en las dos a la vez
  const picker = (
    <>
      {/* Segmentado con indicador deslizante */}
      <div className="mt-5 grid grid-cols-2 rounded-full bg-default p-1 text-sm font-medium" role="tablist">
        {([["book", "Reservar"], ["detail", "Detalle"]] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("relative rounded-full py-2 transition-colors", tab === id ? "text-background" : "text-muted")}>
            {tab === id && <motion.span layoutId="seg-pill" className="absolute inset-0 rounded-full bg-foreground" transition={spring} />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "detail" ? (
          <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.25 }} className="mt-5 space-y-4 text-sm">
            <p className="text-muted">{service?.description ?? "Servicio profesional con acabado a detalle."}</p>
            <dl className=" rounded-box bg-default/60 px-4">
              <div className="flex justify-between py-3"><dt className="text-muted">Duración</dt><dd className="font-medium">{service?.durationMin} min</dd></div>
              <div className="flex justify-between py-3"><dt className="text-muted">Precio</dt><dd className="font-medium">{service && formatPEN(service.priceCents)}</dd></div>
              <div className="flex justify-between py-3"><dt className="text-muted">Con tu cuenta</dt><dd className="font-medium">{service && service.discountCents > 0 ? `−${formatPEN(service.discountCents)}` : "Promos y recordatorios"}</dd></div>
            </dl>
            {day && <DayTimeline busy={day.busy} openMin={hours.openMin} closeMin={hours.closeMin} date={day.date} onFindFree={() => setTab("book")} />}
          </motion.div>
        ) : (
          <motion.div key="book" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            {/* Mes */}
            <div className="mt-6 flex items-center justify-between">
              <p className="font-semibold">{MONTHS[month.month]} {month.year}</p>
              <div className="flex items-center gap-1">
                <Button isIconOnly size="sm" variant={showMonth ? "primary" : "ghost"} aria-label="Ver mes completo" aria-pressed={showMonth} onPress={() => setShowMonth((v) => !v)}><Grid3x3 className="size-4" /></Button>
                <Button isIconOnly size="sm" variant="ghost" aria-label="Mes anterior" isDisabled={!canPrev} onPress={() => goMonth(-1)}><ChevronLeft className="size-4" /></Button>
                <Button isIconOnly size="sm" variant="ghost" aria-label="Mes siguiente" isDisabled={!canNext} onPress={() => goMonth(1)}><ChevronRight className="size-4" /></Button>
              </div>
            </div>

            <AnimatePresence initial={false} mode="wait">
              {showMonth ? (
                <motion.div key="month" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden">
                  <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
                    {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((w) => <span key={w}>{w}</span>)}
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-1 p-1">
                    {Array.from({ length: firstOffset }).map((_, i) => <span key={i} />)}
                    {month.days.map((d) => (
                      <DayButton key={d.date} d={d} selected={d.date === date} today={month.today} onPick={(v) => { setDate(v); setShowMonth(false); }} compact />
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div key="strip" ref={stripRef} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="no-scrollbar relative -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 py-2 sm:-mx-6 sm:px-6">
                  {month.days.filter((d) => d.date >= month.today).map((d) => (
                    <DayButton key={d.date} d={d} selected={d.date === date} today={month.today} onPick={setDate} />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Horas: libres y tachadas las ocupadas */}
            <div className="mt-5 flex items-baseline justify-between">
              <p className="font-semibold">Hora</p>
              {free && allTimes.length > 0 && <p className="text-xs text-muted">{free.length} libres · {allTimes.length - free.length} ocupadas</p>}
            </div>
            <div ref={timesRef} className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 py-1 sm:-mx-6 sm:px-6">
              {!service ? (
                <p className="text-sm text-muted">Elige un servicio.</p>
              ) : free === null ? (
                Array.from({ length: 5 }).map((_, i) => <span key={i} className="h-10 w-20 shrink-0 animate-pulse rounded-full bg-default" />)
              ) : allTimes.length === 0 || free.length === 0 ? (
                <p className="text-sm text-muted">No queda espacio este día. Prueba otra fecha.</p>
              ) : (
                allTimes.map((m) => {
                  const ok = free.includes(m);
                  const sel = slot === m;
                  return (
                    <button key={m} disabled={!ok} onClick={() => key && setPick({ key, min: m })} aria-pressed={sel}
                      aria-label={`${minToLabel(m)}${ok ? "" : ", ocupado"}`}
                      className={cn("relative h-10 shrink-0 rounded-full px-4 text-sm font-medium tabular-nums transition-colors",
                        !ok && "cursor-not-allowed text-muted/50 line-through",
                        ok && !sel && "ring-1 ring-border hover:ring-foreground",
                        sel && "text-background")}>
                      {sel && <motion.span layoutId="time-pill" className="absolute inset-0 rounded-full bg-foreground" transition={spring} />}
                      <span className="relative whitespace-nowrap">{minToLabel(m)}</span>
                    </button>
                  );
                })
              )}
            </div>

            {!user && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <TextField value={guest.name} onChange={(v) => setGuest((g) => ({ ...g, name: v }))} isRequired>
                  <Label>Tu nombre</Label>
                  <Input placeholder="Carlos" variant="secondary" />
                </TextField>
                <TextField value={guest.phone} onChange={(v) => setGuest((g) => ({ ...g, phone: v.replace(/\D/g, "").slice(0, 9) }))} isRequired>
                  <Label>Celular</Label>
                  <Input inputMode="tel" placeholder="9XXXXXXXX" variant="secondary" />
                </TextField>
              </div>
            )}
            <TextField className="mt-3" value={guest.note} onChange={(v) => setGuest((g) => ({ ...g, note: v }))}>
              <Label>Nota (opcional)</Label>
              <TextArea rows={1} placeholder="Ej. traigo foto del estilo" variant="secondary" />
            </TextField>

            {/* Resumen */}
            <div className="mt-5 flex items-center gap-3 rounded-box bg-default/70 px-4 py-3 text-sm">
              <CalendarDays className="size-4 shrink-0" />
              <span className="flex-1 truncate first-letter:uppercase">{date ? formatDate(date) : "Elige un día"}</span>
              <AnimatePresence mode="wait">
                <motion.span key={slot ?? "none"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="font-medium tabular-nums">
                  {slot !== undefined && service ? `${minToLabel(slot)} – ${minToLabel(slot + service.durationMin)}` : "—"}
                </motion.span>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
  const reserve = (
    <Button fullWidth size="lg" className="mt-5 h-14 rounded-full text-base" isDisabled={!service || !date || slot === undefined} isPending={submitting} onPress={submit}>
      {submitting ? "Reservando…" : service && slot !== undefined ? `Reservar ahora · ${formatPEN(service.priceCents - discount)}` : "Reservar ahora"}
    </Button>
  );
  const legal = (
    <>
      <p className="mt-3 text-center text-[11px] text-muted">
        Al reservar aceptas los <Link href="/terminos" className="underline underline-offset-2">Términos</Link> y la <Link href="/privacidad" className="underline underline-offset-2">Política de privacidad</Link>.
      </p>
      {!user && (
        <p className="mt-4 flex items-start gap-2 text-xs text-muted">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <span><Link href="/registro" className="font-semibold text-foreground underline underline-offset-2">Crea tu cuenta</Link> para promociones, descuentos y recordatorios automáticos.</span>
        </p>
      )}
    </>
  );

  return (
    <LayoutGroup>
      <div className="grid gap-8 lg:grid-cols-[1fr_420px] lg:items-start">
        {/* ── Elegir servicio ── */}
        <section aria-labelledby="pick-service" className="min-w-0">
          <h2 id="pick-service" className="mb-4 text-lg font-semibold">Elige tu servicio</h2>
          <div className="mb-5">
            <CategoryTabs layoutId="cat-pill" value={rootId} onChange={setRootId}
              tabs={[{ id: "all", name: "Todos", count: services.length }, ...roots.map((c) => ({ id: c.id, name: c.name, count: servicesIn(c.id).length }))]} />
          </div>

          <motion.div layout className="grid grid-cols-2 gap-3 pb-24 sm:grid-cols-3 lg:pb-2">
            <AnimatePresence mode="popLayout">
              {visibleServices.map((s) => {
                const active = s.id === serviceId;
                const d = user ? s.discountCents : 0;
                return (
                  <motion.button
                    layout
                    key={s.id}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.3, ease }}
                    whileTap={{ scale: 0.97 }}
                    onClick={(e) => { if (!active) flyToDock(e.currentTarget.querySelector<HTMLElement>("[data-photo]")); setServiceId(s.id); setTab("book"); }}
                    aria-pressed={active}
                    className={cn("group relative flex min-w-0 flex-col rounded-[1.6rem] bg-surface p-2 text-left ring-1 transition-shadow", active ? "shadow-xl ring-2 ring-foreground" : "ring-border hover:shadow-md")}
                  >
                    <div data-photo className="relative aspect-[4/3] overflow-hidden rounded-[1.2rem] bg-black">
                      <Image src={s.image} alt="" fill sizes="(max-width: 640px) 50vw, 220px" className="object-cover grayscale transition-transform duration-500 group-hover:scale-105" />
                      {d > 0 && <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-black">−{formatPEN(d)}</span>}
                    </div>
                    <p className="mt-2.5 truncate px-1.5 text-sm font-semibold">{s.name}</p>
                    <p className="flex items-center gap-1 px-1.5 text-xs text-muted"><Clock className="size-3" /> {s.durationMin} min</p>
                    <div className="mt-2 flex items-center justify-between px-1.5 pb-1">
                      <span className="font-semibold tabular-nums">{formatPEN(s.priceCents - d)}</span>
                      <span className={cn("grid size-8 place-items-center rounded-full transition-colors", active ? "bg-foreground text-background" : "bg-default text-foreground")}>
                        {active ? <Check className="size-4" /> : <span className="text-lg leading-none">+</span>}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </motion.div>
          {visibleServices.length === 0 && <p className="text-sm text-muted">No hay servicios en esta carpeta.</p>}
        </section>

        {/* ── Hoja de reserva (pantalla 3 de la referencia) ── */}
        <section aria-label="Tu reserva" className="hidden overflow-hidden sb-card lg:sticky lg:top-6 lg:block">
          <div className="relative h-52 bg-black">
            <AnimatePresence initial={false}>
              {service && (
                <motion.div key={service.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease }}>
                  <Image src={service.image} alt={service.name} fill sizes="420px" className="object-cover grayscale" loading="eager" fetchPriority="high" />
                </motion.div>
              )}
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          </div>

          <div className="relative -mt-8 rounded-t-[2rem] bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h3 key={service?.id ?? "none"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="truncate text-xl font-semibold">
                    {service?.name ?? "Elige un servicio"}
                  </motion.h3>
                </AnimatePresence>
                <p className="mt-0.5 text-sm text-muted">{service ? `${service.durationMin} min · ${formatPEN(service.priceCents - discount)}` : "—"}</p>
              </div>
              {discount > 0 && <span className="shrink-0 rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-background">−{formatPEN(discount)}</span>}
            </div>

            {wide && <>{picker}{reserve}{legal}</>}
          </div>
        </section>
      </div>
      {!wide && service && (
        <BookingDock image={service.image} serviceKey={service.id} name={service.name} price={`${service.durationMin} min · ${formatPEN(service.priceCents - discount)}`}
          detail={ready ? `${formatDate(date, { weekday: "short", month: "short" })} · ${minToLabel(slot)}` : `${service.durationMin} min · ${formatPEN(service.priceCents - discount)}`}
          action={submitting ? "Reservando…" : complete ? "Reservar" : ready ? "Completar" : "Elegir hora"} onAction={() => (complete ? submit() : setOpenDock(true))} busy={submitting}
          open={openDock} onOpenChange={setOpenDock} aboveNav={!!user} footer={reserve}>
          {picker}{legal}
        </BookingDock>
      )}
    </LayoutGroup>
  );
}

function DayButton({ d, selected, today, onPick, compact }: { d: PublicDay; selected: boolean; today: string; onPick: (v: string) => void; compact?: boolean }) {
  const wd = WD[new Date(`${d.date}T12:00:00Z`).getUTCDay()];
  const dots = d.occupancy === 0 ? 0 : d.occupancy < 0.34 ? 1 : d.occupancy < 0.67 ? 2 : 3;
  return (
    <button
      data-date={d.date}
      disabled={!d.open}
      onClick={() => onPick(d.date)}
      aria-pressed={selected}
      aria-label={`${formatDate(d.date)}${d.open ? `, ${d.count} reservas` : ", cerrado"}`}
      className={cn(
        "relative flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-box transition-colors",
        compact ? "aspect-square text-sm" : "h-[4.5rem] w-14",
        !d.open && "cursor-not-allowed opacity-30",
        d.open && !selected && "hover:bg-default",
        selected && "text-background",
        !compact && !selected && d.open && "ring-1 ring-border",
      )}
    >
      {selected && (
        <motion.span layoutId={compact ? "day-pill-m" : "day-pill"} className="absolute inset-0 rounded-box bg-foreground ring-2 ring-foreground ring-offset-2 ring-offset-surface" transition={spring} />
      )}
      {!compact && <span className={cn("relative text-[11px]", selected ? "text-background/70" : "text-muted")}>{wd}</span>}
      <span className={cn("relative font-semibold tabular-nums", d.date === today && !selected && "underline underline-offset-4")}>{Number(d.date.slice(8))}</span>
      {d.open && (
        <span className="relative flex h-1 gap-0.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn("size-1 rounded-full", i < dots ? (selected ? "bg-background" : "bg-foreground") : selected ? "bg-background/25" : "bg-foreground/15")} />
          ))}
        </span>
      )}
    </button>
  );
}

/** Línea de tiempo anónima: cada bloque es una reserva; al tocarlo se ve el horario y el servicio, nunca quién reservó. */
export function DayTimeline({ busy, openMin, closeMin, date, onFindFree }: {
  busy: PublicBusy[];
  openMin: number;
  closeMin: number;
  date: string;
  onFindFree?: () => void;
}) {
  const [open, setOpen] = useState<PublicBusy | null>(null);
  const span = closeMin - openMin;
  const pos = (m: number) => `${((m - openMin) / span) * 100}%`;
  const ticks: number[] = [];
  for (let h = Math.ceil(openMin / 60) * 60; h <= closeMin; h += 60) ticks.push(h);

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-sm font-semibold">Ocupación del día</p>
        <p className="text-xs text-muted">{busy.length ? `${busy.length} ${busy.length === 1 ? "reserva" : "reservas"} · toca para ver` : "Sin reservas"}</p>
      </div>

      <div className="rounded-box bg-sb-low px-4 pb-3 pt-4">
        <div className="relative h-12 rounded-box bg-sb-surface shadow-[inset_0_0_0_1px_var(--sb-outline-variant)]">
          {/* Marcas de cada hora */}
          {ticks.map((h) => (
            <span key={h} className="absolute inset-y-2 w-px bg-sb-line" style={{ left: pos(h) }} aria-hidden />
          ))}
          {busy.map((b, i) => {
            const w = ((b.end - b.start) / span) * 100;
            return (
              <motion.button
                key={i}
                type="button"
                onClick={() => setOpen(b)}
                aria-label={`Reservado de ${minToLabel(b.start)} a ${minToLabel(b.end)}, ${b.service}`}
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.5, ease, delay: i * 0.05 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.94 }}
                style={{ originX: 0, left: pos(b.start), width: `max(${w}%, 18px)` }}
                className="absolute inset-y-1.5 flex items-center justify-center overflow-hidden rounded-[10px] bg-sb-primary px-1 text-[10px] font-semibold text-sb-on-primary shadow-[inset_0_1px_0.5px_rgb(255_255_255/0.35),0_6px_14px_-8px_rgb(0_0_0/0.6)]"
              >
                {w > 9 && <span className="truncate tabular-nums">{minToLabel(b.start).replace(" ", "")}</span>}
              </motion.button>
            );
          })}
        </div>
        <div className="relative mt-2 h-4 text-[10px] text-muted">
          {ticks.filter((_, i) => i % 2 === 0).map((h) => (
            <span key={h} className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums first:translate-x-0" style={{ left: pos(h) }}>
              {minToLabel(h).replace(":00", "")}
            </span>
          ))}
        </div>
      </div>

      {busy.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Horas reservadas">
          {busy.map((b, i) => (
            <li key={i}>
              <button type="button" onClick={() => setOpen(b)} className="flex items-center gap-2 rounded-full bg-sb-low px-3.5 py-2 text-xs font-medium tabular-nums hover:bg-sb-container">
                <span className="size-1.5 rounded-full bg-sb-primary" /> {minToLabel(b.start)} – {minToLabel(b.end)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal.Backdrop isOpen={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <Modal.Container placement="center">
          <Modal.Dialog className="sm:max-w-sm">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Icon className="bg-sb-primary text-sb-on-primary"><Lock className="size-5" /></Modal.Icon>
              <Modal.Heading>Horario reservado</Modal.Heading>
            </Modal.Header>
            <Freeze when={!open}>
            {open && (
              <Modal.Body>
                <dl className=" rounded-box bg-sb-low px-4">
                  <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Servicio</dt><dd className="text-right font-medium">{open.service}</dd></div>
                  <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Fecha</dt><dd className="text-right font-medium first-letter:uppercase">{formatDate(date)}</dd></div>
                  <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Hora</dt><dd className="text-right font-medium tabular-nums">{minToLabel(open.start)} – {minToLabel(open.end)}</dd></div>
                  <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Duración</dt><dd className="text-right font-medium">{open.end - open.start} min</dd></div>
                </dl>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" /> Por privacidad no mostramos quién reservó. Puedes reservar en cualquier hora libre del día.
                </p>
              </Modal.Body>
            )}
            </Freeze>
            <Modal.Footer>
              <Button variant="secondary" slot="close">Entendido</Button>
              {onFindFree && <Button onPress={() => { setOpen(null); onFindFree(); }}>Ver horas libres</Button>}
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
