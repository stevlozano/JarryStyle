import { Logo } from "@/components/brand/logo";
import { BackButton } from "@/components/ui/back-button";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="grain relative hidden flex-col justify-between bg-black p-10 text-white lg:flex">
        <Logo inverted />
        <div>
          <p className="font-display text-6xl leading-[0.95]">
            Tu estilo,
            <br />
            <span className="italic">a tu hora.</span>
          </p>
          <p className="mt-4 max-w-sm text-white/60">Reserva en segundos, recibe recordatorios automáticos y accede a promociones exclusivas para clientes.</p>
        </div>
        <p className="text-xs text-white/40">© Jarry Style</p>
      </div>
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-3">
          <BackButton fallback="/" />
          <div className="lg:hidden"><Logo /></div>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </div>
    </div>
  );
}
