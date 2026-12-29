/**
 * Geometría de la gota: cómo una caja (el botón o la fila) se derrite hasta ser otra (la ventana).
 * Son dos cuerpos unidos como líquido: el origen, que se encoge, y la gota, que sale de su centro y crece.
 * Se calcula el contorno y se recorta con él; así no hacen falta filtros pesados y nada se estira ni se deforma.
 */
export type Box = { left: number; top: number; width: number; height: number; radius: number };
type Rect = { l: number; t: number; r: number; b: number; rad: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
const part = (s: number, a: number, b: number) => clamp((s - a) / (b - a), 0, 1);
const soft = (t: number) => t * t * (3 - 2 * t);
/** Puntos por tramo: siempre los mismos, para que el navegador pueda pasar de un contorno al siguiente. */
const STEPS = 18;

const rect = (b: Box): Rect => ({ l: b.left, t: b.top, r: b.left + b.width, b: b.top + b.height, rad: b.radius });
/** Distancia de un punto al borde de una caja redondeada (negativa si está adentro). */
function distance(q: Rect, x: number, y: number) {
  const hw = (q.r - q.l) / 2, hh = (q.b - q.t) / 2, rad = Math.min(q.rad, hw, hh);
  const dx = Math.abs(x - q.l - hw) - hw + rad, dy = Math.abs(y - q.t - hh) - hh + rad;
  return (dx > 0 && dy > 0 ? Math.sqrt(dx * dx + dy * dy) : Math.max(dx, dy, 0)) + Math.min(Math.max(dx, dy), 0) - rad;
}

/** Los dos cuerpos en el momento `s` (0 = origen, 1 = ventana). */
function bodies(from: Box, to: Box, s: number): [Rect, Rect] {
  const a = rect(from), d = rect(to), cx = (a.l + a.r) / 2, cy = (a.t + a.b) / 2;
  const fy = 1 - (1 - s) ** 1.7, fx = lerp(s, fy, 0.35);
  // Si la ventana queda a un lado, el borde de atrás se demora: la gota se estira hacia su sitio
  const edge = (c: number, e: number, f: number, outward: boolean) => lerp(c, e, outward ? f : f * soft(s));
  const drop: Rect = { l: edge(cx, d.l, fx, d.l < cx), r: edge(cx, d.r, fx, d.r > cx), t: edge(cy, d.t, fy, d.t < cy), b: edge(cy, d.b, fy, d.b > cy), rad: 0 };
  drop.rad = lerp(Math.min(drop.r - drop.l, drop.b - drop.t) / 2, d.rad, soft(part(s, 0.45, 1)));
  const px = clamp(cx, lerp(drop.l, drop.r, 0.3), lerp(drop.l, drop.r, 0.7)), py = clamp(cy, lerp(drop.t, drop.b, 0.25), lerp(drop.t, drop.b, 0.75));
  const m = soft(part(s, 0.04, 0.55));
  return [{ l: lerp(a.l, px, m), r: lerp(a.r, px, m), t: lerp(a.t, py, m), b: lerp(a.b, py, m), rad: a.rad }, drop];
}

/** Contorno en el momento `s`, como `polygon()` de CSS. `dx`/`dy` lo pasan a las coordenadas de quien se recorta. */
export function outline(from: Box, to: Box, s: number): (dx?: number, dy?: number) => string {
  const [a, b] = bodies(from, to, s), k = 34 * Math.sin(Math.PI * clamp(s / 0.85, 0, 1));
  const inside = (x: number, y: number) => {
    const p = distance(a, x, y), q = distance(b, x, y);
    if (k < 0.5) return Math.min(p, q);
    const h = Math.max(k - Math.abs(p - q), 0) / k;
    return Math.min(p, q) - (h * h * k) / 4;
  };
  const top = Math.min(a.t, b.t), bottom = Math.max(a.b, b.b);
  // Más puntos cerca de los extremos y de los bordes de cada cuerpo, donde están las curvas
  const cuts = [top, clamp(Math.max(a.t, b.t), top, bottom), clamp(Math.min(a.b, b.b), top, bottom), bottom].sort((x, y) => x - y);
  const left: number[][] = [], right: number[][] = [];
  const low = Math.min(a.l, b.l) - k, high = Math.max(a.r, b.r) + k;
  for (let c = 0; c < 3; c++) for (let i = 0; i <= STEPS; i++) {
    const y = lerp(cuts[c], cuts[c + 1], (1 - Math.cos((Math.PI * i) / STEPS)) / 2);
    // En el borde justo no hay ancho que medir: se mide apenas adentro, y así los lados quedan rectos
    const v = clamp(y, Math.min(top + 0.4, bottom), Math.max(bottom - 0.4, top));
    const xa = (a.l + a.r) / 2, xb = (b.l + b.r) / 2, x0 = distance(a, xa, v) < distance(b, xb, v) ? xa : xb;
    const find = (out: number) => {
      let near = x0, far = out;
      for (let n = 0; n < 10; n++) { const mid = (near + far) / 2; if (inside(mid, v) < 0) near = mid; else far = mid; }
      return near;
    };
    left.push([find(low), y]); right.push([find(high), y]);
  }
  const points = [...left, ...right.reverse()];
  return (dx = 0, dy = 0) => `polygon(${points.map(([x, y]) => `${(x - dx).toFixed(1)}px ${(y - dy).toFixed(1)}px`).join(",")})`;
}
