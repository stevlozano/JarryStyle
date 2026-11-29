import { LinkButton } from "@/components/ui/link-button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-black px-4 text-center text-white">
      <div>
        <p className="font-display text-8xl">404</p>
        <p className="mt-2 text-white/60">Esta página no existe.</p>
        <LinkButton href="/" variant="secondary" className="mt-6 bg-white text-black">Ir al inicio</LinkButton>
      </div>
    </main>
  );
}
