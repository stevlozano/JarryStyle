"use client";

import { useEffect, useRef, useState } from "react";
import { HEAD_SHAPES, type CutStyle } from "../shapes";
import { hairAt, mix, sstep, type Head } from "./hair-model";
import { CUT_PHOTOS } from "../cut-photos";

/**
 * Vista 2D del corte (frente y perfil) para equipos sin 3D o lentos. Se dibuja píxel a píxel en un
 * canvas con el mismo modelo de pelo que la vista 3D, así que muestra el mismo volumen, degradado y flequillo.
 * No usa WebGL ni descarga nada; se redibuja solo cuando cambia el corte o la forma del rostro.
 */

const SKIN: RGB = [216, 196, 178];
const HAIR: RGB = [42, 35, 31];
const HAIR_HI: RGB = [96, 82, 72];
const BEARD: RGB = [31, 25, 22];
type RGB = [number, number, number];
const L = norm([0.45, 0.55, 0.7]);

function norm(v: number[]) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Ancho de la cabeza a cada altura según la forma del rostro (frente, pómulos, mandíbula) */
function widthAt(y: number, h: Head) {
  const wf = y < 0 ? mix(1, mix(1, h.jaw, 0.85), sstep(-0.15, -0.9, y)) : mix(1, h.forehead, sstep(0.25, 0.8, y));
  return h.width * wf;
}

