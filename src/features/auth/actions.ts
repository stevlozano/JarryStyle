"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { db, schema } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, destroySession, readPending2FA, roleOf, setPending2FA, type Portal } from "@/server/auth/session";
import { deleteKeys } from "@/server/storage/r2";
import { logEvent } from "@/server/telemetry/log";
import { getSessionUser } from "@/server/auth/dal";
import { clearFails, isBlocked, registerFail } from "@/server/auth/rate-limit";
import { isStrongPassword } from "@/lib/password-policy";
import { phoneSchema } from "@/features/booking/schemas";
import { accountEmail } from "@/lib/account-email";
import type { ActionResult } from "@/lib/action-result";

const home: Record<Portal, string> = { client: "/cliente", admin: "/adminbarber", dev: "/dev" };
const safeNext = (n: unknown, portal: Portal) =>
  typeof n === "string" && n.startsWith(home[portal]) && !n.startsWith("//") ? n : home[portal];
const DUMMY = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5S6Y2b1f7J0e1lqJb1Qn3xX7YQ1a5yW";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Tu nombre es muy corto").max(60),
  phone: phoneSchema,
  password: z.string().refine(isStrongPassword, "La contraseña no cumple la política de seguridad"),
  terms: z.string({ message: "Debes aceptar los Términos y la Política de privacidad" }),
});

/**
 * Registro: el cliente solo da su nombre y celular. El sistema crea su correo de acceso
 * (nombre.4dígitos@dominio, único) y la contraseña segura viene generada en el formulario.
 */
export async function register(_: unknown, form: FormData): Promise<ActionResult<{ email: string }>> {
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: "Revisa los campos", fieldErrors: parsed.error.flatten().fieldErrors };
  const { name, phone, password } = parsed.data;
  const exists = await db.query.users.findFirst({ where: eq(schema.users.phone, phone) });
  if (exists) return { ok: false, error: "Ese celular ya tiene una cuenta. Ingresa con tu celular." };

  let email = accountEmail(name, phone);
  for (let i = 2; await db.query.users.findFirst({ where: eq(schema.users.email, email) }); i++) email = accountEmail(name, phone, String(i));

  const [u] = await db.insert(schema.users).values({ name, phone, email, passwordHash: await hashPassword(password), role: "client" }).returning();
  await db.update(schema.bookings).set({ userId: u.id }).where(eq(schema.bookings.guestPhone, phone));
  await createSession({ sub: u.id, role: "client" });
  await logEvent({ type: "login_ok", portal: "client", userId: u.id, meta: { via: "registro" } });
  return { ok: true, data: { email } };
}

// Se ingresa con el correo de acceso o con el celular
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3, "Escribe tu correo o celular"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

/**
 * Login con puerta: «client» (/ingresar) solo deja pasar clientes y «admin» (/adminbarber) solo al barbero.
 * Si la cuenta es de la otra puerta se responde igual que una contraseña errada (no se revela que existe).
 */
async function loginAt(portal: Portal, form: FormData): Promise<ActionResult<{ twoFactor: boolean }>> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const keys = [`${portal}:mail:${parsed.data.email}`, `${portal}:ip:${ip}`];
  if (await isBlocked(...keys)) return { ok: false, error: "Demasiados intentos. Espera 15 minutos." };

  const id = parsed.data.email.replace(/\s/g, "");
  const byPhone = /^9\d{8}$/.test(id);
  const u = await db.query.users.findFirst({ where: byPhone ? eq(schema.users.phone, id) : eq(schema.users.email, id) });
  const ok = await verifyPassword(parsed.data.password, u?.passwordHash ?? DUMMY);
  const rightDoor = !!u && u.role === roleOf(portal);
  if (!u || !ok || !rightDoor) {
    await registerFail(...keys);
    // Solo el dominio del correo: sirve para ver ataques sin guardar datos personales
    await logEvent({ type: "login_fail", portal, meta: { domain: parsed.data.email.split("@")[1] ?? "", reason: !u ? "no_user" : !ok ? "bad_password" : "wrong_door" } });
    return { ok: false, error: "Correo o contraseña incorrectos" };
  }
  await clearFails(...keys);
  if (u.role === "admin" && (await db.query.adminPlans.findFirst({ where: eq(schema.adminPlans.userId, u.id), columns: { status: true } }))?.status === "suspended") {
    return { ok: false, error: "Tu plan está suspendido. Escríbenos por WhatsApp para reactivarlo." };
  }
  await logEvent({ type: "login_ok", portal, userId: u.id });

  if (u.totpEnabled) {
    await setPending2FA(u.id, portal);
    return { ok: true, data: { twoFactor: true } };
  }
  await createSession({ sub: u.id, role: u.role });
  redirect(safeNext(form.get("next"), portal));
}

