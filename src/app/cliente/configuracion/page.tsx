import { eq } from "drizzle-orm";
import { PushCard } from "@/features/push/push-card";
import { InstallApp } from "@/features/push/install-app";
import { PageHeader } from "@/components/ui/page-header";
import { SecuritySettings } from "@/features/auth/components/security-settings";
import { DeleteAccount } from "@/features/auth/components/delete-account";
import { getMyPasskeys } from "@/features/client/queries";
import { requireUser } from "@/server/auth/dal";
import { db, schema } from "@/server/db";

export default async function Configuracion() {
  const user = await requireUser();
  const [passkeys, row] = await Promise.all([
    getMyPasskeys(user.id),
    db.query.users.findFirst({ where: eq(schema.users.id, user.id), columns: { passwordChangedAt: true } }),
  ]);
  return (
    <>
      <PageHeader title="Configuración" description="Notificaciones, contraseñas, verificación en dos pasos y huella." />
      <PushCard portal="client" className="mb-4" />
      <InstallApp portal="client" className="mb-4" />
      <SecuritySettings
        portal="client"
        totpEnabled={user.totpEnabled}
        passwordChangedAt={row?.passwordChangedAt?.toISOString() ?? null}
        passkeys={passkeys.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))}
      />
      <DeleteAccount />
    </>
  );
}
