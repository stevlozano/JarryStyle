"use client";
import { Button } from "@heroui/react";
import { BellOff, BellRing, Send, Share } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/cn";
import { usePush, type Portal, type PushState } from "./use-push";

const TEXT: Record<Portal, string> = {
  client: "Recibe el aviso de tu cita 24 h y 2 h antes, aunque tengas la web cerrada.",
  admin: "Te avisamos al instante cuando alguien reserva o cancela, y cuando vence tu plan.",
  dev: "Te avisamos cuando un plan está por vencer, vence o se paga.",
};
export function PushHelp({ state, portal }: { state: PushState; portal: Portal }) {
  return state === "ios-install" ? <>En iPhone: toca <Share className="inline size-3.5 align-[-2px]" /> Compartir → «Agregar a inicio», abre la app desde ahí y actívalas.</>
    : state === "denied" ? "Están bloqueadas en el navegador. Toca el candado junto a la dirección, permite las notificaciones y recarga la página."
    : state === "unsupported" ? "Este navegador no admite notificaciones push." : TEXT[portal];
}
/** Interruptor de notificaciones de este equipo. */
export function PushCard({ portal, className }: { portal: Portal; className?: string }) {
  const { state, pending, enable, disable, test } = usePush(portal), on = state === "on";
  return (
    <section className={cn("sb-card flex flex-wrap items-center gap-4 p-5", className)} aria-busy={state === "loading"}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl transition-colors", on ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : state === "denied" ? "bg-red-500/10 text-red-700 dark:text-red-300" : "bg-sb-container")}>{state === "denied" ? <BellOff className="size-5" /> : <BellRing className="size-5" />}</span>
      <div className="min-w-48 flex-1"><h3 className="text-sm font-semibold">Notificaciones en este equipo</h3><p className="mt-0.5 text-[12.5px] leading-relaxed text-sb-variant"><PushHelp state={state} portal={portal} /></p></div>
      <div className="flex items-center gap-3">
        {on && <Button size="sm" variant="secondary" isDisabled={pending} onPress={test}><Send className="size-4" /> Probar</Button>}
        <Toggle label={pending ? "Un momento…" : on ? "Activadas" : "Desactivadas"} value={on} disabled={pending || (state !== "on" && state !== "off")} onChange={(v) => (v ? enable() : disable())} />
      </div>
    </section>
  );
}
