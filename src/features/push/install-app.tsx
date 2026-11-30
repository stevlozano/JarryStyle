"use client";

import { useEffect, useState } from "react";
import { Check, Download, Share } from "lucide-react";
import { cn } from "@/lib/cn";
import { APP_KEY, isInstalled, isStandalone, launchedApp } from "./app-launch";

type Portal = "client" | "admin" | "dev";
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const NAME: Record<Portal, string> = { client: "Jarry Style", admin: "Jarry Barbero", dev: "Jarry Dev" };
// Una marca por app: tener instalada la de clientes no cuenta para la del barbero (ni al revés)
// (v2: se ignoran las marcas antiguas, que podían mezclar apps)
const flag = (p: Portal) => `js-app-installed-v2-${APP_KEY[p]}`;
const remember = (p: Portal) => { try { localStorage.setItem(flag(p), "1"); } catch { /* sin almacenamiento */ } };
const forget = (p: Portal) => { try { localStorage.removeItem(flag(p)); } catch { /* sin almacenamiento */ } };
const known = (p: Portal) => { try { return localStorage.getItem(flag(p)) === "1"; } catch { return false; } };

/**
 * «Instalar app»: clientes, barbero y dev son tres apps separadas y cada una sabe si ELLA está instalada:
 * - dentro de una app instalada: solo cuenta si es esta app (marca «?app=» con la que se abrió);
 * - en el navegador: se pregunta por esta app en concreto (getInstalledRelatedApps);
 * - iPhone no lo informa: botón «Ya la instalé», guardado solo para esta app.
 */
export function InstallApp({ portal, dark = false, className }: { portal: Portal; dark?: boolean; className?: string }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");

  useEffect(() => {
    let alive = true;
    // El service worker hace la web instalable (y recibe las notificaciones push)
    navigator.serviceWorker?.register("/sw.js", { scope: "/" }).catch(() => {});
    const key = APP_KEY[portal];
    const launched = launchedApp();

    if (isStandalone()) {
      // Estamos dentro de una app: si es esta misma, queda registrada como instalada.
      // Si es otra (p. ej. la de clientes mostrando el login del barbero), no se marca nada.
      if (launched === key) remember(portal);
      return; // desde dentro de una app no se puede instalar otra: no mostramos el botón
    }

    const onPrompt = (e: Event) => { e.preventDefault(); if (!alive) return; setPrompt(e as PromptEvent); setMode("prompt"); };
    const onInstalled = () => { remember(portal); setMode("hidden"); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    (async () => {
      const installed = await isInstalled(key);
      if (!alive) return;
      if (installed === true) { remember(portal); setMode("hidden"); return; }
      if (installed === false) forget(portal); // la desinstalaron: se puede volver a ofrecer
      if (installed === null && known(portal)) return; // navegador sin consulta: confiamos en lo recordado
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (ios) setMode("ios");
    })();

    return () => { alive = false; window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, [portal]);

  if (mode === "hidden") return null;
  const tone = dark ? "bg-white/[0.07] text-white hover:bg-white/10" : "bg-sb-low hover:bg-sb-container";

  if (mode === "ios") {
    return (
      <div className={cn("flex items-start gap-2 rounded-2xl px-4 py-3 text-[12px] leading-relaxed", tone, className)}>
        <Download className="mt-0.5 size-4 shrink-0" />
        <span className="flex-1">Instala <b>{NAME[portal]}</b>: toca <Share className="inline size-3.5" /> Compartir → «Agregar a inicio».</span>
        <button type="button" className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 font-medium underline-offset-2 hover:underline"
          onClick={() => { remember(portal); setMode("hidden"); }}>
          <Check className="size-3.5" /> Ya la instalé
        </button>
      </div>
    );
  }
  return (
    <button type="button" className={cn("flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-medium transition-colors", tone, className)}
      onClick={async () => {
        if (!prompt) return;
        await prompt.prompt();
        const r = await prompt.userChoice;
        if (r.outcome === "accepted") { remember(portal); setMode("hidden"); }
        setPrompt(null);
      }}>
      <Download className="size-4" /> Instalar app {NAME[portal]}
    </button>
  );
}

/** En el layout raíz: guarda con qué app (cliente, barbero o dev) se abrió esta ventana, sea cual sea la pantalla. */
export function AppLaunchMarker() {
  useEffect(() => { launchedApp(); }, []);
  return null;
}
