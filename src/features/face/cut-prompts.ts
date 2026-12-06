/**
 * Descripción técnica (en inglés: la IA de imágenes la sigue mejor) de cada corte recomendado.
 * Es lo que la IA dibuja sobre la foto del cliente: arriba, costados, nuca, acabado y dirección del peinado.
 */
export const CUT_PROMPTS: Record<string, string> = {
  "Pompadour": "a classic pompadour: long top (8–10 cm) blow-dried with high volume, swept up and back from the forehead into a rounded wave, smooth glossy finish; sides and back in a short tapered fade (number 1–2 at the bottom)",
  "Quiff": "a modern quiff: textured top (6–8 cm) lifted at the front hairline and pushed up and slightly back, matte natural finish with visible separation; short mid fade on the sides and back",
  "Taper fade clásico": "a classic taper fade: top 4–5 cm, neatly combed with light natural texture; sides and back tapered gradually from short at the temples to almost skin at the sideburns and neckline; clean natural hairline",
  "Taper bajo": "a low taper: top 4–5 cm with natural texture; sides kept fairly full and only the very bottom around the ears and the neckline tapered short; tidy sideburns",
  "Fade bajo": "a low skin fade: top 3–5 cm with natural texture; sides and back faded from about 2 cm down to the skin just above the ears and at the nape, low fade line",
  "Fade alto con volumen arriba": "a high skin fade with volume on top: sides and back shaved to skin up to the temples (high fade line) blending quickly into a longer top (6–8 cm) styled up with height and texture",
  "Side part (raya al costado)": "a classic side part: clean defined part on the left side, top 5–7 cm combed neatly to the side with a slight lift at the front, sides scissor-cut short but not faded; polished finish",
  "Side part con fade bajo": "a side part with a low fade: hard defined part line on the left side, top combed to the side with a smooth glossy finish, sides and back in a low fade down to the skin",
  "Side part con laterales medios": "a side part with medium sides: soft part on the left side, top 5–6 cm combed to the side, sides kept at medium length (2–3 cm, scissor or number 4) with no fade, natural tapered neckline",
  "Crop texturizado": "a textured crop: top 3–5 cm cut choppy with lots of texture pushed forward into a short blunt fringe just above the eyebrows, sides in a mid skin fade",
  "Crop texturizado bajo": "a low textured crop: top 3–4 cm messy and textured, brushed forward into a short choppy fringe, sides and back in a low fade",
  "Flequillo texturizado (fringe)": "a textured fringe: top 5–7 cm with choppy texture brushed forward so the fringe falls over the forehead to mid-forehead, sides in a low taper",
  "Fringe (flequillo) texturizado": "a textured fringe: top 5–7 cm with choppy texture brushed forward so the fringe falls over the forehead to mid-forehead, sides in a low taper",
  "Flequillo lateral": "a side-swept fringe: top 6–8 cm with the fringe swept diagonally across the forehead to one side, soft texture; sides short with a low taper",
  "Caesar cut": "a Caesar cut: short even top (2–3 cm) brushed straight forward into a short horizontal fringe across the forehead, sides and back short with a low taper",
  "Buzz cut": "a buzz cut: hair clipped very short and even all over the head (number 2–3, about 6–9 mm), natural hairline visible, no fade line",
  "Undercut": "a disconnected undercut: sides and back clipped very short (number 1) up to the parietal ridge with a clear disconnection line, long top (8–10 cm) slicked back",
  "Faux hawk": "a faux hawk: sides in a high fade, top 5–7 cm styled with the hair pushed toward the center into a short raised textured ridge from front to crown",
  "Peinado hacia atrás con textura": "textured slick back: top 7–9 cm swept straight back with a matte textured finish (not wet-looking), sides short in a mid taper",
  "Largo medio peinado al costado": "medium-length side-swept hair: top 10–12 cm and sides covering the upper half of the ears, swept to one side with soft natural movement; no fade, longer at the nape",
  "Taper con barba completa": "a taper cut with a full beard: top 4–5 cm neatly styled, sides and back tapered short, plus a full, well-groomed beard (about 2 cm) connected to the sideburns with a clean cheek line and neckline",
};

const TEXTURE: Record<string, string> = {
  lacio: "straight",
  ondulado: "wavy",
  rizado: "curly",
  afro: "tightly coiled afro-textured",
};

/** Instrucción completa para editar la foto: solo cambia el pelo, la persona sigue siendo la misma */
export function haircutPrompt(what: { cut: string } | { shop: { name: string; description: string | null } } | { custom: string } | null, texture?: string | null, color?: string | null) {
  if (!what) return null;
  const clean = (t: string) => t.replace(/["\\\n]/g, " ").trim().slice(0, 200);
  // Cortes del Catálogo del panel y «lo de siempre»: vienen en español, como los escribe el barbero
  const style = "cut" in what
    ? CUT_PROMPTS[what.cut]
    : "shop" in what
      ? `the barbershop's haircut called "${clean(what.shop.name)}"${what.shop.description ? `, described as "${clean(what.shop.description)}"` : ""} (written in Spanish; interpret it with standard barbershop terminology${CUT_PROMPTS[what.shop.name] ? `: ${CUT_PROMPTS[what.shop.name]}` : ""})`
      : `the haircut the client always gets, described by the barber in Spanish as "${clean(what.custom)}" (interpret it with standard barbershop terminology)`;
  if (!style) return null;
  const hair = texture && TEXTURE[texture] ? `Keep the person's natural ${TEXTURE[texture]} hair texture` : "Keep the person's natural hair texture";
  return (
    `Edit this photo so this exact same person has a fresh barbershop haircut: ${style}. ` +
    `${hair}${color ? ` and exactly the same hair color (${color})` : " and exactly the same hair color as in the photo"}, never dyed or bleached; the hair must look real, with natural strands and a believable hairline. ` +
    "Do not change anything else: same face, identity, age, skin, facial features, facial hair (unless the haircut says otherwise), expression, head angle, clothing, background and lighting. " +
    "Photorealistic, like a photo taken right after the haircut."
  );
}
