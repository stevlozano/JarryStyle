import { HEAD_SHAPES, type CutStyle } from "../shapes";

/**
 * Modelo del pelo para la vista 3D y la 2D (sin three.js, así la vista 2D no lo descarga).
 * Trabaja en "dirección del cráneo": un punto de una esfera unidad (x a los lados, y arriba, z al frente).
 */

export const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type Head = (typeof HEAD_SHAPES)[string];

/** Grosor del pelo y si hay pelo en esa dirección del cráneo (0…1) */
export function hairAt(x: number, y: number, z: number, s: CutStyle, py = 0) {
  const rxz = Math.hypot(x, z) || 1e-6;
  const c = z / rxz; // 1 = frente, −1 = nuca
  const fringe = s.fringe ?? 0;
  let beardy = 0;
  const line = 0.1 + 0.475 * c - 0.075 * c * c - fringe * 0.38 * Math.pow(Math.max(0, c), 4);
  let mask = sstep(line - 0.02, line + 0.06, y);

  const top = sstep(0.3, 0.85, y);
  const yf = line + s.fadeY * (0.85 - line);
  const side = s.hard ? (y < yf ? s.sideLow : s.sides) : mix(s.sideLow, s.sides, sstep(line, Math.max(yf, line + 0.05), y));
  let t = mix(side, s.top, top);
  const front = sstep(0.1, 0.8, z);
  t += (s.lift ?? 0) * front * sstep(0.35, 0.85, y);
  if (fringe) t = Math.max(t, s.top * 0.75 * front * sstep(line - 0.02, line + 0.2, y));
  t += (s.back ?? 0) * sstep(0.2, -0.8, z) * sstep(0.1, 0.7, y);
  if (s.hawk) t = mix(t, mix(side, t, Math.exp(-((x / 0.24) ** 2))), s.hawk * top);
  if (s.part) {
    const px = s.part * 0.5;
    const g = Math.exp(-(((x - px) / 0.035) ** 2)) * sstep(0.25, 0.6, y) * sstep(-0.3, 0.4, z);
    t *= (1 - 0.75 * g) * (1 + 0.22 * top * (x < px ? 1 : -0.5));
  }
  if (s.texture) t *= 1 + s.texture * 0.35 * Math.sin(17 * x + 3) * Math.sin(19 * y + 1) * Math.sin(23 * z + 2);

  // Barba completa con patillas, dejando libre la boca
  if (s.beard) {
    // Medidas del escaneo: labios a y≈−0.33 (dirección), mentón a −0.6; el cuello (py < −0.85) queda libre
    const mouth = 1 - Math.exp(-((x / 0.27) ** 4)) * Math.exp(-(((y + 0.345) / 0.05) ** 4)) * sstep(0.65, 0.8, z);
    // Línea de la mejilla: baja en diagonal desde la patilla hasta debajo de la nariz
    const cheek = mix(0.02, -0.25, sstep(0.25, 0.85, z));
    const lower = sstep(cheek + 0.02, cheek - 0.06, y) * sstep(-0.35, 0.05, z);
    const sideburn = sstep(0.7, 0.84, Math.abs(x)) * sstep(0.16, 0.04, y) * sstep(-0.05, 0.15, z);
    const beard = Math.max(lower, sideburn) * mouth * sstep(-0.95, -0.8, py);
    if (beard > mask) { mask = beard; t = Math.max(t * (1 - beard), 0.09 * beard); beardy = beard; }
  }
  // El borde de adelante se adelgaza (no termina en escalón) y todo a escala de la cabeza escaneada
  t *= mix(0.3, 1, sstep(line, line + 0.22, y)) * 0.72;
  return { t: Math.max(0, t), mask, beard: beardy };
}
