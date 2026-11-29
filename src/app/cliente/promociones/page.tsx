import { Tag } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { getActivePromotions, getCatalog } from "@/features/catalog/queries";
import { formatPEN } from "@/lib/money";
import { formatDate } from "@/lib/time";

export default async function Promociones() {
  const [promos, { categories, services }] = await Promise.all([getActivePromotions(), getCatalog()]);
  const target = (p: (typeof promos)[number]) =>
    p.serviceId ? services.find((s) => s.id === p.serviceId)?.name : p.categoryId ? `Carpeta ${categories.find((c) => c.id === p.categoryId)?.name ?? ""}` : "Todos los servicios";
  return (
    <>
      <PageHeader title="Promociones" description="Se aplican solas al reservar con tu cuenta." />
      {promos.length === 0 && <p className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted">No hay promociones activas por ahora.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {promos.map((p, i) => (
          <article key={p.id} className={i % 2 === 0 ? "grain relative overflow-hidden rounded-[2rem] bg-black p-6 text-white" : "relative overflow-hidden sb-card p-6"}>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1 text-xs opacity-70"><Tag className="size-3" /> {target(p)}</span>
            <p className="mt-6 font-display text-6xl leading-none">{p.kind === "percent" ? `${p.value}%` : formatPEN(p.value)}</p>
            <h2 className="mt-2 text-lg font-semibold">{p.title}</h2>
            {p.description && <p className="mt-1 text-sm opacity-60">{p.description}</p>}
            {p.endsOn && <p className="mt-4 text-xs opacity-50">Válido hasta {formatDate(p.endsOn, { weekday: undefined })}</p>}
            <LinkButton href={p.serviceId ? `/cliente/reservar?s=${p.serviceId}` : "/cliente/reservar"} size="sm" variant={i % 2 === 0 ? "secondary" : "primary"} className="mt-6">Usar ahora</LinkButton>
          </article>
        ))}
      </div>
    </>
  );
}
