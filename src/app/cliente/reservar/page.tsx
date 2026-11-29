import { PageHeader } from "@/components/ui/page-header";
import { BookingFlow } from "@/features/booking/components/booking-flow";
import { loadBookingFlow } from "@/features/booking/load-flow";
import { requireUser } from "@/server/auth/dal";

export default async function ClienteReservar({ searchParams }: PageProps<"/cliente/reservar">) {
  const user = await requireUser();
  const sp = await searchParams;
  const data = await loadBookingFlow(typeof sp.m === "string" ? sp.m : undefined, true);
  return (
    <>
      <PageHeader title="Reservar" description="Tus descuentos de cliente se aplican automáticamente." />
      <BookingFlow {...data} user={{ name: user.name }} initialServiceId={typeof sp.s === "string" ? sp.s : undefined} successHref="/cliente/reservas" />
    </>
  );
}
