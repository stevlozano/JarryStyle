import { z } from "zod";
import { getCurrentAdmin } from "@/server/auth/dal";
import { r2Enabled, signUpload } from "@/server/storage/r2";

export const dynamic = "force-dynamic";

const TYPES = { "image/jpeg": "jpg", "image/webp": "webp" } as const;
const MAX_BYTES = 2 * 1024 * 1024; // la foto ya llega comprimida a 1024 px

const body = z.object({
  contentType: z.enum(Object.keys(TYPES) as [keyof typeof TYPES, ...(keyof typeof TYPES)[]]),
  size: z.number().int().positive().max(MAX_BYTES, "La foto pesa más de 2 MB"),
  // Temporal: solo para la IA (el cliente no aceptó guardarla); se borra al terminar o a las 24 h
  temp: z.boolean().optional(),
});

/**
 * Firma la subida de la foto de un análisis facial directo a R2 (el archivo no pasa por aquí).
 * Solo administradores; la clave la genera el servidor, nunca el nombre del archivo del usuario.
 */
export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!r2Enabled()) return Response.json({ error: "El almacenamiento de fotos no está configurado" }, { status: 503 });
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: p.error.issues[0].message }, { status: 400 });
  const key = `${p.data.temp ? "face-tmp" : "face"}/${admin.id}/${crypto.randomUUID()}.${TYPES[p.data.contentType]}`;
  const url = await signUpload(key, p.data.contentType, p.data.size);
  return Response.json({ url, key }, { headers: { "Cache-Control": "no-store" } });
}
