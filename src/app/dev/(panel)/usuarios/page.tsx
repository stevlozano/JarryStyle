import { PageHeader } from "@/components/ui/page-header";
import { UsersBoard } from "@/features/users/components/users-board";
import { ago, fmtTime } from "@/features/dev/format";
import { getUsers } from "@/features/dev/queries";
import { requireDev } from "@/server/auth/dal";

export default async function DevUsers() {
  await requireDev();
  const users = await getUsers();
  return (
    <>
      <PageHeader title="Mis usuarios" description="Toca una cuenta para ver todo lo que tiene, corregir sus datos o cambiarle la contraseña." />
      <UsersBoard portal="dev" appUrl={process.env.APP_URL ?? "http://localhost:3000"} users={users.map(({ createdAt, lastSeen, ...u }) => ({ ...u, created: fmtTime(createdAt), seen: lastSeen ? ago(Number(lastSeen)) : null }))} />
    </>
  );
}
