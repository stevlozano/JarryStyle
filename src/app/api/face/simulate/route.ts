import { z } from "zod";
import { AiError, editHaircut } from "@/server/ai";
import { haircutPrompt } from "@/features/face/cut-prompts";
import { photoForAi } from "../ai-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({
  key: z.string(),
  cut: z.string().max(80).optional(),
  /** «Lo de siempre»: cómo se lo corta el cliente, escrito por el barbero */
  custom: z.string().trim().min(3).max(80).optional(),
  texture: z.string().max(20).nullish(),
  color: z.string().max(60).nullish(),
});

/** Foto del cliente con el corte elegido, hecha por la IA (la imagen vuelve al navegador, no se guarda) */
export async function POST(req: Request) {
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Datos no válidos" }, { status: 400 });
  const prompt = haircutPrompt(p.data.cut ? { cut: p.data.cut } : p.data.custom ? { custom: p.data.custom } : null, p.data.texture, p.data.color);
  if (!prompt) return Response.json({ error: "Corte desconocido" }, { status: 400 });
  const r = await photoForAi(p.data.key, "simulate");
  if (r.error) return r.error;
  try {
    const image = await editHaircut(r.photo.bytes, r.photo.contentType, prompt);
    return Response.json({ image }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (!(e instanceof AiError)) console.error("Simulación del corte:", e);
    return Response.json({ error: e instanceof AiError ? e.message : "No se pudo simular el corte" }, { status: 502 });
  }
}
