/**
 * Sube la foto directo a R2 con un permiso firmado de 5 minutos; el servidor no recibe el archivo.
 * temp = solo para la IA (el cliente no aceptó guardarla): va a face-tmp/ y se borra al terminar.
 */
export async function uploadPhoto(dataUrl: string, temp = false) {
  const blob = await (await fetch(dataUrl)).blob();
  const res = await fetch("/api/face/photo-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: blob.type, size: blob.size, temp }),
  });
  const sign = (await res.json()) as { url?: string; key?: string; error?: string };
  if (!res.ok || !sign.url || !sign.key) throw new Error(sign.error ?? "No se pudo preparar la subida de la foto");
  let put: Response;
  try {
    put = await fetch(sign.url, { method: "PUT", body: blob, headers: { "Content-Type": blob.type } });
  } catch {
    // fetch solo lanza cuando el navegador bloquea la respuesta: casi siempre es el CORS del bucket
    throw new Error("el bucket de R2 bloqueó la subida (revisa su CORS)");
  }
  if (!put.ok) throw new Error(`R2 rechazó la foto (error ${put.status})`);
  return sign.key;
}
