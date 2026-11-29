"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/server/db";
import { getCurrentDev } from "@/server/auth/dal";
import { verifyPassword } from "@/server/auth/password";
import { clearFails, isBlocked, registerFail } from "@/server/auth/rate-limit";
import type { ActionResult } from "@/lib/action-result";
import { CLEAN_GROUPS, withRequirements, type CleanGroupId } from "./cleanup";

const count = async (q: string) => Number((await db.execute<{ n: number }>(sql.raw(q))).rows[0]?.n ?? 0);

/**
 * Vacía los grupos elegidos sin tocar las cuentas de admin/dev ni las Condiciones.
 * Pide la contraseña del dev y corre todo en una transacción (o se borra todo o nada).
 */
export async function cleanData(input: { groups: string[]; password: string }): Promise<ActionResult<{ rows: number }>> {
  const dev = await getCurrentDev();
  if (!dev) return { ok: false, error: "Inicia sesión en /dev" };
  const known = new Set(CLEAN_GROUPS.map((g) => g.id));
  const groups = withRequirements(input.groups.filter((g): g is CleanGroupId => known.has(g as CleanGroupId)));
  if (groups.length === 0) return { ok: false, error: "Elige al menos un grupo" };

  const key = `clean:${dev.id}`;
  if (await isBlocked(key)) return { ok: false, error: "Demasiados intentos. Espera 15 minutos." };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, dev.id), columns: { passwordHash: true } });
  if (!u || !(await verifyPassword(input.password, u.passwordHash))) {
    await registerFail(key);
    return { ok: false, error: "Contraseña incorrecta" };
  }
  await clearFails(key);

  const has = (g: CleanGroupId) => groups.includes(g);
  // Orden seguro para las llaves foráneas: primero lo que apunta, luego lo apuntado
  const steps: { count: string; run: string[] }[] = [];
  if (has("bookings")) steps.push({ count: "select (select count(*)::int from reminders)+(select count(*)::int from payments)+(select count(*)::int from bookings) as n", run: ["delete from reminders", "delete from payments", "delete from bookings"] });
  if (has("events")) steps.push({ count: "select count(*)::int as n from events", run: ["delete from events"] });
  if (has("time_off")) steps.push({ count: "select count(*)::int as n from time_off", run: ["delete from time_off"] });
  if (has("temp")) steps.push({ count: "select (select count(*) from auth_challenges)+(select count(*) from rate_limits) as n", run: ["delete from auth_challenges", "delete from rate_limits"] });
  if (has("claims")) steps.push({ count: "select count(*)::int as n from claims", run: ["delete from claims"] });
  if (has("plan_history")) steps.push({ count: "select (select count(*)::int from plan_payments)+(select count(*)::int from plan_notices) as n", run: ["delete from plan_notices", "delete from plan_payments"] });
  if (has("promotions")) steps.push({ count: "select count(*)::int as n from promotions", run: ["update bookings set promotion_id = null", "delete from promotions"] });
  if (has("catalog")) steps.push({ count: "select (select count(*)::int from services)+(select count(*)::int from categories) as n", run: ["delete from services", "update categories set parent_id = null", "delete from categories"] });
  if (has("clients")) steps.push({
    count: "select count(*)::int as n from users where role = 'client'",
    run: [
      "update bookings set user_id = null where user_id in (select id from users where role = 'client')",
      "update events set user_id = null where user_id in (select id from users where role = 'client')",
      "delete from reminders where user_id in (select id from users where role = 'client')",
      "delete from passkeys where user_id in (select id from users where role = 'client')",
      "delete from users where role = 'client'",
    ],
  });

  let rows = 0;
  for (const s of steps) rows += await count(s.count);
  await db.transaction(async (tx) => {
    for (const s of steps) for (const q of s.run) await tx.execute(sql.raw(q));
  });
  // Postgres (Supabase) recupera el espacio solo con autovacuum; no hace falta VACUUM manual

  revalidatePath("/", "layout");
  return { ok: true, data: { rows }, message: `Listo: ${rows.toLocaleString("es-PE")} filas borradas. Las cuentas siguen intactas.` };
}
