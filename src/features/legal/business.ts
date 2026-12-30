import "server-only";
import { getSettings } from "@/features/booking/queries";

export const LEGAL_UPDATED = "30 de diciembre de 2026";

/** Datos del responsable para las páginas legales (se completan en Condiciones del panel). */
export async function getBusiness() {
  const s = await getSettings();
  return {
    brand: s.shopName,
    legalName: s.legalName || s.shopName,
    ruc: s.ruc,
    address: s.address,
    email: s.contactEmail,
    whatsapp: s.whatsapp,
    faceDays: s.faceRetentionDays,
  };
}

export const LEGAL_DOCS = [
  { href: "/privacidad", label: "Política de privacidad" },
  { href: "/terminos", label: "Términos y condiciones" },
  { href: "/cookies", label: "Cookies y almacenamiento" },
  { href: "/derechos", label: "Tus derechos (ARCO)" },
  { href: "/libro-de-reclamaciones", label: "Libro de Reclamaciones" },
] as const;
