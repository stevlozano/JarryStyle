/** Formas de rostro y qué cortes suelen favorecer. Lo usan la pantalla, el informe Word y el servidor. */

export const SHAPES = ["oval", "round", "square", "oblong", "heart", "diamond"] as const;
export type Shape = (typeof SHAPES)[number];

export type Cut = { name: string; why: string };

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
      { name: "Flequillo texturizado (fringe)", why: "Ensancha visualmente la frente." },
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

export const AI_CONSENT_TEXT =
  "Además, autorizo enviar mi foto a la inteligencia artificial de Google (Gemini) y de Cloudflare, fuera del Perú, para leer mi tipo de cabello " +
  "y mostrarme cómo me quedaría el corte. No la usamos para identificarme y la barbería no la guarda (salvo que acepte guardarla arriba). " +
  "Según sus condiciones, Google puede revisar lo que recibe y usarlo para mejorar sus servicios. Es opcional: sin esto igual recibo mis recomendaciones.";

export const CONSENT_TEXT =
  "Autorizo a la barbería a usar la cámara para medir la forma de mi rostro y sugerirme cortes. " +
  "El sistema no me identifica: guarda las medidas y la forma del rostro durante el plazo indicado (la foto, solo si lo acepto aparte), " +
  "y puedo pedir que se borren en cualquier momento (Ley 29733 de Protección de Datos Personales).";
