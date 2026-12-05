/** Formas de rostro y qué cortes suelen favorecer. Lo usan la pantalla, el informe Word y el servidor. */

export const SHAPES = ["oval", "round", "square", "oblong", "heart", "diamond"] as const;
export type Shape = (typeof SHAPES)[number];

/**
 * Forma del corte para la vista 3D (unidades: radio de la cabeza = 1).
 * top/sides/sideLow: grosor del pelo arriba, a los lados y abajo (nuca/patillas).
 * fadeY: 0…1, hasta qué altura sube el degradado. hard: corte de golpe (undercut).
 * fringe: flequillo que baja sobre la frente. lift: volumen adelante y arriba (pompadour, quiff).
 * hawk: pelo concentrado al centro. part: raya al costado (−1…1). back: volumen hacia atrás.
 * texture: puntas desordenadas. beard: barba completa.
 */
export type CutStyle = {
  top: number; sides: number; sideLow: number; fadeY: number;
  hard?: boolean; fringe?: number; lift?: number; hawk?: number; part?: number; back?: number; texture?: number; beard?: boolean;
};

export type Cut = { name: string; why: string; style?: CutStyle };

/** Formas 3D de los cortes recomendados (por nombre) */
export const CUT_STYLES: Record<string, CutStyle> = {
  "Taper fade clásico": { top: 0.16, sides: 0.06, sideLow: 0.01, fadeY: 0.3, texture: 0.2 },
  "Pompadour": { top: 0.2, lift: 0.3, sides: 0.03, sideLow: 0.005, fadeY: 0.45, back: 0.08, texture: 0.05 },
  "Side part (raya al costado)": { top: 0.15, part: 0.45, sides: 0.07, sideLow: 0.03, fadeY: 0.25, texture: 0.1 },
  "Crop texturizado": { top: 0.12, fringe: 0.35, sides: 0.03, sideLow: 0.005, fadeY: 0.45, texture: 0.8 },
  "Fade alto con volumen arriba": { top: 0.22, lift: 0.12, sides: 0.012, sideLow: 0, fadeY: 0.65, texture: 0.4 },
  "Quiff": { top: 0.17, lift: 0.24, sides: 0.03, sideLow: 0.005, fadeY: 0.45, texture: 0.5 },
  "Faux hawk": { top: 0.2, hawk: 0.9, lift: 0.1, sides: 0.015, sideLow: 0, fadeY: 0.5, texture: 0.5 },
  "Undercut": { top: 0.2, sides: 0.012, sideLow: 0.012, fadeY: 0.55, hard: true, back: 0.12, texture: 0.1 },
  "Buzz cut": { top: 0.035, sides: 0.025, sideLow: 0.018, fadeY: 0.2 },
  "Side part con fade bajo": { top: 0.15, part: 0.45, sides: 0.06, sideLow: 0.012, fadeY: 0.08, texture: 0.1 },
  "Flequillo texturizado (fringe)": { top: 0.15, fringe: 0.6, sides: 0.05, sideLow: 0.02, fadeY: 0.15, texture: 0.6 },
  "Side part con laterales medios": { top: 0.15, part: 0.45, sides: 0.1, sideLow: 0.08, fadeY: 0.1, texture: 0.1 },
  "Caesar cut": { top: 0.08, fringe: 0.5, sides: 0.04, sideLow: 0.015, fadeY: 0.15, texture: 0.2 },
  "Fade bajo": { top: 0.15, sides: 0.07, sideLow: 0.01, fadeY: 0.06, texture: 0.3 },
  "Flequillo lateral": { top: 0.17, fringe: 0.5, part: 0.4, sides: 0.07, sideLow: 0.04, fadeY: 0.1, texture: 0.3 },
  "Largo medio peinado al costado": { top: 0.24, part: 0.4, sides: 0.15, sideLow: 0.13, fadeY: 0, texture: 0.2 },
  "Taper con barba completa": { top: 0.15, sides: 0.06, sideLow: 0.01, fadeY: 0.15, texture: 0.2, beard: true },
  "Crop texturizado bajo": { top: 0.1, fringe: 0.3, sides: 0.04, sideLow: 0.01, fadeY: 0.3, texture: 0.8 },
  "Fringe (flequillo) texturizado": { top: 0.14, fringe: 0.55, sides: 0.05, sideLow: 0.02, fadeY: 0.15, texture: 0.6 },
  "Peinado hacia atrás con textura": { top: 0.18, back: 0.2, lift: 0.08, sides: 0.07, sideLow: 0.03, fadeY: 0.2, texture: 0.5 },
  "Taper bajo": { top: 0.16, sides: 0.09, sideLow: 0.02, fadeY: 0.06, texture: 0.2 },
};

