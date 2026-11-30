import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/sb";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { getUsers } from "@/features/dev/queries";
import { ago, fmtTime } from "@/features/dev/format";
import { cn } from "@/lib/cn";

const ROLE: Record<string, string> = { client: "Cliente", admin: "Admin", dev: "Dev" };

export default async function DevUsers() {
  const users = await getUsers();
  const role = (r: string) => (
    <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", r === "client" ? "bg-sb-container" : "bg-sb-primary text-sb-on-primary")}>{ROLE[r] ?? r}</span>
  );
  return (
    <>
      <PageHeader title="Usuarios" description={`${users.length} cuentas en la plataforma: clientes, administrador y desarrollador.`} />
      <Card className="overflow-hidden">
        <ResponsiveTable
          minWidth={760}
          empty="Aún no hay usuarios."
          columns={[
            { key: "user", label: "Usuario" },
            { key: "role", label: "Rol" },
            { key: "bookings", label: "Reservas", className: "tabular-nums" },
            { key: "totp", label: "2 pasos", className: "text-xs" },
            { key: "created", label: "Creado", className: "whitespace-nowrap text-xs text-sb-variant" },
            { key: "seen", label: "Última actividad", className: "whitespace-nowrap text-xs" },
          ]}
          rows={users.map((u) => ({
            id: u.id,
            title: u.name,
            subtitle: u.email,
            aside: role(u.role),
            actions: <a href={`https://wa.me/51${u.phone}`} target="_blank" rel="noreferrer" className="rounded-full bg-sb-low px-4 py-2 text-sm font-medium">WhatsApp {u.phone}</a>,
            cells: {
              user: <><p className="font-medium">{u.name}</p><p className="text-xs text-sb-variant">{u.email} · {u.phone}</p></>,
              role: role(u.role),
              bookings: u.bookings,
              totp: u.totp ? "Activado" : <span className="text-sb-variant">No</span>,
              created: fmtTime(u.createdAt),
              seen: u.lastSeen ? ago(Number(u.lastSeen)) : <span className="text-sb-variant">Nunca</span>,
            },
          }))}
        />
      </Card>
    </>
  );
}
