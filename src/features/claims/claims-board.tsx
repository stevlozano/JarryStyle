"use client";

import { useState, useTransition } from "react";
import { Button, Label, TextArea, TextField } from "@heroui/react";
import { ChevronDown, Clock, MessageSquareReply } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { answerClaim } from "./actions";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { ease } from "@/components/motion/reveal";

export type ClaimRow = {
  id: string; code: string; kind: "reclamo" | "queja"; fullName: string; docType: string; docNumber: string; address: string; phone: string; email: string | null;
  isMinor: boolean; guardian: string | null; item: string; amountCents: number | null; detail: string; request: string; status: "nuevo" | "respondido";
  response: string | null; createdAt: string; respondedAt: string | null; deadline: string; daysLeft: number;
};

export function ClaimsBoard({ rows }: { rows: ClaimRow[] }) {
  if (rows.length === 0) return <p className="sb-card p-10 text-center text-sm text-muted">No hay reclamos ni quejas. ¡Buen trabajo!</p>;
  return <div className="flex flex-col gap-3">{rows.map((r) => <Claim key={r.id} r={r} />)}</div>;
}

function Claim({ r }: { r: ClaimRow }) {
  const [open, setOpen] = useState(r.status === "nuevo");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const late = r.status === "nuevo" && r.daysLeft < 0;
  return (
    <article className="sb-card overflow-hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-4 p-5 text-left">
        <span className={cn("size-2.5 shrink-0 rounded-full", r.status === "respondido" ? "bg-emerald-500" : late ? "bg-red-500" : "bg-amber-500")} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold"><span className="font-mono text-sm">{r.code}</span> · <span className="capitalize">{r.kind}</span> · {r.fullName}</p>
          <p className="truncate text-xs text-muted">{r.item} · recibido {r.createdAt}</p>
        </div>
        <span className={cn("hidden shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex",
          r.status === "respondido" ? "bg-sb-container" : late ? "bg-red-500/10 text-red-600" : "bg-amber-500/15 text-amber-700")}>
          <Clock className="size-3" /> {r.status === "respondido" ? "Respondido" : late ? `Vencido hace ${-r.daysLeft} días háb.` : `Responder antes del ${r.deadline}`}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
            <div className="grid gap-4 px-5 pb-5 lg:grid-cols-2">
              <dl className="grid gap-2 rounded-box bg-sb-low p-4 text-sm">
                <Row k="Documento" v={`${r.docType} ${r.docNumber}`} />
                <Row k="Celular" v={r.phone} />
                {r.email && <Row k="Correo" v={r.email} />}
                <Row k="Domicilio" v={r.address} />
                {r.isMinor && <Row k="Apoderado" v={r.guardian ?? "—"} />}
                {r.amountCents !== null && <Row k="Monto" v={`S/ ${(r.amountCents / 100).toFixed(2)}`} />}
              </dl>
              <div className="flex flex-col gap-3 text-sm">
                <div><p className="text-xs font-semibold uppercase tracking-wider text-muted">Qué pasó</p><p className="mt-1 whitespace-pre-wrap">{r.detail}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wider text-muted">Qué solicita</p><p className="mt-1 whitespace-pre-wrap">{r.request}</p></div>
              </div>
              <div className="lg:col-span-2">
                {r.status === "respondido" ? (
                  <div className="rounded-box bg-sb-low p-4 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Respuesta · {r.respondedAt}</p>
                    <p className="mt-1 whitespace-pre-wrap">{r.response}</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <TextField value={text} onChange={setText}>
                      <Label>Respuesta al cliente</Label>
                      <TextArea rows={3} placeholder="Explica la solución. Envíala también al cliente por su correo o WhatsApp." />
                    </TextField>
                    <Button className="self-start rounded-full" isPending={pending} onPress={() => start(async () => { notify(await answerClaim(r.id, text)); })}>
                      <MessageSquareReply className="size-4" /> Registrar respuesta
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
);
