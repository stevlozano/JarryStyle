"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/cn";
import type { CutStyle } from "../shapes";
import { decideView, markSlow, rememberView, type Decision, type ViewMode } from "../device";
import { Head2D } from "./head-2d";

// three.js solo se descarga si este equipo va a usar el 3D
const Head3D = dynamic(() => import("./head-3d"), {
  ssr: false,
  loading: () => <div className="grid size-full place-items-center text-xs text-white/60">Cargando vista 3D…</div>,
});

/**
 * Vista del corte que se adapta al equipo: 3D completo, 3D liviano o 2D (frente y perfil).
 * Si el 3D va lento, cambia sola a 2D y lo recuerda; el barbero puede cambiar a mano con el botón.
 */
export function CutView({ shape, cut, cutName, className }: { shape: string; cut: CutStyle | null; cutName?: string | null; className?: string }) {
  const [view, setView] = useState<Decision | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se mide el equipo una vez, ya en el navegador
    setView(decideView());
  }, []);

  const pick = (mode: ViewMode) => {
    rememberView(mode);
    setView(decideView());
  };
  const slow = useCallback(() => {
    // Si el barbero eligió 3D a mano, se respeta
    setView((v) => {
      if (!v || v.manual) return v;
      markSlow();
      return decideView();
    });
  }, []);

  return (
    <div className={cn("relative", className)}>
      {view?.mode === "3d" && <Head3D key={view.quality} shape={shape} cut={cut} quality={view.quality} onSlow={slow} className="size-full" />}
      {view?.mode === "2d" && <Head2D shape={shape} cut={cut} cutName={cutName} className="size-full" />}

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
        <p className="pointer-events-none min-w-0 text-[11px] leading-tight text-white/55">
          {view?.mode === "3d" ? "Gira con el dedo · cabeza: L. Perry-Smith (CC BY)" : (view?.reason ?? "Vista 2D")}
        </p>
        {view && (
          <div className="flex shrink-0 rounded-full bg-white/10 p-0.5 backdrop-blur" role="group" aria-label="Tipo de vista">
            {(["3d", "2d"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={view.mode === m} onClick={() => view.mode !== m && pick(m)}
                className={cn("h-8 min-w-11 rounded-full px-2.5 text-xs font-semibold transition-colors", view.mode === m ? "bg-white text-black" : "text-white/75")}>
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
