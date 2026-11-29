import { count, desc, eq, ne, sum } from "drizzle-orm";
import { BadgeCheck, CalendarCheck, CalendarDays, DoorOpen, Fingerprint, KeyRound, Mail, Phone, Receipt, Scissors, ShieldCheck, User, Users, Wallet } from "lucide-react";
import { Avatar } from "@heroui/react";
import { PageHeader } from "@/components/ui/page-header";
import { StatGrid } from "@/components/ui/sb";
import { MoreLink } from "@/components/ui/more-link";
import { EditProfile } from "@/features/profile/edit-profile";
import { getMyPasskeys } from "@/features/client/queries";
import { getSettings } from "@/features/booking/queries";
import { requireAdmin } from "@/server/auth/dal";
import { db, schema } from "@/server/db";
import { formatPEN } from "@/lib/money";
import { minToLabel } from "@/lib/time";
import { cn } from "@/lib/cn";

const fmtDay = (d: Date) => new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "medium" }).format(d);
const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export default async function AdminPerfil() {
  const admin = await requireAdmin();
  const b = schema.bookings;
  const [row, passkeys, settings, [clients], [done], [income], top] = await Promise.all([
    db.query.users.findFirst({ where: eq(schema.users.id, admin.id), columns: { createdAt: true, passwordChangedAt: true } }),
    getMyPasskeys(admin.id),
    getSettings(),
    db.select({ n: count() }).from(schema.users).where(eq(schema.users.role, "client")),
    db.select({ n: count() }).from(b).where(eq(b.status, "completed")),
    db.select({ total: sum(schema.payments.amountCents), n: count() }).from(schema.payments),
    db.select({ name: schema.services.name, n: count() }).from(b).innerJoin(schema.services, eq(b.serviceId, schema.services.id))
      .where(ne(b.status, "cancelled")).groupBy(schema.services.name).orderBy(desc(count())).limit(1),
  ]);
  const total = Number(income.total ?? 0);
  const ticket = income.n ? Math.round(total / income.n) : 0;
  const initials = admin.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  return (
    <>
      <PageHeader title="Mi perfil" description="Tus datos de administrador, el resumen histórico de tu barbería y la seguridad de tu acceso." />

      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <div className="grain relative overflow-hidden rounded-[var(--sb-radius-card)] bg-black p-6 text-white sm:p-7">
          <div className="flex items-center gap-4">
            <Avatar className="size-16 text-xl"><Avatar.Fallback className="bg-white font-semibold text-black">{initials}</Avatar.Fallback></Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-2xl font-semibold leading-tight">{admin.name}</p>
              <p className="mt-0.5 truncate text-sm text-white/55">Administrador · {settings.shopName}</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black"><BadgeCheck className="size-3.5" /> Admin</span>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            {[
              { v: clients.n, l: "Clientes" },
              { v: done.n, l: "Cortes hechos" },
              { v: formatPEN(total), l: "Ingresos" },
            ].map((x) => (
              <div key={x.l} className="rounded-2xl bg-white/[0.06] px-2 py-3.5">
                <p className="whitespace-nowrap text-base font-semibold tracking-tight tabular-nums sm:text-lg">{x.v}</p>
                <p className="mt-0.5 text-[11px] text-white/50">{x.l}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.06] p-4 text-sm">
            <DoorOpen className="size-4 shrink-0 text-white/60" />
            <span className="text-white/70">Tu entrada privada:</span>
            <code className="ml-auto rounded-lg bg-white/10 px-2 py-0.5 text-xs">/adminbarber</code>
          </div>
        </div>

        <div className="sb-card p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sb-variant">Información</h2>
            <EditProfile portal="admin" name={admin.name} phone={admin.phone} />
          </div>
          <dl className="mt-3">
            {[
              { icon: User, k: "Nombre", v: admin.name },
              { icon: Phone, k: "Celular", v: admin.phone },
              { icon: Mail, k: "Correo de acceso", v: admin.email },
              { icon: CalendarDays, k: "Cuenta creada", v: row?.createdAt ? fmtDay(row.createdAt) : "—" },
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
          { label: "Ingresos históricos", value: formatPEN(total), icon: Wallet, hint: `${income.n} cobros` },
          { label: "Ticket promedio", value: formatPEN(ticket), icon: Receipt },
          { label: "Más pedido", value: <span className="block truncate text-base">{top[0]?.name ?? "—"}</span>, icon: Scissors, hint: top[0] ? `${top[0].n} ${top[0].n === 1 ? "reserva" : "reservas"}` : undefined },
          { label: "Clientes registrados", value: clients.n, icon: Users },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="sb-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sb-variant">Mi barbería</h2>
            <MoreLink href="/adminbarber/condiciones">Editar</MoreLink>
          </div>
          <dl className="mt-3 text-sm">
            {[
              { k: "Nombre", v: settings.shopName },
              { k: "Horario", v: `${minToLabel(settings.openMin)} – ${minToLabel(settings.closeMin)}` },
              { k: "Días", v: settings.workDays.split(",").map((d) => DAYS[Number(d)]).join(" · ") },
              { k: "Yape", v: settings.yapeNumber ?? "Sin configurar" },
              { k: "Dirección", v: settings.address ?? "Sin configurar" },
            ].map(({ k, v }) => (
              <div key={k} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sb-variant">{k}</dt>
                <dd className="min-w-0 truncate text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="sb-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-sb-variant">Seguridad del acceso</h2>
            <MoreLink href="/adminbarber/seguridad">Configurar</MoreLink>
          </div>
          <ul className="mt-3">
            {[
              { icon: KeyRound, k: "Contraseña", v: row?.passwordChangedAt ? `Cambiada el ${fmtDay(row.passwordChangedAt)}` : "Nunca cambiada — te recomendamos cambiarla", ok: !!row?.passwordChangedAt },
              { icon: ShieldCheck, k: "Verificación en dos pasos", v: admin.totpEnabled ? "Activada" : "Desactivada — actívala para proteger el panel", ok: admin.totpEnabled },
              { icon: Fingerprint, k: "Ingreso con huella", v: passkeys.length ? `${passkeys.length} ${passkeys.length === 1 ? "dispositivo" : "dispositivos"}` : "Sin activar", ok: passkeys.length > 0 },
              { icon: CalendarCheck, k: "Sesión de admin", v: "Dura 12 horas · 5 intentos fallidos bloquean 15 min", ok: true },
            ].map(({ icon: Icon, k, v, ok }) => (
              <li key={k} className="flex items-center gap-3 py-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-sb-low"><Icon className="size-4 text-sb-variant" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{k}</p>
                  <p className="truncate text-xs text-sb-variant">{v}</p>
                </div>
                <span className={cn("size-2 shrink-0 rounded-full", ok ? "bg-sb-primary" : "bg-amber-500")} aria-label={ok ? "Bien" : "Revisar"} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
