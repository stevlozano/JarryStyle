import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/sb";
import { getUsers } from "@/features/dev/queries";
import { ago, fmtTime } from "@/features/dev/format";
import { cn } from "@/lib/cn";

export default async function DevUsers() {
  const users = await getUsers();
  return (
    <>
      <PageHeader title="Usuarios" description={`${users.length} cuentas en la plataforma: clientes, administrador y desarrollador.`} />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-sb-variant/70">
                <th className="py-3 pl-6 pr-3 font-semibold">Usuario</th>
                <th className="px-3 py-3 font-semibold">Rol</th>
                <th className="px-3 py-3 font-semibold">Reservas</th>
                <th className="px-3 py-3 font-semibold">2 pasos</th>
                <th className="px-3 py-3 font-semibold">Creado</th>
                <th className="py-3 pl-3 pr-6 font-semibold">Última actividad</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-sb-low/70">
                  <td className="py-3 pl-6 pr-3">
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-sb-variant">{u.email} · {u.phone}</p>
                  </td>
                  <td className="px-3 py-3">
                    <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", u.role === "client" ? "bg-sb-container" : "bg-sb-primary text-sb-on-primary")}>
                      {u.role === "client" ? "Cliente" : u.role === "admin" ? "Admin" : "Dev"}
                    </span>
                  </td>
                  <td className="px-3 py-3 tabular-nums">{u.bookings}</td>
                  <td className="px-3 py-3 text-xs">{u.totp ? "Activado" : <span className="text-sb-variant">No</span>}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-sb-variant">{fmtTime(u.createdAt)}</td>
                  <td className="whitespace-nowrap py-3 pl-3 pr-6 text-xs">{u.lastSeen ? ago(Number(u.lastSeen)) : <span className="text-sb-variant">Nunca</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
