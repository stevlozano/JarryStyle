"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ImageUp, Loader2, SwitchCamera, X } from "lucide-react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { loadLandmarker } from "../landmarker";
import { averageFeatures, LM, measure, poseFromMatrix, rollFromEyes, type Features, type Point, type Pose } from "../geometry";
import { cn } from "@/lib/cn";
import { FaceRing, type RingState } from "./face-ring";

export type Capture = {
  features: Features;
  landmarks: Point[];
  /** Foto JPEG en memoria (solo para el informe Word; nunca se sube) */
  image: string;
  width: number;
  height: number;
  source: "camera" | "photo";
  warnings: string[];
};

type Check = "luz" | "distancia" | "frente" | "centrado";
type Status = { face: boolean; ok: Record<Check, boolean>; hint: string; progress: number };

const NEEDED = 30; // cuadros buenos seguidos (~1 s)
const CHECK_LABEL: Record<Check, string> = { luz: "Luz", distancia: "Distancia", frente: "De frente", centrado: "Centrado" };
const EMPTY: Status = { face: false, ok: { luz: false, distancia: false, frente: false, centrado: false }, hint: "Cargando el analizador…", progress: 0 };

/** Revisa una toma: qué está bien y qué decirle al cliente */
function evaluate(lm: Point[], w: number, h: number, pose: Pose, lum: number | null) {
  const p = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h });
  const cheek = Math.hypot(p(LM.cheekR).x - p(LM.cheekL).x, p(LM.cheekR).y - p(LM.cheekL).y);
  const size = cheek / Math.min(w, h);
  const cx = (p(LM.cheekR).x + p(LM.cheekL).x) / 2 / w;
  const cy = (p(LM.top).y + p(LM.chin).y) / 2 / h;
  const ok: Record<Check, boolean> = {
    luz: lum == null || (lum > 60 && lum < 225),
    distancia: size > 0.35 && size < 0.85,
    frente: Math.abs(pose.yaw) < 12 && Math.abs(pose.pitch) < 20 && Math.abs(pose.roll) < 8,
    centrado: Math.abs(cx - 0.5) < 0.15 && Math.abs(cy - 0.5) < 0.18,
  };
  const hint = !ok.distancia
    ? size <= 0.35 ? "Acércate un poco" : "Aléjate un poco"
    : !ok.centrado ? "Centra el rostro en el círculo"
    : Math.abs(pose.roll) >= 8 ? "Endereza la cabeza"
    : !ok.frente ? "Mira de frente a la cámara"
    : !ok.luz ? (lum! <= 60 ? "Falta luz: acércate a la luz" : "Hay demasiada luz de frente")
    : "Quieto… midiendo";
  return { ok, hint };
}

