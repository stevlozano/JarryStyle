"use client";

import { useEffect, useState, useTransition } from "react";
import { Button, Input, Label, Modal, Switch, TextArea, TextField } from "@heroui/react";
import { CalendarRange, ChevronDown, ChevronRight, Pause, Pencil, Play, Plus, Sparkles, Tag, Trash2 } from "lucide-react";
import { deletePromotion, savePromotion, togglePromotion } from "../actions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/time";
import { FormModal } from "@/components/ui/form-modal";
import { SelectField, type Option } from "@/components/ui/select-field";
import { formatPEN } from "@/lib/money";
import { notify } from "@/lib/notify";

type Promo = { id: string; title: string; description: string | null; kind: "percent" | "fixed"; value: number; categoryId: string | null; serviceId: string | null; startsOn: string | null; endsOn: string | null; active: boolean };
const empty = { id: "", title: "", description: "", kind: "percent" as "percent" | "fixed", value: "10", target: "all", startsOn: "", endsOn: "", active: true };

type Status = "live" | "scheduled" | "paused" | "expired";
const STATUS: Record<Status, { label: string; dot: string }> = {
  live: { label: "Activa", dot: "bg-emerald-500" },
  scheduled: { label: "Programada", dot: "bg-sky-500" },
  paused: { label: "Pausada", dot: "bg-sb-variant/50" },
  expired: { label: "Vencida", dot: "bg-red-500" },
};
const statusOf = (p: Promo, today: string): Status =>
  !p.active ? "paused" : p.endsOn && p.endsOn < today ? "expired" : p.startsOn && p.startsOn > today ? "scheduled" : "live";
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const shortDate = (d: string) => formatDate(d, { weekday: undefined, month: "short" });
const valueLabel = (p: Promo) => (p.kind === "percent" ? `${p.value}%` : formatPEN(p.value));

