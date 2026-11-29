import Link from "next/link";
import { ScrollRow } from "@/components/ui/scroll-row";
import { CalendarPlus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { listBookings } from "@/features/admin/queries";
import { AgendaBoard } from "@/features/admin/components/agenda-board";
import { toAgendaRows } from "@/features/admin/agenda";
import { addDays, nowMinutes, todayISO } from "@/lib/time";
import { cn } from "@/lib/cn";

const RANGES = [
  { id: "hoy", label: "Hoy" },
  { id: "manana", label: "Mañana" },
  { id: "semana", label: "7 días" },
  { id: "mes", label: "30 días" },
  { id: "pasadas", label: "Pasadas" },
] as const;

export default async function AdminReservas({ searchParams }: PageProps<"/adminbarber/reservas">) {
  const { r: raw } = await searchParams;
  const r = RANGES.some((x) => x.id === raw) ? (raw as string) : "semana";
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const range =
    r === "hoy" ? { from: today, to: today } :
    r === "manana" ? { from: tomorrow, to: tomorrow } :
    r === "mes" ? { from: today, to: addDays(today, 30) } :
    r === "pasadas" ? { from: addDays(today, -60), to: addDays(today, -1) } :
    { from: today, to: addDays(today, 7) };
  const rows = await listBookings({ ...range, limit: 500 });
  const data = toAgendaRows(r === "pasadas" ? [...rows].reverse() : rows, today, nowMinutes());

  return (
    <>
      <PageHeader
        title="Agenda"
        description="Todas tus citas con el estado real: en curso, siguiente, por cobrar. Cobra con Yape o efectivo desde la misma fila."
        action={<Link href="/reservar" target="_blank" className="sbf-chip"><CalendarPlus className="size-3.5" /> Ver calendario público</Link>}
      />
      <ScrollRow className="-mx-4 mb-4 lg:mx-0" innerClassName="px-4 lg:px-0">
        <div className="flex gap-1 rounded-full bg-sb-container p-1">
          {RANGES.map((x) => (
            <Link key={x.id} href={`?r=${x.id}`} scroll={false} aria-current={r === x.id ? "page" : undefined}
              className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors", r === x.id ? "bg-sb-primary text-sb-on-primary shadow" : "text-sb-variant hover:text-sb-on")}>
              {x.label}
            </Link>
          ))}
        </div>
      </ScrollRow>
      <AgendaBoard rows={data} today={today} tomorrow={tomorrow} />
    </>
  );
}
