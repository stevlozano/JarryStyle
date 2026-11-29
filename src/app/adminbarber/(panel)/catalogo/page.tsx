import { PageHeader } from "@/components/ui/page-header";
import { CatalogManager } from "@/features/admin/components/catalog-manager";
import { getCatalog } from "@/features/catalog/queries";

export default async function AdminCatalogo() {
  const { categories, services } = await getCatalog({ includeInactive: true });
  return (
    <>
      <PageHeader title="Cortes y carpetas" description="Crea carpetas (ej. Spa) y dentro sus servicios o subcarpetas. El tiempo de demora define los espacios del calendario." />
      <CatalogManager
        categories={categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId }))}
        services={services.map((s) => ({ id: s.id, name: s.name, description: s.description, categoryId: s.categoryId, durationMin: s.durationMin, priceCents: s.priceCents, active: s.active, imageUrl: s.imageUrl }))}
      />
    </>
  );
}
