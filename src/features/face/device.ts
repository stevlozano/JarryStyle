"use client";

/**
 * Decide cómo mostrar la vista del corte según el equipo, para que nunca se ponga lento:
 * - "full": 3D con todas las hebras
 * - "lite": 3D con menos hebras y menos resolución
 * - "2d":   dibujo 2D (frente y perfil), sin WebGL
 * Si el barbero eligió a mano 3D o 2D, se respeta y se recuerda en este equipo.
 */

export type ViewMode = "3d" | "2d";
export type Quality = "full" | "lite";
export type Decision = { mode: ViewMode; quality: Quality; reason: string | null; manual: boolean };

const KEY = "js-cut-view";
const SLOW = "El 3D iba lento en este equipo: vista 2D";

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** Lee la tarjeta gráfica: los renderizadores por software (sin GPU) siempre van lentos */
function gpuInfo(): { ok: boolean; software: boolean; webgl2: boolean } {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return { ok: false, software: false, webgl2: false };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { ok: true, software: /swiftshader|llvmpipe|software|basic render/.test(name), webgl2: typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext };
  } catch {
    return { ok: false, software: false, webgl2: false };
  }
}

let cached: Omit<Decision, "manual"> | null = null;

export function decideView(): Decision {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
  if (saved === "2d-slow") return { mode: "2d", quality: "lite", reason: SLOW, manual: false };
  if (saved === "3d" || saved === "2d") {
    const auto = autoDecision();
    return { mode: saved, quality: saved === "3d" ? auto.quality : "lite", reason: null, manual: true };
  }
  return { ...autoDecision(), manual: false };
}

function autoDecision(): Omit<Decision, "manual"> {
  if (cached) return cached;
  const nav = navigator as Nav;
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4; // GB (Chrome/Android; Safari no lo informa)
  const gpu = gpuInfo();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  cached =
    !gpu.ok ? { mode: "2d", quality: "lite", reason: "Este equipo no tiene gráficos 3D" }
    : gpu.software ? { mode: "2d", quality: "lite", reason: "Este equipo no tiene aceleración gráfica" }
    : nav.connection?.saveData ? { mode: "2d", quality: "lite", reason: "Ahorro de datos activado" }
    : memory <= 2 || cores <= 2 ? { mode: "2d", quality: "lite", reason: "Equipo básico: vista 2D para que vaya fluido" }
    : memory <= 4 || cores <= 4 || !gpu.webgl2 || reduced ? { mode: "3d", quality: "lite", reason: null }
    : { mode: "3d", quality: "full", reason: null };
  return cached;
}

/** El barbero elige a mano: se recuerda en este equipo */
export function rememberView(mode: ViewMode) {
  try { localStorage.setItem(KEY, mode); } catch { /* sin almacenamiento */ }
}

/** El 3D resultó lento al usarlo: la próxima vez arranca directo en 2D */
export function markSlow() {
  try { localStorage.setItem(KEY, "2d-slow"); } catch { /* sin almacenamiento */ }
}
