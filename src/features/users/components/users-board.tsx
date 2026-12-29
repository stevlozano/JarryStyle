"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Button, Input, Label, TextField } from "@heroui/react";
import { ChevronRight, Copy, KeyRound, MessageCircle, Pencil, Search, X } from "lucide-react";
import { DetailList, DetailSheet } from "@/components/ui/detail-sheet";
import { FormModal } from "@/components/ui/form-modal";
import { ScrollRow } from "@/components/ui/scroll-row";
import { StatusChip } from "@/components/ui/status-chip";
import { Toggle } from "@/components/ui/toggle";
import { PasswordField } from "@/features/auth/components/password-field";
import { waLink } from "@/features/plans/status";
import { generatePassword } from "@/lib/password-policy";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/cn";
import { getUserDetail, setUserPassword, updateUser, type StaffPortal, type UserDetail } from "../actions";

export type UserRow = { id: string; name: string; email: string; phone: string; role: "client" | "admin" | "dev"; bookings: number; created: string; seen: string | null; /** Última visita a la barbería */ visit?: string | null };

const ROLE = { client: "Cliente", admin: "Barbero", dev: "Dev" } as const;
const TABS = [["all", "Todos"], ["client", "Clientes"], ["admin", "Barberos"], ["dev", "Dev"]] as const;
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const NO_NET = { ok: false, error: "No hay conexión. Vuelve a intentarlo." } as const;

function RoleTag({ role }: { role: UserRow["role"] }) {
  return <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", role === "client" ? "bg-sb-container" : "bg-sb-primary text-sb-on-primary")}>{ROLE[role]}</span>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-5"><h3 className="mb-1 text-sm font-semibold">{title}</h3>{children}</section>;
}
const Lines = ({ items, empty }: { items: string[]; empty: string }) => (items.length ? <span className="flex flex-col gap-0.5">{items.map((t, i) => <span key={i}>{t}</span>)}</span> : <span className="text-sb-variant">{empty}</span>);

