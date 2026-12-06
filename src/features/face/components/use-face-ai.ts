"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { discardTempPhoto } from "../actions";
import { uploadPhoto } from "./upload-photo";

/** Lo que la IA lee del cabello (mismo formato que devuelve el servidor) */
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

type Task<T> = { status: "idle" } | { status: "loading" } | { status: "ok"; data: T } | { status: "error"; error: string };

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `Error ${res.status}`);
  return json;
}

/**
 * IA del analizador: sube la foto directo a R2 una sola vez, lee el tipo de cabello y
 * simula cada corte sobre la foto del cliente (se guarda en memoria para no pagar dos veces el mismo).
 * Si el cliente no aceptó guardar su foto, la foto es temporal y se borra al salir.
 */
export function useFaceAi(image: string, enabled: boolean, keepPhoto: boolean) {
  const [photoKey, setPhotoKey] = useState<string | null>(null);
  const [upload, setUpload] = useState<Task<string>>({ status: enabled ? "loading" : "idle" });
  const [hair, setHair] = useState<Task<HairReading>>({ status: enabled ? "loading" : "idle" });
  const [sims, setSims] = useState<Record<string, Task<string>>>({});
  const keyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      let key: string;
      try {
        key = await uploadPhoto(image, !keepPhoto);
      } catch (e) {
        if (!alive) return;
        const error = (e as Error).message || "No se pudo subir la foto";
        setUpload({ status: "error", error });
        setHair({ status: "error", error });
        return;
      }
      if (!alive) {
        // Se salió mientras subía: la temporal no se usa
        if (key.startsWith("face-tmp/")) void discardTempPhoto(key).catch(() => {});
        return;
      }
      keyRef.current = key;
      setPhotoKey(key);
      setUpload({ status: "ok", data: key });
      try {
        const r = await postJson<{ hair: HairReading }>("/api/face/hair", { key });
        if (alive) setHair({ status: "ok", data: r.hair });
      } catch (e) {
        if (alive) setHair({ status: "error", error: (e as Error).message });
      }
    })();
    return () => {
      alive = false;
      // Foto temporal (no autorizada para guardar): se borra al salir del resultado
      const k = keyRef.current;
      if (k?.startsWith("face-tmp/")) void discardTempPhoto(k).catch(() => {});
    };
  }, [image, enabled, keepPhoto]);

  /** id: con qué nombre se guarda el resultado; what: un corte de la guía, uno del Catálogo del panel o «lo de siempre» */
  const simulate = useCallback(async (id: string, what: { cut: string } | { service: string } | { custom: string }) => {
    if (!photoKey) return;
    setSims((s) => ({ ...s, [id]: { status: "loading" } }));
    const reading = hair.status === "ok" ? hair.data : null;
    try {
      const r = await postJson<{ image: string }>("/api/face/simulate", { key: photoKey, ...what, texture: reading?.textura, color: reading?.color });
      setSims((s) => ({ ...s, [id]: { status: "ok", data: r.image } }));
    } catch (e) {
      setSims((s) => ({ ...s, [id]: { status: "error", error: (e as Error).message } }));
    }
  }, [photoKey, hair]);

  return { photoKey, upload, hair, sims, simulate };
}
