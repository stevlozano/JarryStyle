/** Fotos de Pexels (licencia libre). Reemplázalas por fotos propias de la barbería cuando las tengas. */
const px = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;

export const photos = {
  hero: px(9992819),
  heroAlt: px(2014808),
  fade: px(32329615),
  clipper: px(33448216),
  classic: px(39559269),
  beard: px(11800909),
  razor: px(4627333),
  spa: px(7253884),
  comb: px(11262382),
  shop: px(19664892),
} as const;

/** Imagen de un servicio: la suya, o una por palabra clave del nombre. */
export function serviceImage(s: { name: string; imageUrl?: string | null }): string {
  if (s.imageUrl) return s.imageUrl;
  const n = s.name.toLowerCase();
  if (n.includes("facial") || n.includes("spa")) return photos.spa;
  if (n.includes("perfil") || n.includes("navaja")) return photos.razor;
  if (n.includes("barba")) return photos.beard;
  if (n.includes("fade") || n.includes("degrad")) return n.includes("mid") ? photos.clipper : photos.fade;
  if (n.includes("niño")) return photos.shop;
  if (n.includes("clásico") || n.includes("clasico")) return photos.classic;
  return photos.comb;
}
