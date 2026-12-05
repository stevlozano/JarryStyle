"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { requireAdmin } from "@/server/auth/dal";
import type { ActionResult } from "@/lib/action-result";
import { getSettings } from "@/features/booking/queries";
import { deleteKeys, r2Enabled, signRead } from "@/server/storage/r2";
import { RETENTION_OPTIONS, SHAPES } from "./shapes";

const PATH = "/adminbarber/analizador";
const shape = z.enum(SHAPES);
const numbers = z.record(z.string().max(40), z.number().finite());

const analysisSchema = z.object({
  clientId: z.string().max(64).nullable(),
  clientName: z.string().trim().min(2, "Escribe el nombre del cliente").max(80),
  shape,
  confirmedShape: shape,
  confidence: z.number().int().min(0).max(100),
  scores: numbers,
  measures: numbers,
  traits: z.record(z.string().max(40), z.union([z.string().max(40), z.boolean()])),
  serviceId: z.string().max(64).nullable(),
  chosenCut: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(500).nullable(),
  photoKey: z.string().regex(/^face\/[\w-]+\/[\w-]+\.(jpg|webp)$/).nullable().optional(),
  consentName: z.string().trim().min(2, "Falta el nombre de quien da el consentimiento").max(80),
  consentAt: z.coerce.date(),
});

export async function saveFaceAnalysis(input: z.input<typeof analysisSchema>): Promise<ActionResult<{ id: string; expiresAt: string }>> {
  const admin = await requireAdmin();
  const p = analysisSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  // Solo se acepta una foto que este mismo administrador acaba de subir
  if (p.data.photoKey && !p.data.photoKey.startsWith(`face/${admin.id}/`)) return { ok: false, error: "Foto no válida" };
  const { faceRetentionDays } = await getSettings();
  const expiresAt = new Date(Date.now() + faceRetentionDays * 86_400_000);
  const clientId = p.data.clientId
    ? (await db.query.users.findFirst({ where: eq(schema.users.id, p.data.clientId), columns: { id: true } }))?.id ?? null
    : null;
  const [row] = await db
    .insert(schema.faceAnalyses)
    .values({ ...p.data, clientId, barberId: admin.id, notes: p.data.notes || null, expiresAt })
    .returning({ id: schema.faceAnalyses.id });
  revalidatePath(PATH);
  return { ok: true, message: "Análisis guardado", data: { id: row.id, expiresAt: expiresAt.toISOString() } };
}

export async function deleteFaceAnalysis(id: string): Promise<ActionResult> {
  await requireAdmin();
  const [gone] = await db.delete(schema.faceAnalyses).where(eq(schema.faceAnalyses.id, id)).returning({ photoKey: schema.faceAnalyses.photoKey });
  if (gone?.photoKey) await deleteKeys([gone.photoKey]);
  revalidatePath(PATH);
  return { ok: true, message: "Análisis borrado" };
}

export async function setFaceRetention(days: number): Promise<ActionResult> {
  await requireAdmin();
  if (!RETENTION_OPTIONS.includes(days as (typeof RETENTION_OPTIONS)[number])) return { ok: false, error: "Plazo no válido" };
  await getSettings();
  await db.update(schema.settings).set({ faceRetentionDays: days }).where(eq(schema.settings.id, "main"));
  revalidatePath(PATH);
  return { ok: true, message: `Los nuevos análisis se guardarán ${days} días` };
}

/** Enlace de lectura de 5 minutos para la foto de un análisis (bucket privado) */
export async function getFacePhotoUrl(id: string): Promise<ActionResult<{ url: string }>> {
  await requireAdmin();
  if (!r2Enabled()) return { ok: false, error: "El almacenamiento de fotos no está configurado" };
  const row = await db.query.faceAnalyses.findFirst({ where: eq(schema.faceAnalyses.id, id), columns: { photoKey: true } });
  if (!row?.photoKey) return { ok: false, error: "Este análisis no tiene foto" };
  return { ok: true, data: { url: await signRead(row.photoKey) } };
}

/** Borra la foto temporal que se subió solo para la IA (el cliente no aceptó guardarla) */
export async function discardTempPhoto(key: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!new RegExp(`^face-tmp/${admin.id}/[\\w-]+\\.(jpg|webp)$`).test(key)) return { ok: false, error: "Foto no válida" };
  await deleteKeys([key]);
  return { ok: true };
}