export async function login(_: unknown, form: FormData) {
  return loginAt("client", form);
}

export async function adminLogin(_: unknown, form: FormData) {
  return loginAt("admin", form);
}

export async function devLogin(_: unknown, form: FormData) {
  return loginAt("dev", form);
}

function totpFor(secret: string, label: string) {
  return new OTPAuth.TOTP({ issuer: "Jarry Style", label, algorithm: "SHA1", digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret) });
}

export async function verifyTwoFactor(code: string, next?: string): Promise<ActionResult> {
  const pending = await readPending2FA();
  if (!pending) return { ok: false, error: "La sesión expiró, vuelve a ingresar" };
  const keys = [`2fa:${pending.sub}`];
  if (await isBlocked(...keys)) return { ok: false, error: "Demasiados intentos. Espera 15 minutos." };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, pending.sub) });
  if (!u?.totpSecret || u.role !== roleOf(pending.portal)) return { ok: false, error: "Verificación no configurada" };
  if (totpFor(u.totpSecret, u.email).validate({ token: code, window: 1 }) === null) {
    await registerFail(...keys);
    return { ok: false, error: "Código incorrecto" };
  }
  await clearFails(...keys);
  await createSession({ sub: u.id, role: u.role });
  redirect(safeNext(next, pending.portal));
}

export async function logout() {
  await destroySession("client");
  redirect("/");
}

export async function adminLogout() {
  await destroySession("admin");
  redirect("/adminbarber/ingresar");
}

export async function devLogout() {
  await destroySession("dev");
  redirect("/dev/ingresar");
}

/* ───────── Configuración de seguridad (sirve para cliente y admin, según su sesión) ───────── */

const changeSchema = z
  .object({
    current: z.string().min(1, "Escribe tu contraseña actual"),
    next: z.string().refine(isStrongPassword, "La nueva contraseña no cumple la política"),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "Las contraseñas no coinciden", path: ["confirm"] });

const asPortal = (v: unknown): Portal => (v === "admin" || v === "dev" ? v : "client");

export async function changePassword(_: unknown, form: FormData): Promise<ActionResult> {
  const me = await getSessionUser(asPortal(form.get("portal")));
  if (!me) return { ok: false, error: "Inicia sesión" };
  const parsed = changeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, me.id) });
  if (!u || !(await verifyPassword(parsed.data.current, u.passwordHash))) return { ok: false, error: "La contraseña actual no es correcta" };
  await db.update(schema.users).set({ passwordHash: await hashPassword(parsed.data.next), passwordChangedAt: new Date() }).where(eq(schema.users.id, me.id));
  // Las demás sesiones se cierran; esta se renueva para no sacar a quien la cambió
  await createSession({ sub: u.id, role: u.role }, false);
  return { ok: true, message: "Contraseña actualizada" };
}

export async function startTotpSetup(portal: Portal): Promise<ActionResult<{ secret: string; qr: string }>> {
  const me = await getSessionUser(asPortal(portal));
  if (!me) return { ok: false, error: "Inicia sesión" };
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  await db.update(schema.users).set({ totpSecret: secret, totpEnabled: false }).where(eq(schema.users.id, me.id));
  const qr = await QRCode.toDataURL(totpFor(secret, me.email).toString(), { margin: 1, width: 220, color: { dark: "#000000", light: "#ffffff" } });
  return { ok: true, data: { secret, qr } };
}

