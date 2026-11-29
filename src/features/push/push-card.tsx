"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@heroui/react";
import { BellOff, BellRing, Send, Share, X } from "lucide-react";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { subscribePush, testPush, unsubscribePush } from "./actions";

type Portal = "client" | "admin" | "dev";
type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const TEXT: Record<Portal, string> = {
  client: "Recibe el aviso de tu cita 24 h y 2 h antes, aunque tengas la web cerrada.",
  admin: "Te avisamos al instante cuando alguien reserva o cancela, y cuando vence tu plan.",
  dev: "Te avisamos cuando un plan está por vencer, vence o se paga.",
};

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/**
 * Activar notificaciones push en este dispositivo (como una app).
 * `dismissible`: aviso en el panel que se puede cerrar; sin él, control fijo para Configuración.
 */
export function PushCard({ portal, dismissible = false, className }: { portal: Portal; dismissible?: boolean; className?: string }) {
  const [state, setState] = useState<State>("loading");
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  const storeKey = `js-push-dismiss-${portal}`;

  useEffect(() => {
    let alive = true;
    (async () => {
      let next: State;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !KEY) {
        next = isIOS() && !isStandalone() ? "ios-install" : "unsupported";
      } else if (Notification.permission === "denied") next = "denied";
      else {
        const reg = await registration();
        const sub = await reg.pushManager.getSubscription();
        // Ya suscrito: lo vuelve a vincular a la cuenta con sesión (por si cambió de usuario)
        if (sub && Notification.permission === "granted") { await subscribePush(portal, sub.toJSON()); next = "on"; }
        else next = "off";
      }
      let dismissed = false;
      try { dismissed = localStorage.getItem(storeKey) === "1"; } catch { /* sin almacenamiento */ }
      if (alive) { setState(next); setHidden(dismissible && dismissed); }
    })().catch(() => alive && setState("unsupported"));
    return () => { alive = false; };
  }, [portal, dismissible, storeKey]);

  const enable = () => start(async () => {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
    const reg = await registration();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
    if (notify(await subscribePush(portal, sub.toJSON()))) setState("on");
  });

  const disable = () => start(async () => {
    const sub = await (await registration()).pushManager.getSubscription();
    if (sub) { await unsubscribePush(sub.endpoint); await sub.unsubscribe(); }
    notify({ ok: true, message: "Notificaciones desactivadas en este dispositivo" });
    setState("off");
  });

  const dismiss = () => { try { localStorage.setItem(storeKey, "1"); } catch { /* */ } setHidden(true); };

  if (state === "loading" || hidden) return null;
  // En el aviso del panel solo molestamos si aún se puede activar
  if (dismissible && state !== "off" && state !== "ios-install") return null;

  return (
    <div className={cn("sb-card flex flex-wrap items-center gap-3 p-4", className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sb-low">
        {state === "on" ? <BellRing className="size-4" /> : state === "denied" ? <BellOff className="size-4" /> : <BellRing className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {state === "on" ? "Notificaciones activadas" : state === "denied" ? "Notificaciones bloqueadas" : "Activa las notificaciones"}
        </p>
        <p className="text-[12px] text-sb-variant">
          {state === "ios-install" ? <>En iPhone: toca <Share className="inline size-3" /> Compartir → «Agregar a inicio», abre la app desde ahí y actívalas.</>
            : state === "denied" ? "Las bloqueaste en el navegador. Actívalas en los permisos del sitio (candado junto a la dirección)."
            : state === "unsupported" ? "Este navegador no admite notificaciones push."
            : TEXT[portal]}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        {state === "off" && <Button size="sm" className="rounded-full" isPending={pending} onPress={enable}><BellRing className="size-3.5" /> Activar</Button>}
        {state === "on" && (
          <>
            <Button size="sm" variant="secondary" className="rounded-full" isPending={pending} onPress={() => start(async () => { notify(await testPush(portal)); })}><Send className="size-3.5" /> Probar</Button>
            <Button size="sm" variant="ghost" className="rounded-full" isPending={pending} onPress={disable}>Desactivar</Button>
          </>
        )}
        {dismissible && <Button size="sm" variant="ghost" isIconOnly aria-label="Ahora no" onPress={dismiss}><X className="size-4" /></Button>}
      </div>
    </div>
  );
}
