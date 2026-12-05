import { and, asc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/ui/page-header";
import { FaceStudio } from "@/features/face/components/face-studio";
import { listFaceAnalyses } from "@/features/face/queries";
import { getSettings } from "@/features/booking/queries";
import { db, schema } from "@/server/db";
import { r2Enabled } from "@/server/storage/r2";
import { hairAiEnabled, simulatorEnabled } from "@/server/ai";

export default async function AdminAnalizador() {
  const [settings, history, clients, services] = await Promise.all([
    getSettings(),
    listFaceAnalyses(),
    db.select({ id: schema.users.id, name: schema.users.name, phone: schema.users.phone }).from(schema.users).where(eq(schema.users.role, "client")).orderBy(asc(schema.users.name)),
    db.select({ id: schema.services.id, name: schema.services.name }).from(schema.services).where(and(eq(schema.services.active, true))).orderBy(asc(schema.services.name)),
  ]);
  return (
    <>
      <PageHeader title="Analizador facial" description="Mide la forma del rostro con la cámara y sugiere el corte que mejor le queda; con IA, lee su cabello y le muestra el corte en su foto." />
      <FaceStudio clients={clients} services={services} history={history} retentionDays={settings.faceRetentionDays} shopName={settings.shopName} photosEnabled={r2Enabled()} aiEnabled={r2Enabled() && (hairAiEnabled() || simulatorEnabled())} />
    </>
  );
}