export async function confirmTotp(portal: Portal, code: string): Promise<ActionResult> {
  const me = await getSessionUser(asPortal(portal));
  if (!me) return { ok: false, error: "Inicia sesión" };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, me.id) });
  if (!u?.totpSecret) return { ok: false, error: "Primero genera el código QR" };
  if (totpFor(u.totpSecret, u.email).validate({ token: code, window: 1 }) === null) return { ok: false, error: "Código incorrecto" };
  await db.update(schema.users).set({ totpEnabled: true }).where(eq(schema.users.id, me.id));
  return { ok: true, message: "Verificación en dos pasos activada" };
}

export async function disableTotp(portal: Portal, password: string): Promise<ActionResult> {
  const me = await getSessionUser(asPortal(portal));
  if (!me) return { ok: false, error: "Inicia sesión" };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, me.id) });
  if (!u || !(await verifyPassword(password, u.passwordHash))) return { ok: false, error: "Contraseña incorrecta" };
  await db.update(schema.users).set({ totpEnabled: false, totpSecret: null }).where(eq(schema.users.id, me.id));
  return { ok: true, message: "Verificación en dos pasos desactivada" };
}

/* ───────── Mi perfil ───────── */
const profileSchema = z.object({
  name: z.string().trim().min(2, "Tu nombre es muy corto").max(60),
  phone: phoneSchema,
});

export async function updateProfile(portal: Portal, input: { name: string; phone: string }): Promise<ActionResult> {
  const me = await getSessionUser(asPortal(portal));
  if (!me) return { ok: false, error: "Inicia sesión" };
  const p = profileSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const taken = await db.query.users.findFirst({ where: eq(schema.users.phone, p.data.phone) });
  if (taken && taken.id !== me.id) return { ok: false, error: "Ese celular ya está en otra cuenta" };
  await db.update(schema.users).set({ name: p.data.name, phone: p.data.phone }).where(eq(schema.users.id, me.id));
  revalidatePath(home[asPortal(portal)], "layout");
  return { ok: true, message: "Perfil actualizado" };
}

/* ───────── Derecho de cancelación: eliminar mi cuenta ───────── */
export async function deleteMyAccount(password: string): Promise<ActionResult> {
  const me = await getSessionUser("client");
  if (!me) return { ok: false, error: "Inicia sesión" };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, me.id) });
  if (!u || !(await verifyPassword(password, u.passwordHash))) return { ok: false, error: "Contraseña incorrecta" };
  // Análisis del rostro: primero las fotos; si el almacén falla no se borra nada y puede reintentar
  const face = await db.select({ photoKey: schema.faceAnalyses.photoKey }).from(schema.faceAnalyses).where(eq(schema.faceAnalyses.clientId, me.id));
  try { await deleteKeys(face.flatMap((f) => (f.photoKey ? [f.photoKey] : []))); }
  catch (e) { console.error("Eliminar cuenta, fotos:", e); return { ok: false, error: "No pudimos borrar tus fotos. Inténtalo otra vez en unos minutos." }; }
  await db.delete(schema.faceAnalyses).where(eq(schema.faceAnalyses.clientId, me.id));
  // Citas futuras: se cancelan; todas quedan sin datos personales (se conservan solo para la contabilidad)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
  const mine = await db.select().from(schema.bookings).where(eq(schema.bookings.userId, me.id));
  for (const bk of mine) {
    await db.update(schema.bookings).set({
      userId: null, guestName: "Cliente eliminado", guestPhone: null, note: null,
      status: bk.date >= today && (bk.status === "confirmed" || bk.status === "pending") ? "cancelled" : bk.status,
    }).where(eq(schema.bookings.id, bk.id));
  }
  await db.delete(schema.reminders).where(eq(schema.reminders.userId, me.id));
  await db.delete(schema.passkeys).where(eq(schema.passkeys.userId, me.id));
  await db.update(schema.events).set({ userId: null }).where(eq(schema.events.userId, me.id));
  await db.delete(schema.users).where(eq(schema.users.id, me.id));
  await destroySession("client");
  redirect("/?cuenta=eliminada");
}
