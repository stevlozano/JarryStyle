"use client";

import { useState, useTransition } from "react";
import { Button, Chip, Input, Label, Switch, TextArea, TextField } from "@heroui/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deletePromotion, savePromotion } from "../actions";
import { FormModal } from "@/components/ui/form-modal";
import { SelectField, type Option } from "@/components/ui/select-field";
import { formatPEN } from "@/lib/money";
import { notify } from "@/lib/notify";

type Promo = { id: string; title: string; description: string | null; kind: "percent" | "fixed"; value: number; categoryId: string | null; serviceId: string | null; startsOn: string | null; endsOn: string | null; active: boolean };
const empty = { id: "", title: "", description: "", kind: "percent" as "percent" | "fixed", value: "10", target: "all", startsOn: "", endsOn: "", active: true };

export function PromoManager({ promos, folders, services }: { promos: Promo[]; folders: Option[]; services: Option[] }) {
  const [pending, start] = useTransition();
  const [f, setF] = useState<{ open: boolean } & typeof empty>({ open: false, ...empty });
  const targets: Option[] = [{ value: "all", label: "Todos los servicios" }, ...folders.map((o) => ({ value: `c:${o.value}`, label: `Carpeta · ${o.label}` })), ...services.map((o) => ({ value: `s:${o.value}`, label: `Servicio · ${o.label}` }))];
  const targetLabel = (p: Promo) => targets.find((t) => t.value === (p.serviceId ? `s:${p.serviceId}` : p.categoryId ? `c:${p.categoryId}` : "all"))?.label;

  const edit = (p?: Promo) =>
    setF(p ? { open: true, id: p.id, title: p.title, description: p.description ?? "", kind: p.kind, value: String(p.kind === "percent" ? p.value : p.value / 100), target: p.serviceId ? `s:${p.serviceId}` : p.categoryId ? `c:${p.categoryId}` : "all", startsOn: p.startsOn ?? "", endsOn: p.endsOn ?? "", active: p.active } : { open: true, ...empty });

  return (
    <>
      <Button className="mb-6 rounded-full" onPress={() => edit()}><Plus className="size-4" /> Nueva promoción</Button>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {promos.length === 0 && <p className="text-sm text-muted">Aún no tienes promociones.</p>}
        {promos.map((p) => (
          <article key={p.id} className="flex flex-col sb-card p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-5xl leading-none">{p.kind === "percent" ? `${p.value}%` : formatPEN(p.value)}</p>
              <Chip size="sm" variant={p.active ? "primary" : "soft"} color={p.active ? "accent" : "default"}>{p.active ? "Activa" : "Pausada"}</Chip>
            </div>
            <h3 className="mt-3 font-semibold">{p.title}</h3>
            <p className="text-sm text-muted">{targetLabel(p)}</p>
            {(p.startsOn || p.endsOn) && <p className="mt-1 text-xs text-muted">{p.startsOn ?? "…"} → {p.endsOn ?? "…"}</p>}
            <div className="mt-4 flex gap-1">
              <Button size="sm" variant="secondary" className="rounded-full" onPress={() => edit(p)}><Pencil className="size-3.5" /> Editar</Button>
              <Button size="sm" variant="ghost" isIconOnly aria-label="Eliminar" onPress={() => { if (confirm("¿Eliminar promoción?")) start(async () => { notify(await deletePromotion(p.id)); }); }}><Trash2 className="size-4" /></Button>
            </div>
          </article>
        ))}
      </div>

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
