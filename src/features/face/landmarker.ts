"use client";

import type { FaceLandmarker } from "@mediapipe/tasks-vision";

/**
 * Carga MediaPipe Face Landmarker una sola vez (unos pocos MB que el navegador deja en caché).
 * Todo corre en el equipo del barbero: ninguna imagen sale del navegador.
 */
const VERSION = "1.3.0"; // igual a la versión de @mediapipe/tasks-vision en package.json
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

let loading: Promise<FaceLandmarker> | null = null;

export function loadLandmarker(): Promise<FaceLandmarker> {
  loading ??= (async () => {
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(WASM);
    const make = (delegate: "GPU" | "CPU") =>
      FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate },
        runningMode: "VIDEO",
        numFaces: 2,
        outputFacialTransformationMatrixes: true,
      });
    // GPU es más rápido; algunos celulares no lo permiten y se usa el procesador
    return make("GPU").catch(() => make("CPU"));
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}
