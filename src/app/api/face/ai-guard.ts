import "server-only";
import { getCurrentAdmin } from "@/server/auth/dal";
import { hairAiEnabled, simulatorEnabled } from "@/server/ai";
import { r2Enabled, readObject } from "@/server/storage/r2";

/**
 * Revisa quién pide (solo administradores), que la IA y R2 estén configurados y que la foto sea suya;
 * luego lee la foto del bucket (el navegador ya la subió directo a R2).
 */
export async function photoForAi(key: unknown, use: "hair" | "simulate") {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: Response.json({ error: "No autorizado" }, { status: 401 }) };
  if (!(use === "hair" ? hairAiEnabled() : simulatorEnabled()) || !r2Enabled()) return { error: Response.json({ error: "La IA no está configurada" }, { status: 503 }) };
  const ok = typeof key === "string" && new RegExp(`^face(-tmp)?/${admin.id}/[\\w-]+\\.(jpg|webp)$`).test(key);
  if (!ok) return { error: Response.json({ error: "Foto no válida" }, { status: 400 }) };
  try {
    return { photo: await readObject(key) };
  } catch (e) {
    console.error("Foto para la IA:", e);
    return { error: Response.json({ error: "No se encontró la foto; vuelve a tomarla" }, { status: 404 }) };
  }
}
