import Link from "next/link";
import { eq } from "drizzle-orm";
import {
  CalendarClock, CalendarDays, ChevronRight, Crown, Fingerprint, KeyRound, Mail, Phone, PiggyBank, Scissors, ShieldCheck, User, Wallet,
} from "lucide-react";
import { Avatar } from "@heroui/react";
import { PageHeader } from "@/components/ui/page-header";
import { StatGrid } from "@/components/ui/sb";
import { MoreLink } from "@/components/ui/more-link";
import { StatusChip } from "@/components/ui/status-chip";
import { LinkButton } from "@/components/ui/link-button";
import { EditProfile } from "@/features/profile/edit-profile";
import { requireUser } from "@/server/auth/dal";
import { getMyBookings, getMyPasskeys } from "@/features/client/queries";
import { db, schema } from "@/server/db";
import { formatPEN } from "@/lib/money";
import { formatDate, minToLabel, todayISO } from "@/lib/time";
import { cn } from "@/lib/cn";

/** Niveles de cliente por visitas completadas. */
const TIERS = [
  { name: "Nuevo", from: 0 },
  { name: "Frecuente", from: 3 },
  { name: "VIP", from: 10 },
] as const;

const fmtMonth = (d: Date) => new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", month: "long", year: "numeric" }).format(d);
const fmtDay = (d: Date) => new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "medium" }).format(d);

