import { and, asc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/ui/page-header";
import { FaceStudio } from "@/features/face/components/face-studio";
import { listFaceAnalyses } from "@/features/face/queries";
import { getSettings } from "@/features/booking/queries";
import { getCatalog, type CategoryNode } from "@/features/catalog/queries";
import { serviceImage } from "@/lib/photos";
import { db, schema } from "@/server/db";
import { r2Enabled } from "@/server/storage/r2";
import { hairAiEnabled, simulatorEnabled } from "@/server/ai";

/** Carpetas de cortes del panel: las que se llaman «Cortes», «Cabello», «Barba»… (con sus subcarpetas). Si no hay ninguna, todas. */
const CUT_FOLDER = /corte|cabello|pelo|barba/i;

function shopCuts(tree: CategoryNode[]) {
  const out: { id: string; name: string; description: string | null; image: string; folder: string }[] = [];
  const walk = (node: CategoryNode, path: string[]) => {
    const here = [...path, node.name];
    for (const s of node.services) out.push({ id: s.id, name: s.name, description: s.description, image: serviceImage(s), folder: here.join(" › ") });
    node.children.forEach((c) => walk(c, here));
  };
  const roots = tree.filter((n) => CUT_FOLDER.test(n.name));
  (roots.length ? roots : tree).forEach((n) => walk(n, []));
  return out;
}

export default async function AdminAnalizador() {
  const [settings, history, clients, services, catalog] = await Promise.all([
    getSettings(),
    listFaceAnalyses(),
    db.select({ id: schema.users.id, name: schema.users.name, phone: schema.users.phone }).from(schema.users).where(eq(schema.users.role, "client")).orderBy(asc(schema.users.name)),
    db.select({ id: schema.services.id, name: schema.services.name }).from(schema.services).where(and(eq(schema.services.active, true))).orderBy(asc(schema.services.name)),
    getCatalog(),
  ]);
  return (
    <>
      <PageHeader title="Analizador facial" description="Mide la forma del rostro con la cámara y sugiere el corte que mejor le queda; con IA, lee su cabello y le muestra el corte en su foto." />
      <FaceStudio clients={clients} services={services} shopCuts={shopCuts(catalog.tree)} history={history} retentionDays={settings.faceRetentionDays} shopName={settings.shopName} photosEnabled={r2Enabled()} aiEnabled={r2Enabled() && (hairAiEnabled() || simulatorEnabled())} />
    </>
  );
}
