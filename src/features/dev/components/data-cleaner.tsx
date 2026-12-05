"use client";

import { useState, useTransition } from "react";
import { Button, Checkbox, Input, Label, TextField } from "@heroui/react";
import { Eraser, Sparkles, TriangleAlert } from "lucide-react";
import { FormModal } from "@/components/ui/form-modal";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { cleanData } from "../actions";
import { CLEAN_GROUPS, CLEAN_PRESET, withRequirements, type CleanGroupId } from "../cleanup";

/** Vaciar datos por grupos: «Dejar limpio» marca lo de prueba; las cuentas de admin y dev nunca se borran. */
export function DataCleaner({ counts }: { counts: Record<string, number> }) {
  const [sel, setSel] = useState<CleanGroupId[]>([]);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, start] = useTransition();
  const rows = (id: CleanGroupId) => (id === "clients" ? counts.clients ?? 0 : CLEAN_GROUPS.find((g) => g.id === id)!.tables.reduce((a, t) => a + (counts[t] ?? 0), 0));
  const forced = new Set(withRequirements(sel).filter((id) => !sel.includes(id)));
  const final = withRequirements(sel);
  const total = final.reduce((a, id) => a + rows(id), 0);

  const toggle = (id: CleanGroupId, on: boolean) => setSel((s) => (on ? [...s, id] : s.filter((x) => x !== id)));

  return (
    <div className="flex flex-col gap-3 p-3 pt-0">
      <ul className="flex flex-col gap-1">
        {CLEAN_GROUPS.map((g) => {
          const checked = final.includes(g.id);
          return (
            <li key={g.id} className={cn("rounded-box px-3 py-2.5 transition-colors", checked ? (g.danger ? "bg-red-500/10" : "bg-sb-low") : "hover:bg-sb-low/60")}>
              <Checkbox isSelected={checked} isDisabled={forced.has(g.id)} onChange={(v) => toggle(g.id, v)} className="w-full">
                <Checkbox.Content className="flex w-full items-start gap-3">
                  <Checkbox.Control className="mt-0.5"><Checkbox.Indicator /></Checkbox.Control>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <Label className={cn("text-sm font-medium", g.danger && "text-red-600 dark:text-red-400")}>{g.label}</Label>
                      <span className="shrink-0 text-xs font-semibold tabular-nums">{rows(g.id).toLocaleString("es-PE")}</span>
                    </span>
                    <span className="block text-[11.5px] text-sb-variant">
                      {forced.has(g.id) ? "Se borra porque elegiste el catálogo" : g.hint}
                    </span>
                  </span>
                </Checkbox.Content>
              </Checkbox>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" className="rounded-full" onPress={() => setSel(CLEAN_PRESET)}>
            <Sparkles className="size-3.5" /> Marcar «dejar limpio»
          </Button>
          {sel.length > 0 && <Button size="sm" variant="ghost" className="rounded-full" onPress={() => setSel([])}>Quitar marcas</Button>}
        </div>
        <Button size="sm" variant="danger" className="rounded-full" isDisabled={final.length === 0} onPress={() => { setPassword(""); setOpen(true); }}>
          <Eraser className="size-3.5" /> Borrar {final.length > 0 ? `${total.toLocaleString("es-PE")} filas` : "seleccionado"}
        </Button>
      </div>
      <p className="px-1 text-[11px] text-sb-variant">Nunca se borran las cuentas del admin y del dev, sus planes ni las Condiciones de la barbería.</p>

      <FormModal
        open={open}
        onOpenChange={setOpen}
        title="Confirmar limpieza"
        submitLabel="Sí, borrar"
        pending={pending}
        onSubmit={() => start(async () => {
          if (notify(await cleanData({ groups: final, password }))) { setOpen(false); setSel([]); }
        })}
      >
        <div className="flex gap-3 rounded-box bg-red-500/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="font-medium">Se borrarán {total.toLocaleString("es-PE")} filas y no se puede deshacer.</p>
            <ul className="mt-1 list-disc pl-4 text-[12.5px] text-sb-variant">
              {final.map((id) => <li key={id}>{CLEAN_GROUPS.find((g) => g.id === id)!.label}</li>)}
            </ul>
          </div>
        </div>
        <TextField value={password} onChange={setPassword} type="password" isRequired autoFocus>
          <Label>Tu contraseña de dev</Label>
          <Input autoComplete="current-password" />
        </TextField>
      </FormModal>
    </div>
  );
}
