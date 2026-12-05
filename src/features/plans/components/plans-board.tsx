"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button, Chip, Input, Label, Switch, TextArea, TextField } from "@heroui/react";
import { Ban, Check, Copy, FileText, MessageCircle, Pencil, Play, Plus, Printer, RefreshCw, Wallet } from "lucide-react";
import { FormModal } from "@/components/ui/form-modal";
import { SelectField } from "@/components/ui/select-field";
import { formatPEN } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { generatePassword } from "@/lib/password-policy";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { createAdmin, registerPlanPayment, savePlan, sendPlanNotice, setPlanStatus } from "../actions";
import { BILLING_LABEL, addMonths, cycleLabel, priceLabel, waLink, type Billing, type PlanTone } from "../status";
import type { CatalogItem } from "../queries";
import { BillingFields } from "./billing-fields";

export type AdminRow = {
  userId: string; name: string; email: string; phone: string;
  planId: string | null; catalogId: string | null; billing: Billing | null; features: string[]; paidOffAt: string | null; plan: string | null; priceCents: number | null; cycleMonths: number | null; billingDay: number | null; startedOn: string | null; nextDueOn: string | null;
  status: "active" | "suspended" | null; notes: string | null; lastPaidOn: string | null; paidTotal: number;
  state: { tone: PlanTone; label: string; days: number } | null;
};

const TONE: Record<PlanTone, { color: "success" | "warning" | "danger" | "default"; dot: string }> = {
  ok: { color: "success", dot: "bg-emerald-500" },
  soon: { color: "warning", dot: "bg-amber-500" },
  today: { color: "warning", dot: "bg-amber-500" },
  overdue: { color: "danger", dot: "bg-red-500" },
  off: { color: "default", dot: "bg-sb-variant/40" },
};
const METHODS = [{ value: "yape", label: "Yape" }, { value: "transfer", label: "Transferencia" }, { value: "cash", label: "Efectivo" }];
const day = (iso: string) => formatDate(iso, { weekday: undefined });

const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/**
 * El plan siempre sale de «Mis planes»: se elige de la lista y rellena precio y frecuencia.
 * Un plan antiguo escrito a mano (sin vínculo) aparece marcado para que lo cambies por uno del catálogo.
 */
function PlanSelect({ catalog, value, legacy, onPick }: { catalog: CatalogItem[]; value: string; legacy?: string; onPick: (p: CatalogItem) => void }) {
  const list = catalog.filter((p) => p.active || p.id === value);
  if (list.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <Label>Plan</Label>
        <p className="rounded-box bg-sb-low p-3 text-[12.5px] text-sb-variant">
          Aún no tienes planes. Créalos en <Link href="/dev/planes" className="font-medium text-sb-on underline">Mis planes</Link> y luego elígelos aquí.
        </p>
      </div>
    );
  }
  const options = [
    ...(!value && legacy ? [{ value: "", label: `${legacy} (sin vincular)` }] : []),
    ...list.map((p) => ({ value: p.id, label: `${p.name} · ${priceLabel(p.priceCents + (p.billing === "one_time" ? p.setupCents : 0), p.billing, p.cycleMonths)}${p.trialDays > 0 && p.billing === "subscription" ? ` · ${p.trialDays}d gratis` : ""}${p.active ? "" : " (oculto)"}` })),
  ];
  return (
    <div className="flex flex-col gap-1">
      <SelectField label="Plan" placeholder="Elige uno de Mis planes" value={value} options={options}
        onChange={(id) => { const p = list.find((x) => x.id === id); if (p) onPick(p); }} />
      <Link href="/dev/planes" className="self-start text-[11px] text-sb-variant underline-offset-2 hover:underline">Editar mis planes</Link>
    </div>
  );
}

