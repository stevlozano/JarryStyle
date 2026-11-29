import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { readSession, roleOf, type Portal } from "./session";

export type CurrentUser = {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: "admin" | "client" | "dev";
  totpEnabled: boolean;
};

/** Data Access Layer: usuario de la sesión de un portal, verificado contra la base (memo por request). */
export const getSessionUser = cache(async (portal: Portal): Promise<CurrentUser | null> => {
  const s = await readSession(portal);
  if (!s) return null;
  const u = await db.query.users.findFirst({
    where: eq(schema.users.id, s.sub),
    columns: { id: true, name: true, phone: true, email: true, role: true, totpEnabled: true },
  });
  // El rol en la base manda: si cambió, la sesión deja de valer
  if (!u || u.role !== roleOf(portal)) return null;
  // Admin con el plan suspendido por el dev: pierde el acceso al panel
  if (u.role === "admin" && (await db.query.adminPlans.findFirst({ where: eq(schema.adminPlans.userId, u.id), columns: { status: true } }))?.status === "suspended") return null;
  return u;
});

/** Cliente con sesión (nunca devuelve al admin). */
export const getCurrentUser = () => getSessionUser("client");
export const getCurrentAdmin = () => getSessionUser("admin");
export const getCurrentDev = () => getSessionUser("dev");

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/ingresar");
  return u;
}

export async function requireAdmin() {
  const u = await getCurrentAdmin();
  if (!u) redirect("/adminbarber/ingresar");
  return u;
}

export async function requireDev() {
  const u = await getCurrentDev();
  if (!u) redirect("/dev/ingresar");
  return u;
}
