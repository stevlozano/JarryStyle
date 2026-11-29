/** Dominio de los correos de acceso que crea el sistema (configurable con NEXT_PUBLIC_ACCOUNT_DOMAIN). */
export const ACCOUNT_DOMAIN = process.env.NEXT_PUBLIC_ACCOUNT_DOMAIN || "jarrystyle.pe";

/** Correo de acceso a partir del nombre y celular: «Stev Lozano» + 926974985 → stev.4985@jarrystyle.pe */
export function accountEmail(name: string, phone: string, suffix = ""): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const slug = first.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16) || "cliente";
  const tail = phone.replace(/\D/g, "").slice(-4).padStart(4, "0");
  return `${slug}.${tail}${suffix}@${ACCOUNT_DOMAIN}`;
}
