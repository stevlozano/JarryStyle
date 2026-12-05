"use client";

import { useState, useTransition } from "react";
import { Button, Input, Label, Modal, Switch, TextArea, TextField } from "@heroui/react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pencil, Plus, Sparkles, Trash2, Users, X } from "lucide-react";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { deleteCatalogPlan, moveCatalogPlan, saveCatalogPlan, seedCatalog } from "../catalog-actions";
import type { CatalogItem } from "../queries";
import { CYCLES } from "../status";
import { PlanCard } from "./plan-card";

const empty = { id: "", billing: "subscription" as "subscription" | "one_time", name: "", tagline: "", description: "", price: "", cycleMonths: 1, trialDays: "0", setup: "0", features: [] as string[], highlight: false, active: true };
type Form = typeof empty;
const pill = (on: boolean) => cn("rounded-full px-3 py-1.5 text-xs font-medium", on ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low hover:bg-sb-container");
const cents = (v: string) => Math.round((Number(v) || 0) * 100);

/** «Mis planes»: crear y editar los planes que vendes, con vista previa en vivo. */
export function CatalogManager({ plans }: { plans: CatalogItem[] }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Form>(empty);
  const [feature, setFeature] = useState("");

  const edit = (p?: CatalogItem) => {
    setF(p ? { id: p.id, billing: p.billing, name: p.name, tagline: p.tagline ?? "", description: p.description ?? "", price: String(p.priceCents / 100), cycleMonths: p.cycleMonths,
      trialDays: String(p.trialDays), setup: String(p.setupCents / 100), features: p.features, highlight: p.highlight, active: p.active } : empty);
    setFeature("");
    setOpen(true);
  };
  const addFeature = () => {
    const v = feature.trim();
    if (!v) return;
    setF((x) => ({ ...x, features: [...x.features, v] }));
    setFeature("");
  };
  const moveFeature = (i: number, d: -1 | 1) => setF((x) => {
    const a = [...x.features];
    const j = i + d;
    if (j < 0 || j >= a.length) return x;
    [a[i], a[j]] = [a[j], a[i]];
    return { ...x, features: a };
  });
  const save = () => start(async () => {
    const features = feature.trim() ? [...f.features, feature.trim()] : f.features;
    if (notify(await saveCatalogPlan({ ...f, id: f.id || undefined, features }))) setOpen(false);
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button className="rounded-full" onPress={() => edit()}><Plus className="size-4" /> Nuevo plan</Button>
        {plans.length === 0 && (
          <Button variant="secondary" className="rounded-full" isPending={pending} onPress={() => start(async () => { notify(await seedCatalog()); })}>
            <Sparkles className="size-4" /> Empezar con 3 de ejemplo
          </Button>
        )}
      </div>

      {plans.length === 0 ? (
        <div className="sb-card p-8 text-center text-sm text-sb-variant">
          Aún no tienes planes. Crea el primero con su precio, cada cuánto se cobra, días de prueba y todo lo que incluye.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((p, i) => (
            <PlanCard key={p.id} p={p} footer={
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-auto inline-flex items-center gap-1 text-[11.5px] text-sb-variant"><Users className="size-3.5" /> {p.inUse} {p.inUse === 1 ? "admin" : "admins"}</span>
                <Button size="sm" variant="ghost" isIconOnly aria-label="Mover antes" isDisabled={i === 0} onPress={() => start(async () => { await moveCatalogPlan(p.id, -1); })}><ArrowLeft className="size-4" /></Button>
                <Button size="sm" variant="ghost" isIconOnly aria-label="Mover después" isDisabled={i === plans.length - 1} onPress={() => start(async () => { await moveCatalogPlan(p.id, 1); })}><ArrowRight className="size-4" /></Button>
                <Button size="sm" variant="secondary" className="rounded-full" onPress={() => edit(p)}><Pencil className="size-3.5" /> Editar</Button>
                <Button size="sm" variant="danger-soft" isIconOnly aria-label="Eliminar"
                  onPress={() => { if (confirm(p.inUse ? `${p.name} lo usan ${p.inUse} admin(s). Se ocultará para nuevas ventas. ¿Continuar?` : `¿Eliminar el plan ${p.name}?`)) start(async () => { notify(await deleteCatalogPlan(p.id)); }); }}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            } />
          ))}
        </div>
      )}

      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container placement="center">
          <Modal.Dialog className="sm:max-w-4xl">
            <Modal.CloseTrigger />
            <Modal.Header><Modal.Heading>{f.id ? "Editar plan" : "Nuevo plan"}</Modal.Heading></Modal.Header>
            <form onSubmit={(e) => { e.preventDefault(); save(); }}>
              <Modal.Body className="grid max-h-[70dvh] gap-5 overflow-y-auto md:grid-cols-[1fr_300px]">
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <TextField value={f.name} onChange={(name) => setF((x) => ({ ...x, name }))} isRequired><Label>Nombre</Label><Input placeholder="Ej. Pro" /></TextField>
                    <TextField value={f.tagline} onChange={(tagline) => setF((x) => ({ ...x, tagline }))}><Label>Frase corta</Label><Input placeholder="Ej. El más elegido" /></TextField>
                  </div>

                  {/* Tipo de venta: suscripción (se cobra cada N meses) o compra del sistema en un solo pago */}
                  <div className="flex flex-col gap-1.5">
                    <Label>Tipo de venta</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {([["subscription", "Suscripción", "Se cobra cada mes (o cada N meses)"], ["one_time", "Pago único", "Compra el sistema una vez · sin código fuente"]] as const).map(([v, t, d]) => (
                        <button key={v} type="button" onClick={() => setF((x) => ({ ...x, billing: v }))}
                          className={cn("rounded-box px-3 py-2.5 text-left", f.billing === v ? "bg-sb-primary text-sb-on-primary" : "bg-sb-low hover:bg-sb-container")}>
                          <span className="block text-sm font-semibold">{t}</span>
                          <span className={cn("block text-[11px]", f.billing === v ? "opacity-80" : "text-sb-variant")}>{d}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {f.billing === "subscription" && <div className="flex flex-col gap-1.5">
                    <Label>Cobrar cada</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {CYCLES.map((m) => (
                        <button key={m} type="button" className={pill(f.cycleMonths === m)} onClick={() => setF((x) => ({ ...x, cycleMonths: m }))}>
                          {m === 1 ? "1 mes" : m === 12 ? "1 año" : `${m} meses`}
                        </button>
                      ))}
                    </div>
                  </div>}

                  <div className="grid grid-cols-3 gap-3">
                    <TextField value={f.price} onChange={(v) => setF((x) => ({ ...x, price: v.replace(/[^\d.]/g, "") }))} isRequired><Label>{f.billing === "one_time" ? "Precio del sistema S/" : "Precio S/ por cobro"}</Label><Input inputMode="decimal" placeholder={f.billing === "one_time" ? "1500" : "79"} /></TextField>
                    <TextField value={f.trialDays} onChange={(v) => setF((x) => ({ ...x, trialDays: v.replace(/\D/g, "").slice(0, 3) }))}><Label>{f.billing === "one_time" ? "Días para pagar" : "Días gratis"}</Label><Input inputMode="numeric" /></TextField>
                    <TextField value={f.setup} onChange={(v) => setF((x) => ({ ...x, setup: v.replace(/[^\d.]/g, "") }))}><Label>Instalación S/</Label><Input inputMode="decimal" /></TextField>
                  </div>

                  <TextField value={f.description} onChange={(description) => setF((x) => ({ ...x, description }))}>
                    <Label>Descripción</Label><TextArea rows={2} placeholder="Para quién es y qué problema resuelve" />
                  </TextField>

                  <div className="flex flex-col gap-1.5">
                    <Label>Qué incluye</Label>
                    <ul className="flex flex-col gap-1">
                      {f.features.map((x, i) => (
                        <li key={`${x}-${i}`} className="flex items-center gap-1 rounded-box bg-sb-low py-1 pl-3 pr-1 text-sm">
                          <span className="min-w-0 flex-1 truncate">{x}</span>
                          <button type="button" aria-label="Subir" className="rounded-lg p-1.5 hover:bg-sb-container disabled:opacity-30" disabled={i === 0} onClick={() => moveFeature(i, -1)}><ArrowUp className="size-3.5" /></button>
                          <button type="button" aria-label="Bajar" className="rounded-lg p-1.5 hover:bg-sb-container disabled:opacity-30" disabled={i === f.features.length - 1} onClick={() => moveFeature(i, 1)}><ArrowDown className="size-3.5" /></button>
                          <button type="button" aria-label="Quitar" className="rounded-lg p-1.5 hover:bg-sb-container" onClick={() => setF((s) => ({ ...s, features: s.features.filter((_, k) => k !== i) }))}><X className="size-3.5" /></button>
                        </li>
                      ))}
                    </ul>
                    <div className="flex gap-2">
                      <TextField value={feature} onChange={setFeature} aria-label="Nuevo beneficio" className="flex-1">
                        <Input placeholder={f.billing === "one_time" ? "Ej. 3 meses de soporte incluidos" : "Ej. Recordatorios por WhatsApp"} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFeature(); } }} />
                      </TextField>
                      <Button variant="secondary" onPress={addFeature}><Plus className="size-4" /> Agregar</Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-5">
                    <Switch isSelected={f.highlight} onChange={(highlight) => setF((x) => ({ ...x, highlight }))}>
                      <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>Recomendado</Label></Switch.Content>
                    </Switch>
                    <Switch isSelected={f.active} onChange={(active) => setF((x) => ({ ...x, active }))}>
                      <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>Disponible para nuevos admins</Label></Switch.Content>
                    </Switch>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sb-variant/70">Vista previa</p>
                  <PlanCard p={{ ...f, priceCents: cents(f.price), trialDays: Number(f.trialDays) || 0, setupCents: cents(f.setup), features: feature.trim() ? [...f.features, feature.trim()] : f.features }} />
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" slot="close">Cancelar</Button>
                <Button type="submit" isPending={pending}>{f.id ? "Guardar cambios" : "Crear plan"}</Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
