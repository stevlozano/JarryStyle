"use client";

import { useState, useTransition } from "react";
import { Button, Checkbox, Description, Input, Label, TextArea, TextField } from "@heroui/react";
import { BookOpen, Check, Copy } from "lucide-react";
import { submitClaim } from "./actions";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";

const empty = { kind: "reclamo" as "reclamo" | "queja", fullName: "", docType: "DNI" as "DNI" | "CE" | "Pasaporte", docNumber: "", address: "", phone: "", email: "",
  isMinor: false, guardian: "", item: "", amount: "", detail: "", request: "", accept: false };

/** Hoja de reclamación virtual. */
export function ClaimForm({ business }: { business: { legalName: string; ruc: string | null; address: string | null } }) {
  const [f, setF] = useState(empty);
  const [pending, start] = useTransition();
  const [done, setDone] = useState<{ code: string; date: string } | null>(null);
  const set = <K extends keyof typeof empty>(k: K) => (v: (typeof empty)[K]) => setF((x) => ({ ...x, [k]: v }));

  if (done) {
    return (
      <div className="sb-card p-6 sm:p-8">
        <span className="grid size-12 place-items-center rounded-2xl bg-sb-primary text-sb-on-primary"><Check className="size-6" strokeWidth={3} /></span>
        <h2 className="mt-4 text-2xl font-semibold">Registramos tu {f.kind}</h2>
        <p className="mt-1 text-sm text-muted">{done.date}. Te responderemos en un plazo máximo de 15 días hábiles{f.email ? ` al correo ${f.email}` : ` al celular ${f.phone}`}.</p>
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-sb-low p-4">
          <BookOpen className="size-5 text-sb-variant" />
          <div className="flex-1"><p className="text-xs text-muted">Código de seguimiento</p><p className="font-mono text-xl font-semibold">{done.code}</p></div>
          <Button isIconOnly variant="ghost" aria-label="Copiar código" onPress={() => navigator.clipboard?.writeText(done.code)}><Copy className="size-4" /></Button>
        </div>
        <p className="mt-4 text-xs text-muted">Guarda este código. La presentación de un reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.</p>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await submitClaim({ ...f, amount: f.amount ? Number(f.amount) : undefined });
          if (r.ok && r.data) setDone(r.data); else notify(r);
        });
      }}
    >
      <div className="sb-card p-5 text-sm sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Proveedor</p>
        <p className="mt-1 font-semibold">{business.legalName}{business.ruc ? ` · RUC ${business.ruc}` : ""}</p>
        {business.address && <p className="text-muted">{business.address}</p>}
      </div>

      <fieldset className="sb-card flex flex-col gap-4 p-5 sm:p-6">
        <legend className="sr-only">Tipo</legend>
        <p className="font-semibold">1. ¿Qué deseas presentar?</p>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
          {([["reclamo", "Reclamo", "Disconformidad con el servicio prestado (ej. corte no realizado como se pactó, cobro indebido)."],
            ["queja", "Queja", "Malestar con la atención, sin relación directa con el servicio (ej. trato recibido, demora)."]] as const).map(([id, t, d]) => (
            <button key={id} type="button" role="radio" aria-checked={f.kind === id} onClick={() => set("kind")(id)}
              className={cn("rounded-2xl p-4 text-left ring-1 transition-colors", f.kind === id ? "bg-sb-primary text-sb-on-primary ring-sb-primary" : "bg-sb-low ring-transparent hover:ring-sb-line")}>
              <p className="font-semibold">{t}</p>
              <p className={cn("mt-1 text-xs", f.kind === id ? "text-sb-on-primary/70" : "text-muted")}>{d}</p>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="sb-card flex flex-col gap-4 p-5 sm:p-6">
        <p className="font-semibold">2. Tus datos</p>
        <TextField value={f.fullName} onChange={set("fullName")} isRequired><Label>Nombre completo</Label><Input /></TextField>
        <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">Documento</span>
            <div className="flex gap-1 rounded-full bg-sb-low p-1">
              {(["DNI", "CE", "Pasaporte"] as const).map((d) => (
                <button key={d} type="button" onClick={() => set("docType")(d)} className={cn("flex-1 rounded-full py-1.5 text-xs font-medium", f.docType === d ? "bg-sb-primary text-sb-on-primary" : "text-muted")}>{d}</button>
              ))}
            </div>
          </div>
          <TextField value={f.docNumber} onChange={(v) => set("docNumber")(v.replace(/[^\dA-Za-z]/g, "").slice(0, 15))} isRequired><Label>Número</Label><Input inputMode="numeric" /></TextField>
        </div>
        <TextField value={f.address} onChange={set("address")} isRequired><Label>Domicilio</Label><Input /></TextField>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField value={f.phone} onChange={(v) => set("phone")(v.replace(/\D/g, "").slice(0, 9))} isRequired><Label>Celular</Label><Input inputMode="tel" placeholder="9XXXXXXXX" /></TextField>
          <TextField value={f.email} onChange={set("email")} type="email"><Label>Correo (opcional)</Label><Input /><Description>Para enviarte la respuesta por escrito.</Description></TextField>
        </div>
        <Checkbox isSelected={f.isMinor} onChange={set("isMinor")}>
          <Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control><Label>Soy menor de edad</Label></Checkbox.Content>
        </Checkbox>
        {f.isMinor && <TextField value={f.guardian} onChange={set("guardian")} isRequired><Label>Nombre del padre, madre o apoderado</Label><Input /></TextField>}
      </fieldset>

      <fieldset className="sb-card flex flex-col gap-4 p-5 sm:p-6">
        <p className="font-semibold">3. Detalle</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <TextField value={f.item} onChange={set("item")} isRequired><Label>Servicio contratado</Label><Input placeholder="Ej. Low Fade del 24/11" /></TextField>
          <TextField value={f.amount} onChange={(v) => set("amount")(v.replace(/[^\d.]/g, ""))}><Label>Monto (S/)</Label><Input inputMode="decimal" /></TextField>
        </div>
        <TextField value={f.detail} onChange={set("detail")} isRequired><Label>¿Qué pasó?</Label><TextArea rows={4} /></TextField>
        <TextField value={f.request} onChange={set("request")} isRequired><Label>¿Qué solicitas?</Label><TextArea rows={2} placeholder="Ej. devolución, repetir el servicio, una disculpa…" /></TextField>
      </fieldset>

      <Checkbox isSelected={f.accept} onChange={set("accept")}>
        <Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
          <Label className="text-sm font-normal">Declaro que los datos son verdaderos y acepto que se usen solo para atender este {f.kind}.</Label>
        </Checkbox.Content>
      </Checkbox>
      <Button type="submit" size="lg" className="rounded-full sm:self-start" isPending={pending} isDisabled={!f.accept}>Enviar {f.kind}</Button>
    </form>
  );
}