/** Proporciones de la cabeza 3D según la forma del rostro */
export const HEAD_SHAPES: Record<string, { len: number; width: number; jaw: number; forehead: number }> = {
  oval: { len: 1.12, width: 0.78, jaw: 0.72, forehead: 0.95 },
  round: { len: 1.0, width: 0.86, jaw: 0.9, forehead: 0.97 },
  square: { len: 1.04, width: 0.84, jaw: 0.97, forehead: 1.0 },
  oblong: { len: 1.24, width: 0.74, jaw: 0.8, forehead: 0.95 },
  heart: { len: 1.1, width: 0.8, jaw: 0.6, forehead: 1.06 },
  diamond: { len: 1.12, width: 0.82, jaw: 0.66, forehead: 0.82 },
};
export type ShapeInfo = { label: string; summary: string; cuts: Cut[]; avoid: Cut[] };

export const SHAPE_INFO: Record<Shape, ShapeInfo> = {
  oval: {
    label: "Ovalado",
    summary: "Largo algo mayor que el ancho y mandíbula más angosta que los pómulos. Es la forma más equilibrada: casi todo le queda bien.",
    cuts: [
      { name: "Taper fade clásico", why: "Mantiene la proporción natural sin agregar ni quitar volumen." },
      { name: "Pompadour", why: "Las proporciones equilibradas soportan altura sin alargar de más." },
      { name: "Side part (raya al costado)", why: "Ordenado y formal; resalta la simetría." },
      { name: "Crop texturizado", why: "Moderno y fácil de peinar; no rompe el equilibrio." },
    ],
    avoid: [{ name: "Flequillo muy pesado y recto", why: "Tapa la frente y acorta un rostro que ya está bien proporcionado." }],
  },
  round: {
    label: "Redondo",
    summary: "Largo y ancho parecidos, con mandíbula suave y curva. Conviene dar altura arriba y quitar volumen a los lados.",
    cuts: [
      { name: "Fade alto con volumen arriba", why: "Los laterales cortos afinan y la altura alarga el rostro." },
      { name: "Quiff", why: "El volumen hacia arriba y adelante estira la silueta." },
      { name: "Pompadour", why: "Gana altura y define la parte superior." },
      { name: "Faux hawk", why: "Concentra el volumen en el centro y adelgaza los costados." },
    ],
    avoid: [
      { name: "Bowl cut (taza)", why: "Agrega redondez alrededor de la cabeza." },
      { name: "Laterales largos y abultados", why: "Ensanchan todavía más el rostro." },
    ],
  },
  square: {
    label: "Cuadrado",
    summary: "Frente, pómulos y mandíbula de ancho parecido, con ángulo de mandíbula marcado. Lucen bien los cortes limpios y la textura.",
    cuts: [
      { name: "Crop texturizado", why: "La textura arriba suaviza los ángulos sin esconderlos." },
      { name: "Undercut", why: "Contraste limpio que aprovecha la mandíbula marcada." },
      { name: "Buzz cut", why: "Deja ver la estructura ósea fuerte." },
      { name: "Side part con fade bajo", why: "Clásico y masculino; equilibra la forma." },
    ],
    avoid: [{ name: "Corte muy geométrico y recto en todo", why: "Repite los ángulos y endurece de más el rostro." }],
  },
  oblong: {
    label: "Alargado",
    summary: "El largo supera bastante al ancho. Conviene evitar altura y dar algo de volumen a los lados o un flequillo.",
    cuts: [
      { name: "Flequillo texturizado (fringe)", why: "Acorta visualmente la frente y el rostro." },
      { name: "Side part con laterales medios", why: "Los costados con algo de largo dan ancho." },
      { name: "Caesar cut", why: "El flequillo corto y parejo baja la línea del rostro." },
      { name: "Fade bajo", why: "No quita volumen a los lados como un fade alto." },
    ],
    avoid: [
      { name: "Pompadour muy alto", why: "La altura alarga todavía más el rostro." },
      { name: "Laterales rapados al cero", why: "Afinan los costados y estiran la silueta." },
    ],
  },
  heart: {
    label: "Corazón",
    summary: "Frente ancha y mentón angosto. Conviene bajar volumen arriba y ganar algo de presencia en la parte inferior.",
    cuts: [
      { name: "Flequillo lateral", why: "Cubre parte de la frente y la hace ver más angosta." },
      { name: "Largo medio peinado al costado", why: "Reparte el volumen y equilibra la frente." },
      { name: "Taper con barba completa", why: "La barba da volumen al mentón angosto." },
      { name: "Crop texturizado bajo", why: "Poca altura y textura que no ensancha la frente." },
    ],
    avoid: [{ name: "Mucho volumen y altura arriba", why: "Ensancha la frente y marca más el mentón angosto." }],
  },
  diamond: {
    label: "Diamante",
    summary: "Los pómulos son la parte más ancha, con frente y mentón más angostos. Conviene dar presencia a la frente y no rapar los lados de más.",
    cuts: [
      { name: "Fringe (flequillo) texturizado", why: "Ensancha visualmente la frente." },
      { name: "Peinado hacia atrás con textura", why: "Da volumen en la parte de arriba sin ensanchar pómulos." },
      { name: "Side part con laterales medios", why: "Suaviza los pómulos prominentes." },
      { name: "Taper bajo", why: "Mantiene algo de pelo a los lados a la altura de los pómulos." },
    ],
    avoid: [{ name: "Laterales muy rapados (fade alto)", why: "Resalta todavía más los pómulos anchos." }],
  },
};

