import { eq } from "drizzle-orm";
import { PushCard } from "@/features/push/push-card";
import { InstallApp } from "@/features/push/install-app";
import { PageHeader } from "@/components/ui/page-header";
import { SecuritySettings } from "@/features/auth/components/security-settings";
import { getMyPasskeys } from "@/features/client/queries";
import { requireAdmin } from "@/server/auth/dal";
import { db, schema } from "@/server/db";

export default async function AdminSeguridad() {
  const admin = await requireAdmin();
  const [passkeys, row] = await Promise.all([
    getMyPasskeys(admin.id),
    db.query.users.findFirst({ where: eq(schema.users.id, admin.id), columns: { passwordChangedAt: true } }),
  ]);
  return (
    <>
      <PageHeader title="Seguridad" description="Tu acceso es solo por /adminbarber. Activa la verificación en dos pasos para proteger el panel." />
      <PushCard portal="admin" className="mb-4" />
      <InstallApp portal="admin" className="mb-4" />
      <SecuritySettings
        portal="admin"
        totpEnabled={admin.totpEnabled}
        passwordChangedAt={row?.passwordChangedAt?.toISOString() ?? null}
        passkeys={passkeys.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))}
      />
    </>
  );
}
