/**
 * Fotos reales de cada corte para la vista 2D (public/cuts/real).
 * Origen: Pexels (licencia Pexels: uso gratis, también comercial; se da crédito al fotógrafo).
 * pos = punto de la foto que queda centrado (object-position); zoom = acercamiento hacia ese punto.
 */
export type CutPhoto = { src: string; by: string; pos?: string; zoom?: number };

const p = (file: string, by: string, pos?: string, zoom?: number): CutPhoto => ({ src: `/cuts/real/${file}.webp`, by, pos, zoom });

export const CUT_PHOTOS: Record<string, CutPhoto[]> = {
  "Pompadour": [p("pompadour", "alexandre saraiva carniato", "50% 30%"), p("pompadour-2", "alexandre saraiva carniato", "55% 30%")],
  "Quiff": [p("quiff", "Damian Barczak", "50% 20%"), p("quiff-2", "Hamzeh Omari", "50% 15%")],
  "Taper fade clásico": [p("taper-fade-clasico", "Clark Enzzo", "50% 30%")],
  "Taper bajo": [p("taper-bajo", "Joice Rivas", "50% 25%")],
  "Fade bajo": [p("fade-bajo", "Brian Silva", "50% 30%")],
  "Fade alto con volumen arriba": [p("fade-alto-con-volumen-arriba", "DeeP Singh", "50% 25%")],
  "Side part (raya al costado)": [p("side-part-raya-al-costado", "the happiest face =)", "50% 20%")],
  "Side part con fade bajo": [p("side-part-con-fade-bajo", "iam luisao", "50% 40%")],
  "Side part con laterales medios": [p("side-part-con-laterales-medios", "Tima Miroshnichenko", "52% 12%", 1.5)],
  "Crop texturizado": [p("crop-texturizado", "Pexels User", "50% 25%")],
  "Crop texturizado bajo": [p("crop-texturizado-bajo", "cottonbro studio", "50% 30%")],
  "Flequillo texturizado (fringe)": [p("flequillo-texturizado", "Gabriel Narbonne", "50% 25%")],
  "Fringe (flequillo) texturizado": [p("flequillo-texturizado", "Gabriel Narbonne", "50% 25%")],
  "Flequillo lateral": [p("flequillo-lateral", "mohammadreza merhvand", "50% 20%")],
  "Caesar cut": [p("caesar-cut", "Antoni Shkraba", "50% 25%")],
  "Buzz cut": [p("buzz-cut", "Gaspar Zaldo", "45% 8%", 1.6)],
  "Undercut": [p("undercut", "Ralph Rabago", "50% 15%")],
  "Faux hawk": [p("faux-hawk", "TONI&GUY PONDICHERRY", "50% 15%")],
  "Peinado hacia atrás con textura": [p("peinado-hacia-atras-con-textura", "Nickolas Johnston", "50% 20%")],
  "Largo medio peinado al costado": [p("largo-medio-peinado-al-costado", "Nathan Salt", "50% 35%")],
  "Taper con barba completa": [p("taper-con-barba-completa", "Milad Mohammadi", "50% 25%")],
};