export const HAIR_TYPES = [
  { value: "lacio", label: "Lacio" },
  { value: "ondulado", label: "Ondulado" },
  { value: "rizado", label: "Rizado" },
  { value: "afro", label: "Afro" },
] as const;

/** Rasgos que la cámara no ve bien y marca el barbero */
export const TRAIT_FLAGS = [
  { key: "remolino", label: "Remolino" },
  { key: "entradas", label: "Entradas" },
  { key: "nucaPlana", label: "Nuca plana" },
  { key: "coronillaRala", label: "Coronilla rala" },
] as const;

export const MEASURE_LABELS: Record<string, string> = {
  lengthRatio: "Largo / ancho",
  foreheadRatio: "Frente / pómulos",
  jawRatio: "Mandíbula / pómulos",
  chinRatio: "Mentón / mandíbula",
  jawAngle: "Ángulo de mandíbula (°)",
};

export const PHOTO_CONSENT_TEXT =
  "Además, autorizo guardar mi foto en el historial de la barbería, en un almacenamiento privado, " +
  "durante el mismo plazo. Se borra sola al vencer o cuando lo pida.";

export const RETENTION_OPTIONS = [30, 90, 180] as const;

export const CONSENT_TEXT =
  "Autorizo a la barbería a usar la cámara para medir la forma de mi rostro y sugerirme cortes. " +
  "El sistema no me identifica: guarda las medidas y la forma del rostro durante el plazo indicado (la foto, solo si lo acepto aparte), " +
  "y puedo pedir que se borren en cualquier momento (Ley 29733 de Protección de Datos Personales).";
