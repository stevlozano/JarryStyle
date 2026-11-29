import { PageHeader } from "@/components/ui/page-header";
import { CatalogManager } from "@/features/plans/components/catalog-manager";
import { listCatalog } from "@/features/plans/queries";

export default async function DevPlanes() {
  const plans = await listCatalog();
  return (
    <>
      <PageHeader
        title="Mis planes"
        description="Los planes que vendes a los barberos: precio, cada cuánto se cobra, días gratis, instalación y todo lo que incluye. Al crear un admin eliges uno de aquí; si luego cambias el precio, los admins que ya lo tienen conservan el suyo."
      />
      <CatalogManager plans={plans} />
    </>
  );
}
