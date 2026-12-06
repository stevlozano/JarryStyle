"use client";

import { useState } from "react";
import { LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { CutReference } from "./cut-reference";

type SimTask = { status: "idle" } | { status: "loading" } | { status: "ok"; data: string } | { status: "error"; error: string };

/**
 * Vista 2D del corte: «En su foto» (la IA pinta el corte sobre la foto del cliente) o «Referencia»
 * (foto real del corte). Sin IA, solo la referencia.
 */
export function CutPreview({ ai, cutName, refImage, photo, sim, canSimulate, aiNote, onSimulate, className }: {
  /** El cliente aceptó la IA */
  ai: boolean;
  cutName: string;
  /** Foto propia del corte (los cortes del Catálogo del panel); si no, la de referencia de la guía */
  refImage?: string;
  /** Foto del cliente (data URL) */
  photo: string;
  sim: SimTask | undefined;
  /** La foto ya está lista para la IA */
  canSimulate: boolean;
  /** Si la IA no está disponible, por qué (se muestra en vez del botón) */
  aiNote: string | null;
  onSimulate: () => void;
  className?: string;
}) {
  const [view, setView] = useState<"ia" | "ref">(ai ? "ia" : "ref");
  const shown = ai ? view : "ref";
  const s = sim ?? { status: "idle" as const };

  return (
    <div className={cn("relative", className)}>
      {shown === "ref" ? (
        refImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto del servicio del Catálogo (R2 o Pexels)
          <img src={refImage} alt={`Corte ${cutName}`} decoding="async" className="size-full animate-[sb-fade-in_350ms_ease-out] object-cover object-[50%_25%]" />
        ) : <CutReference cutName={cutName} className="size-full" />
      ) : (
        <div className="relative size-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto local del cliente o imagen devuelta por la IA */}
          <img key={s.status === "ok" ? `${cutName}-sim` : "orig"} src={s.status === "ok" ? s.data : photo} alt={s.status === "ok" ? `Simulación: ${cutName}` : "Foto del cliente"}
            className={cn("size-full animate-[sb-fade-in_400ms_ease-out] object-cover object-top transition-[filter] duration-500", s.status === "loading" && "blur-sm brightness-75", s.status !== "ok" && "opacity-90")} />
          {s.status !== "ok" && (
            <div className="absolute inset-0 grid place-items-center bg-black/35 p-6 text-center">
              {s.status === "loading" ? (
                <div className="space-y-2">
                  <LoaderCircle className="mx-auto size-8 animate-spin" />
                  <p className="font-semibold">Creando su nuevo corte…</p>
                  <p className="text-xs text-white/70">Tarda unos 10 a 20 segundos</p>
                </div>
              ) : s.status === "error" ? (
                <div className="max-w-xs space-y-3">
                  <p className="text-sm">{s.error}</p>
                  <button type="button" onClick={onSimulate} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-black active:scale-95">
                    <RotateCcw className="size-4" /> Intentar de nuevo
                  </button>
                </div>
              ) : aiNote ? (
                <p className="max-w-xs text-sm text-white/85">{aiNote}</p>
              ) : (
                <button type="button" onClick={onSimulate} disabled={!canSimulate}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black shadow-lg transition active:scale-95 disabled:opacity-60">
                  {canSimulate ? <Sparkles className="size-4" /> : <LoaderCircle className="size-4 animate-spin" />}
                  {canSimulate ? "Ver este corte en su foto" : "Preparando la foto…"}
                </button>
              )}
            </div>
          )}
          {s.status === "ok" && <p className="pointer-events-none absolute bottom-3 right-3 text-[10px] text-white/70">Simulación con IA · orientativa</p>}
        </div>
      )}

      {ai && (
        <div className="absolute bottom-3 left-3 flex rounded-full bg-black/45 p-0.5 backdrop-blur" role="group" aria-label="Tipo de vista">
          {([["ia", "En su foto"], ["ref", "Referencia"]] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={shown === k} onClick={() => setView(k)}
              className={cn("h-9 rounded-full px-3 text-xs font-semibold transition-colors", shown === k ? "bg-white text-black" : "text-white/80")}>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