export function PlansBoard({ admins, catalog, today, appUrl, whatsappApi }: { admins: AdminRow[]; catalog: CatalogItem[]; today: string; appUrl: string; whatsappApi: boolean }) {
  const first = catalog.find((p) => p.active && p.highlight) ?? catalog.find((p) => p.active);
  const [pending, start] = useTransition();
  const fromCatalog = (p: CatalogItem | undefined) => p
    ? p.billing === "one_time"
      // Compra única: «días para pagar» del catálogo = fecha límite; si paga hoy, queda pagada
      ? { billing: p.billing, catalogId: p.id, plan: p.name, price: String(p.priceCents / 100), setup: String(p.setupCents / 100), cycleMonths: 1, firstDueOn: addDays(today, p.trialDays), paidNow: true }
      : { billing: p.billing, catalogId: p.id, plan: p.name, price: String(p.priceCents / 100), setup: String(p.setupCents / 100), cycleMonths: p.cycleMonths, firstDueOn: p.trialDays > 0 ? addDays(today, p.trialDays) : addMonths(today, p.cycleMonths), paidNow: p.trialDays === 0 }
    : { billing: "subscription" as Billing, catalogId: "", plan: "", price: "", setup: "0", cycleMonths: 1, firstDueOn: addMonths(today, 1), paidNow: true };
  const blank = { open: false, name: "", phone: "", email: "", password: "", method: "yape", ...fromCatalog(first) };
  const [c, setC] = useState(blank);
  const [created, setCreated] = useState<{ name: string; phone: string; email: string; password: string } | null>(null);
  const [plan, setPlan] = useState({ open: false, userId: "", name: "", catalogId: "", billing: "subscription" as Billing, plan: "", price: "", cycleMonths: 1, nextDueOn: today, notes: "", isNew: true });
  const [pay, setPay] = useState({ open: false, planId: "", name: "", months: "1", amount: "", method: "yape", nextDueOn: today, billingDay: 1, cycle: 1, unit: 0, oneTime: false, balance: 0 });
  const [detail, setDetail] = useState<AdminRow | null>(null);
  const cents = (v: string) => Math.round((Number(v) || 0) * 100);

  const remind = (a: AdminRow) => start(async () => {
    const r = await sendPlanNotice(a.planId!);
    if (notify(r) && r.ok && r.data && !r.data.sent) window.open(waLink(a.phone, r.data.message), "_blank", "noopener");
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button className="rounded-full" onPress={() => { setC({ ...blank, open: true, password: generatePassword() }); }}><Plus className="size-4" /> Nuevo admin</Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {admins.map((a) => {
          const tone = a.state ? TONE[a.state.tone] : TONE.off;
          return (
            <article key={a.userId} className="sb-card flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold"><span className={cn("size-2 shrink-0 rounded-full", tone.dot)} />{a.name}</p>
                  <p className="truncate text-xs text-sb-variant">{a.email} · {a.phone}</p>
                </div>
                {a.state ? <Chip size="sm" variant="soft" color={tone.color}>{a.state.label}</Chip> : <Chip size="sm" variant="soft">Sin plan</Chip>}
              </div>

              {a.planId && a.billing === "one_time" ? (
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Compra</dt><dd className="font-medium">{a.plan}</dd></div>
                  <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Pagado</dt><dd className="font-medium tabular-nums">{formatPEN(a.paidTotal)} <span className="text-xs font-normal text-sb-variant">de {formatPEN(a.priceCents ?? 0)}</span></dd></div>
                  <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">{a.paidOffAt ? "Pagado el" : "Saldo · vence"}</dt>
                    <dd className="font-medium">{a.paidOffAt ? day(a.paidOffAt.slice(0, 10)) : <>{formatPEN(Math.max(0, (a.priceCents ?? 0) - a.paidTotal))} · {day(a.nextDueOn!)}</>}</dd></div>
                  <div className="col-span-3 text-[11.5px] text-sb-variant">
                    Pago único · sin mensualidades · sin código fuente{a.startedOn && ` · vendido el ${day(a.startedOn)}`}{a.features.length > 0 && ` · incluye ${a.features.length} ${a.features.length === 1 ? "beneficio" : "beneficios"}`}
                    {a.notes && <> · {a.notes}</>}
                  </div>
                </dl>
              ) : a.planId ? (
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Plan</dt><dd className="font-medium">{a.plan}</dd></div>
                  <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Cobro</dt><dd className="font-medium tabular-nums">{formatPEN(a.priceCents ?? 0)} <span className="text-xs font-normal text-sb-variant">{cycleLabel(a.cycleMonths ?? 1)}</span></dd></div>
                  <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Próximo cobro</dt><dd className="font-medium">{day(a.nextDueOn!)}</dd></div>
                  <div className="col-span-3 text-[11.5px] text-sb-variant">
                    {a.lastPaidOn ? `Último pago ${day(a.lastPaidOn)} · total cobrado ${formatPEN(a.paidTotal)}` : "Aún no registra pagos"}
                    {a.notes && <> · {a.notes}</>}
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-sb-variant">Este admin aún no tiene un plan mensual. Asígnale uno para controlar sus pagos.</p>
              )}

              <div className="mt-auto flex flex-wrap gap-1.5">
                {a.planId && !(a.billing === "one_time" && a.paidOffAt) && (
                  <>
                    <Button size="sm" className="rounded-full" onPress={() => {
                      const oneTime = a.billing === "one_time";
                      const balance = Math.max(0, (a.priceCents ?? 0) - a.paidTotal);
                      setPay({ open: true, planId: a.planId!, name: a.name, months: "1", amount: String((oneTime ? balance : a.priceCents ?? 0) / 100), method: "yape", nextDueOn: a.nextDueOn!, billingDay: a.billingDay ?? Number(a.nextDueOn!.slice(8)), cycle: a.cycleMonths ?? 1, unit: a.priceCents ?? 0, oneTime, balance });
                    }}>
                      <Wallet className="size-3.5" /> Registrar pago
                    </Button>
                    <Button size="sm" variant="secondary" className="rounded-full" isPending={pending} onPress={() => remind(a)}>
                      <MessageCircle className="size-3.5" /> {whatsappApi ? "Enviar aviso" : "Avisar por WhatsApp"}
                    </Button>
                  </>
                )}
                {a.planId && (
                  <Button size="sm" variant="ghost" className="rounded-full" onPress={() => setDetail(a)}>
                    <FileText className="size-3.5" /> Detalle
                  </Button>
                )}
                <Button size="sm" variant="ghost" className="rounded-full" onPress={() => setPlan({ open: true, userId: a.userId, name: a.name, billing: a.billing ?? first?.billing ?? "subscription", catalogId: a.catalogId ?? (a.planId ? "" : first?.id ?? ""), plan: a.plan ?? first?.name ?? "", price: String((a.priceCents ?? first?.priceCents ?? 0) / 100), cycleMonths: a.cycleMonths ?? first?.cycleMonths ?? 1, nextDueOn: a.nextDueOn ?? addMonths(today, 1), notes: a.notes ?? "", isNew: !a.planId })}>
                  {a.planId ? <><Pencil className="size-3.5" /> Editar plan</> : <><Plus className="size-3.5" /> Asignar plan</>}
                </Button>
                {a.planId && (a.status === "active" ? (
                  <Button size="sm" variant="danger-soft" className="rounded-full" onPress={() => { if (confirm(`¿Suspender a ${a.name}? No podrá entrar a /adminbarber hasta reactivarlo.`)) start(async () => { notify(await setPlanStatus(a.planId!, "suspended")); }); }}>
                    <Ban className="size-3.5" /> Suspender
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" className="rounded-full" onPress={() => start(async () => { notify(await setPlanStatus(a.planId!, "active")); })}>
                    <Play className="size-3.5" /> Reactivar
                  </Button>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {/* Nuevo admin */}
      <FormModal open={c.open} onOpenChange={(open) => setC((x) => ({ ...x, open }))} title="Nuevo admin barbero" submitLabel="Crear admin" pending={pending}
        onSubmit={() => start(async () => {
          const r = await createAdmin({ ...c, price: c.price, method: c.method as "yape" });
          if (notify(r) && r.ok) { setCreated({ name: c.name, phone: c.phone, email: r.data!.email, password: c.password }); setC((x) => ({ ...x, open: false })); }
        })}>
        <div className="grid grid-cols-2 gap-3">
          <TextField value={c.name} onChange={(name) => setC((x) => ({ ...x, name }))} isRequired className="col-span-2 sm:col-span-1"><Label>Nombre</Label><Input placeholder="Ej. Carlos Barber" /></TextField>
          <TextField value={c.phone} onChange={(v) => setC((x) => ({ ...x, phone: v.replace(/\D/g, "").slice(0, 9) }))} isRequired className="col-span-2 sm:col-span-1"><Label>Celular (WhatsApp)</Label><Input inputMode="numeric" placeholder="9XXXXXXXX" /></TextField>
        </div>
        <TextField value={c.email} onChange={(email) => setC((x) => ({ ...x, email }))} type="email"><Label>Correo de acceso (opcional)</Label><Input placeholder="Si lo dejas vacío se crea uno automático" /></TextField>
        <div className="flex items-end gap-2">
          <TextField value={c.password} onChange={(password) => setC((x) => ({ ...x, password }))} isRequired className="flex-1"><Label>Contraseña inicial</Label><Input className="font-mono" /></TextField>
          <Button variant="secondary" isIconOnly aria-label="Generar otra" onPress={() => setC((x) => ({ ...x, password: generatePassword() }))}><RefreshCw className="size-4" /></Button>
        </div>
        <div className="grid grid-cols-[1fr_8rem] items-start gap-3">
          <PlanSelect catalog={catalog} value={c.catalogId} onPick={(p) => setC((x) => ({ ...x, ...fromCatalog(p) }))} />
          <TextField value={c.price} onChange={(v) => setC((x) => ({ ...x, price: v.replace(/[^\d.]/g, "") }))} isRequired><Label>{c.billing === "one_time" ? "Precio S/" : "S/ por cobro"}</Label><Input inputMode="decimal" /></TextField>
        </div>
        <BillingFields today={today} priceCents={cents(c.price) + (c.billing === "one_time" ? cents(c.setup) : 0)} cycle={c.cycleMonths} due={c.firstDueOn} oneTime={c.billing === "one_time"}
          onCycle={(cycleMonths) => setC((x) => ({ ...x, cycleMonths, firstDueOn: x.paidNow ? addMonths(today, cycleMonths) : x.firstDueOn }))}
          onDue={(firstDueOn) => setC((x) => ({ ...x, firstDueOn }))} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Switch isSelected={c.paidNow} onChange={(paidNow) => setC((x) => ({ ...x, paidNow, firstDueOn: x.billing === "one_time" ? x.firstDueOn : paidNow ? addMonths(today, x.cycleMonths) : today }))}>
            <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>{c.billing === "one_time" ? "Ya pagó todo hoy" : "Ya pagó hoy"}{c.paidNow && ` (${formatPEN(Math.round((Number(c.price) || 0) * 100) + Math.round((Number(c.setup) || 0) * 100))}${Number(c.setup) > 0 ? " con instalación" : ""})`}</Label></Switch.Content>
          </Switch>
          {c.paidNow && <SelectField label="Método" value={c.method} onChange={(method) => setC((x) => ({ ...x, method }))} options={METHODS} className="w-40" />}
        </div>
      </FormModal>

      {/* Credenciales creadas */}
      <FormModal open={!!created} onOpenChange={(o) => !o && setCreated(null)} title="Admin creado" submitLabel="Listo" onSubmit={() => setCreated(null)}>
        {created && (
          <>
            <p className="text-sm text-sb-variant">Entrégale estos datos. Solo se muestran ahora: la contraseña no se puede volver a ver.</p>
            <div className="rounded-box bg-sb-low p-4 font-mono text-sm">
              <p>Entrada: {appUrl}/adminbarber</p>
              <p>Correo: {created.email}</p>
              <p>Contraseña: {created.password}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="rounded-full" onPress={async () => { await navigator.clipboard.writeText(`${appUrl}/adminbarber\n${created.email}\n${created.password}`); notify({ ok: true, message: "Copiado" }); }}><Copy className="size-4" /> Copiar</Button>
              <a className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-medium text-white" target="_blank" rel="noopener noreferrer"
                href={waLink(created.phone, `Hola ${created.name.split(" ")[0]}, ya tienes tu panel de Jarry Style ✂️\nEntra en ${appUrl}/adminbarber\nCorreo: ${created.email}\nContraseña: ${created.password}\nCámbiala al entrar en Seguridad.`)}>
                <MessageCircle className="size-4" /> Enviar por WhatsApp
              </a>
            </div>
          </>
        )}
      </FormModal>

      {/* Editar / asignar plan */}
      <FormModal open={plan.open} onOpenChange={(open) => setPlan((x) => ({ ...x, open }))} title={`Plan de ${plan.name}`} pending={pending}
        onSubmit={() => start(async () => { const { userId, catalogId, plan: name, price, cycleMonths, nextDueOn, notes } = plan; if (notify(await savePlan({ userId, catalogId: catalogId || undefined, plan: name, price, cycleMonths, nextDueOn, notes }))) setPlan((x) => ({ ...x, open: false })); })}>
        <div className="grid grid-cols-[1fr_8rem] items-start gap-3">
          <PlanSelect catalog={catalog} value={plan.catalogId} legacy={plan.plan}
            onPick={(p) => setPlan((x) => ({ ...x, catalogId: p.id, billing: p.billing, plan: p.name, price: String((p.priceCents + (p.billing === "one_time" ? p.setupCents : 0)) / 100), cycleMonths: p.cycleMonths, nextDueOn: x.isNew ? (p.trialDays > 0 || p.billing === "one_time" ? addDays(today, p.trialDays) : addMonths(today, p.cycleMonths)) : x.nextDueOn }))} />
          <TextField value={plan.price} onChange={(v) => setPlan((x) => ({ ...x, price: v.replace(/[^\d.]/g, "") }))} isRequired><Label>{plan.billing === "one_time" ? "Precio total S/" : "S/ por cobro"}</Label><Input inputMode="decimal" /></TextField>
        </div>
        <BillingFields today={today} priceCents={cents(plan.price)} cycle={plan.cycleMonths} due={plan.nextDueOn} oneTime={plan.billing === "one_time"}
          dueLabel={plan.isNew ? "Primer cobro" : "Próximo cobro"}
          onCycle={(cycleMonths) => setPlan((x) => ({ ...x, cycleMonths }))}
          onDue={(nextDueOn) => setPlan((x) => ({ ...x, nextDueOn }))} />
        <TextField value={plan.notes} onChange={(notes) => setPlan((x) => ({ ...x, notes }))}><Label>Notas</Label><TextArea rows={2} placeholder="Ej. paga por Yape a fin de mes" /></TextField>
      </FormModal>

      {/* Registrar pago */}
      <FormModal open={pay.open} onOpenChange={(open) => setPay((x) => ({ ...x, open }))} title={`Pago de ${pay.name}`} submitLabel="Registrar pago" pending={pending}
        onSubmit={() => start(async () => { if (notify(await registerPlanPayment({ ...pay, method: pay.method as "yape" }))) setPay((x) => ({ ...x, open: false })); })}>
        {pay.oneTime ? (
          <div className="grid grid-cols-2 gap-3">
            <TextField value={pay.amount} onChange={(v) => setPay((x) => ({ ...x, amount: v.replace(/[^\d.]/g, "") }))} isRequired><Label>Monto S/</Label><Input inputMode="decimal" /></TextField>
            <SelectField label="Método" value={pay.method} onChange={(method) => setPay((x) => ({ ...x, method }))} options={METHODS} />
          </div>
        ) : (
        <div className="grid grid-cols-3 gap-3">
          <TextField value={pay.months} onChange={(v) => { const m = v.replace(/\D/g, "").slice(0, 2); setPay((x) => ({ ...x, months: m, amount: String(((Number(m) || 1) * x.unit) / 100) })); }} isRequired><Label>{pay.cycle === 1 ? "Meses" : `Cobros (${cycleLabel(pay.cycle)})`}</Label><Input inputMode="numeric" /></TextField>
          <TextField value={pay.amount} onChange={(v) => setPay((x) => ({ ...x, amount: v.replace(/[^\d.]/g, "") }))} isRequired><Label>Monto S/</Label><Input inputMode="decimal" /></TextField>
          <SelectField label="Método" value={pay.method} onChange={(method) => setPay((x) => ({ ...x, method }))} options={METHODS} />
        </div>
        )}
        <p className="flex items-center gap-2 rounded-box bg-sb-low p-3 text-sm">
          <Check className="size-4 shrink-0" />
          {pay.oneTime
            ? (() => { const left = Math.max(0, pay.balance - cents(pay.amount)); return left === 0 ? <>Con este pago la compra queda <b>pagada por completo</b>.</> : <>Saldo después del pago: <b>{formatPEN(left)}</b> (vence el {day(pay.nextDueOn)})</>; })()
            : <>Próximo cobro: <b>{day(addMonths(pay.nextDueOn, (Number(pay.months) || 1) * pay.cycle, pay.billingDay))}</b></>}
        </p>
        {whatsappApi && <p className="text-[11.5px] text-sb-variant">Se le enviará la confirmación del pago por WhatsApp.</p>}
      </FormModal>

      {/* Detalle de la venta: qué compró, cuánto pagó y qué incluye (se puede imprimir como constancia) */}
      <FormModal open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title="Detalle de la venta" submitLabel="Cerrar" onSubmit={() => setDetail(null)}>
        {detail && (
          <div id="sale-detail" className="flex flex-col gap-3 text-sm">
            <div className="rounded-box bg-sb-low p-4">
              <p className="text-[10px] uppercase tracking-wider text-sb-variant/70">Cliente</p>
              <p className="font-semibold">{detail.name}</p>
              <p className="text-xs text-sb-variant">{detail.email} · {detail.phone}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Producto</dt><dd className="font-medium">Sistema Jarry Style · {detail.plan}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Modalidad</dt><dd className="font-medium">{BILLING_LABEL[detail.billing ?? "subscription"]}{detail.billing !== "one_time" && ` · ${cycleLabel(detail.cycleMonths ?? 1)}`}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Precio</dt><dd className="font-medium tabular-nums">{priceLabel(detail.priceCents ?? 0, detail.billing ?? "subscription", detail.cycleMonths ?? 1)}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Desde</dt><dd className="font-medium">{detail.startedOn ? day(detail.startedOn) : "—"}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Total pagado</dt><dd className="font-medium tabular-nums">{formatPEN(detail.paidTotal)}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-sb-variant/70">Estado</dt><dd className="font-medium">{detail.state?.label ?? "—"}</dd></div>
            </dl>
            {detail.billing === "one_time" && <p className="text-[12px] text-sb-variant">Licencia de uso del sistema sin mensualidades. No incluye el código fuente.</p>}
            {detail.features.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] uppercase tracking-wider text-sb-variant/70">Incluye</p>
                <ul className="flex flex-col gap-1">{detail.features.map((f, i) => <li key={`${f}-${i}`} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{f}</li>)}</ul>
              </div>
            )}
            <Button variant="secondary" className="self-start rounded-full" onPress={() => {
              const html = document.getElementById("sale-detail")?.innerHTML ?? "";
              const w = window.open("", "_blank", "width=720,height=900");
              if (!w) return;
              w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Venta · ${detail.name}</title><style>body{font:14px system-ui,sans-serif;padding:32px;color:#111}button{display:none}dl{display:grid;grid-template-columns:1fr 1fr;gap:12px}dt{font-size:10px;text-transform:uppercase;color:#666}ul{padding-left:0;list-style:none}li{margin:4px 0}svg{width:14px;height:14px}</style></head><body><h2>Jarry Style · Detalle de la venta</h2>${html}<p style="margin-top:24px;color:#666;font-size:12px">Emitido el ${new Date().toLocaleDateString("es-PE")}</p></body></html>`);
              w.document.close(); w.focus(); w.print();
            }}>
              <Printer className="size-4" /> Imprimir / guardar PDF
            </Button>
          </div>
        )}
      </FormModal>
    </>
  );
}
