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
  // Usuario + estado de su plan en UNA consulta (cada página del panel la hace: debe ser rápida)
  const [row] = await db
    .select({
      id: schema.users.id, name: schema.users.name, phone: schema.users.phone, email: schema.users.email,
      role: schema.users.role, totpEnabled: schema.users.totpEnabled, planStatus: schema.adminPlans.status,
      changedAt: schema.users.passwordChangedAt,
    })
    .from(schema.users)
    .leftJoin(schema.adminPlans, eq(schema.adminPlans.userId, schema.users.id))
    .where(eq(schema.users.id, s.sub))
    .limit(1);
  // El rol en la base manda: si cambió, la sesión deja de valer
  if (!row || row.role !== roleOf(portal)) return null;
  // Si la contraseña cambió después de ingresar, esa sesión ya no vale
  if (row.changedAt && (s.iat ?? 0) < Math.floor(row.changedAt.getTime() / 1000)) return null;
  // Admin con el plan suspendido por el dev: pierde el acceso al panel
  if (row.role === "admin" && row.planStatus === "suspended") return null;
  return { id: row.id, name: row.name, phone: row.phone, email: row.email, role: row.role, totpEnabled: row.totpEnabled };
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
  if (!u) redirect("/adminbarber/ingresar?salir=1");
  return u;
}

export async function requireDev() {
  const u = await getCurrentDev();
  if (!u) redirect("/dev/ingresar?salir=1");
  return u;
}
