import { AiError, readHair } from "@/server/ai";
import { photoForAi } from "../ai-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tipo de cabello leído por la IA a partir de la foto que ya está en R2 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { key?: unknown } | null;
  const r = await photoForAi(body?.key, "hair");
  if (r.error) return r.error;
  try {
    const hair = await readHair(r.photo.bytes, r.photo.contentType);
    return Response.json({ hair }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (!(e instanceof AiError)) console.error("Tipo de cabello:", e);
    return Response.json({ error: e instanceof AiError ? e.message : "No se pudo leer el cabello" }, { status: 502 });
  }
}
