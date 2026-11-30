"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Button, Chip, Input, Label, Switch, TextArea, TextField } from "@heroui/react";
import { ChevronDown, ChevronRight, Clock, Folder, FolderOpen, FolderPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteCategory, deleteService, saveCategory, saveService } from "../actions";
import { FormModal } from "@/components/ui/form-modal";
import { DetailList, DetailSheet } from "@/components/ui/detail-sheet";
import { SelectField } from "@/components/ui/select-field";
import { formatPEN } from "@/lib/money";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";

type Cat = { id: string; name: string; parentId: string | null };
type Svc = { id: string; name: string; description: string | null; categoryId: string | null; durationMin: number; priceCents: number; active: boolean; imageUrl: string | null };

const emptySvc = { id: "", name: "", description: "", categoryId: "none", durationMin: "30", price: "20", imageUrl: "", active: true };

export function CatalogManager({ categories, services }: { categories: Cat[]; services: Svc[] }) {
  const [pending, start] = useTransition();
  const [catForm, setCatForm] = useState<{ open: boolean; id?: string; name: string; parentId: string }>({ open: false, name: "", parentId: "none" });
  const [svcForm, setSvcForm] = useState<{ open: boolean } & typeof emptySvc>({ open: false, ...emptySvc });
  // Carpetas abiertas (acordeón): se recuerdan en este equipo
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<Svc | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee una vez lo recordado en el navegador
    try { setOpenIds(new Set(JSON.parse(localStorage.getItem("js-catalog-open") ?? "[]"))); } catch { /* sin almacenamiento */ }
  }, []);
  const toggle = (id: string) => setOpenIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    try { localStorage.setItem("js-catalog-open", JSON.stringify([...next])); } catch { /* sin almacenamiento */ }
    return next;
  });

  const pathOf = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    return (id: string) => {
      const parts: string[] = [];
      let cur = byId.get(id);
      while (cur) { parts.unshift(cur.name); cur = cur.parentId ? byId.get(cur.parentId) : undefined; }
      return parts.join(" / ");
    };
  }, [categories]);

  const folderOptions = [{ value: "none", label: "Sin carpeta (raíz)" }, ...categories.map((c) => ({ value: c.id, label: pathOf(c.id) })).sort((a, b) => a.label.localeCompare(b.label))];

  const openSvc = (s?: Svc, categoryId?: string) =>
    setSvcForm(
      s
        ? { open: true, id: s.id, name: s.name, description: s.description ?? "", categoryId: s.categoryId ?? "none", durationMin: String(s.durationMin), price: String(s.priceCents / 100), imageUrl: s.imageUrl ?? "", active: s.active }
        : { open: true, ...emptySvc, categoryId: categoryId ?? "none" },
    );

  const countIn = (id: string): number => services.filter((x) => x.categoryId === id).length + categories.filter((c) => c.parentId === id).reduce((a, c) => a + countIn(c.id), 0);

  const renderFolder = (cat: Cat, depth: number): React.ReactNode => {
    const children = categories.filter((c) => c.parentId === cat.id);
    const svcs = services.filter((s) => s.categoryId === cat.id);
    const isOpen = openIds.has(cat.id);
    const total = countIn(cat.id);
    return (
      <div key={cat.id} className={cn(depth > 0 && "mt-2.5")}>
        {/* Cabecera de la carpeta: tocar abre/cierra (acordeón) */}
        <button type="button" onClick={() => toggle(cat.id)} aria-expanded={isOpen} style={{ borderRadius: 56 }}
          className={cn("flex w-full items-center gap-3 py-3 pl-3 pr-4 text-left outline-none transition-transform focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.99]",
            depth === 0 ? "sb-card" : "bg-sb-low")}>
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-full transition-colors", isOpen ? "bg-sb-primary text-sb-on-primary" : depth === 0 ? "bg-sb-container" : "bg-sb-surface")}>
            {isOpen ? <FolderOpen className="size-[18px]" /> : <Folder className="size-[18px]" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold leading-tight">{cat.name}</span>
            <span className="mt-0.5 block truncate text-xs text-sb-variant">
              {total} {total === 1 ? "servicio" : "servicios"}{children.length > 0 && ` · ${children.length} ${children.length === 1 ? "subcarpeta" : "subcarpetas"}`}
            </span>
          </span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sb-low">
            <ChevronDown className={cn("size-4 text-sb-variant transition-transform duration-300", isOpen && "rotate-180")} />
          </span>
        </button>

        {/* Contenido: se despliega con animación suave (grid 0fr → 1fr) */}
        <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out", isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} aria-hidden={!isOpen}>
          <div className="min-h-0 overflow-hidden">
            <div className={cn("pt-2.5", depth === 0 ? "pl-3 sm:pl-5" : "pl-3")} inert={!isOpen}>
              <div className="flex flex-wrap items-center gap-1.5 pb-2">
                <Button size="sm" className="rounded-full" onPress={() => openSvc(undefined, cat.id)}><Plus className="size-4" /> Servicio</Button>
                <Button size="sm" variant="secondary" className="rounded-full" onPress={() => setCatForm({ open: true, name: "", parentId: cat.id })}><FolderPlus className="size-4" /> Subcarpeta</Button>
                <Button size="sm" variant="ghost" isIconOnly aria-label="Renombrar carpeta" onPress={() => setCatForm({ open: true, id: cat.id, name: cat.name, parentId: cat.parentId ?? "none" })}><Pencil className="size-4" /></Button>
                <Button size="sm" variant="danger-soft" isIconOnly aria-label="Eliminar carpeta"
                  onPress={() => { if (confirm(`¿Eliminar la carpeta "${cat.name}" y sus subcarpetas? Los servicios quedarán sin carpeta.`)) start(async () => { notify(await deleteCategory(cat.id)); }); }}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
              {svcs.length > 0 && <ul className="grid gap-2">{svcs.map((s) => <ServiceRow key={s.id} s={s} onOpen={() => setDetail(s)} />)}</ul>}
              {svcs.length === 0 && children.length === 0 && <p className="rounded-[28px] border border-dashed border-sb-line px-5 py-4 text-sm text-sb-variant">Carpeta vacía. Agrega un servicio o una subcarpeta.</p>}
              {children.map((c) => renderFolder(c, depth + 1))}
              <div className="h-1" />
            </div>
          </div>
        </div>
      </div>
    );
  };

  const roots = categories.filter((c) => !c.parentId);
  const loose = services.filter((s) => !s.categoryId);

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        <Button className="rounded-full" onPress={() => setCatForm({ open: true, name: "", parentId: "none" })}><FolderPlus className="size-4" /> Nueva carpeta</Button>
        <Button variant="secondary" className="rounded-full" onPress={() => openSvc()}><Plus className="size-4" /> Nuevo servicio</Button>
      </div>
      <div className="grid items-start gap-3 xl:grid-cols-2">
        {roots.map((c) => renderFolder(c, 0))}
        {loose.length > 0 && (
          <div>
            <button type="button" onClick={() => toggle("__loose")} aria-expanded={openIds.has("__loose")} style={{ borderRadius: 56 }}
              className="flex w-full items-center gap-3 border border-dashed border-sb-line py-3 pl-3 pr-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-sb-primary">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sb-low"><Folder className="size-[18px] text-sb-variant" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-sb-variant">Sin carpeta</span>
                <span className="block text-xs text-sb-variant">{loose.length} {loose.length === 1 ? "servicio" : "servicios"}</span>
              </span>
              <span className="grid size-8 place-items-center rounded-full bg-sb-low"><ChevronDown className={cn("size-4 text-sb-variant transition-transform duration-300", openIds.has("__loose") && "rotate-180")} /></span>
            </button>
            <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out", openIds.has("__loose") ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
              <div className="min-h-0 overflow-hidden">
                <ul className="grid gap-2 pl-3 pt-2.5 sm:pl-5" inert={!openIds.has("__loose")}>{loose.map((s) => <ServiceRow key={s.id} s={s} onOpen={() => setDetail(s)} />)}</ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detalle del servicio (modal flotante, igual que Clientes) */}
      <DetailSheet open={!!detail} onOpenChange={(v) => !v && setDetail(null)} title={detail?.name} subtitle={detail ? pathOf(detail.categoryId ?? "") || "Sin carpeta" : undefined}
        footer={detail && (
          <>
            <Button className="flex-1 rounded-full" onPress={() => { const s = detail; setDetail(null); openSvc(s); }}><Pencil className="size-4" /> Editar</Button>
            <Button variant="danger-soft" className="flex-1 rounded-full" isPending={pending}
              onPress={() => { const s = detail; if (confirm(`¿Eliminar "${s.name}"?`)) start(async () => { if (notify(await deleteService(s.id))) setDetail(null); }); }}>
              <Trash2 className="size-4" /> Eliminar
            </Button>
          </>
        )}>
        {detail && <DetailList items={[
          { label: "Precio", value: <span className="font-semibold tabular-nums">{formatPEN(detail.priceCents)}</span> },
          { label: "Duración", value: `${detail.durationMin} min` },
          { label: "Carpeta", value: pathOf(detail.categoryId ?? "") || "Sin carpeta" },
          { label: "Estado", value: detail.active ? "Visible para reservar" : <Chip size="sm" variant="soft">Oculto</Chip> },
          ...(detail.description ? [{ label: "Descripción", value: detail.description }] : []),
        ]} />}
      </DetailSheet>

      <FormModal
        open={catForm.open}
        onOpenChange={(open) => setCatForm((f) => ({ ...f, open }))}
        title={catForm.id ? "Editar carpeta" : "Nueva carpeta"}
        pending={pending}
        onSubmit={() => start(async () => { if (notify(await saveCategory({ id: catForm.id, name: catForm.name, parentId: catForm.parentId }))) setCatForm((f) => ({ ...f, open: false })); })}
      >
        <TextField value={catForm.name} onChange={(name) => setCatForm((f) => ({ ...f, name }))} isRequired autoFocus>
          <Label>Nombre</Label>
          <Input placeholder="Ej. Spa, Promos Spa, Degradados" />
        </TextField>
        <SelectField label="Dentro de" value={catForm.parentId} onChange={(parentId) => setCatForm((f) => ({ ...f, parentId }))} options={folderOptions.filter((o) => o.value !== catForm.id)} />
      </FormModal>

      <FormModal
        open={svcForm.open}
        onOpenChange={(open) => setSvcForm((f) => ({ ...f, open }))}
        title={svcForm.id ? "Editar servicio" : "Nuevo servicio"}
        pending={pending}
        onSubmit={() => start(async () => {
          const { id, durationMin, price, name, description, categoryId, imageUrl, active } = svcForm;
          const rest = { name, description, categoryId, imageUrl, active };
          if (notify(await saveService({ ...rest, id: id || undefined, durationMin, price }))) setSvcForm((f) => ({ ...f, open: false }));
        })}
      >
        <TextField value={svcForm.name} onChange={(name) => setSvcForm((f) => ({ ...f, name }))} isRequired>
          <Label>Nombre del corte / servicio</Label>
          <Input placeholder="Ej. Mid Fade" />
        </TextField>
        <SelectField label="Carpeta" value={svcForm.categoryId} onChange={(categoryId) => setSvcForm((f) => ({ ...f, categoryId }))} options={folderOptions} />
        <div className="grid grid-cols-2 gap-3">
          <TextField value={svcForm.durationMin} onChange={(v) => setSvcForm((f) => ({ ...f, durationMin: v.replace(/\D/g, "") }))} isRequired>
            <Label>Tiempo de demora (min)</Label>
            <Input inputMode="numeric" />
          </TextField>
          <TextField value={svcForm.price} onChange={(v) => setSvcForm((f) => ({ ...f, price: v.replace(/[^\d.]/g, "") }))} isRequired>
            <Label>Precio (S/)</Label>
            <Input inputMode="decimal" />
          </TextField>
        </div>
        <TextField value={svcForm.description} onChange={(description) => setSvcForm((f) => ({ ...f, description }))}>
          <Label>Descripción</Label>
          <TextArea rows={2} />
        </TextField>
        <Switch isSelected={svcForm.active} onChange={(active) => setSvcForm((f) => ({ ...f, active }))}>
          <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>Visible para reservar</Label></Switch.Content>
        </Switch>
      </FormModal>
    </>
  );
}

/** Servicio como tarjeta píldora (como en Clientes): tocar abre su detalle con Editar / Eliminar. */
function ServiceRow({ s, onOpen }: { s: Svc; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} style={{ borderRadius: 56 }}
        className="sb-card flex w-full items-center gap-3 py-3 pl-5 pr-3 text-left outline-none transition-transform focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.98]">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[15px] font-medium leading-tight">
            <span className="truncate">{s.name}</span> {!s.active && <Chip size="sm" variant="soft">Oculto</Chip>}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-sb-variant"><Clock className="size-3.5" /> {s.durationMin} min</span>
        </span>
        <span className="shrink-0 text-[15px] font-semibold tabular-nums">{formatPEN(s.priceCents)}</span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sb-low"><ChevronRight className="size-4 text-sb-variant" /></span>
      </button>
    </li>
  );
}
