import "server-only";
import { cloudflareAiEnabled, editHaircutCf } from "./cloudflare";
import { editHaircut as editHaircutGemini, geminiEnabled, readHair } from "./gemini";

export { AiError } from "./errors";
export { readHair, geminiEnabled };
export type { HairReading } from "./gemini";

/**
 * Qué IA hace cada cosa:
 * - Tipo de cabello: Gemini (gratis en su plan sin facturación).
 * - Simular el corte: Cloudflare Workers AI si está configurado (gratis ~80 al día);
 *   si no, Gemini (necesita facturación). AI_SIMULATOR=gemini fuerza Gemini.
 */
export const hairAiEnabled = () => geminiEnabled();
export const simulatorEnabled = () => cloudflareAiEnabled() || geminiEnabled();

export function editHaircut(bytes: Uint8Array, mimeType: string, prompt: string) {
  const useCf = cloudflareAiEnabled() && process.env.AI_SIMULATOR !== "gemini";
  return useCf ? editHaircutCf(bytes, mimeType, prompt) : editHaircutGemini(bytes, mimeType, prompt);
}