function Detail({ user, portal, data, failed, onRetry }: { portal: StaffPortal; user: UserRow; data: UserDetail | null; failed: boolean; onRetry: () => void }) {
  const b = data?.bookings;
  return (
    <>
      <DetailList items={[
        { label: "Celular", value: <a href={`tel:+51${user.phone}`} className="underline underline-offset-2">{user.phone}</a> },
        { label: "Correo", value: <span className="select-all break-all">{user.email}</span> },
        { label: "Cuenta creada", value: user.created },
        user.visit !== undefined ? { label: "Última visita", value: user.visit ?? "Aún no viene" } : { label: "Última actividad", value: user.seen ?? "Nunca" },
      ]} />
      {failed ? (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-box bg-sb-low p-4 text-sm"><span>No se pudo cargar el resto.</span><Button size="sm" variant="secondary" onPress={onRetry}>Reintentar</Button></div>
      ) : !data || !b ? (
        <div className="mt-5 flex min-h-[26rem] flex-col gap-3" role="status" aria-label="Cargando detalle">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-10 animate-pulse rounded-box bg-sb-low" />)}</div>
      ) : (
        <>
          <Section title="Acceso y seguridad">
            <DetailList items={[
              { label: "Contraseña", value: <><span className="block tracking-widest" aria-hidden>••••••••••</span><span className="text-xs text-sb-variant">Cifrada: nadie puede leerla. {data.passwordChanged ? `Cambiada el ${data.passwordChanged}` : "Aún es la primera"}</span></> },
              { label: "2 pasos", value: data.totp ? "Activado" : "No" },
              { label: "Huella", value: <Lines items={data.passkeys.map((k) => `${k.name} · ${k.at}`)} empty="Sin huella" /> },
              ...(portal === "dev" ? [
                { label: "Notificaciones", value: <Lines items={data.devices.map((d) => `${d.name} · ${d.at}`)} empty="Sin equipos" /> },
                { label: "Ingresos", value: <Lines items={data.logins} empty="Sin registros" /> },
              ] : []),
            ]} />
          </Section>
          {data.plan && (
            <Section title="Su plan">
              <DetailList items={[{ label: "Plan", value: data.plan.name }, { label: "Precio", value: data.plan.price }, { label: "Estado", value: data.plan.state }, { label: "Vence", value: data.plan.due }]} />
            </Section>
          )}
          {user.role === "client" && (
            <Section title="Sus reservas">
              <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {([["Total", b.total], ["Por venir", b.upcoming], ["Completadas", b.completed], ["Pagado", b.paid]] as const).map(([k, v]) => (
                  <div key={k} className="rounded-box bg-sb-low p-3"><dt className="text-[11px] text-sb-variant">{k}</dt><dd className="mt-0.5 font-semibold tabular-nums">{v}</dd></div>
                ))}
              </dl>
              {b.cancelled > 0 && <p className="mt-2 text-xs text-sb-variant">{b.cancelled} {b.cancelled === 1 ? "cancelada o sin asistir" : "canceladas o sin asistir"}</p>}
              <ul className="mt-2 divide-y divide-sb-line/60">
                {data.last.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.service}</span><span className="block text-xs text-sb-variant">{r.when} · {r.price}</span></span><StatusChip status={r.status} /></li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}
    </>
  );
}

/** Cuentas (todas para el desarrollador, clientes para el barbero): buscar, ver todo, corregir sus datos y ponerles otra contraseña. */
export function UsersBoard({ portal, users, appUrl }: { portal: StaffPortal; users: UserRow[]; appUrl: string }) {
  const [q, setQ] = useState(""), [tab, setTab] = useState<(typeof TABS)[number][0]>("all");
  const [openId, setOpenId] = useState<string | null>(null), [data, setData] = useState<{ id: string; detail: UserDetail | null } | null>(null), [turn, setTurn] = useState(0);
  const [edit, setEdit] = useState({ open: false, name: "", phone: "", email: "" });
  const [pass, setPass] = useState({ open: false, value: "", drop: false, n: 0 });
  const [made, setMade] = useState<{ name: string; phone: string; email: string; url: string; password: string } | null>(null);
  const [pending, start] = useTransition();
  const user = users.find((u) => u.id === openId) ?? null;

  // El detalle se pide al abrir, y otra vez tras cada cambio
  useEffect(() => {
    if (!openId) return;
    let alive = true;
    getUserDetail(portal, openId).then((r) => alive && setData({ id: openId, detail: r.ok ? r.data ?? null : null }), () => alive && setData({ id: openId, detail: null }));
    return () => { alive = false; };
  }, [portal, openId, turn]);
  const loaded = data?.id === openId ? data : null;

  const shown = useMemo(() => {
    const t = plain(q.trim());
    return users.filter((u) => (tab === "all" || u.role === tab) && (!t || plain(`${u.name} ${u.email} ${u.phone}`).includes(t)));
  }, [users, q, tab]);

  const saveEdit = () => start(async () => {
    const r = await updateUser(portal, openId!, { name: edit.name, phone: edit.phone, email: edit.email }).catch(() => NO_NET);
    if (notify(r)) setEdit((x) => ({ ...x, open: false }));
  });
  const savePass = () => start(async () => {
    const r = await setUserPassword(portal, user!.id, pass.value, pass.drop).catch(() => NO_NET);
    if (!notify(r)) return;
    setMade({ name: user!.name, phone: user!.phone, email: user!.email, url: `${appUrl}${user!.role === "admin" ? "/adminbarber" : "/ingresar"}`, password: pass.value });
    setPass((x) => ({ ...x, open: false, value: "" }));
    setTurn((n) => n + 1);
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {portal === "dev" && <ScrollRow className="max-w-full">
          <div className="flex gap-1 rounded-full bg-sb-container p-1" role="group" aria-label="Filtrar por rol">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={cn("h-10 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors", tab === id ? "bg-sb-primary text-sb-on-primary" : "text-sb-variant hover:text-sb-on")}>
                {label} <span className="tabular-nums opacity-70">{id === "all" ? users.length : users.filter((u) => u.role === id).length}</span>
              </button>
            ))}
          </div>
        </ScrollRow>}
        <label className="sbf-search w-full lg:w-80">
          <Search className="size-4 text-sb-variant" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nombre, correo o celular" aria-label={portal === "dev" ? "Buscar usuario" : "Buscar cliente"} />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Limpiar"><X className="size-4 text-sb-variant" /></button>}
        </label>
      </div>

      {shown.length === 0 && <p className="sb-card mt-4 p-8 text-center text-sm text-sb-variant">{users.length ? "Nadie coincide con esa búsqueda." : "Aún no hay clientes registrados."}</p>}
      <ul className="mt-4 flex flex-col gap-2.5">
        {shown.map((u) => (
          <li key={u.id}>
            <button type="button" onClick={() => setOpenId(u.id)} style={{ borderRadius: 40 }}
              className="sb-card flex w-full items-center gap-3 py-3 pl-3 pr-4 text-left outline-none transition-transform focus-visible:ring-2 focus-visible:ring-sb-primary active:scale-[0.99]">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-sb-container text-sm font-semibold">{u.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.name}</span><span className="block truncate text-xs text-sb-variant">{u.email}</span></span>
              <span className="hidden w-24 shrink-0 text-xs tabular-nums text-sb-variant md:block">{u.phone}</span>
              <span className="hidden w-24 shrink-0 text-xs text-sb-variant lg:block">{u.role !== "client" ? "" : u.visit !== undefined ? `${u.bookings} ${u.bookings === 1 ? "visita" : "visitas"}` : `${u.bookings} ${u.bookings === 1 ? "reserva" : "reservas"}`}</span>
              <span className="hidden w-28 shrink-0 text-xs text-sb-variant lg:block">{u.visit !== undefined ? u.visit ?? "Aún no viene" : u.seen ?? "Nunca entró"}</span>
              {portal === "dev" && <span className="shrink-0 text-right md:w-20"><RoleTag role={u.role} /></span>}
              <ChevronRight className="size-4 shrink-0 text-sb-variant" />
            </button>
          </li>
        ))}
      </ul>

      <DetailSheet open={!!user} onOpenChange={(v) => !v && setOpenId(null)} title={user?.name} subtitle={user && (portal === "dev" ? ROLE[user.role] : `Cliente desde ${user.created}`)}
        footer={user && (user.role === "dev" ? <Link href="/dev/cuenta" className="rounded-full bg-sb-low px-4 py-2 text-sm font-medium">Tu cuenta se cambia en Mi cuenta</Link> : (
          <>
            <Button size="sm" onPress={() => setPass((x) => ({ open: true, value: generatePassword(), drop: false, n: x.n + 1 }))}><KeyRound className="size-4" /> Cambiar contraseña</Button>
            <Button size="sm" variant="secondary" onPress={() => setEdit({ open: true, name: user.name, phone: user.phone, email: user.email })}><Pencil className="size-4" /> Editar</Button>
            <a href={waLink(user.phone, `Hola ${user.name.split(" ")[0]}, te escribimos de Jarry Style.`)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full bg-sb-low px-4 text-sm font-medium"><MessageCircle className="size-4" /> WhatsApp</a>
          </>
        ))}>
        {user && <Detail portal={portal} user={user} data={loaded?.detail ?? null} failed={!!loaded && !loaded.detail} onRetry={() => { setData(null); setTurn((n) => n + 1); }} />}
      </DetailSheet>

      <FormModal open={edit.open} onOpenChange={(open) => setEdit((x) => ({ ...x, open }))} title={portal === "dev" ? "Editar usuario" : "Editar cliente"} pending={pending} onSubmit={saveEdit}>
        <TextField value={edit.name} onChange={(name) => setEdit((x) => ({ ...x, name }))} isRequired><Label>Nombre</Label><Input /></TextField>
        <TextField value={edit.phone} onChange={(v) => setEdit((x) => ({ ...x, phone: v.replace(/\D/g, "").slice(0, 9) }))} isRequired><Label>Celular</Label><Input inputMode="numeric" /></TextField>
        <TextField value={edit.email} onChange={(email) => setEdit((x) => ({ ...x, email }))} type="email" isRequired><Label>Correo de acceso</Label><Input /></TextField>
        <p className="text-xs leading-relaxed text-sb-variant">Con el correo o el celular ingresa a su cuenta: si los cambias, avísale.</p>
      </FormModal>

      <FormModal open={pass.open} onOpenChange={(open) => setPass((x) => ({ ...x, open }))} title="Contraseña nueva" submitLabel="Cambiar contraseña" pending={pending} onSubmit={savePass}>
        <PasswordField key={pass.n} name="new-password" autoComplete="new-password" initialValue={pass.value} initiallyVisible withRules withGenerator onValueChange={(value) => setPass((x) => ({ ...x, value }))} />
        {portal === "dev" && loaded?.detail?.totp && <Toggle label="Quitar también sus 2 pasos" hint="Solo si perdió el celular donde ve los códigos." value={pass.drop} onChange={(drop) => setPass((x) => ({ ...x, drop }))} />}
        <p className="text-xs leading-relaxed text-sb-variant">La anterior deja de servir, se cierran sus sesiones abiertas y le llega un aviso.{portal === "admin" && loaded?.detail?.totp ? " Sus 2 pasos siguen activos: si perdió ese celular, pídele al desarrollador que los quite." : ""}</p>
      </FormModal>

      <FormModal open={!!made} onOpenChange={(o) => !o && setMade(null)} title="Contraseña cambiada" submitLabel="Listo" onSubmit={() => setMade(null)}>
        {made && (
          <>
            <p className="text-sm text-sb-variant">Entrégale estos datos a {made.name}. La contraseña solo se muestra ahora: después nadie puede volver a verla.</p>
            <div className="select-text break-all rounded-box bg-sb-low p-4 font-mono text-sm"><p>Entrada: {made.url}</p><p>Correo: {made.email}</p><p>Contraseña: {made.password}</p></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="rounded-full" onPress={async () => { try { await navigator.clipboard.writeText(`${made.url}\n${made.email}\n${made.password}`); notify({ ok: true, message: "Copiado" }); } catch { notify({ ok: false, error: "Selecciona el texto y cópialo" }); } }}><Copy className="size-4" /> Copiar</Button>
              <a className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-medium text-white" target="_blank" rel="noopener noreferrer"
                href={waLink(made.phone, `Hola ${made.name.split(" ")[0]}, tu contraseña de Jarry Style cambió.\nEntra en ${made.url}\nCorreo: ${made.email}\nContraseña: ${made.password}\nCámbiala por una tuya al entrar.`)}><MessageCircle className="size-4" /> Enviar por WhatsApp</a>
            </div>
          </>
        )}
      </FormModal>
    </>
  );
}
