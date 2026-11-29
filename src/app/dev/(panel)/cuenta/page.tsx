import { eq } from "drizzle-orm";
import { InstallApp } from "@/features/push/install-app";
import { PageHeader } from "@/components/ui/page-header";
import { SecuritySettings } from "@/features/auth/components/security-settings";
import { getMyPasskeys } from "@/features/client/queries";
import { requireDev } from "@/server/auth/dal";
import { db, schema } from "@/server/db";

export default async function DevCuenta() {
  const dev = await requireDev();
  const [passkeys, row] = await Promise.all([
    getMyPasskeys(dev.id),
    db.query.users.findFirst({ where: eq(schema.users.id, dev.id), columns: { passwordChangedAt: true } }),
  ]);
  return (
    <>
      <PageHeader title="Mi cuenta" description={`${dev.name} · ${dev.email}. Tu entrada es /dev; cambia la contraseña inicial y activa los dos pasos.`} />
      <InstallApp portal="dev" className="mb-4" />
      <SecuritySettings portal="dev" totpEnabled={dev.totpEnabled} passwordChangedAt={row?.passwordChangedAt?.toISOString() ?? null}
        passkeys={passkeys.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))} />
    </>
  );
}