function draw(cv: HTMLCanvasElement, head: Head, style: CutStyle | null, view: "front" | "side") {
  const W = cv.width, H = cv.height;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const S = H * 0.34; // radio de la cabeza en píxeles
  const cx = W / 2, cy = H * 0.47;
  // En perfil: la nuca sale más que la cara arriba, pero abajo se recoge hacia el cuello; el mentón baja adelante
  const depth = (z: number, y: number) => (z < 0 ? 1.1 * mix(1, 0.5, sstep(-0.1, -0.85, y)) : 0.98 * mix(1, 0.82, sstep(-0.35, -1, y)));

  for (let py = 0; py < H; py++) {
    const Y = -(py - cy) / S / head.len;
    for (let px = 0; px < W; px++) {
      const X = (px - cx) / S;
      let nx: number, ny: number, nz: number, inside: boolean, rr: number;
      if (view === "front") {
        const w = widthAt(Y, head);
        const x = X / w;
        rr = Math.hypot(x, Y);
        inside = rr <= 1;
        const z = inside ? Math.sqrt(1 - rr * rr) : 0;
        [nx, ny, nz] = inside ? [x, Y, z] : [x / rr, Y / rr, 0];
      } else {
        const z = X / depth(X, Y);
        rr = Math.hypot(z, Y);
        inside = rr <= 1;
        const x = inside ? Math.sqrt(1 - rr * rr) : 0;
        [nx, ny, nz] = inside ? [x, Y, z] : [0, Y / rr, z / rr];
      }
      const hv = style ? hairAt(nx, ny, nz, style, Y) : null;
      const t = hv && hv.mask > 0.3 ? hv.t : 0;
      // Fuera de la cabeza: el volumen del pelo (silueta)
      if (!inside && !(hv && hv.mask > 0.3 && rr < 1 + t * 1.05)) continue;
      const shade = 0.5 + 0.5 * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      let c: RGB = [SKIN[0] * shade, SKIN[1] * shade, SKIN[2] * shade];
      if (hv && hv.mask > 0.02) {
        const solid = sstep(0.004, 0.05, hv.t);
        // Mechones: vetas en la dirección del peinado con ruido fino
        const n = 0.75 + 0.25 * Math.sin(px * 0.9 + Math.sin(py * 0.15) * 4) * (0.6 + 0.4 * hash(px, py));
        const base = hv.beard > 0.5 ? BEARD : HAIR;
        const hc: RGB = [mix(base[0], HAIR_HI[0], n * 0.35), mix(base[1], HAIR_HI[1], n * 0.35), mix(base[2], HAIR_HI[2], n * 0.35)];
        const a = Math.min(1, hv.mask * mix(0.5, 1, solid));
        c = [mix(c[0], hc[0] * (0.6 + 0.5 * shade), a), mix(c[1], hc[1] * (0.6 + 0.5 * shade), a), mix(c[2], hc[2] * (0.6 + 0.5 * shade), a)];
      }
      const o = (py * W + px) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  ctx.clearRect(0, 0, W, H);
  ctx.putImageData(img, 0, 0);

  // Rasgos encima (ojos, nariz, boca) y orejas/cuello detrás
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(70,52,44,0.75)";
  ctx.lineWidth = Math.max(1.5, S * 0.025);
  const P = (x: number, y: number) => [cx + x * S, cy - y * S * head.len] as const;
  if (view === "front") {
    const w = widthAt(0.1, head);
    for (const sx of [-1, 1]) {
      const [ex, ey] = P(sx * 0.32 * w, 0.08);
      ctx.beginPath(); ctx.ellipse(ex, ey, S * 0.11, S * 0.035, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
    }
    const [n1x, n1y] = P(0, 0.02), [n2x, n2y] = P(0.06, -0.22);
    ctx.beginPath(); ctx.moveTo(n1x, n1y); ctx.quadraticCurveTo(n2x + S * 0.03, n2y, n2x - S * 0.06, n2y); ctx.stroke();
    const [mx, my] = P(0, -0.42);
    ctx.beginPath(); ctx.moveTo(mx - S * 0.13, my); ctx.quadraticCurveTo(mx, my + S * 0.04, mx + S * 0.13, my); ctx.stroke();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = `rgb(${SKIN.map((v) => v * 0.8).join(",")})`;
    for (const sx of [-1, 1]) {
      const [ex, ey] = P(sx * (widthAt(-0.05, head) + 0.02), -0.05);
      ctx.beginPath(); ctx.ellipse(ex, ey, S * 0.08, S * 0.17, 0, 0, Math.PI * 2); ctx.fill();
    }
    const [nx0, ny0] = P(-0.42, -0.6);
    ctx.fillRect(nx0, ny0, S * 0.84, H - ny0);
  } else {
    const [ex, ey] = P(0.62, 0.08);
    ctx.beginPath(); ctx.moveTo(ex - S * 0.06, ey); ctx.lineTo(ex + S * 0.05, ey); ctx.stroke();
    // Nariz y labios de perfil
    ctx.fillStyle = `rgb(${SKIN.map((v) => v * 0.92).join(",")})`;
    const [a1x, a1y] = P(0.93, 0.02), [a2x, a2y] = P(1.13, -0.2), [a3x, a3y] = P(0.95, -0.25);
    ctx.beginPath(); ctx.moveTo(a1x, a1y); ctx.lineTo(a2x, a2y); ctx.lineTo(a3x, a3y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgb(${SKIN.map((v) => v * 0.78).join(",")})`;
    const [ox, oy] = P(-0.02, -0.05);
    ctx.beginPath(); ctx.ellipse(ox, oy, S * 0.1, S * 0.18, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = `rgb(${SKIN.map((v) => v * 0.8).join(",")})`;
    const [nx0, ny0] = P(-0.42, -0.5);
    ctx.fillRect(nx0, ny0, S * 0.62, H - ny0);
  }
  ctx.restore();
}

/** Nombre de la foto pregenerada (cabeza escaneada con el corte) en public/cuts */
export function cutPhotoName(shape: string, cut: string, view: "front" | "side") {
  const slug = cut.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${shape}-${slug}-${view}`;
}

/**
 * Vista 2D: foto real del corte (Pexels). Si no hay o no carga, fotos pregeneradas con la cabeza 3D
 * (frente y perfil); y si tampoco, se dibuja el corte en el canvas como respaldo. No usa WebGL.
 */
export function Head2D({ shape, cut, cutName, className }: { shape: string; cut: CutStyle | null; cutName?: string | null; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [realFailed, setRealFailed] = useState<string | null>(null);
  const key = cutName ? `${shape}|${cutName}` : null;
  const real = cutName ? CUT_PHOTOS[cutName] : undefined;
  // 1) Foto real del corte (Pexels)
  if (cutName && real?.length && realFailed !== cutName) {
    return (
      <div className={className}>
        <div className={`grid size-full gap-0.5 overflow-hidden ${real.length > 1 ? "grid-cols-2" : ""}`}>
          {real.map((ph) => (
            <figure key={`${cutName}-${ph.src}`} className="relative min-h-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- foto estática liviana, sin optimizador */}
              <img src={ph.src} alt={`Corte ${cutName}`} onError={() => setRealFailed(cutName)} decoding="async"
                style={{ objectPosition: ph.pos ?? "50% 25%", transform: ph.zoom ? `scale(${ph.zoom})` : undefined, transformOrigin: ph.pos ?? "50% 25%" }}
                className="size-full animate-[sb-fade-in_350ms_ease-out] object-cover" />
            </figure>
          ))}
        </div>
        {/* Oscurece arriba y abajo para que se lean los textos encima */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.55),transparent_30%,transparent_70%,rgba(0,0,0,0.7))]" />
        <p className="pointer-events-none absolute right-3 top-3 max-w-[45%] truncate text-right text-[10px] text-white/60">
          Foto: {[...new Set(real.map((ph) => ph.by))].join(", ")} / Pexels
        </p>
      </div>
    );
  }
  // 2) Foto de la cabeza 3D con el corte, generada de antemano
  if (cutName && failed !== key) {
    return (
      <div className={className}>
        <div className="grid h-full grid-cols-2 gap-1 px-2 pb-12 pt-12">
          {(["front", "side"] as const).map((v) => (
            <figure key={v} className="relative min-h-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática liviana, sin optimizador */}
              <img key={`${key}-${v}`} src={`/cuts/${cutPhotoName(shape, cutName, v)}.webp`} alt={`${cutName}, ${v === "front" ? "de frente" : "de perfil"}`}
                onError={() => setFailed(key)} decoding="async" className="size-full animate-[sb-fade-in_350ms_ease-out] object-contain [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" />
              <figcaption className="absolute inset-x-0 bottom-0 text-center text-[11px] text-white/55">{v === "front" ? "Frente" : "Perfil"}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    );
  }
  return <Head2DDrawn shape={shape} cut={cut} className={className} />;
}

function Head2DDrawn({ shape, cut, className }: { shape: string; cut: CutStyle | null; className?: string }) {
  const front = useRef<HTMLCanvasElement>(null);
  const side = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const head = HEAD_SHAPES[shape] ?? HEAD_SHAPES.oval;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    for (const [ref, view] of [[front, "front"], [side, "side"]] as const) {
      const cv = ref.current;
      if (!cv) continue;
      const r = cv.getBoundingClientRect();
      cv.width = Math.max(120, Math.round(r.width * dpr));
      cv.height = Math.max(150, Math.round(r.height * dpr));
      draw(cv, head, cut, view);
    }
  }, [shape, cut]);

  return (
    <div className={className}>
      <div className="grid h-full grid-cols-2 gap-1 px-3 pb-8 pt-14">
        {(["Frente", "Perfil"] as const).map((label, i) => (
          <figure key={label} className="relative min-h-0">
            <canvas ref={i ? side : front} className="size-full" aria-hidden />
            <figcaption className="absolute inset-x-0 bottom-0 text-center text-[11px] text-white/55">{label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
