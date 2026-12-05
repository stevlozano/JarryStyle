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

/**
 * Contorno natural del pelo de un hombre según dónde se mire alrededor de la cabeza
 * (c = 1 frente, 0 sobre la oreja, −1 nuca): frente, entradas, patilla, arco de la oreja y nuca.
 */
const LINE: [number, number][] = [
  [-1, -0.34], [-0.6, -0.27], [-0.3, -0.02], [-0.12, 0.13], [0.12, 0.15], [0.26, 0.06],
  [0.33, -0.16], [0.42, -0.15], [0.5, 0.2], [0.62, 0.44], [0.78, 0.5], [1, 0.56],
];
export function hairline(c: number) {
  for (let i = 1; i < LINE.length; i++) {
    const [c1, y1] = LINE[i];
    if (c <= c1) {
      const [c0, y0] = LINE[i - 1];
      return mix(y0, y1, sstep(c0, c1, c));
    }
  }
  return LINE[LINE.length - 1][1];
}
/** Altura (en la dirección del cráneo) donde terminan los costados y empieza la parte de arriba */
export const RIDGE = 0.5;

/** Grosor del pelo y si hay pelo en esa dirección del cráneo (0…1) */
export function hairAt(x: number, y: number, z: number, s: CutStyle, py = 0) {
  const rxz = Math.hypot(x, z) || 1e-6;
  const c = z / rxz; // 1 = frente, −1 = nuca
  const fringe = s.fringe ?? 0;
  let beardy = 0;
  // El flequillo baja el pelo sobre la frente (solo adelante)
  const line = hairline(c) - fringe * 0.3 * Math.pow(Math.max(0, c), 6);
  let mask = sstep(line - 0.02, line + 0.05, y);

  // Arriba: desde la "cresta" de la cabeza y todo el frente; abajo de eso son los costados y la nuca
  const top = s.hard
    ? Math.max(sstep(RIDGE - 0.02, RIDGE + 0.03, y), sstep(0.7, 0.8, c) * sstep(line - 0.02, line + 0.05, y))
    : Math.max(sstep(RIDGE - 0.12, RIDGE + 0.18, y), sstep(0.6, 0.85, c));
  // Degradado: de la línea del pelo (sideLow) hasta fadeY del camino a la cresta (sides)
  const yf = line + s.fadeY * Math.max(0.05, RIDGE - line);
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
  return { t: Math.max(0, t), mask, beard: beardy, top };
}
