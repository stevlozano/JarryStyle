import { SHAPES, type Shape } from "./shapes";

/**
 * Geometría del rostro a partir de los 478 puntos de MediaPipe Face Landmarker.
 * Todo son proporciones: no hace falta saber la distancia a la cámara ni medir en centímetros.
 */

export type Point = { x: number; y: number; z: number };
export type Features = { lengthRatio: number; foreheadRatio: number; jawRatio: number; chinRatio: number; jawAngle: number };
export type Pose = { yaw: number; pitch: number; roll: number };

/** Índices del modelo de malla facial de MediaPipe */
export const LM = {
  top: 10, // parte alta de la frente (la malla no llega al nacimiento del pelo)
  chin: 152,
  cheekR: 234,
  cheekL: 454,
  foreheadR: 54,
  foreheadL: 284,
  jawR: 172,
  jawL: 397,
  chinR: 148,
  chinL: 377,
  nose: 1,
  eyeR: 33,
  eyeL: 263,
} as const;

type P2 = { x: number; y: number };

/** Pasa los puntos normalizados (0–1) a píxeles para que ancho y alto midan igual */
const px = (p: Point, w: number, h: number): P2 => ({ x: p.x * w, y: p.y * h });
const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
const angleAt = (v: P2, a: P2, b: P2) => {
  const ax = a.x - v.x, ay = a.y - v.y, bx = b.x - v.x, by = b.y - v.y;
  const cos = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
};

export function measure(lm: Point[], w: number, h: number): Features {
  const p = (i: number) => px(lm[i], w, h);
  const cheek = dist(p(LM.cheekR), p(LM.cheekL));
  const length = dist(p(LM.top), p(LM.chin));
  const forehead = dist(p(LM.foreheadR), p(LM.foreheadL));
  const jaw = dist(p(LM.jawR), p(LM.jawL));
  const chin = dist(p(LM.chinR), p(LM.chinL));
  const jawAngle = (angleAt(p(LM.jawR), p(LM.cheekR), p(LM.chin)) + angleAt(p(LM.jawL), p(LM.cheekL), p(LM.chin))) / 2;
  return {
    lengthRatio: length / cheek,
    foreheadRatio: forehead / cheek,
    jawRatio: jaw / cheek,
    chinRatio: chin / jaw,
    jawAngle,
  };
}

/** Giro de la cabeza en grados, a partir de la matriz 4×4 (por columnas) que entrega MediaPipe */
export function poseFromMatrix(m: ArrayLike<number>): Pose {
  const deg = (r: number) => (r * 180) / Math.PI;
  return {
    yaw: deg(Math.asin(Math.max(-1, Math.min(1, -m[2])))),
    pitch: deg(Math.atan2(m[6], m[10])),
    roll: deg(Math.atan2(m[1], m[0])),
  };
}

/** Inclinación lateral con los ojos, por si no hay matriz (fotos subidas) */
export function rollFromEyes(lm: Point[], w: number, h: number) {
  const a = px(lm[LM.eyeR], w, h), b = px(lm[LM.eyeL], w, h);
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

export function averageFeatures(list: Features[]): Features {
  const keys = Object.keys(list[0]) as (keyof Features)[];
  // Mediana: un cuadro raro (parpadeo, gesto) no mueve el resultado
  const median = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  return Object.fromEntries(keys.map((k) => [k, median(list.map((f) => f[k]))])) as Features;
}

/**
 * Perfil típico de cada forma en las unidades de la malla de MediaPipe.
 * CALIBRACIÓN: valores iniciales. En la Fase 1 se ajustan con los primeros análisis
 * que el barbero confirme (la tabla face_analyses guarda medidas + forma confirmada).
 */
export const PROTOTYPES: Record<Shape, Features> = {
  oval: { lengthRatio: 1.16, foreheadRatio: 0.8, jawRatio: 0.78, chinRatio: 0.44, jawAngle: 128 },
  round: { lengthRatio: 1.02, foreheadRatio: 0.82, jawRatio: 0.84, chinRatio: 0.48, jawAngle: 138 },
  square: { lengthRatio: 1.05, foreheadRatio: 0.85, jawRatio: 0.88, chinRatio: 0.5, jawAngle: 120 },
  oblong: { lengthRatio: 1.3, foreheadRatio: 0.82, jawRatio: 0.8, chinRatio: 0.46, jawAngle: 126 },
  heart: { lengthRatio: 1.14, foreheadRatio: 0.86, jawRatio: 0.72, chinRatio: 0.4, jawAngle: 130 },
  diamond: { lengthRatio: 1.15, foreheadRatio: 0.72, jawRatio: 0.74, chinRatio: 0.42, jawAngle: 130 },
};

/** Cuánto pesa una diferencia en cada medida */
const SPREAD: Features = { lengthRatio: 0.06, foreheadRatio: 0.04, jawRatio: 0.04, chinRatio: 0.05, jawAngle: 7 };

export type Classification = { shape: Shape; confidence: number; scores: Record<Shape, number> };

export function classify(f: Features): Classification {
  const keys = Object.keys(SPREAD) as (keyof Features)[];
  const raw = SHAPES.map((s) => {
    const d2 = keys.reduce((acc, k) => acc + ((f[k] - PROTOTYPES[s][k]) / SPREAD[k]) ** 2, 0);
    return Math.exp(-d2 / 2);
  });
  const total = raw.reduce((a, b) => a + b, 0) || 1;
  const scores = Object.fromEntries(SHAPES.map((s, i) => [s, Math.round((raw[i] / total) * 100)])) as Record<Shape, number>;
  const shape = SHAPES.reduce((best, s) => (scores[s] > scores[best] ? s : best), SHAPES[0]);
  return { shape, confidence: scores[shape], scores };
}

export const roundFeatures = (f: Features): Record<string, number> =>
  Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === "jawAngle" ? Math.round(v) : Math.round(v * 1000) / 1000]));
