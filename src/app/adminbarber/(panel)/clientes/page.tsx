import { Table } from "@heroui/react";
import { PageHeader } from "@/components/ui/page-header";
import { listClients } from "@/features/admin/queries";
import { formatDate } from "@/lib/time";

export default async function AdminClientes() {
  const clients = await listClients();
  return (
    <>
      <PageHeader title="Clientes" description={`${clients.length} clientes registrados`} />
      {clients.length === 0 && <p className="mb-4 rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted">Aún no hay clientes registrados.</p>}
      <Table>
        <Table.ScrollContainer>
          <Table.Content aria-label="Clientes" className="min-w-[640px]">
            <Table.Header>
              <Table.Column isRowHeader>Nombre</Table.Column>
              <Table.Column>Celular</Table.Column>
              <Table.Column>Correo</Table.Column>
              <Table.Column>Visitas</Table.Column>
              <Table.Column>Última visita</Table.Column>
            </Table.Header>
            <Table.Body>
              {clients.map((c) => (
                <Table.Row key={c.id}>
                  <Table.Cell className="font-medium">{c.name}</Table.Cell>
                  <Table.Cell><a className="underline underline-offset-2" href={`https://wa.me/51${c.phone}`} target="_blank" rel="noreferrer">{c.phone}</a></Table.Cell>
                  <Table.Cell className="text-muted">{c.email}</Table.Cell>
                  <Table.Cell className="tabular-nums">{c.visits}</Table.Cell>
                  <Table.Cell className="first-letter:uppercase text-muted">{c.lastVisit ? formatDate(c.lastVisit, { weekday: undefined, month: "short", year: "numeric" }) : "—"}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    </>
  );
}
