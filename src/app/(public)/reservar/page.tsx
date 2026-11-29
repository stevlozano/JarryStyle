import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { BackButton } from "@/components/ui/back-button";
import { BookingFlow } from "@/features/booking/components/booking-flow";
import { loadBookingFlow } from "@/features/booking/load-flow";
import { getCurrentUser } from "@/server/auth/dal";

export const metadata: Metadata = { title: "Reservar" };

export default async function ReservarPage({ searchParams }: PageProps<"/reservar">) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(`/cliente/reservar${sp.m ? `?m=${sp.m}` : ""}`);
  const data = await loadBookingFlow(typeof sp.m === "string" ? sp.m : undefined, false);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <BackButton fallback="/" label="Volver al inicio" className="mb-6" />
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">Reserva tu <span className="font-display font-normal italic">cita</span></h1>
        <p className="mt-2 max-w-xl text-muted">Elige servicio, día y hora. El calendario es público: ves los espacios tomados, nunca los datos de otras personas.</p>
        <div className="mt-10">
          <BookingFlow {...data} user={null} initialServiceId={typeof sp.s === "string" ? sp.s : undefined} successHref="/reservar/listo" />
        </div>
      </main>
    </>
  );
}
