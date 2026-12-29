"use client";
import { useCallback, useEffect, useState, useTransition } from "react";
import { notify } from "@/lib/notify";
import { subscribePush, testPush, unsubscribePush } from "./actions";
import { isStandalone, registerSW } from "./app-launch";

export type Portal = "client" | "admin" | "dev";
export type PushState = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "", EVT = "js-push";
function keyBytes(base64: string) {
  const raw = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
async function registration() {
  const reg = await registerSW();
  if (!reg) throw new Error("Service worker desactivado en desarrollo");
  return reg;
}
async function detect(portal: Portal): Promise<PushState> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !KEY) return isIOS() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const sub = await (await registration()).pushManager.getSubscription();
  if (!sub || Notification.permission !== "granted") return "off";
  // Ya suscrito: lo vincula a la cuenta que ingresó (por si cambió de usuario en este equipo)
  await subscribePush(portal, sub.toJSON());
  return "on";
}
/** Notificaciones push reales de este equipo. Todos los botones de la pantalla quedan sincronizados. */
export function usePush(portal: Portal) {
  const [state, setState] = useState<PushState>("loading"), [pending, start] = useTransition();
  useEffect(() => {
    let alive = true;
    detect(portal).then((s) => alive && setState(s), () => alive && setState("unsupported"));
    const sync = (e: Event) => setState((e as CustomEvent<PushState>).detail);
    window.addEventListener(EVT, sync);
    return () => { alive = false; window.removeEventListener(EVT, sync); };
  }, [portal]);
  const share = (s: PushState) => window.dispatchEvent(new CustomEvent(EVT, { detail: s }));
  const enable = useCallback(() => start(async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { share(perm === "denied" ? "denied" : "off"); return; }
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
      if (notify(await subscribePush(portal, sub.toJSON()))) share("on");
    } catch { notify({ ok: false, error: "El navegador no pudo activar las notificaciones. Revisa tu internet y vuelve a intentar." }); }
  }), [portal]);
  const disable = useCallback(() => start(async () => {
    try {
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) { await unsubscribePush(sub.endpoint); await sub.unsubscribe(); }
      notify({ ok: true, message: "Notificaciones desactivadas en este equipo" });
      share("off");
    } catch { notify({ ok: false, error: "No se pudieron desactivar. Intenta otra vez." }); }
  }), []);
  const test = useCallback(() => start(async () => {
    const first = await testPush(portal);
    if (first.ok) { notify(first); return; }
    // El navegador a veces anula la suscripción sin avisar: se crea otra y se reintenta
    try {
      const reg = await registration();
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) });
      await subscribePush(portal, sub.toJSON());
      notify(await testPush(portal));
    } catch { notify({ ok: false, error: "No se pudo enviar la prueba. Apaga y vuelve a activar las notificaciones." }); }
  }), [portal]);
  return { state, pending, enable, disable, test };
}
