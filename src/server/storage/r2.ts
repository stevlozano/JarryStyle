import "server-only";
import { DeleteObjectsCommand, GetBucketCorsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Cloudflare R2 (API compatible con S3). El servidor nunca recibe los archivos:
 * solo firma permisos cortos y el navegador sube o lee directo del bucket.
 * Sin las 4 variables de entorno, r2Enabled() es false y la app sigue sin fotos.
 */
const env = () => ({
  account: process.env.R2_ACCOUNT_ID,
  key: process.env.R2_ACCESS_KEY_ID,
  secret: process.env.R2_SECRET_ACCESS_KEY,
  bucket: process.env.R2_BUCKET,
});

export const r2Enabled = () => Object.values(env()).every(Boolean);

let client: S3Client | null = null;
function s3() {
  const e = env();
  if (!r2Enabled()) throw new Error("R2 no está configurado (faltan R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY o R2_BUCKET)");
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${e.account}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: e.key!, secretAccessKey: e.secret! },
    // El SDK agrega por defecto un checksum CRC32 a las URL firmadas, calculado sobre un cuerpo vacío:
    // R2 rechaza luego la foto real. Solo se calcula cuando la operación lo exige.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

/** URL PUT firmada por 5 minutos, fijando tipo y peso exactos del archivo */
export function signUpload(key: string, contentType: string, size: number) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: env().bucket, Key: key, ContentType: contentType, ContentLength: size }), {
    expiresIn: 300,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
}

/** URL GET firmada de corta duración para archivos privados */
export function signRead(key: string, seconds = 300) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: env().bucket, Key: key }), { expiresIn: seconds });
}

export async function deleteKeys(keys: string[]) {
  if (!keys.length || !r2Enabled()) return;
  for (let i = 0; i < keys.length; i += 1000) {
    await s3().send(new DeleteObjectsCommand({ Bucket: env().bucket, Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true } }));
  }
}

/** Lee un archivo del bucket en el servidor (para mandarlo a la IA). Tope de tamaño por seguridad */
export async function readObject(key: string, maxBytes = 4 * 1024 * 1024) {
  const r = await s3().send(new GetObjectCommand({ Bucket: env().bucket, Key: key }));
  const bytes = await r.Body!.transformToByteArray();
  if (bytes.byteLength > maxBytes) throw new Error("Archivo demasiado grande");
  return { bytes, contentType: r.ContentType ?? "image/jpeg" };
}

/** Borra los archivos de una carpeta que tengan más de cierta antigüedad (limpieza de temporales) */
export async function purgeOlderThan(prefix: string, ms: number) {
  if (!r2Enabled()) return 0;
  const limit = Date.now() - ms;
  const old: string[] = [];
  let token: string | undefined;
  do {
    const r = await s3().send(new ListObjectsV2Command({ Bucket: env().bucket, Prefix: prefix, ContinuationToken: token }));
    for (const o of r.Contents ?? []) if (o.Key && o.LastModified && o.LastModified.getTime() < limit) old.push(o.Key);
    token = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (token);
  await deleteKeys(old);
  return old.length;
}

/**
 * Diagnóstico sin datos sensibles: prueba la conexión real al bucket y si su CORS deja subir desde la app.
 * Las causas típicas: ID de cuenta y Access Key intercambiados, bucket mal escrito o CORS sin el dominio.
 */
export async function r2Diagnose(appOrigin: string | null) {
  if (!r2Enabled()) return { conexion: "sin configurar" };
  const e = env();
  if (!/^[0-9a-f]{32}$/.test(e.account ?? "")) return { conexion: "error", pista: "R2_ACCOUNT_ID no parece un ID de cuenta (32 letras/números)" };
  try {
    await s3().send(new ListObjectsV2Command({ Bucket: e.bucket, MaxKeys: 1 }));
  } catch (err) {
    const x = err as { name?: string; code?: string; $metadata?: { httpStatusCode?: number } };
    const name = x.name ?? x.code ?? "desconocido";
    const pista =
      name === "InvalidAccessKeyId" || name === "SignatureDoesNotMatch" || x.$metadata?.httpStatusCode === 403
        ? "R2 rechazó las llaves: revisa que R2_ACCOUNT_ID sea el ID de la cuenta y R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY las del token (no intercambiados)"
        : name === "NoSuchBucket" ? "el bucket R2_BUCKET no existe en esa cuenta"
        : name === "ENOTFOUND" || name === "TypeError" ? "no existe esa cuenta: R2_ACCOUNT_ID está mal (¿intercambiado con la Access Key?)"
        : "no se pudo conectar al bucket";
    return { conexion: "error", codigo: name, pista };
  }
  let cors = "sin revisar";
  try {
    const r = await s3().send(new GetBucketCorsCommand({ Bucket: e.bucket }));
    const rules = r.CORSRules ?? [];
    const allows = (origin: string) => rules.some((x) => x.AllowedMethods?.includes("PUT") && x.AllowedOrigins?.some((o) => o === "*" || o === origin));
    cors = !appOrigin ? "ok (hay reglas)" : allows(appOrigin) ? "ok" : `falta permitir PUT desde ${appOrigin}`;
  } catch (err) {
    const name = (err as { name?: string }).name ?? "";
    cors = name === "NoSuchCORSConfiguration" ? "el bucket no tiene CORS: el navegador bloqueará las subidas" : "no se pudo leer (el token quizá no tiene permiso de leerlo)";
  }
  return { conexion: "ok", cors };
}
