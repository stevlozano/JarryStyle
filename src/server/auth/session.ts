import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

/**
 * Dos sesiones separadas: clientes (/cliente) y administrador (/adminbarber).
 * Una no sirve para la otra: el admin no puede entrar por el login de usuarios ni al revés.
 */
export type Portal = "client" | "admin" | "dev";
export type Role = "client" | "admin" | "dev";
export const COOKIE: Record<Portal, string> = { client: "js_session", admin: "js_admin", dev: "js_dev" };
const MAX_AGE: Record<Portal, number> = { client: 30 * 86400, admin: 12 * 3600, dev: 8 * 3600 };
/** Cada puerta acepta un solo rol. */
export const roleOf = (portal: Portal): Role => portal;
const PENDING_COOKIE = "js_2fa";

export type SessionPayload = { sub: string; role: Role; /** Cuándo ingresó (segundos) */ iat?: number };

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET debe tener 32+ caracteres");
  return new TextEncoder().encode(secret);
}

async function sign(payload: Record<string, unknown>, seconds: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(key());
}

export async function verifyToken<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload as T;
  } catch {
    return null;
  }
}

const base = (portal: Portal) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: portal === "client" ? ("lax" as const) : ("strict" as const),
  path: "/",
});

/** El portal sale del rol: un admin solo recibe la cookie de admin y un cliente la de cliente. */
export async function createSession(p: SessionPayload, fresh = true) {
  const portal: Portal = p.role;
  const jar = await cookies();
  jar.set(COOKIE[portal], await sign({ ...p, portal }, MAX_AGE[portal]), { ...base(portal), maxAge: MAX_AGE[portal] });
  jar.delete(PENDING_COOKIE);
  // Marca de «acaba de ingresar»: el panel la usa una vez para ofrecer las notificaciones
  if (fresh) jar.set("js_fresh", "1", { path: "/", maxAge: 120, sameSite: "lax" });
}

export async function readSession(portal: Portal): Promise<SessionPayload | null> {
  const s = await verifyToken<SessionPayload & { portal?: Portal }>((await cookies()).get(COOKIE[portal])?.value);
  if (!s || s.portal !== portal || s.role !== roleOf(portal)) return null;
  return s;
}

export async function destroySession(portal: Portal) {
  const jar = await cookies();
  jar.delete(COOKIE[portal]);
  jar.delete(PENDING_COOKIE);
}

/** Paso intermedio cuando la cuenta tiene verificación en dos pasos (recuerda por qué puerta entró) */
export async function setPending2FA(userId: string, portal: Portal) {
  (await cookies()).set(PENDING_COOKIE, await sign({ sub: userId, stage: "2fa", portal }, 300), { ...base(portal), maxAge: 300 });
}

export async function readPending2FA(): Promise<{ sub: string; portal: Portal } | null> {
  const p = await verifyToken<{ sub: string; stage: string; portal: Portal }>((await cookies()).get(PENDING_COOKIE)?.value);
  return p?.stage === "2fa" ? { sub: p.sub, portal: p.portal } : null;
}