export function FaceCamera({ onCapture, onClose }: { onCapture: (c: Capture) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [status, setStatus] = useState<Status>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const landmarker = useRef<FaceLandmarker | null>(null);
  const done = useRef(false);
  const ring = useRef<RingState>({ mode: "loading", dx: 0, dy: 0, progress: 0 });
  const facingRef = useRef(facing);
  useEffect(() => { facingRef.current = facing; }, [facing]);
  const [ringSize, setRingSize] = useState(0);

  // Tamaño del círculo: cabe en pantalla vertical y horizontal
  useEffect(() => {
    const fit = () => setRingSize(Math.round(Math.min(window.innerWidth * 0.72, 340, window.innerHeight * 0.46) / 0.72));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  /** Foto del cuadro actual, sin espejo (como la ve la cámara) */
  const snapshot = useCallback((src: CanvasImageSource, w: number, h: number) => {
    const c = document.createElement("canvas");
    const scale = Math.min(1, 1024 / Math.max(w, h));
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let alive = true;
    done.current = false;
    const good: Features[] = [];
    let lastLm: Point[] | null = null;
    let lastTime = -1;
    let frame = 0;
    let lum: number | null = null;
    let lastPaint = 0;
    const probe = document.createElement("canvas");
    probe.width = probe.height = 24;
    const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;

    const finish = (video: HTMLVideoElement) => {
      done.current = true;
      navigator.vibrate?.(40);
      const capture: Capture = {
        features: averageFeatures(good),
        landmarks: lastLm!,
        image: snapshot(video, video.videoWidth, video.videoHeight),
        width: video.videoWidth,
        height: video.videoHeight,
        source: "camera",
        warnings: [],
      };
      // Deja ver la animación de "listo" antes de pasar al resultado
      ring.current = { ...ring.current, mode: "done", progress: 1 };
      setStatus((st) => ({ ...st, hint: "¡Listo!", progress: 1 }));
      setTimeout(() => { if (alive) onCapture(capture); }, 1100);
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const video = videoRef.current;
      const lm = landmarker.current;
      if (!video || !lm || done.current || video.readyState < 2 || video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      const w = video.videoWidth, h = video.videoHeight;
      const res = lm.detectForVideo(video, performance.now());
      const now = performance.now();
      const paint = (s: Status) => {
        if (now - lastPaint > 120 || s.progress >= 1) { lastPaint = now; setStatus(s); }
      };
      if (res.faceLandmarks.length !== 1) {
        good.length = 0;
        ring.current = { mode: "search", dx: 0, dy: 0, progress: 0 };
        paint({ ...EMPTY, hint: res.faceLandmarks.length > 1 ? "Solo una persona frente a la cámara" : "Ubica el rostro dentro del círculo" });
        return;
      }
      const pts = res.faceLandmarks[0] as Point[];
      const m = res.facialTransformationMatrixes?.[0]?.data;
      const pose = m ? poseFromMatrix(m) : { yaw: 0, pitch: 0, roll: rollFromEyes(pts, w, h) };
      // Luz: promedio del centro del rostro cada 8 cuadros, en una imagen de 24×24
      if (frame++ % 8 === 0) {
        const x = pts[LM.cheekR].x * w, y = pts[LM.top].y * h;
        const fw = (pts[LM.cheekL].x - pts[LM.cheekR].x) * w, fh = (pts[LM.chin].y - pts[LM.top].y) * h;
        if (fw > 0 && fh > 0) {
          probeCtx.drawImage(video, x, y, fw, fh, 0, 0, 24, 24);
          const d = probeCtx.getImageData(0, 0, 24, 24).data;
          let s = 0;
          for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          lum = s / (d.length / 4);
        }
      }
      const { ok, hint } = evaluate(pts, w, h, pose, lum);
      // Hacia dónde apunta la nariz respecto al centro del rostro (para el anillo)
      const fw = Math.abs(pts[LM.cheekL].x - pts[LM.cheekR].x) || 1;
      const fh = Math.abs(pts[LM.chin].y - pts[LM.top].y) || 1;
      const ndx = (pts[LM.nose].x - (pts[LM.cheekL].x + pts[LM.cheekR].x) / 2) / fw;
      const ndy = (pts[LM.nose].y - (pts[LM.top].y + pts[LM.chin].y) / 2) / fh - 0.06;
      if (Object.values(ok).every(Boolean)) {
        good.push(measure(pts, w, h));
        lastLm = pts;
      } else good.length = 0;
      const progress = Math.min(1, good.length / NEEDED);
      ring.current = { mode: "track", dx: facingRef.current === "user" ? -ndx : ndx, dy: ndy, progress };
      paint({ face: true, ok, hint, progress });
      if (good.length >= NEEDED) finish(video);
    };

    (async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError("La cámara solo funciona con conexión segura (https). Abre el panel desde su dirección https.");
        return;
      }
      try {
        const [lm, s] = await Promise.all([
          loadLandmarker(),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }),
        ]);
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        lm.setOptions({ runningMode: "VIDEO" });
        landmarker.current = lm;
        stream = s;
        const video = videoRef.current!;
        video.srcObject = s;
        await video.play();
        ring.current = { mode: "search", dx: 0, dy: 0, progress: 0 };
        setStatus({ ...EMPTY, hint: "Ubica el rostro dentro del círculo" });
        raf = requestAnimationFrame(tick);
      } catch (e) {
        const name = (e as Error).name;
        setError(
          name === "NotAllowedError" ? "No hay permiso para usar la cámara. Actívalo en el candado de la barra de direcciones y vuelve a intentar."
          : name === "NotFoundError" ? "Este equipo no tiene cámara. Puedes subir una foto del cliente."
          : "No se pudo abrir la cámara o cargar el analizador. Revisa tu conexión e inténtalo de nuevo.",
        );
      }
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, onCapture, snapshot]);

  /** Analiza una foto de la galería (sin promedio de cuadros: menos precisa) */
  const fromPhoto = async (file: File) => {
    setBusy(true);
    done.current = true;
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await img.decode();
      const lm = await loadLandmarker();
      lm.setOptions({ runningMode: "IMAGE" });
      const res = lm.detect(img);
      lm.setOptions({ runningMode: "VIDEO" });
      URL.revokeObjectURL(url);
      const w = img.naturalWidth, h = img.naturalHeight;
      if (res.faceLandmarks.length !== 1) {
        setError(res.faceLandmarks.length ? "En la foto hay más de una persona. Usa una foto de una sola." : "No se encontró un rostro en la foto. Prueba con otra de frente y con buena luz.");
        done.current = false;
        return;
      }
      const pts = res.faceLandmarks[0] as Point[];
      const m = res.facialTransformationMatrixes?.[0]?.data;
      const pose = m ? poseFromMatrix(m) : { yaw: 0, pitch: 0, roll: rollFromEyes(pts, w, h) };
      const { ok } = evaluate(pts, w, h, pose, null);
      const warnings = [
        "Medido con una sola foto: es menos preciso que con la cámara.",
        ...(!ok.frente ? ["La cabeza no está de frente en la foto; el resultado puede variar."] : []),
      ];
      onCapture({ features: measure(pts, w, h), landmarks: pts, image: snapshot(img, w, h), width: w, height: h, source: "photo", warnings });
    } catch {
      setError("No se pudo leer la foto.");
      done.current = false;
    } finally {
      setBusy(false);
    }
  };

  const ready = status.face && Object.values(status.ok).every(Boolean);

  // Portal al <body>: el panel anima sus páginas con transform y eso encerraría a position:fixed
  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-black text-white" role="dialog" aria-modal="true" aria-label="Cámara del analizador">
      <video
        ref={videoRef}
        playsInline
        muted
        className={cn("absolute inset-0 size-full object-cover", facing === "user" && "-scale-x-100")}
      />

      {/* Círculo guía: oscurece alrededor y el anillo de marcas sigue la cabeza y marca el avance */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center pb-16" aria-hidden>
        {ringSize > 0 && (
          <div className="relative grid place-items-center" style={{ width: ringSize, height: ringSize }}>
            <div
              className={cn("absolute rounded-full shadow-[0_0_0_200vmax_rgba(0,0,0,0.6)] transition-transform duration-500", status.progress >= 1 && "scale-[0.97]")}
              style={{ width: ringSize * 0.72, height: ringSize * 0.72 }}
            />
            <FaceRing state={ring} size={ringSize} />
          </div>
        )}
      </div>

      {/* Arriba: cerrar y controles de calidad */}
      <div className="relative z-10 flex items-start justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),16px)]">
        <button type="button" onClick={onClose} aria-label="Cerrar cámara" className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15 backdrop-blur active:scale-95">
          <X className="size-5" />
        </button>
        <div className="flex flex-wrap justify-end gap-1.5">
          {(Object.keys(CHECK_LABEL) as Check[]).map((k) => (
            <span key={k} className={cn("inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold backdrop-blur transition-colors", status.face && status.ok[k] ? "bg-white text-black" : "bg-white/15 text-white/80")}>
              {status.face && status.ok[k] && <Check className="size-3.5" />}
              {CHECK_LABEL[k]}
            </span>
          ))}
        </div>
      </div>

      {/* Mensaje para el cliente */}
      <div className="relative z-10 mt-auto px-6 pb-4 text-center">
        {error ? (
          <p className="mx-auto max-w-sm rounded-box bg-white px-5 py-4 text-[15px] font-medium leading-snug text-black">{error}</p>
        ) : (
          <p className="text-lg font-semibold drop-shadow" aria-live="polite">
            {status.hint === EMPTY.hint ? <span className="inline-flex items-center gap-2"><Loader2 className="size-5 animate-spin" />{status.hint}</span> : status.hint}
          </p>
        )}
        {!error && <p className="mt-1 text-sm text-white/70">Frente despejada, sin lentes oscuros ni gorra</p>}
      </div>

      {/* Abajo: subir foto · indicador central · cambiar cámara (alcance del pulgar) */}
      <div className="relative z-10 grid grid-cols-3 items-center px-6 pb-[max(env(safe-area-inset-bottom),24px)] pt-2">
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="flex flex-col items-center gap-1 justify-self-start text-xs font-medium text-white/85 active:scale-95">
          <span className="grid size-14 place-items-center rounded-full bg-white/15 backdrop-blur">{busy ? <Loader2 className="size-5 animate-spin" /> : <ImageUp className="size-5" />}</span>
          Subir foto
        </button>
        <div className="grid size-[72px] place-items-center justify-self-center rounded-full border-4 border-white/90" aria-hidden>
          <div className={cn("size-14 rounded-full transition-all", ready ? "scale-100 bg-white" : "scale-75 bg-white/30")} />
        </div>
        <button type="button" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} className="flex flex-col items-center gap-1 justify-self-end text-xs font-medium text-white/85 active:scale-95">
          <span className="grid size-14 place-items-center rounded-full bg-white/15 backdrop-blur"><SwitchCamera className="size-5" /></span>
          Girar
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) fromPhoto(f); }} />
    </div>,
    document.body,
  );
}
