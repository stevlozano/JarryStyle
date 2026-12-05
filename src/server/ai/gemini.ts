import "server-only";
import { AiError } from "./errors";

/**
 * Google Gemini (API REST, sin SDK). La llave vive solo en el servidor (GEMINI_API_KEY).
 * - Texto/visión: lee el tipo de cabello de la foto (respuesta en JSON con esquema fijo).
 * - Imagen: edita la foto del cliente con el corte nuevo (la cara no cambia).
 * Los modelos se pueden cambiar con GEMINI_TEXT_MODEL y GEMINI_IMAGE_MODEL sin tocar código.
 */

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const TEXT_MODELS = () => [process.env.GEMINI_TEXT_MODEL || "gemini-flash-latest", "gemini-flash-lite-latest"];
const IMAGE_MODELS = () => [process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image", "gemini-2.5-flash-image"];

export const geminiEnabled = () => Boolean(process.env.GEMINI_API_KEY);


type Part = { text?: string; inlineData?: { mimeType: string; data: string } };
type GenResponse = { candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string }; error?: { code: number; message: string; status: string } };

/** Llama al modelo; si está saturado (503), tarda demasiado o no existe, prueba con el siguiente de la lista */
async function generate(models: string[], body: unknown, perModelMs = 25_000): Promise<GenResponse> {
  let last: GenResponse | null = null;
  for (const model of models) {
    let res: Response;
    try {
      res = await fetch(`${BASE}/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(perModelMs),
      });
    } catch {
      // Se pasó del tiempo: el siguiente modelo (más liviano) suele responder rápido
      last = { error: { code: 504, message: `${model} tardó demasiado`, status: "TIMEOUT" } };
      continue;
    }
    const json = (await res.json().catch(() => ({}))) as GenResponse;
    if (res.ok) return json;
    last = json;
    // Sin cuota o llave mala: no tiene sentido probar otro modelo
    if (res.status === 429 || res.status === 401 || res.status === 403) break;
  }
  const e = last?.error;
  console.error("Gemini:", e?.code, e?.status, e?.message?.slice(0, 300));
  if (e?.code === 429)
    throw new AiError(/free_tier|limit: 0/i.test(e.message)
      ? "La llave de Gemini está en el plan gratis, que no permite crear imágenes: activa la facturación en Google AI Studio"
      : "La IA llegó a su límite por ahora; inténtalo en un minuto");
  if (e?.code === 400 && /api key/i.test(e.message)) throw new AiError("La llave de Gemini no es válida");
  if (e?.code === 403) throw new AiError("La llave de Gemini no tiene permiso para este modelo");
  if (e?.code === 503 || e?.code === 504) throw new AiError("La IA está muy ocupada en este momento; inténtalo de nuevo");
  throw new AiError("La IA no respondió; inténtalo de nuevo");
}

const image = (bytes: Uint8Array, mimeType: string) => ({ inline_data: { mime_type: mimeType, data: Buffer.from(bytes).toString("base64") } });

export type HairReading = {
  textura: "lacio" | "ondulado" | "rizado" | "afro";
  grosor: "fino" | "medio" | "grueso";
  densidad: "baja" | "media" | "alta";
  largo: "rapado" | "corto" | "medio" | "largo";
  color: string;
  entradas: boolean;
  remolino: boolean;
  nota: string;
};

/** Lee el cabello de la foto como lo describiría un barbero */
export async function readHair(bytes: Uint8Array, mimeType: string): Promise<HairReading> {
  const r = await generate(TEXT_MODELS(), {
    contents: [{ parts: [image(bytes, mimeType), {
      text: "Eres un barbero experto. Mira el cabello de la persona de la foto y descríbelo para elegir su corte. " +
        "textura: lacio, ondulado, rizado o afro (tipo 4). grosor de cada pelo. densidad: cuánto pelo tiene. largo actual. " +
        "color en pocas palabras. entradas: si tiene la línea del pelo retrocedida en las sienes. remolino: si se nota uno en la frente o coronilla. " +
        "nota: una o dos frases útiles para el barbero (cómo está cortado ahora y qué tener en cuenta). Todo en español.",
    }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          textura: { type: "STRING", enum: ["lacio", "ondulado", "rizado", "afro"] },
          grosor: { type: "STRING", enum: ["fino", "medio", "grueso"] },
          densidad: { type: "STRING", enum: ["baja", "media", "alta"] },
          largo: { type: "STRING", enum: ["rapado", "corto", "medio", "largo"] },
          color: { type: "STRING" },
          entradas: { type: "BOOLEAN" },
          remolino: { type: "BOOLEAN" },
          nota: { type: "STRING" },
        },
        required: ["textura", "grosor", "densidad", "largo", "color", "entradas", "remolino", "nota"],
      },
    },
  });
  const text = r.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text;
  if (!text) throw new AiError("La IA no pudo ver bien el cabello en esta foto");
  return JSON.parse(text) as HairReading;
}

/** Devuelve la foto del cliente con el corte nuevo (data URL) */
export async function editHaircut(bytes: Uint8Array, mimeType: string, prompt: string): Promise<string> {
  const r = await generate(IMAGE_MODELS(), {
    contents: [{ parts: [image(bytes, mimeType), { text: prompt }] }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "3:4" } },
  }, 28_000);
  const out = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!out) {
    if (r.promptFeedback?.blockReason || r.candidates?.[0]?.finishReason === "SAFETY") throw new AiError("La IA no quiso editar esta foto; prueba con otra toma");
    throw new AiError("La IA no devolvió la imagen; inténtalo de nuevo");
  }
  return `data:${out.mimeType};base64,${out.data}`;
}
