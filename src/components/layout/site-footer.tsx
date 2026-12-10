import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock, MapPin, MessageCircle, Navigation, Scissors, Smartphone } from "lucide-react";
import { getSettings } from "@/features/booking/queries";
import { minToLabel } from "@/lib/time";
import { WEEK_DAYS, openStatus } from "@/features/booking/open-status";
import { cn } from "@/lib/cn";


/** Pie de página público: llamada a reservar, horario con estado en vivo, cómo llegar, pagos y navegación. */
export async function SiteFooter() {
  const s = await getSettings();
  const { work, today, openNow, closesSoon, nextLabel } = openStatus(s);
  const wa = s.whatsapp?.replace(/\D/g, "");
  const maps = s.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}` : null;
  const year = new Date().getFullYear();

  return (
    <footer className="bg-black text-white">
      <div className="mx-auto max-w-6xl px-5 pt-20 sm:px-6">
        {/* Llamada a reservar */}
        <div className="grain relative overflow-hidden rounded-box bg-white/[0.04] p-8 ring-1 ring-white/10 sm:p-12">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <h2 className="max-w-xl text-4xl font-semibold leading-[0.95] tracking-tight [text-wrap:balance] sm:text-6xl">
                ¿Listo para <span className="font-display font-normal italic">verte bien?</span>
              </h2>
              <p className="mt-4 max-w-md text-white/60">Elige tu servicio, mira las horas libres y reserva en menos de un minuto.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/reservar" className="group inline-flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-6 font-semibold text-black transition-transform hover:scale-[1.03] active:scale-95">
                <span className="grid size-11 place-items-center rounded-full bg-black text-white"><Scissors className="size-4" /></span>
                Reservar ahora
              </Link>
              <Link href="/registro" className="inline-flex items-center gap-2 rounded-full px-6 py-4 font-medium text-white ring-1 ring-white/20 transition-colors hover:bg-white/10">
                Crear cuenta <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Columnas */}
        <div className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.1fr_1fr_0.8fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-box bg-white text-lg font-bold text-black">J</span>
              <span className="text-xl font-semibold">{s.shopName.split(" ")[0]} <span className="font-display text-2xl font-normal italic">{s.shopName.split(" ").slice(1).join(" ")}</span></span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/55">Barbería con reservas en línea: calendario en vivo, descuentos para clientes y recordatorios automáticos.</p>
            <div className={cn("mt-6 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium ring-1", openNow ? "bg-white text-black ring-white" : "text-white/80 ring-white/20")}>
              <span className="relative flex size-2">
                {openNow && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-70" />}
                <span className={cn("relative size-2 rounded-full", openNow ? "bg-emerald-500" : "bg-white/40")} />
              </span>
              {openNow ? (closesSoon ? `Abierto · cierra a las ${minToLabel(s.closeMin)}` : `Abierto ahora · hasta ${minToLabel(s.closeMin)}`) : `Cerrado · abre ${nextLabel} a las ${minToLabel(s.openMin)}`}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/50"><Clock className="size-3.5" /> Horario</h3>
            <ul className="mt-5 flex flex-col gap-1 text-sm">
              {WEEK_DAYS.map(({ d, l }) => {
                const isToday = d === today;
                const open = work.has(d);
                return (
                  <li key={d} className={cn("flex items-center justify-between gap-4 rounded-box px-3 py-2", isToday ? "bg-white/10 font-semibold" : "text-white/70")}>
                    <span>{l}{isToday && <span className="ml-2 text-[10px] font-medium uppercase tracking-wider text-white/50">hoy</span>}</span>
                    <span className="whitespace-nowrap tabular-nums">{open ? `${minToLabel(s.openMin)} – ${minToLabel(s.closeMin)}` : <span className="text-white/40">Cerrado</span>}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/50"><MapPin className="size-3.5" /> Visítanos</h3>
            <div className="mt-5 flex flex-col gap-3 text-sm">
              {s.address && <p className="text-base font-medium">{s.address}</p>}
              {maps && (
                <a href={maps} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-medium transition-colors hover:bg-white/20">
                  <Navigation className="size-3.5" /> Cómo llegar
                </a>
              )}
              {wa && (
                <a href={`https://wa.me/51${wa}`} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-2 font-medium transition-colors hover:bg-white/20">
                  <MessageCircle className="size-3.5" /> Escríbenos por WhatsApp
                </a>
              )}
              <div className="mt-2 rounded-box bg-white/[0.06] p-4">
                <p className="text-xs uppercase tracking-wider text-white/45">Pagos</p>
                <p className="mt-2 flex items-center gap-2"><Smartphone className="size-4" /> Yape{ s.yapeNumber ? <span className="tabular-nums text-white/60">· {s.yapeNumber}</span> : null}</p>
                <p className="mt-1 text-white/60">Efectivo en el local</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">Explora</h3>
            <ul className="mt-3 flex flex-col text-sm">
              {[
                ["/reservar", "Reservar cita"],
                ["/#servicios", "Cortes y servicios"],
                ["/registro", "Crear cuenta"],
                ["/ingresar", "Ingresar"],
                ["/cliente/reservas", "Mis reservas"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="group inline-flex min-h-11 items-center gap-1.5 rounded-lg text-white/70 transition-colors hover:text-white">
                    {label} <ArrowUpRight className="size-3.5 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Marca grande y cierre */}
      <div className="overflow-hidden">
        <p aria-hidden className="mx-auto max-w-6xl select-none px-5 font-display text-[clamp(4rem,17vw,15rem)] italic leading-[0.8] text-white/[0.07] sm:px-6">{s.shopName}</p>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-8 text-xs text-white/45 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {[["/privacidad", "Privacidad"], ["/terminos", "Términos"], ["/cookies", "Cookies"], ["/derechos", "Tus derechos (ARCO)"]].map(([href, l]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center text-white/60 underline-offset-4 transition-colors hover:text-white hover:underline">{l}</Link>
          ))}
          <Link href="/libro-de-reclamaciones" className="ml-auto inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-semibold text-black transition-transform hover:scale-[1.03]">
            <BookOpen className="size-4" /> Libro de Reclamaciones
          </Link>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {s.legalName || s.shopName}{s.ruc ? ` · RUC ${s.ruc}` : ""}. Todos los derechos reservados.</p>
          <p>Tus datos están protegidos: el calendario público nunca muestra quién reservó.</p>
        </div>
      </div>
    </footer>
  );
}
