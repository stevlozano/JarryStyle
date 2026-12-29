import { PageHeader } from "@/components/ui/page-header";
import { listClients } from "@/features/admin/queries";
import { UsersBoard } from "@/features/users/components/users-board";
import { requireAdmin } from "@/server/auth/dal";
import { formatDate } from "@/lib/time";

export default async function AdminClientes() {
  await requireAdmin();
  const clients = await listClients();
  const day = (d: string) => formatDate(d, { weekday: undefined, month: "short", year: "numeric" });
  const lima = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" });
  return (
    <>
      <PageHeader title="Clientes" description={`${clients.length} ${clients.length === 1 ? "cliente registrado" : "clientes registrados"}. Toca uno para ver todo, corregir sus datos o cambiarle la contraseña.`} />
      <UsersBoard portal="admin" appUrl={process.env.APP_URL ?? "http://localhost:3000"} users={clients.map((c) => ({
        id: c.id, name: c.name, email: c.email, phone: c.phone, role: "client", bookings: c.visits,
        created: day(lima.format(c.createdAt)), seen: null, visit: c.lastVisit ? day(c.lastVisit) : null,
      }))} />
    </>
  );
}