export function PromoManager({ promos, folders, services, today }: { promos: Promo[]; folders: Option[]; services: Option[]; today: string }) {
  const [pending, start] = useTransition();
  const [f, setF] = useState<{ open: boolean } & typeof empty>({ open: false, ...empty });
  // El ticket abierto; al cerrar se conserva `detail` para que se vea mientras vuelve a su cupón
  const [detail, setDetail] = useState<Promo | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  // Grupos abiertos (acordeón): por defecto «Activas ahora»; se recuerda en este equipo
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(["live"]));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee una vez lo recordado en el navegador
    try { const v = localStorage.getItem("js-promo-open"); if (v) setOpenGroups(new Set(JSON.parse(v))); } catch { /* sin almacenamiento */ }
  }, []);
  const toggleGroup = (k: string) => setOpenGroups((prev) => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k); else next.add(k);
    try { localStorage.setItem("js-promo-open", JSON.stringify([...next])); } catch { /* sin almacenamiento */ }
    return next;
  });
  const targets: Option[] = [{ value: "all", label: "Todos los servicios" }, ...folders.map((o) => ({ value: `c:${o.value}`, label: `Carpeta · ${o.label}` })), ...services.map((o) => ({ value: `s:${o.value}`, label: `Servicio · ${o.label}` }))];
  const targetLabel = (p: Promo) => targets.find((t) => t.value === (p.serviceId ? `s:${p.serviceId}` : p.categoryId ? `c:${p.categoryId}` : "all"))?.label;

  const edit = (p?: Promo) =>
    setF(p ? { open: true, id: p.id, title: p.title, description: p.description ?? "", kind: p.kind, value: String(p.kind === "percent" ? p.value : p.value / 100), target: p.serviceId ? `s:${p.serviceId}` : p.categoryId ? `c:${p.categoryId}` : "all", startsOn: p.startsOn ?? "", endsOn: p.endsOn ?? "", active: p.active } : { open: true, ...empty });

  return (
    <>
      <Button className="mb-6 rounded-full" onPress={() => edit()}><Plus className="size-4" /> Nueva promoción</Button>

      {promos.length === 0 ? (
        <div className="sb-card flex flex-col items-center gap-2 p-8 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-sb-low"><Sparkles className="size-5" /></span>
          <p className="font-semibold">Aún no tienes promociones</p>
          <p className="max-w-xs text-sm text-sb-variant">Crea un descuento en % o en soles para una carpeta, un servicio o todo el catálogo. Se aplica solo al reservar.</p>
        </div>
      ) : (
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {([
            ["live", "Activas ahora", "Se aplican hoy al reservar"],
            ["scheduled", "Programadas", "Empiezan más adelante"],
            ["off", "Pausadas y vencidas", "No se aplican"],
          ] as const).map(([key, title, hint]) => {
            const list = promos.filter((p) => { const st = statusOf(p, today); return key === "off" ? st === "paused" || st === "expired" : st === key; });
            if (list.length === 0) return null;
            const isOpen = openGroups.has(key);
            return (
              <section key={key}>
                <button type="button" onClick={() => toggleGroup(key)} aria-expanded={isOpen} style={{ borderRadius: 56 }}
                  className="sb-card flex w-full items-center gap-3 py-3 pl-3 pr-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.99]">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", key === "live" ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low")}>
                    {key === "live" ? <Sparkles className="size-[18px]" /> : key === "scheduled" ? <CalendarRange className="size-[18px]" /> : <Pause className="size-[18px]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-tight">{title} <span className="ml-1 rounded-full bg-sb-low px-2 py-0.5 text-xs font-semibold tabular-nums">{list.length}</span></span>
                    <span className="mt-0.5 block truncate text-xs text-sb-variant">{hint}</span>
                  </span>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sb-low"><ChevronDown className={cn("size-4 text-sb-variant transition-transform duration-300", isOpen && "rotate-180")} /></span>
                </button>
                <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out", isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                  <div className="min-h-0 overflow-hidden">
                    <ul className="grid gap-2.5 pl-3 pt-2.5 sm:pl-5" inert={!isOpen}>
                      {list.map((p) => <CouponRow key={p.id} p={p} status={statusOf(p, today)} target={targetLabel(p)} onOpen={() => { setDetail(p); setDetailOpen(true); }} />)}
                    </ul>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {detail && <CouponSheet open={detailOpen} p={detail} status={statusOf(detail, today)} today={today} target={targetLabel(detail)} pending={pending}
        onClose={() => setDetailOpen(false)}
        onToggle={() => { const p = detail; start(async () => { if (notify(await togglePromotion(p.id, !p.active))) setDetail({ ...p, active: !p.active }); }); }}
        onEdit={() => { const p = detail; setDetailOpen(false); edit(p); }}
        onDelete={() => { const p = detail; if (confirm(`¿Eliminar «${p.title}»?`)) start(async () => { if (notify(await deletePromotion(p.id))) setDetailOpen(false); }); }} />}

      <FormModal
        open={f.open}
        onOpenChange={(open) => setF((x) => ({ ...x, open }))}
        title={f.id ? "Editar promoción" : "Nueva promoción"}
        pending={pending}
        onSubmit={() => start(async () => {
          const { target, id, title, description, kind, value, startsOn, endsOn, active } = f;
          const rest = { title, description, kind, value, startsOn, endsOn, active };
          const r = await savePromotion({ ...rest, id: id || undefined, categoryId: target.startsWith("c:") ? target.slice(2) : null, serviceId: target.startsWith("s:") ? target.slice(2) : null });
          if (notify(r)) setF((x) => ({ ...x, open: false }));
        })}
      >
        <TextField value={f.title} onChange={(title) => setF((x) => ({ ...x, title }))} isRequired>
          <Label>Título</Label>
          <Input placeholder="Ej. 20% en Spa los martes" />
        </TextField>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Tipo" value={f.kind} onChange={(kind) => setF((x) => ({ ...x, kind: kind as "percent" | "fixed" }))} options={[{ value: "percent", label: "Porcentaje %" }, { value: "fixed", label: "Monto fijo S/" }]} />
          <TextField value={f.value} onChange={(v) => setF((x) => ({ ...x, value: v.replace(/[^\d.]/g, "") }))} isRequired>
            <Label>{f.kind === "percent" ? "Descuento (%)" : "Descuento (S/)"}</Label>
            <Input inputMode="decimal" />
          </TextField>
        </div>
        <SelectField label="Aplica a" value={f.target} onChange={(target) => setF((x) => ({ ...x, target }))} options={targets} />
        <div className="grid grid-cols-2 gap-3">
          <TextField value={f.startsOn} onChange={(startsOn) => setF((x) => ({ ...x, startsOn }))} type="date">
            <Label>Desde</Label>
            <Input />
          </TextField>
          <TextField value={f.endsOn} onChange={(endsOn) => setF((x) => ({ ...x, endsOn }))} type="date">
            <Label>Hasta</Label>
            <Input />
          </TextField>
        </div>
        <TextField value={f.description} onChange={(description) => setF((x) => ({ ...x, description }))}>
          <Label>Descripción</Label>
          <TextArea rows={2} />
        </TextField>
        <Switch isSelected={f.active} onChange={(active) => setF((x) => ({ ...x, active }))}>
          <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>Activa</Label></Switch.Content>
        </Switch>
      </FormModal>
    </>
  );
}

/** Cupón en lista: talón circular con el descuento, corte punteado y estado en vivo. */
function CouponRow({ p, status, target, onOpen }: { p: Promo; status: Status; target?: string; onOpen: () => void }) {
  const st = STATUS[status];
  return (
    <li>
      <button type="button" onClick={onOpen} style={{ borderRadius: 56 }}
        className={cn("sb-card flex w-full items-center gap-3 py-2.5 pl-2.5 pr-3 text-left outline-none transition-transform focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.98]", status !== "live" && "opacity-80")}>
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-full text-center font-bold leading-none tracking-tight",
          status === "live" ? "bg-gradient-to-br from-neutral-900 to-neutral-600 text-white shadow-[0_8px_20px_-10px_rgb(0_0_0/0.7)] dark:from-white dark:to-neutral-300 dark:text-black" : "bg-sb-low text-sb-on")}>
          <span className={p.kind === "percent" ? "text-lg" : "text-[12px]"}>{valueLabel(p)}</span>
        </span>
        {/* Corte del cupón */}
        <span aria-hidden className="h-10 border-l-2 border-dashed border-sb-line" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-tight">{p.title}</span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-sb-variant">
            <span className="relative flex size-2 shrink-0">
              {status === "live" && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />}
              <span className={cn("relative size-2 rounded-full", st.dot)} />
            </span>
            <span className="truncate">{st.label} · {target ?? "Todo el catálogo"}</span>
          </span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sb-low"><ChevronRight className="size-4 text-sb-variant" /></span>
      </button>
    </li>
  );
}

/** Detalle con forma de ticket: descuento grande, muescas laterales, línea perforada y vigencia. */
function CouponSheet({ open, p, status, today, target, pending, onClose, onToggle, onEdit, onDelete }: {
  open: boolean; p: Promo; status: Status; today: string; target?: string; pending: boolean;
  onClose: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const st = STATUS[status];
  const total = p.startsOn && p.endsOn ? Math.max(1, daysBetween(p.startsOn, p.endsOn)) : null;
  const left = p.endsOn ? daysBetween(today, p.endsOn) : null;
  const pct = total && p.startsOn ? Math.min(100, Math.max(0, (daysBetween(p.startsOn, today) / total) * 100)) : null;
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={(v) => !v && onClose()}>
      <Modal.Container placement="center" className="p-4">
        <Modal.Dialog className="w-[calc(100vw-2rem)] max-w-md rounded-[36px] p-0 shadow-2xl">
          <Modal.CloseTrigger className="z-10 bg-white/15 text-white hover:bg-white/25" />
          {/* Parte superior del ticket */}
          <div className="relative overflow-hidden rounded-t-[36px] bg-gradient-to-br from-neutral-950 via-neutral-800 to-neutral-600 px-6 pb-7 pt-7 text-white dark:from-neutral-700 dark:via-neutral-800 dark:to-neutral-900">
            <span aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10" />
            <span aria-hidden className="absolute -bottom-16 right-16 size-32 rounded-full bg-white/5" />
            <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
              <span className="relative flex size-2">
                {status === "live" && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" />}
                <span className={cn("relative size-2 rounded-full", st.dot)} />
              </span>
              {st.label}
            </span>
            <p className="relative mt-4 font-display text-6xl leading-none tracking-tight">{valueLabel(p)}<span className="ml-2 align-middle font-sans text-base font-medium opacity-70">de descuento</span></p>
            <Modal.Heading className="relative mt-3 text-xl font-semibold leading-tight text-white">{p.title}</Modal.Heading>
            <p className="relative mt-1 flex items-center gap-1.5 text-sm opacity-75"><Tag className="size-3.5" /> {target ?? "Todo el catálogo"}</p>
          </div>
          {/* Perforación con muescas a los lados */}
          <div aria-hidden className="relative h-0">
            <span className="absolute -left-3 -top-3 size-6 rounded-full bg-[color-mix(in_oklab,var(--page-bg)_60%,black)]" />
            <span className="absolute -right-3 -top-3 size-6 rounded-full bg-[color-mix(in_oklab,var(--page-bg)_60%,black)]" />
            <span className="absolute inset-x-6 top-0 border-t-2 border-dashed border-sb-line" />
          </div>
          <div className="flex flex-col gap-4 px-6 pb-6 pt-5">
            {p.description && <p className="text-sm text-sb-variant">{p.description}</p>}
            <div className="rounded-box bg-sb-low p-4">
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sb-variant"><CalendarRange className="size-3.5" /> Vigencia</p>
              <p className="mt-1 text-sm font-semibold">
                {p.startsOn || p.endsOn ? <>{p.startsOn ? shortDate(p.startsOn) : "Desde ya"} → {p.endsOn ? shortDate(p.endsOn) : "sin fecha de fin"}</> : "Siempre (sin fechas)"}
              </p>
              {pct !== null && (
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sb-surface">
                  <div className="h-full rounded-full bg-sb-primary" style={{ width: `${pct}%` }} />
                </div>
              )}
              {left !== null && status !== "paused" && (
                <p className="mt-2 text-xs text-sb-variant">
                  {left < 0 ? `Venció hace ${-left} ${-left === 1 ? "día" : "días"}` : left === 0 ? "Último día hoy" : `Quedan ${left} ${left === 1 ? "día" : "días"}`}
                </p>
              )}
            </div>
            <Button variant={p.active ? "secondary" : "primary"} className="w-full rounded-full" isPending={pending} onPress={onToggle}>
              {p.active ? <><Pause className="size-4" /> Pausar promoción</> : <><Play className="size-4" /> Activar promoción</>}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" className="rounded-full" onPress={onEdit}><Pencil className="size-4" /> Editar</Button>
              <Button variant="danger-soft" className="rounded-full" isPending={pending} onPress={onDelete}><Trash2 className="size-4" /> Eliminar</Button>
            </div>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
