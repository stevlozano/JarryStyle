"use server";

import { and, eq, lt } from "drizzle-orm";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/server/db";
import { getSessionUser } from "@/server/auth/dal";
import { createSession, roleOf, type Portal } from "@/server/auth/session";
import type { ActionResult } from "@/lib/action-result";

const rpID = () => process.env.RP_ID ?? "localhost";
const origin = () => process.env.APP_URL ?? "http://localhost:3000";
const CH_COOKIE = "js_wa";

async function saveChallenge(challenge: string, userId?: string) {
  await db.delete(schema.authChallenges).where(lt(schema.authChallenges.expiresAt, new Date()));
  const [c] = await db
    .insert(schema.authChallenges)
    .values({ challenge, userId, expiresAt: new Date(Date.now() + 5 * 60_000) })
    .returning();
  (await cookies()).set(CH_COOKIE, c.id, { httpOnly: true, sameSite: "strict", maxAge: 300, path: "/" });
}

async function takeChallenge() {
  const jar = await cookies();
  const id = jar.get(CH_COOKIE)?.value;
  jar.delete(CH_COOKIE);
  if (!id) return null;
  const c = await db.query.authChallenges.findFirst({ where: eq(schema.authChallenges.id, id) });
  await db.delete(schema.authChallenges).where(eq(schema.authChallenges.id, id));
  return c && c.expiresAt.getTime() > Date.now() ? c : null;
}

export async function passkeyRegisterOptions(portal: Portal) {
  const me = await getSessionUser(portal);
  if (!me) throw new Error("No autenticado");
  const existing = await db.select().from(schema.passkeys).where(eq(schema.passkeys.userId, me.id));
  const options = await generateRegistrationOptions({
    rpName: "Jarry Style",
    rpID: rpID(),
    userName: me.email,
    userDisplayName: me.name,
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({ id: p.id })),
    authenticatorSelection: { residentKey: "required", userVerification: "required", authenticatorAttachment: "platform" },
  });
  await saveChallenge(options.challenge, me.id);
  return options;
}

export async function passkeyRegisterVerify(portal: Portal, response: RegistrationResponseJSON, deviceName: string): Promise<ActionResult> {
  const me = await getSessionUser(portal);
  const ch = await takeChallenge();
  if (!me || !ch || ch.userId !== me.id) return { ok: false, error: "Reto expirado, intenta de nuevo" };
  const v = await verifyRegistrationResponse({
    response,
    expectedChallenge: ch.challenge,
    expectedOrigin: origin(),
    expectedRPID: rpID(),
    requireUserVerification: true,
  });
  if (!v.verified || !v.registrationInfo) return { ok: false, error: "No se pudo verificar la huella" };
  const { credential } = v.registrationInfo;
  await db.insert(schema.passkeys).values({
    id: credential.id,
    userId: me.id,
    publicKey: Buffer.from(credential.publicKey).toString("base64url"),
    counter: credential.counter,
    transports: credential.transports?.join(","),
    deviceName: deviceName.slice(0, 40) || "Este dispositivo",
  });
  revalidatePath("/cliente/configuracion");
  revalidatePath("/adminbarber/seguridad");
  return { ok: true, message: "Huella activada para este dispositivo" };
}

export async function passkeyRemove(portal: Portal, id: string): Promise<ActionResult> {
  const me = await getSessionUser(portal);
  if (!me) return { ok: false, error: "Inicia sesión" };
  await db.delete(schema.passkeys).where(and(eq(schema.passkeys.id, id), eq(schema.passkeys.userId, me.id)));
  revalidatePath("/cliente/configuracion");
  revalidatePath("/adminbarber/seguridad");
  return { ok: true, message: "Huella eliminada" };
}

export async function passkeyLoginOptions() {
  const options = await generateAuthenticationOptions({ rpID: rpID(), userVerification: "required" });
  await saveChallenge(options.challenge);
  return options;
}

export async function passkeyLoginVerify(portal: Portal, response: AuthenticationResponseJSON): Promise<ActionResult<{ redirect: string }>> {
  const ch = await takeChallenge();
  if (!ch) return { ok: false, error: "Reto expirado" };
  const pk = await db.query.passkeys.findFirst({ where: eq(schema.passkeys.id, response.id) });
  if (!pk) return { ok: false, error: "Huella no registrada en ninguna cuenta" };
  const v = await verifyAuthenticationResponse({
    response,
    expectedChallenge: ch.challenge,
    expectedOrigin: origin(),
    expectedRPID: rpID(),
    requireUserVerification: true,
    credential: {
      id: pk.id,
      publicKey: new Uint8Array(Buffer.from(pk.publicKey, "base64url")),
      counter: pk.counter,
      transports: pk.transports?.split(",") as never,
    },
  });
  if (!v.verified) return { ok: false, error: "Huella no válida" };
  await db.update(schema.passkeys).set({ counter: v.authenticationInfo.newCounter }).where(eq(schema.passkeys.id, pk.id));
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, pk.userId) });
  // Cada puerta solo acepta sus cuentas: la huella del admin no abre /cliente y viceversa
  if (!u || u.role !== roleOf(portal)) return { ok: false, error: "Huella no registrada en esta entrada" };
  await createSession({ sub: u.id, role: u.role });
  return { ok: true, data: { redirect: { client: "/cliente", admin: "/adminbarber", dev: "/dev" }[portal] } };
}
