import Link from "next/link";
import { ArrowUpRight, Bell, CalendarCheck, Clock, Fingerprint, Tag } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { LaunchVideo } from "@/features/marketing/launch-video";
import { LinkButton } from "@/components/ui/link-button";
import { Photo } from "@/components/ui/photo";
import { Hero } from "@/features/marketing/hero";
import { Marquee } from "@/features/marketing/marquee";
import { PhonePreview } from "@/features/marketing/phone-preview";
import { bestDiscount, getActivePromotions, getCatalog, type CategoryNode } from "@/features/catalog/queries";
import { getSettings } from "@/features/booking/queries";
import { openStatus } from "@/features/booking/open-status";
import { formatPEN } from "@/lib/money";
import { photos, serviceImage } from "@/lib/photos";

// Se genera en cada visita con el catálogo actual: el build de Vercel no necesita la base de datos
export const dynamic = "force-dynamic";

export default async function Home() {
  const [{ tree, services, categories }, promos, settings] = await Promise.all([getCatalog(), getActivePromotions(), getSettings()]);
  const featured = tree.flatMap((c) => [...c.services, ...c.children.flatMap((ch) => ch.services)]).slice(0, 6);

  // Datos reales para la portada: estado de hoy, dirección y precio de entrada
  const status = openStatus(settings);
  const minPrice = services.length ? Math.min(...services.map((x) => x.priceCents)) : null;
  const heroInfo = {
    openNow: status.openNow,
    statusLabel: status.label,
    address: settings.address,
    mapsUrl: settings.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}` : null,
    fromPrice: minPrice !== null ? formatPEN(minPrice) : null,
  };

  // Carta de precios: todos los servicios por carpeta principal (con sus subcarpetas), y el precio con cuenta si hay promo
  const allIn = (c: CategoryNode): CategoryNode["services"] => [...c.services, ...c.children.flatMap(allIn)];
  const menu = tree.map((c) => ({ id: c.id, name: c.name, items: allIn(c) })).filter((g) => g.items.length > 0);
  const memberPrice = (sv: CategoryNode["services"][number]) => {
    const d = bestDiscount(sv, promos, categories);
    return d && d.cents > 0 ? sv.priceCents - d.cents : null;
  };

  // Promo destacada: la de mayor porcentaje (o el mayor monto fijo) entre las activas hoy
  const topPromo = [...promos].sort((a, b) => (a.kind === b.kind ? b.value - a.value : a.kind === "percent" ? -1 : 1))[0] ?? null;
  const promoTarget = topPromo?.serviceId
    ? services.find((x) => x.id === topPromo.serviceId)?.name
    : topPromo?.categoryId ? categories.find((c) => c.id === topPromo.categoryId)?.name : null;

  return (
    <>
      <SiteHeader dark />
      <Hero info={heroInfo} />
      <Marquee items={services.map((s) => s.name)} />
      <LaunchVideo />

      {/* La app: texto arriba (dos columnas en pantallas grandes) y las 3 pantallas debajo con todo el ancho */}
      <section className="mx-auto flex max-w-6xl flex-col gap-14 px-5 py-24 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <div>
            <h2 className="text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl">
              Reserva en <span className="font-display font-normal italic">tres toques.</span>
            </h2>
          </div>
          <ol className="grid gap-6 sm:grid-cols-3 lg:gap-5">
            {[
              { icon: CalendarCheck, t: "Calendario universal", d: "Ves qué horas están tomadas, nunca quién reservó." },
              { icon: Clock, t: "Tiempo real de cada corte", d: "Si queda espacio en esa hora, puedes reservar." },
              { icon: Bell, t: "Recordatorios automáticos", d: "Te avisamos un día antes y dos horas antes." },
            ].map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex gap-4 sm:flex-col sm:gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background"><Icon className="size-5" /></span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-sm text-muted">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <PhonePreview />
      </section>

      {/* Servicios con fotos */}
      <section id="servicios" className="scroll-mt-24 bg-black py-24 text-white">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="text-5xl font-semibold leading-none tracking-tight sm:text-6xl">
              Cortes <span className="font-display font-normal italic">& servicios</span>
            </h2>
            <LinkButton href="/reservar" variant="secondary" className="bg-white text-black hover:bg-white/90">Ver calendario <ArrowUpRight className="size-4" /></LinkButton>
          </div>
          <div className={`mt-12 grid gap-4 sm:grid-cols-2 ${featured.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {featured.map((s) => (
              <div key={s.id}>
                <Link href={`/reservar?s=${s.id}`} className="group relative block aspect-[4/5] overflow-hidden rounded-box transition-transform duration-300 ease-out hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                  <Photo src={serviceImage(s)} alt={s.name} className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-[1.03]" shade="bottom" sizes="(max-width: 640px) 100vw, 33vw" />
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
              </div>
            ))}
          </div>

          {/* Carta de precios: todo el catálogo real, como la lista de una barbería */}
          {menu.length > 0 && (
            <div className="mt-20 border-t border-white/10 pt-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h3 className="text-3xl font-semibold tracking-tight sm:text-4xl">Carta <span className="font-display font-normal italic">de precios</span></h3>
                {promos.length > 0 && <p className="text-sm text-white/60">Precio <span className="font-semibold text-white">con cuenta</span> = descuento ya aplicado al reservar</p>}
              </div>
              <div className="mt-10 grid gap-x-12 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                {menu.map((g) => (
                  <section key={g.id}>
                    <h4 className="font-display text-2xl italic text-white/90">{g.name}</h4>
                    <ul className="mt-4 flex flex-col">
                      {g.items.map((sv) => {
                        const member = memberPrice(sv);
                        return (
                          <li key={sv.id}>
                            <Link href={`/reservar?s=${sv.id}`} className="group flex items-baseline gap-3 py-2.5 outline-none focus-visible:rounded-box focus-visible:ring-2 focus-visible:ring-white">
                              <span className="min-w-0">
                                <span className="block truncate font-medium decoration-white/40 underline-offset-4 group-hover:underline">{sv.name}</span>
                                <span className="block text-xs text-white/50 tabular-nums">{sv.durationMin} min</span>
                              </span>
                              <span aria-hidden className="mb-1.5 min-w-6 flex-1 border-b border-dotted border-white/25" />
                              <span className="shrink-0 text-right tabular-nums">
                                {member !== null ? (
                                  <>
                                    <span className="block font-semibold">{formatPEN(member)}</span>
                                    <span className="block text-xs text-white/50"><span className="line-through">{formatPEN(sv.priceCents)}</span> sin cuenta</span>
                                  </>
                                ) : <span className="font-semibold">{formatPEN(sv.priceCents)}</span>}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Beneficios */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-24 sm:px-6 lg:grid-cols-2 lg:items-center">
        <div className="relative aspect-square overflow-hidden rounded-box">
          <Photo src={photos.clipper} alt="Corte con máquina" className="absolute inset-0" sizes="(max-width: 1024px) 100vw, 50vw" />
          <div className="absolute bottom-5 left-5 right-5 rounded-box bg-white/90 p-5 text-neutral-950 backdrop-blur dark:bg-neutral-950/80 dark:text-white">
            {topPromo ? (
              <>
                <p className="text-xs text-neutral-500 dark:text-white/60">Promo para clientes con cuenta{promoTarget ? ` · ${promoTarget}` : ""}</p>
                <p className="mt-1 flex items-baseline gap-3 text-2xl font-semibold">
                  <span className="font-display text-4xl font-normal italic">{topPromo.kind === "percent" ? `${topPromo.value}%` : formatPEN(topPromo.value)}</span>
                  <span className="min-w-0 text-lg leading-tight [text-wrap:balance]">{topPromo.title}</span>
                </p>
              </>
            ) : (
              <>
                <p className="text-xs text-neutral-500 dark:text-white/60">Para clientes con cuenta</p>
                <p className="mt-1 text-2xl font-semibold">Descuentos que se aplican solos</p>
              </>
            )}
          </div>
        </div>
        <div>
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
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
