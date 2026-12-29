"use server";

import { and, count, desc, eq, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { getSessionUser, type CurrentUser } from "@/server/auth/dal";
import { hashPassword } from "@/server/auth/password";
import { pushSafe } from "@/server/notify/push";
import { logEvent } from "@/server/telemetry/log";
import { isStrongPassword } from "@/lib/password-policy";
import { formatPEN } from "@/lib/money";
import { formatDate, minToLabel, todayISO } from "@/lib/time";
import { phoneSchema } from "@/features/booking/schemas";
import { planState, priceLabel } from "@/features/plans/status";
import type { ActionResult } from "@/lib/action-result";
import { ago, fmtTime } from "@/features/dev/format";

const { users: u, bookings: b, passkeys: pk, pushSubscriptions: ps, events: e } = schema;
const deny = { ok: false as const, error: "Inicia sesión" };
const gone = { ok: false as const, error: "Esa cuenta ya no existe" };
/** Desde qué panel se pide. La sesión de ese panel se comprueba siempre aquí, en el servidor. */
export type StaffPortal = "admin" | "dev";
const staff = (portal: StaffPortal) => getSessionUser(portal === "dev" ? "dev" : "admin");
/** El barbero solo alcanza cuentas de clientes; el desarrollador, clientes y barberos (la suya la cambia en «Mi cuenta»). */
const reach = (me: CurrentUser) => (me.role === "dev" ? ne(u.role, "dev") : eq(u.role, "client"));
const find = async (me: CurrentUser, id: unknown) => (await db.select().from(u).where(and(eq(u.id, String(id)), reach(me))).limit(1))[0];
const refresh = (me: CurrentUser) => revalidatePath(me.role === "dev" ? "/dev" : "/adminbarber", "layout");

export type UserDetail = {
  passwordChanged: string | null; totp: boolean;
  passkeys: { name: string; at: string }[];
  devices: { name: string; at: string }[];
  logins: string[];
  bookings: { total: number; completed: number; cancelled: number; upcoming: number; paid: string };
  last: { id: string; when: string; service: string; price: string; status: (typeof schema.bookingStatus)[number] }[];
  plan: { name: string; price: string; state: string; due: string } | null;
};

const device = (ua: string | null) => {
  const s = ua ?? "";
  const os = /iPhone|iPad/.test(s) ? "iPhone" : /Android/.test(s) ? "Android" : /Windows/.test(s) ? "Windows" : /Mac OS/.test(s) ? "Mac" : /Linux/.test(s) ? "Linux" : "Equipo";
  const app = /Edg\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /Firefox\//.test(s) ? "Firefox" : /Chrome\//.test(s) ? "Chrome" : /Safari\//.test(s) ? "Safari" : "";
  return app ? `${os} · ${app}` : os;
};

/** Todo lo que hay de una cuenta. Nunca sale el hash de la contraseña ni la clave de los 2 pasos. Equipos e ingresos, solo al desarrollador. */
export async function getUserDetail(portal: StaffPortal, id: string): Promise<ActionResult<UserDetail>> {
  const viewer = await staff(portal);
  if (!viewer) return deny;
  const full = viewer.role === "dev";
  const uid = String(id), today = todayISO();
  const [[me], keys, devices, logins, [sum], [paid], last, [plan]] = await Promise.all([
    db.select({ changed: u.passwordChangedAt, totp: u.totpEnabled }).from(u).where(full ? eq(u.id, uid) : and(eq(u.id, uid), reach(viewer))).limit(1),
    db.select({ name: pk.deviceName, at: pk.createdAt }).from(pk).where(eq(pk.userId, uid)).orderBy(desc(pk.createdAt)),
    db.select({ ua: ps.userAgent, at: ps.createdAt }).from(ps).where(eq(ps.userId, uid)).orderBy(desc(ps.createdAt)),
    db.select({ at: e.createdAt }).from(e).where(and(eq(e.userId, uid), eq(e.type, "login_ok"))).orderBy(desc(e.createdAt)).limit(5),
    db.select({
      total: count(),
      completed: sql<number>`count(*) filter (where ${b.status} = 'completed')`.mapWith(Number),
      cancelled: sql<number>`count(*) filter (where ${b.status} in ('cancelled', 'no_show'))`.mapWith(Number),
      upcoming: sql<number>`count(*) filter (where ${b.status} in ('pending', 'confirmed') and ${b.date} >= ${today})`.mapWith(Number),
    }).from(b).where(eq(b.userId, uid)),
    db.select({ cents: sql<number>`coalesce(sum(${schema.payments.amountCents}), 0)`.mapWith(Number) }).from(schema.payments).innerJoin(b, eq(b.id, schema.payments.bookingId)).where(eq(b.userId, uid)),
    db.select({ id: b.id, date: b.date, start: b.startMin, price: b.priceCents, off: b.discountCents, status: b.status, service: schema.services.name })
      .from(b).innerJoin(schema.services, eq(schema.services.id, b.serviceId)).where(eq(b.userId, uid)).orderBy(desc(b.date), desc(b.startMin)).limit(6),
    db.select().from(schema.adminPlans).where(eq(schema.adminPlans.userId, uid)).limit(1),
  ]);
  if (!me) return gone;
  return {
    ok: true,
    data: {
      passwordChanged: me.changed ? fmtTime(me.changed) : null, totp: me.totp,
      passkeys: keys.map((k) => ({ name: k.name ?? "Huella o llave", at: fmtTime(k.at) })),
      devices: !full ? [] : devices.map((d) => ({ name: device(d.ua), at: fmtTime(d.at) })),
      logins: !full ? [] : logins.map((l) => `${fmtTime(l.at)} (${ago(l.at)})`),
      bookings: { ...sum, paid: formatPEN(paid.cents) },
      last: last.map((r) => ({ id: r.id, when: `${formatDate(r.date, { weekday: "short", month: "short" })} · ${minToLabel(r.start)}`, service: r.service, price: formatPEN(r.price - r.off), status: r.status })),
      plan: plan ? {
        name: plan.plan, price: priceLabel(plan.priceCents, plan.billing, plan.cycleMonths), state: planState(plan, today).label,
        due: plan.billing === "one_time" && plan.paidOffAt ? "Pagado por completo" : formatDate(plan.nextDueOn, { weekday: undefined }),
      } : null,
    },
  };
}

const editSchema = z.object({
  name: z.string().trim().min(2, "El nombre es muy corto").max(60),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email("Ese correo no es válido").max(120),
});

/** Corrige los datos de una cuenta. El correo y el celular son con los que ingresa. */
export async function updateUser(portal: StaffPortal, id: string, input: z.input<typeof editSchema>): Promise<ActionResult> {
  const me = await staff(portal);
  if (!me) return deny;
  const p = editSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const t = await find(me, id);
  if (!t) return gone;
  const taken = await db.query.users.findFirst({ where: and(ne(u.id, t.id), or(eq(u.phone, p.data.phone), eq(u.email, p.data.email))), columns: { phone: true } });
  if (taken) return { ok: false, error: taken.phone === p.data.phone ? "Ese celular ya está en otra cuenta" : "Ese correo ya está en otra cuenta" };
  await db.update(u).set(p.data).where(eq(u.id, t.id));
  await logEvent({ type: "action", portal: me.role, userId: me.id, meta: { usuarios: "editó una cuenta" } });
  refresh(me);
  return { ok: true, message: "Datos guardados" };
}

/**
 * Pone una contraseña nueva. Solo se guarda cifrada, así que se ve una vez: en la pantalla de quien la puso.
 * Cierra las sesiones abiertas de esa cuenta (ver `getSessionUser`) y le avisa a la persona.
 */
export async function setUserPassword(portal: StaffPortal, id: string, password: string, dropTotp: boolean): Promise<ActionResult> {
  const me = await staff(portal);
  if (!me) return deny;
  if (typeof password !== "string" || password.length > 72 || !isStrongPassword(password)) return { ok: false, error: "La contraseña no cumple la política de seguridad" };
  const t = await find(me, id);
  if (!t) return gone;
  // Quitar los 2 pasos deja la cuenta sin su segunda llave: solo el desarrollador
  const drop = dropTotp === true && me.role === "dev";
  await db.update(u).set({ passwordHash: await hashPassword(password), passwordChangedAt: new Date(), ...(drop ? { totpEnabled: false, totpSecret: null } : {}) }).where(eq(u.id, t.id));
  await logEvent({ type: "action", portal: me.role, userId: me.id, meta: { usuarios: drop ? "cambió contraseña y quitó 2 pasos" : "cambió contraseña" } });
  await pushSafe({ userIds: [t.id] }, { title: "Tu contraseña cambió", body: me.role === "dev" ? "Soporte puso una nueva. Si no la pediste, avísanos." : "La barbería puso una nueva. Si no la pediste, avísanos.", url: t.role === "admin" ? "/adminbarber/ingresar" : "/ingresar" });
  refresh(me);
  return { ok: true, message: "Contraseña cambiada" };
}
