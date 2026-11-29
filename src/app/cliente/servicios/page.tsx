import Link from "next/link";
import { Clock, Folder, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getCatalog, type CategoryNode } from "@/features/catalog/queries";
import { formatPEN } from "@/lib/money";

function Node({ node, depth = 0 }: { node: CategoryNode; depth?: number }) {
  return (
    <section className={depth === 0 ? "sb-card p-5" : "mt-4 pl-4"}>
      <h2 className={depth === 0 ? "flex items-center gap-2 text-xl font-semibold" : "flex items-center gap-2 text-sm font-semibold text-muted"}>
        <Folder className="size-4" /> {node.name}
      </h2>
      <ul className="mt-3 grid gap-2">
        {node.services.map((s) => (
          <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-default/60 p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{s.name}</p>
              <p className="flex items-center gap-1 text-xs text-muted"><Clock className="size-3" /> {s.durationMin} min{s.description ? ` · ${s.description}` : ""}</p>
            </div>
            <span className="font-semibold tabular-nums">{formatPEN(s.priceCents)}</span>
            <Link href={`/cliente/reservar?s=${s.id}`} aria-label={`Reservar ${s.name}`} className="grid size-8 place-items-center rounded-full bg-foreground text-background"><Plus className="size-4" /></Link>
          </li>
        ))}
      </ul>
      {node.children.map((c) => <Node key={c.id} node={c} depth={depth + 1} />)}
    </section>
  );
}

export default async function Servicios() {
  const { tree } = await getCatalog();
  return (
    <>
      <PageHeader title="Tipos de corte" description="Todos los servicios, organizados por carpeta." />
      <div className="grid gap-4 lg:grid-cols-2">{tree.map((n) => <Node key={n.id} node={n} />)}</div>
    </>
  );
}
