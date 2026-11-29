import { CircleCheck } from "lucide-react";
import { LinkButton } from "@/components/ui/link-button";
import { SiteHeader } from "@/components/layout/site-header";

export default function ListoPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
        <CircleCheck className="size-14" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-5xl">¡Listo!</h1>
        <p className="mt-3 text-muted">Tu reserva quedó registrada. Llega 5 minutos antes. Si creas tu cuenta con el mismo celular, la verás en tu panel con recordatorios automáticos.</p>
        <div className="mt-8 flex gap-3">
          <LinkButton href="/registro">Crear cuenta</LinkButton>
          <LinkButton href="/" variant="secondary">Volver al inicio</LinkButton>
        </div>
      </main>
    </>
  );
}