export default async function Perfil() {
  const user = await requireUser();
  const [bookings, passkeys, row] = await Promise.all([
    getMyBookings(user.id),
    getMyPasskeys(user.id),
    db.query.users.findFirst({ where: eq(schema.users.id, user.id), columns: { createdAt: true, passwordChangedAt: true } }),
  ]);
  const today = todayISO();
  const done = bookings.filter((b) => b.status === "completed");
  const visits = done.length;
  const spent = done.reduce((a, b) => a + b.priceCents - b.discountCents, 0);
  const saved = bookings.filter((b) => b.status !== "cancelled").reduce((a, b) => a + b.discountCents, 0);
  const lastVisit = done.map((b) => b.date).sort().at(-1);
  const next = bookings
    .filter((b) => b.date >= today && (b.status === "confirmed" || b.status === "pending"))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)[0];
  const favCount = new Map<string, number>();
  bookings.filter((b) => b.status !== "cancelled").forEach((b) => favCount.set(b.service, (favCount.get(b.service) ?? 0) + 1));
  const favorite = [...favCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const tierIdx = TIERS.findLastIndex((t) => visits >= t.from);
  const tier = TIERS[tierIdx];
  const nextTier = TIERS[tierIdx + 1];
  const progress = nextTier ? Math.round(((visits - tier.from) / (nextTier.from - tier.from)) * 100) : 100;
  const initials = user.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  return (
    <>
      <PageHeader title="Mi perfil" description="Tu información, tu historial en la barbería y la seguridad de tu cuenta." />

      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        {/* Tarjeta principal */}
        <div className="grain relative overflow-hidden rounded-[var(--sb-radius-card)] bg-black p-6 text-white sm:p-7">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 text-xl">
              <Avatar.Fallback className="bg-white font-semibold text-black">{initials}</Avatar.Fallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-2xl font-semibold leading-tight">{user.name}</p>
              <p className="mt-0.5 text-sm text-white/55">Cliente desde {row?.createdAt ? fmtMonth(row.createdAt) : "—"}</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black">
              <Crown className="size-3.5" /> {tier.name}
            </span>
          </div>

          <div className="mt-6 rounded-2xl bg-white/[0.06] p-4">
            <div className="flex items-baseline justify-between text-xs text-white/60">
              <span>{nextTier ? `Te faltan ${nextTier.from - visits} ${nextTier.from - visits === 1 ? "visita" : "visitas"} para ser ${nextTier.name}` : "Llegaste al nivel más alto"}</span>
              <span className="tabular-nums">{visits}{nextTier ? `/${nextTier.from}` : ""}</span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { v: visits, l: "Visitas" },
              { v: bookings.length, l: "Reservas" },
              { v: formatPEN(saved), l: "Ahorrado" },
            ].map((x) => (
              <div key={x.l} className="rounded-2xl bg-white/[0.06] px-2 py-3.5">
                <p className="whitespace-nowrap text-base font-semibold tracking-tight tabular-nums sm:text-lg">{x.v}</p>
                <p className="mt-0.5 text-[11px] text-white/50">{x.l}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Información editable */}
        <div className="sb-card p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sb-variant">Información</h2>
            <EditProfile portal="client" name={user.name} phone={user.phone} />
          </div>
          <dl className="mt-3">
            {[
              { icon: User, k: "Nombre", v: user.name },
              { icon: Phone, k: "Celular", v: user.phone },
              { icon: Mail, k: "Correo de acceso", v: user.email },
              { icon: CalendarDays, k: "Miembro desde", v: row?.createdAt ? fmtDay(row.createdAt) : "—" },
            ].map(({ icon: Icon, k, v }) => (
              <div key={k} className="flex items-center gap-3 py-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-sb-low"><Icon className="size-4 text-sb-variant" /></span>
                <dt className="flex-1 whitespace-nowrap text-sm text-sb-variant">{k}</dt>
                <dd className="min-w-0 truncate text-right text-sm font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <StatGrid
        className="mt-4 grid-cols-2 lg:grid-cols-4"
        items={[
          { label: "Total invertido", value: formatPEN(spent), icon: Wallet, hint: "En cortes y servicios completados" },
          { label: "Ahorrado con promos", value: formatPEN(saved), icon: PiggyBank },
          { label: "Tu favorito", value: <span className="block truncate text-base">{favorite ?? "—"}</span>, icon: Scissors },
          { label: "Última visita", value: <span className="block truncate text-base first-letter:uppercase">{lastVisit ? formatDate(lastVisit, { weekday: undefined, month: "short", year: "numeric" }) : "Aún no"}</span>, icon: CalendarClock },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Próxima cita */}
        <div className="sb-card flex flex-col p-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sb-variant">Próxima cita</h2>
          {next ? (
            <Link href="/cliente/reservas" className="group mt-4 flex items-center gap-4 rounded-2xl bg-sb-low p-4 transition-colors hover:bg-sb-container">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sb-primary text-sb-on-primary"><CalendarDays className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{next.service}</p>
                <p className="truncate text-sm text-sb-variant first-letter:uppercase">{formatDate(next.date)} · {minToLabel(next.startMin)}</p>
              </div>
              <ChevronRight className="size-5 text-sb-variant transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <div className="mt-4 flex flex-1 flex-col items-start justify-center gap-3 rounded-2xl border border-dashed border-sb-line p-5">
              <p className="text-sm text-sb-variant">No tienes citas próximas.</p>
              <LinkButton href="/cliente/reservar" size="sm">Reservar ahora</LinkButton>
            </div>
          )}
        </div>

        {/* Seguridad */}
        <div className="sb-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sb-variant">Seguridad de tu cuenta</h2>
            <MoreLink href="/cliente/configuracion">Configurar</MoreLink>
          </div>
          <ul className="mt-3">
            {[
              { icon: KeyRound, k: "Contraseña", v: row?.passwordChangedAt ? `Cambiada el ${fmtDay(row.passwordChangedAt)}` : "Sin cambios desde que te registraste", ok: true },
              { icon: ShieldCheck, k: "Verificación en dos pasos", v: user.totpEnabled ? "Activada" : "Desactivada", ok: user.totpEnabled },
              { icon: Fingerprint, k: "Ingreso con huella", v: passkeys.length ? `${passkeys.length} ${passkeys.length === 1 ? "dispositivo" : "dispositivos"}` : "Sin activar", ok: passkeys.length > 0 },
            ].map(({ icon: Icon, k, v, ok }) => (
              <li key={k} className="flex items-center gap-3 py-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-sb-low"><Icon className="size-4 text-sb-variant" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{k}</p>
                  <p className="truncate text-xs text-sb-variant">{v}</p>
                </div>
                <span className={cn("size-2 shrink-0 rounded-full", ok ? "bg-sb-primary" : "bg-sb-line")} aria-label={ok ? "Activo" : "Inactivo"} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Actividad reciente */}
      <div className="sb-card mt-4 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-6 py-4">
          <h2 className="text-sm font-semibold">Actividad reciente</h2>
          <MoreLink href="/cliente/reservas">Ver todas</MoreLink>
        </div>
        {bookings.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-sb-variant">Aún no tienes reservas. ¡Agenda tu primer corte!</p>
        ) : (
          <ul className="">
            {bookings.slice(0, 5).map((b) => (
              <li key={b.id} className="flex items-center gap-4 px-6 py-3.5">
                <div className="w-24 shrink-0">
                  <p className="text-sm font-medium first-letter:uppercase">{formatDate(b.date, { weekday: "short", month: "short" })}</p>
                  <p className="text-xs text-sb-variant tabular-nums">{minToLabel(b.startMin)}</p>
                </div>
                <p className="min-w-0 flex-1 truncate text-sm">{b.service}</p>
                <span className="hidden text-sm font-semibold tabular-nums sm:block">{formatPEN(b.priceCents - b.discountCents)}</span>
                <StatusChip status={b.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
