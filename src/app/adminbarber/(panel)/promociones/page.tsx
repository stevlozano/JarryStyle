import { desc } from "drizzle-orm";
import { PageHeader } from "@/components/ui/page-header";
import { PromoManager } from "@/features/admin/components/promo-manager";
import { getCatalog } from "@/features/catalog/queries";
import { db, schema } from "@/server/db";
import { todayISO } from "@/lib/time";

export default async function AdminPromos() {
  const [promos, { categories, services }] = await Promise.all([
    db.select().from(schema.promotions).orderBy(desc(schema.promotions.createdAt)),
    getCatalog({ includeInactive: true }),
  ]);
  return (
    <>
      <PageHeader title="Promociones y descuentos" description="Solo los clientes con cuenta los ven y se aplican solos al reservar." />
      <PromoManager
        today={todayISO()}
        promos={promos.map((p) => ({ id: p.id, title: p.title, description: p.description, kind: p.kind, value: p.value, categoryId: p.categoryId, serviceId: p.serviceId, startsOn: p.startsOn, endsOn: p.endsOn, active: p.active }))}
        folders={categories.map((c) => ({ value: c.id, label: c.name }))}
        services={services.map((s) => ({ value: s.id, label: s.name }))}
      />
    </>
  );
}
