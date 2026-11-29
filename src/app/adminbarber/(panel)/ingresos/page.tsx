import Link from "next/link";
import { ScrollRow } from "@/components/ui/scroll-row";
import { Banknote, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { listPayments } from "@/features/admin/queries";
import { WalkInForm } from "@/features/admin/components/walk-in-form";
import { formatPEN } from "@/lib/money";
import { addDays, formatDate, todayISO } from "@/lib/time";
import { cn } from "@/lib/cn";

export default async function AdminIngresos({ searchParams }: PageProps<"/adminbarber/ingresos">) {
  const { p = "mes" } = await searchParams;
  const today = todayISO();
  const from = p === "hoy" ? today : p === "semana" ? addDays(today, -6) : `${today.slice(0, 8)}01`;
  const rows = await listPayments(from);
  const yape = rows.filter((r) => r.method === "yape").reduce((a, r) => a + r.amountCents, 0);
  const cash = rows.filter((r) => r.method === "cash").reduce((a, r) => a + r.amountCents, 0);
  const total = yape + cash;

  return (
    <>
      <PageHeader title="Ingresos" description="Entradas de dinero por Yape y en físico." />
      <ScrollRow className="-mx-4 mb-5 sm:mx-0" innerClassName="px-4 sm:px-0">
        <div className="flex gap-1 rounded-full bg-sb-container p-1">
          {[["hoy", "Hoy"], ["semana", "7 días"], ["mes", "Este mes"]].map(([id, label]) => (
            <Link key={id} href={`?p=${id}`} scroll={false} aria-current={p === id ? "page" : undefined} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors", p === id ? "bg-sb-primary text-sb-on-primary shadow" : "text-sb-variant hover:text-sb-on")}>{label}</Link>
          ))}
        </div>
      </ScrollRow>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grain rounded-[var(--sb-radius-card)] bg-black p-6 text-white">
          <p className="text-sm text-white/60">Total</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums">{formatPEN(total)}</p>
          <p className="mt-2 text-xs text-white/50">{rows.length} cobros</p>
        </div>
        {[{ icon: Smartphone, label: "Yape", v: yape }, { icon: Banknote, label: "Efectivo", v: cash }].map(({ icon: Icon, label, v }) => (
          <div key={label} className="sb-card p-6">
            <p className="flex items-center gap-1.5 text-sm text-muted"><Icon className="size-4" /> {label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatPEN(v)}</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-default"><div className="h-full rounded-full bg-foreground" style={{ width: `${total ? (v / total) * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="mt-4"><WalkInForm /></div>
      <ul className="mt-6 overflow-hidden sb-card">
        {rows.length === 0 && <li className="p-6 text-center text-sm text-muted">Sin cobros en este periodo.</li>}
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 p-4">
            <span className="grid size-9 place-items-center rounded-full bg-default">{r.method === "yape" ? <Smartphone className="size-4" /> : <Banknote className="size-4" />}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{r.service ?? "Venta sin reserva"}</p>
              <p className="text-xs first-letter:uppercase text-muted">{formatDate(r.paidOn, { weekday: "short", month: "short" })} · {r.method === "yape" ? "Yape" : "Efectivo"}</p>
            </div>
            <span className="font-semibold tabular-nums">{formatPEN(r.amountCents)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
