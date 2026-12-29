"use client";
import { useSyncExternalStore, useState } from "react";
import { Button, Modal } from "@heroui/react";
import { motion } from "motion/react";
import { BellRing } from "lucide-react";
import { PushHelp } from "./push-card";
import { usePush, type Portal } from "./use-push";
const none = () => () => {};
// Se recuerda en la página: borrar la marca no cierra el aviso a media activación
let asked = false;
const justIn = () => (asked ||= document.cookie.includes("js_fresh=1"));
const ITEMS: Record<Portal, string[]> = {
  client: ["Tu cita, 24 horas y 2 horas antes", "Si la barbería cancela tu reserva"],
  admin: ["Alguien reserva o cancela", "Tu plan está por vencer"],
  dev: ["Un plan está por vencer o venció", "Un plan se pagó"],
};
/** Recién ingresaste y este equipo no tiene avisos: te lo pide una vez por ingreso. */
export function PushPrompt({ portal }: { portal: Portal }) {
  const fresh = useSyncExternalStore(none, justIn, () => false);
  const { state, pending, enable } = usePush(portal), [closed, setClosed] = useState(false);
  const seen = () => { document.cookie = "js_fresh=; path=/; max-age=0"; }, close = () => { seen(); asked = false; setClosed(true); };
  if (fresh && !closed && state === "on") setClosed(true); // ya activadas: no vuelve a preguntar si luego las apaga
  const can = state === "off", open = fresh && !closed && (can || state === "denied" || state === "ios-install");
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={(v) => !v && close()}>
      <Modal.Container placement="center" className="p-4">
        <Modal.Dialog className="w-[calc(100vw-2rem)] max-w-sm rounded-[36px] text-center shadow-2xl">
          <Modal.CloseTrigger />
          <Modal.Body className="flex flex-col items-center gap-3 pt-6">
            <motion.span initial={{ scale: 0.6, rotate: -18 }} animate={{ scale: 1, rotate: [0, -14, 12, -8, 6, 0] }} transition={{ duration: 1.1, delay: 0.15 }} className="grid size-16 place-items-center rounded-full bg-sb-primary text-sb-on-primary"><BellRing className="size-7" /></motion.span>
            <Modal.Heading className="text-xl font-semibold tracking-tight">Activa tus notificaciones</Modal.Heading>
            <p className="text-sm leading-relaxed text-sb-variant">{can ? "Te llegan a este equipo como un mensaje, aunque tengas la página cerrada:" : <PushHelp state={state} portal={portal} />}</p>
            {can && <ul className="w-full rounded-box bg-sb-low px-4 py-3 text-left text-sm">{ITEMS[portal].map((x) => <li key={x} className="py-1">{x}</li>)}</ul>}
          </Modal.Body>
          <Modal.Footer className="flex-col gap-2">
            {can && <Button className="h-12 w-full" isPending={pending} onPress={() => { seen(); enable(); }}>Activar notificaciones</Button>}
            {pending && <p role="status" className="text-xs text-sb-variant">Conectando con tu navegador, puede tardar unos segundos…</p>}
            <Button variant="ghost" className="h-11 w-full" onPress={close}>{can ? "Ahora no" : "Entendido"}</Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
