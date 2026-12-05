"use client";

import { useEffect, useRef } from "react";

/** Lo que la cámara le cuenta al anillo en cada cuadro (se lee por ref, sin re-render) */
export type RingState = {
  mode: "loading" | "search" | "track" | "done";
  /** Hacia dónde apunta la nariz en pantalla, -1…1 (ya con espejo) */
  dx: number;
  dy: number;
  /** 0…1: cuadros buenos acumulados */
  progress: number;
};

const N = 72; // marcas alrededor del círculo
const GREEN = [52, 199, 89];

/**
 * Anillo de marcas que se estiran hacia donde gira la cabeza y se encienden en verde
 * a medida que avanza la medición. Dibuja en un canvas a 60 fps con su propio bucle.
 */
export function FaceRing({ state, size }: { state: React.RefObject<RingState>; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = c.height = size * dpr;
    const ctx = c.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const len = new Float32Array(N).fill(0); // estiramiento suavizado por marca
    const lit = new Float32Array(N).fill(0); // verde suavizado por marca
    let progress = 0;
    let doneAt = 0;
    let raf = 0;
    const t0 = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const s = state.current;
      const t = (now - t0) / 1000;
      const S = size * dpr;
      const mid = S / 2;
      const inner = S * 0.395; // justo fuera del círculo de la cámara
      const base = S * 0.04;
      ctx.clearRect(0, 0, S, S);
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, S * 0.0085);

      progress += (s.progress - progress) * 0.18;
      if (s.mode === "done" && !doneAt) doneAt = now;
      if (s.mode !== "done") doneAt = 0;
      const dirMag = Math.min(1, Math.hypot(s.dx, s.dy) * 3.2);
      const dirAng = Math.atan2(s.dx, -s.dy); // 0 = arriba, sentido horario

      // Al terminar: las marcas se recogen hacia el círculo y se apagan
      const collapse = doneAt ? Math.min(1, (now - doneAt) / 550) : 0;
      const ease = 1 - Math.pow(1 - collapse, 3);

      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        let target = 0;
        if (s.mode === "track") {
          // Las marcas del lado al que mira la cabeza se alargan (como seguir el movimiento)
          const facing = Math.max(0, Math.cos(a - dirAng));
          target = Math.pow(facing, 3) * dirMag * 2.4 + 0.12 * Math.sin(t * 3 + i * 0.35) * 0.5;
        } else if (s.mode === "search" && !still) {
          // Barrido suave mientras busca un rostro
          const sweep = ((t * 0.9) % 1) * Math.PI * 2;
          const d = Math.abs(Math.atan2(Math.sin(a - sweep), Math.cos(a - sweep)));
          target = Math.max(0, 1 - d / 0.9) * 0.9;
        } else if (s.mode === "loading" && !still) {
          target = 0.25 + 0.25 * Math.sin(t * 2.4 - i * 0.26);
        }
        len[i] += (target - len[i]) * 0.2;
        const on = s.mode === "done" || i / N < progress ? 1 : 0;
        lit[i] += (on - lit[i]) * 0.25;

        const l = base * (1 + Math.max(0, len[i])) * (1 - ease * 0.35);
        const r0 = inner;
        const sin = Math.sin(a), cos = Math.cos(a);
        const g = lit[i];
        const alpha = (0.38 + 0.62 * Math.max(g, Math.min(1, len[i]))) * (1 - ease * 0.15);
        const rr = Math.round(255 + (GREEN[0] - 255) * g);
        const gg = Math.round(255 + (GREEN[1] - 255) * g);
        const bb = Math.round(255 + (GREEN[2] - 255) * g);
        ctx.strokeStyle = `rgba(${rr},${gg},${bb},${alpha})`;
        ctx.beginPath();
        ctx.moveTo(mid + sin * r0, mid - cos * r0);
        ctx.lineTo(mid + sin * (r0 + l), mid - cos * (r0 + l));
        ctx.stroke();
      }

      // Visto bueno: círculo verde que crece y un check que se dibuja
      if (doneAt) {
        const k = Math.min(1, Math.max(0, (now - doneAt - 250) / 450));
        if (k > 0) {
          const e = 1 - Math.pow(1 - k, 3);
          const R = S * 0.11 * (0.6 + 0.4 * e);
          ctx.fillStyle = `rgba(${GREEN.join(",")},${0.95 * e})`;
          ctx.beginPath();
          ctx.arc(mid, mid, R, 0, Math.PI * 2);
          ctx.fill();
          const p = Math.min(1, k * 1.4);
          const pts: [number, number][] = [[-0.42, 0.02], [-0.12, 0.32], [0.45, -0.3]];
          ctx.strokeStyle = "white";
          ctx.lineWidth = S * 0.018;
          ctx.beginPath();
          ctx.moveTo(mid + pts[0][0] * R, mid + pts[0][1] * R);
          const seg1 = Math.min(1, p / 0.4);
          ctx.lineTo(mid + (pts[0][0] + (pts[1][0] - pts[0][0]) * seg1) * R, mid + (pts[0][1] + (pts[1][1] - pts[0][1]) * seg1) * R);
          if (p > 0.4) {
            const seg2 = (p - 0.4) / 0.6;
            ctx.lineTo(mid + (pts[1][0] + (pts[2][0] - pts[1][0]) * seg2) * R, mid + (pts[1][1] + (pts[2][1] - pts[1][1]) * seg2) * R);
          }
          ctx.stroke();
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, size]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="pointer-events-none relative" aria-hidden />;
}
