import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/sb";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { listClients } from "@/features/admin/queries";
import { formatDate } from "@/lib/time";

export default async function AdminClientes() {
  const clients = await listClients();
  const last = (d: string | null) => (d ? formatDate(d, { weekday: undefined, month: "short", year: "numeric" }) : "—");
  return (
    <>
      <PageHeader title="Clientes" description={`${clients.length} clientes registrados`} />
      <Card className="overflow-hidden">
        <ResponsiveTable
          minWidth={640}
          empty="Aún no hay clientes registrados."
          columns={[
            { key: "name", label: "Nombre", className: "font-medium" },
            { key: "phone", label: "Celular" },
            { key: "email", label: "Correo", className: "text-sb-variant" },
            { key: "visits", label: "Visitas", className: "tabular-nums" },
            { key: "last", label: "Última visita", className: "text-sb-variant first-letter:uppercase" },
          ]}
          rows={clients.map((c) => ({
            id: c.id,
            title: c.name,
            subtitle: `${c.visits} ${c.visits === 1 ? "visita" : "visitas"} · última: ${last(c.lastVisit)}`,
            aside: <span className="tabular-nums text-sb-variant">{c.phone}</span>,
            actions: (
              <>
                <a href={`https://wa.me/51${c.phone}`} target="_blank" rel="noreferrer" className="flex-1 rounded-full bg-emerald-600 px-4 py-2.5 text-center text-sm font-semibold text-white">WhatsApp</a>
                <a href={`tel:+51${c.phone}`} className="flex-1 rounded-full bg-sb-low px-4 py-2.5 text-center text-sm font-semibold">Llamar</a>
              </>
            ),
            cells: {
              name: c.name,
              phone: <a className="underline underline-offset-2" href={`https://wa.me/51${c.phone}`} target="_blank" rel="noreferrer">{c.phone}</a>,
              email: c.email,
              visits: c.visits,
              last: last(c.lastVisit),
            },
          }))}
        />
      </Card>
    </>
  );
}
