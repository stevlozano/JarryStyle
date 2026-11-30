"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@heroui/react";
import { BellOff, BellRing, Send, Share, X } from "lucide-react";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { subscribePush, testPush, unsubscribePush } from "./actions";
import { registerSW } from "./app-launch";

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
  const reg = await registerSW();
  if (!reg) throw new Error("Service worker desactivado en desarrollo");
  return reg;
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
    // Celular: icono + título arriba (la X en la esquina), texto debajo y botones a todo el ancho.
    // PC (sm+): todo en una sola fila.
    <div className={cn("sb-card relative p-4", className)}>
      {dismissible && (
        <button type="button" aria-label="Ahora no" onClick={dismiss}
          className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-sb-variant transition-colors hover:bg-sb-low hover:text-sb-on sm:top-1/2 sm:-translate-y-1/2">
          <X className="size-4" />
        </button>
      )}
      <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4", dismissible && "sm:pr-10")}>
        <div className={cn("flex min-w-0 flex-1 items-start gap-3", dismissible && "pr-8 sm:pr-0")}>
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", state === "on" ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : state === "denied" ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-sb-low")}>
            {state === "denied" ? <BellOff className="size-4" /> : <BellRing className="size-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              {state === "on" ? "Notificaciones activadas" : state === "denied" ? "Notificaciones bloqueadas" : "Activa las notificaciones"}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-sb-variant [text-wrap:pretty]">
              {state === "ios-install" ? <>En iPhone: toca <Share className="inline size-3.5 align-[-2px]" /> Compartir → «Agregar a inicio», abre la app desde ahí y actívalas.</>
                : state === "denied" ? "Las bloqueaste en el navegador. Actívalas en los permisos del sitio (candado junto a la dirección)."
                : state === "unsupported" ? "Este navegador no admite notificaciones push."
                : TEXT[portal]}
            </p>
          </div>
        </div>
        {(state === "off" || state === "on") && (
          <div className={cn("grid gap-2 sm:flex sm:shrink-0", state === "on" ? "grid-cols-2" : "grid-cols-1")}>
            {state === "off" && (
              <Button className="h-11 w-full rounded-full sm:h-9 sm:w-auto" isPending={pending} onPress={enable}>
                <BellRing className="size-4" /> Activar notificaciones
              </Button>
            )}
            {state === "on" && (
              <>
                <Button variant="secondary" className="h-11 w-full rounded-full sm:h-9 sm:w-auto" isPending={pending} onPress={() => start(async () => { notify(await testPush(portal)); })}>
                  <Send className="size-4" /> Probar
                </Button>
                <Button variant="ghost" className="h-11 w-full rounded-full sm:h-9 sm:w-auto" isPending={pending} onPress={disable}>Desactivar</Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
