"use client";

import { useEffect, useState } from "react";
import { Check, Download, Share } from "lucide-react";
import { cn } from "@/lib/cn";

type Portal = "client" | "admin" | "dev";
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const NAME: Record<Portal, string> = { client: "Jarry Style", admin: "Jarry Barbero", dev: "Jarry Dev" };
const flag = (p: Portal) => `js-installed-${p}`;
const remember = (p: Portal) => { try { localStorage.setItem(flag(p), "1"); } catch { /* sin almacenamiento */ } };
const known = (p: Portal) => { try { return localStorage.getItem(flag(p)) === "1"; } catch { return false; } };

/**
 * «Instalar app»: cada sección (clientes, barbero, dev) se instala como una app aparte.
 * Detecta si ya está instalada y entonces no vuelve a pedirlo:
 * - abierta como app (pantalla completa) → lo recuerda en este dispositivo;
 * - evento «appinstalled» del navegador → lo recuerda;
 * - Chrome/Edge no ofrecen instalar lo que ya está instalado → el botón no aparece;
 * - iPhone no avisa: botón «Ya la instalé» para no volver a mostrarlo.
 */
export function InstallApp({ portal, dark = false, className }: { portal: Portal; dark?: boolean; className?: string }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");

  useEffect(() => {
    // El service worker hace la web instalable (y recibe las notificaciones push)
    navigator.serviceWorker?.register("/sw.js", { scope: "/" }).catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) { remember(portal); return; } // estamos dentro de la app instalada
    if (known(portal)) return;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- detección única del dispositivo en el cliente
    if (ios) setMode("ios");
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); setMode("prompt"); };
    const onInstalled = () => { remember(portal); setMode("hidden"); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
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
