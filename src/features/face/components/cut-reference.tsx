"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { CUT_PHOTOS } from "../cut-photos";

/** Foto real de referencia del corte (Pexels), con crédito al fotógrafo. Sin WebGL: liviana en cualquier equipo */
export function CutReference({ cutName, className }: { cutName: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const photos = CUT_PHOTOS[cutName] ?? [];
  if (!photos.length || failed === cutName)
    return <div className={cn("grid place-items-center p-6 text-center text-sm text-white/60", className)}>Sin foto de referencia para este corte</div>;
  return (
    <div className={cn("relative", className)}>
      <div className={cn("grid size-full gap-0.5 overflow-hidden", photos.length > 1 && "grid-cols-2")}>
        {photos.map((ph) => (
          <figure key={`${cutName}-${ph.src}`} className="relative min-h-0 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto estática liviana, sin optimizador */}
            <img src={ph.src} alt={`Corte ${cutName}`} onError={() => setFailed(cutName)} decoding="async"
              style={{ objectPosition: ph.pos ?? "50% 25%", transform: ph.zoom ? `scale(${ph.zoom})` : undefined, transformOrigin: ph.pos ?? "50% 25%" }}
              className="size-full animate-[sb-fade-in_350ms_ease-out] object-cover" />
          </figure>
        ))}
      </div>
      <p className="pointer-events-none absolute bottom-3 right-3 max-w-[60%] truncate text-right text-[10px] text-white/70">
        Foto: {[...new Set(photos.map((ph) => ph.by))].join(", ")} / Pexels
      </p>
    </div>
  );
}
