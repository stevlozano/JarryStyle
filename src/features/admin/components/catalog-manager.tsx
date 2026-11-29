"use client";

import { useMemo, useState, useTransition } from "react";
import { Button, Chip, Input, Label, Switch, TextArea, TextField } from "@heroui/react";
import { Clock, Folder, FolderPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteCategory, deleteService, saveCategory, saveService } from "../actions";
import { FormModal } from "@/components/ui/form-modal";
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

  const renderFolder = (cat: Cat, depth: number): React.ReactNode => {
    const children = categories.filter((c) => c.parentId === cat.id);
    const svcs = services.filter((s) => s.categoryId === cat.id);
    return (
      <div key={cat.id} className={depth === 0 ? "sb-card p-4 sm:p-6" : "mt-4 rounded-[1.75rem] bg-sb-low p-3.5 sm:p-5"}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", depth === 0 ? "bg-sb-container" : "bg-sb-surface shadow-[var(--sb-shadow-card)]")}>
            <Folder className="size-[18px]" />
          </span>
          <div className="min-w-[9rem] flex-1">
            <h3 className="truncate text-[15px] font-semibold leading-tight">{cat.name}</h3>
            <p className="mt-0.5 text-xs text-muted">
              {svcs.length} {svcs.length === 1 ? "servicio" : "servicios"}{children.length > 0 && ` · ${children.length} ${children.length === 1 ? "subcarpeta" : "subcarpetas"}`}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="ghost" isIconOnly aria-label="Nueva subcarpeta" onPress={() => setCatForm({ open: true, name: "", parentId: cat.id })}><FolderPlus className="size-4" /></Button>
            <Button size="sm" variant="ghost" isIconOnly aria-label="Renombrar carpeta" onPress={() => setCatForm({ open: true, id: cat.id, name: cat.name, parentId: cat.parentId ?? "none" })}><Pencil className="size-4" /></Button>
            <Button size="sm" variant="ghost" isIconOnly aria-label="Eliminar carpeta"
              onPress={() => { if (confirm(`¿Eliminar la carpeta "${cat.name}" y sus subcarpetas? Los servicios quedarán sin carpeta.`)) start(async () => { notify(await deleteCategory(cat.id)); }); }}>
              <Trash2 className="size-4" />
            </Button>
            <Button size="sm" className="ml-1 rounded-full" onPress={() => openSvc(undefined, cat.id)}><Plus className="size-4" /> Servicio</Button>
          </div>
        </div>
        {svcs.length > 0 && <ul className="mt-5 grid gap-2.5">{svcs.map((s) => <ServiceRow key={s.id} s={s} nested={depth > 0} onEdit={() => openSvc(s)} onDelete={() => start(async () => { notify(await deleteService(s.id)); })} />)}</ul>}
        {svcs.length === 0 && children.length === 0 && <p className="mt-5 rounded-2xl border border-dashed border-sb-line px-5 py-4 text-sm text-muted">Carpeta vacía. Agrega un servicio o una subcarpeta.</p>}
        {children.map((c) => renderFolder(c, depth + 1))}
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
      <div className="grid gap-4 xl:grid-cols-2">
        {roots.map((c) => renderFolder(c, 0))}
        {loose.length > 0 && (
          <div className="rounded-[2rem] border border-dashed border-border p-5 sm:p-6">
            <h3 className="font-semibold text-muted">Sin carpeta</h3>
            <ul className="mt-5 grid gap-2.5">{loose.map((s) => <ServiceRow key={s.id} s={s} onEdit={() => openSvc(s)} onDelete={() => start(async () => { notify(await deleteService(s.id)); })} />)}</ul>
          </div>
        )}
      </div>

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

function ServiceRow({ s, onEdit, onDelete, nested }: { s: Svc; onEdit: () => void; onDelete: () => void; nested?: boolean }) {
  return (
    <li className={cn("group flex items-center gap-3 rounded-[1.25rem] py-3.5 pl-4 pr-1.5 transition-shadow sm:gap-4 sm:py-4 sm:pl-5 sm:pr-3", nested ? "bg-sb-surface shadow-[var(--sb-shadow-card)]" : "bg-sb-low hover:shadow-[var(--sb-shadow-card)]")}>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate text-[15px] font-medium leading-tight">
          <span className="truncate">{s.name}</span> {!s.active && <Chip size="sm" variant="soft">Oculto</Chip>}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Clock className="size-3.5" /> {s.durationMin} min</p>
      </div>
      <span className="shrink-0 text-[15px] font-semibold tabular-nums sm:pl-2">{formatPEN(s.priceCents)}</span>
      <div className="flex shrink-0 items-center pl-1 sm:gap-0.5 sm:pl-2">
        <Button size="sm" variant="ghost" isIconOnly aria-label={`Editar ${s.name}`} onPress={onEdit}><Pencil className="size-4" /></Button>
        <Button size="sm" variant="ghost" isIconOnly aria-label={`Eliminar ${s.name}`} onPress={() => { if (confirm(`¿Eliminar "${s.name}"?`)) onDelete(); }}><Trash2 className="size-4" /></Button>
      </div>
    </li>
  );
}
