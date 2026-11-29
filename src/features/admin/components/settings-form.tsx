"use client";

import { useState, useTransition } from "react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { CalendarOff, Trash2 } from "lucide-react";
import { addTimeOff, removeTimeOff, saveSettings } from "../actions";
import { notify } from "@/lib/notify";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/cn";

const DAYS = [
  { v: 1, l: "Lun" }, { v: 2, l: "Mar" }, { v: 3, l: "Mié" }, { v: 4, l: "Jue" }, { v: 5, l: "Vie" }, { v: 6, l: "Sáb" }, { v: 0, l: "Dom" },
];

type Initial = {
  shopName: string; open: string; close: string; workDays: number[]; slotStepMin: number; bufferMin: number; maxDaysAhead: number;
  yapeNumber: string; whatsapp: string; address: string;
  legalName: string; ruc: string; contactEmail: string;
};

export function SettingsForm({ initial, timeOff }: { initial: Initial; timeOff: { id: string; date: string; reason: string | null }[] }) {
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  const [off, setOff] = useState({ date: "", reason: "" });
  const num = (k: keyof Initial) => (v: string) => setS((x) => ({ ...x, [k]: Number(v.replace(/\D/g, "")) || 0 }));
  const str = (k: keyof Initial) => (v: string) => setS((x) => ({ ...x, [k]: v }));

  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <form
        className="flex flex-col gap-6 sb-card p-5 sm:p-6"
        onSubmit={(e) => { e.preventDefault(); start(async () => { notify(await saveSettings(s)); }); }}
      >
        <div>
          <h2 className="font-semibold">Días de atención</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {DAYS.map((d) => {
              const on = s.workDays.includes(d.v);
              return (
                <button type="button" key={d.v} aria-pressed={on}
                  onClick={() => setS((x) => ({ ...x, workDays: on ? x.workDays.filter((w) => w !== d.v) : [...x.workDays, d.v] }))}
                  className={cn("size-12 rounded-full border text-sm font-medium", on ? "border-foreground bg-foreground text-background" : "border-border")}>
                  {d.l}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField type="time" value={s.open} onChange={str("open")}><Label>Apertura</Label><Input /></TextField>
          <TextField type="time" value={s.close} onChange={str("close")}><Label>Cierre</Label><Input /></TextField>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField value={String(s.slotStepMin)} onChange={num("slotStepMin")}><Label>Intervalo de horarios (min)</Label><Input inputMode="numeric" /></TextField>
          <TextField value={String(s.bufferMin)} onChange={num("bufferMin")}><Label>Descanso entre cortes (min)</Label><Input inputMode="numeric" /></TextField>
          <TextField value={String(s.maxDaysAhead)} onChange={num("maxDaysAhead")}><Label>Reservar hasta (días)</Label><Input inputMode="numeric" /></TextField>
        </div>
        <p className="-mt-3 text-xs text-muted">El tiempo de demora de cada corte se define en “Cortes y carpetas”. El calendario combina ese tiempo con estas condiciones.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField value={s.shopName} onChange={str("shopName")}><Label>Nombre de la barbería</Label><Input /></TextField>
          <TextField value={s.yapeNumber} onChange={str("yapeNumber")}><Label>Número Yape</Label><Input inputMode="tel" /></TextField>
          <TextField value={s.whatsapp} onChange={str("whatsapp")}><Label>WhatsApp</Label><Input inputMode="tel" /></TextField>
          <TextField value={s.address} onChange={str("address")}><Label>Dirección</Label><Input /></TextField>
        </div>
        <div>
          <h2 className="font-semibold">Datos legales</h2>
          <p className="text-xs text-muted">Aparecen en Privacidad, Términos y el Libro de Reclamaciones.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <TextField value={s.legalName} onChange={str("legalName")}><Label>Razón social o nombre</Label><Input placeholder="Ej. Jarry Style E.I.R.L." /></TextField>
            <TextField value={s.ruc} onChange={(v) => setS((x) => ({ ...x, ruc: v.replace(/\D/g, "").slice(0, 11) }))}><Label>RUC</Label><Input inputMode="numeric" placeholder="11 dígitos" /></TextField>
            <TextField value={s.contactEmail} onChange={str("contactEmail")} type="email"><Label>Correo de contacto</Label><Input placeholder="contacto@…" /></TextField>
          </div>
        </div>
        <Button type="submit" className="self-start rounded-full" isPending={pending}>Guardar condiciones</Button>
      </form>

      <section className="sb-card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-semibold"><CalendarOff className="size-4" /> Días bloqueados</h2>
        <p className="text-sm text-muted">Feriados, viajes o descanso. Nadie podrá reservar esos días.</p>
        <form className="mt-4 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); start(async () => { if (notify(await addTimeOff(off.date, off.reason))) setOff({ date: "", reason: "" }); }); }}>
          <TextField type="date" value={off.date} onChange={(date) => setOff((o) => ({ ...o, date }))} isRequired><Label>Fecha</Label><Input /></TextField>
          <TextField value={off.reason} onChange={(reason) => setOff((o) => ({ ...o, reason }))}><Label>Motivo (opcional)</Label><Input /></TextField>
          <Button type="submit" variant="secondary" className="self-start rounded-full" isPending={pending}>Bloquear día</Button>
        </form>
        <ul className="mt-4 grid gap-2">
          {timeOff.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-default/60 p-3">
              <div className="flex-1"><p className="text-sm font-medium first-letter:uppercase">{formatDate(t.date)}</p>{t.reason && <p className="text-xs text-muted">{t.reason}</p>}</div>
              <Button isIconOnly size="sm" variant="ghost" aria-label="Desbloquear" onPress={() => start(async () => { notify(await removeTimeOff(t.id)); })}><Trash2 className="size-4" /></Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
