import "server-only";
import { desc, eq, gt, lt, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { deleteKeys } from "@/server/storage/r2";

/** Análisis vigentes, del más reciente al más antiguo */
export async function listFaceAnalyses(limit = 200) {
  return db
    .select({
      id: schema.faceAnalyses.id,
      clientId: schema.faceAnalyses.clientId,
      clientName: schema.faceAnalyses.clientName,
      shape: schema.faceAnalyses.shape,
      confirmedShape: schema.faceAnalyses.confirmedShape,
      confidence: schema.faceAnalyses.confidence,
      scores: schema.faceAnalyses.scores,
      measures: schema.faceAnalyses.measures,
      traits: schema.faceAnalyses.traits,
      serviceId: schema.faceAnalyses.serviceId,
      service: schema.services.name,
      chosenCut: schema.faceAnalyses.chosenCut,
      notes: schema.faceAnalyses.notes,
      hasPhoto: sql<boolean>`${schema.faceAnalyses.photoKey} is not null`,
      consentName: schema.faceAnalyses.consentName,
      consentAt: schema.faceAnalyses.consentAt,
      expiresAt: schema.faceAnalyses.expiresAt,
      createdAt: schema.faceAnalyses.createdAt,
    })
    .from(schema.faceAnalyses)
    .leftJoin(schema.services, eq(schema.services.id, schema.faceAnalyses.serviceId))
    .where(gt(schema.faceAnalyses.expiresAt, new Date()))
    .orderBy(desc(schema.faceAnalyses.createdAt))
    .limit(limit);
}

export type FaceAnalysisRow = Awaited<ReturnType<typeof listFaceAnalyses>>[number];

/** Borra los análisis vencidos (lo llama el cron diario) */
export async function purgeExpiredFaceAnalyses() {
  const gone = await db
    .delete(schema.faceAnalyses)
    .where(lt(schema.faceAnalyses.expiresAt, new Date()))
    .returning({ photoKey: schema.faceAnalyses.photoKey });
  // Las fotos de R2 se borran junto con su análisis
  await deleteKeys(gone.flatMap((g) => (g.photoKey ? [g.photoKey] : [])));
  return gone.length;
}
