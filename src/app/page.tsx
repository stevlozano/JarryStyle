import Link from "next/link";
import { ArrowUpRight, Bell, CalendarCheck, Clock, Fingerprint, Tag } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { LaunchVideo } from "@/features/marketing/launch-video";
import { LinkButton } from "@/components/ui/link-button";
import { Photo } from "@/components/ui/photo";
import { Reveal } from "@/components/motion/reveal";
import { Hero } from "@/features/marketing/hero";
import { Marquee } from "@/features/marketing/marquee";
import { PhonePreview } from "@/features/marketing/phone-preview";
import { getCatalog } from "@/features/catalog/queries";
import { formatPEN } from "@/lib/money";
import { photos, serviceImage } from "@/lib/photos";

// Portada estática (rápida en Vercel): se rehace al cambiar el catálogo (revalidatePath) y, por si acaso, cada hora
export const revalidate = 3600;

export default async function Home() {
  const { tree, services } = await getCatalog();
  const featured = tree.flatMap((c) => [...c.services, ...c.children.flatMap((ch) => ch.services)]).slice(0, 6);

  return (
    <>
      <SiteHeader dark />
      <Hero />
      <Marquee items={services.map((s) => s.name)} />
      <LaunchVideo />

      {/* La app: texto arriba (dos columnas en pantallas grandes) y las 3 pantallas debajo con todo el ancho */}
      <section className="mx-auto flex max-w-6xl flex-col gap-14 px-5 py-24 sm:px-6">
        <Reveal className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.25em] text-muted">Tu barbería en el bolsillo</p>
            <h2 className="mt-4 text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl">
              Reserva en <span className="font-display font-normal italic">tres toques.</span>
            </h2>
          </div>
          <ol className="grid gap-6 sm:grid-cols-3 lg:gap-5">
            {[
              { icon: CalendarCheck, t: "Calendario universal", d: "Ves qué horas están tomadas, nunca quién reservó." },
              { icon: Clock, t: "Tiempo real de cada corte", d: "Si queda espacio en esa hora, puedes reservar." },
              { icon: Bell, t: "Recordatorios automáticos", d: "Te avisamos un día antes y dos horas antes." },
            ].map(({ icon: Icon, t, d }, i) => (
              <Reveal key={t} delay={0.1 * i} className="flex gap-4 sm:flex-col sm:gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background"><Icon className="size-5" /></span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-sm text-muted">{d}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </Reveal>
        <PhonePreview />
      </section>

      {/* Servicios con fotos */}
      <section id="servicios" className="scroll-mt-24 bg-black py-24 text-white">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="text-5xl font-semibold leading-none tracking-tight sm:text-6xl">
              Cortes <span className="font-display font-normal italic">& servicios</span>
            </h2>
            <LinkButton href="/reservar" variant="secondary" className="bg-white text-black hover:bg-white/90">Ver calendario <ArrowUpRight className="size-4" /></LinkButton>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((s, i) => (
              <Reveal key={s.id} delay={(i % 3) * 0.08}>
                <Link href={`/reservar?s=${s.id}`} className="group relative block aspect-[4/5] overflow-hidden rounded-[2rem]">
                  <Photo src={serviceImage(s)} alt={s.name} className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105" shade="bottom" sizes="(max-width: 640px) 100vw, 33vw" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-6">
                    <div>
                      <p className="text-xl font-semibold">{s.name}</p>
                      <p className="mt-1 text-sm text-white/60">{s.durationMin} min · {formatPEN(s.priceCents)}</p>
                    </div>
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-black transition-transform duration-300 group-hover:rotate-45">
                      <ArrowUpRight className="size-5" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-24 sm:px-6 lg:grid-cols-2 lg:items-center">
        <Reveal className="relative aspect-square overflow-hidden rounded-[2.5rem]">
          <Photo src={photos.clipper} alt="Corte con máquina" className="absolute inset-0" sizes="(max-width: 1024px) 100vw, 50vw" />
          <div className="absolute bottom-5 left-5 right-5 rounded-3xl bg-white/90 p-5 text-neutral-950 backdrop-blur dark:bg-neutral-950/80 dark:text-white">
            <p className="text-xs text-neutral-500 dark:text-white/60">Promo para clientes</p>
            <p className="mt-1 text-2xl font-semibold">20% en tu próximo corte</p>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <h2 className="text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl">Con tu cuenta, <span className="font-display font-normal italic">ganas más.</span></h2>
          <p className="mt-4 max-w-md text-muted">Solo nombre y celular. Promociones, descuentos automáticos y un panel con todas tus citas.</p>
          <ul className="mt-8">
            {[
              { icon: Tag, t: "Promociones y descuentos exclusivos" },
              { icon: Bell, t: "Recordatorios automáticos" },
              { icon: Fingerprint, t: "Ingreso con huella y dos pasos" },
            ].map(({ icon: Icon, t }) => (
              <li key={t} className="flex items-center gap-4 py-4"><Icon className="size-5" /> <span className="font-medium">{t}</span></li>
            ))}
          </ul>
          <LinkButton href="/registro" size="lg" className="mt-8">Crear mi cuenta</LinkButton>
        </Reveal>
      </section>

      <SiteFooter />
    </>
  );
}
