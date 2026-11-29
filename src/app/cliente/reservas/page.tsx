import { CalendarPlus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { requireUser } from "@/server/auth/dal";
import { getMyBookings } from "@/features/client/queries";
import { BookingTasks, type MyBooking } from "@/features/client/components/booking-tasks";
import { addDays, formatDate, todayISO } from "@/lib/time";

export default async function MisReservas() {
  const user = await requireUser();
  const all = await getMyBookings(user.id);
  const today = todayISO();
  const isUpcoming = (b: (typeof all)[number]) => b.date >= today && (b.status === "confirmed" || b.status === "pending");
  const upcoming = all.filter(isUpcoming).sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);
  const past = all.filter((b) => !isUpcoming(b));

  const daysUntil = (d: string) => Math.round((Date.parse(d) - Date.parse(today)) / 86400000);
  const rel = (d: string) => { const n = daysUntil(d); return n === 0 ? "Hoy" : n === 1 ? "Mañana" : `En ${n} días`; };
  const label = (d: string) => (d === today ? "Hoy" : d === addDays(today, 1) ? "Mañana" : formatDate(d));
  const toItem = (b: (typeof all)[number], withRel: boolean): MyBooking => ({
    id: b.id, service: b.service, startMin: b.startMin, endMin: b.endMin, totalCents: b.priceCents - b.discountCents, status: b.status, relative: withRel ? rel(b.date) : undefined,
  });
  const groups = [...Map.groupBy(upcoming, (b) => b.date).entries()];
  const pastGroups = [...Map.groupBy(past, (b) => b.date.slice(0, 7)).entries()];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Mis reservas" description={`${upcoming.length} próximas · ${past.filter((b) => b.status === "completed").length} completadas`} action={<LinkButton href="/cliente/reservar"><CalendarPlus className="size-4" /> Nueva</LinkButton>} />
      {upcoming.length === 0 && (
        <div className="mb-8 rounded-[2rem] border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted">No tienes citas próximas.</p>
          <LinkButton href="/cliente/reservar" size="sm" className="mt-4">Reservar ahora</LinkButton>
        </div>
      )}
      <div className="flex flex-col gap-6">
        {groups.map(([date, list]) => (
          <BookingTasks key={date} title={label(date)} items={list.map((b) => toItem(b, true))} cancellable />
        ))}
      </div>
      {past.length > 0 && (
        <details className="group mt-10 sb-card p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
            Historial <span className="text-muted transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="mt-4 flex flex-col gap-6">
            {pastGroups.map(([ym, list]) => (
              <BookingTasks key={ym} title={formatDate(`${ym}-01`, { weekday: undefined, day: undefined, month: "long", year: "numeric" })} items={list.map((b) => toItem(b, false))} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
