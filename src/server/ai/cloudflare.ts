import "server-only";
import { AiError } from "./errors";

/**
 * Cloudflare Workers AI (plan gratis: 10 000 «neurons» al día, sin tarjeta).
 * Edita la foto del cliente con el corte nuevo usando FLUX.2 [klein] 4B (licencia Apache 2.0, uso comercial permitido):
 * cada simulación de 768×1024 gasta unas 125 neurons → unas 80 gratis por día.
 * Necesita CF_AI_TOKEN (token con permiso «Workers AI») y la cuenta (CF_ACCOUNT_ID, o la misma de R2).
 */

const MODEL = () => process.env.CF_AI_MODEL || "@cf/black-forest-labs/flux-2-klein-4b";
const account = () => process.env.CF_ACCOUNT_ID || process.env.R2_ACCOUNT_ID;

export const cloudflareAiEnabled = () => Boolean(process.env.CF_AI_TOKEN && account());

type CfResponse = { success?: boolean; result?: { image?: string }; errors?: { code: number; message: string }[] };

/** Tipo real de la imagen por sus primeros bytes (la API devuelve solo base64) */
function mimeOf(b64: string) {
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBOR")) return "image/png";
  if (b64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}

export async function editHaircutCf(bytes: Uint8Array, mimeType: string, prompt: string): Promise<string> {
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", "768");
  form.append("height", "1024");
  form.append("input_image_0", new Blob([new Uint8Array(bytes)], { type: mimeType }), mimeType === "image/webp" ? "foto.webp" : "foto.jpg");

  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account()}/ai/run/${MODEL()}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CF_AI_TOKEN}` },
    body: form,
    signal: AbortSignal.timeout(55_000),
  });
  const json = (await res.json().catch(() => ({}))) as CfResponse;
  const image = json.result?.image;
  if (res.ok && image) return `data:${mimeOf(image)};base64,${image}`;

  const err = json.errors?.[0];
  console.error("Workers AI:", res.status, err?.code, err?.message?.slice(0, 300));
  const msg = err?.message ?? "";
  if (res.status === 429 || /neuron|allocation|quota|daily/i.test(msg))
    throw new AiError("Se acabaron las simulaciones gratis de hoy; vuelven mañana");
  if (res.status === 401 || res.status === 403 || err?.code === 10000)
    throw new AiError("El token de Cloudflare no es válido o no tiene permiso de Workers AI");
  if (/nsfw|safety|flagged/i.test(msg)) throw new AiError("La IA no quiso editar esta foto; prueba con otra toma");
  throw new AiError("La IA no devolvió la imagen; inténtalo de nuevo");
}
