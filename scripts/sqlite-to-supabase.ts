/*
 * Copia los datos de la base SQLite local (data/jarrystyle.db) a Postgres / Supabase.
 *
 *   npm run db:push            # 1) crea las tablas en Supabase
 *   npm run db:copy            # 2) copia los datos (sin correr db:seed antes)
 *
 * Usa DIRECT_URL (o DATABASE_URL) de .env.local. Convierte fechas (ms → timestamptz) y booleanos (0/1 → true/false).
 * Se niega a copiar si Supabase ya tiene usuarios, salvo con --force (las filas repetidas se saltan).
 */
import { createClient } from "@libsql/client";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { getTableColumns, getTableName, sql } from "drizzle-orm";
import { PgBoolean, PgTimestamp, type PgTable } from "drizzle-orm/pg-core";
import * as schema from "../src/server/db/schema";
import { pgOptions } from "../src/server/db/connection";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const force = process.argv.includes("--force");
const sqlitePath = arg("sqlite") ?? "./data/jarrystyle.db";
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url || url.startsWith("file:")) throw new Error("Pon en DATABASE_URL (o DIRECT_URL) la cadena de Supabase");

// Orden que respeta las llaves foráneas
const ORDER: PgTable[] = [
  schema.users, schema.passkeys, schema.authChallenges, schema.categories, schema.services, schema.promotions,
  schema.settings, schema.claims, schema.timeOff, schema.bookings, schema.payments, schema.reminders, schema.events,
  schema.planCatalog, schema.adminPlans, schema.planPayments, schema.planNotices,
];

const lite = createClient({ url: `file:${sqlitePath}` });
const pg = postgres(url, { ...pgOptions(url), max: 1 });
const db = drizzle(pg);

async function tableExists(name: string) {
  const r = await lite.execute({ sql: "select 1 from sqlite_master where type = 'table' and name = ?", args: [name] });
  return r.rows.length > 0;
}

/** Las carpetas se apuntan entre sí: primero las raíz, luego sus hijas. */
function parentsFirst(rows: Record<string, unknown>[]) {
  const done = new Set<unknown>([null, undefined]);
  const out: Record<string, unknown>[] = [];
  let left = rows;
  while (left.length) {
    const ready = left.filter((r) => done.has(r.parent_id));
    if (!ready.length) { out.push(...left); break; } // ciclo raro: que lo resuelva la base
    for (const r of ready) { out.push(r); done.add(r.id); }
    left = left.filter((r) => !ready.includes(r));
  }
  return out;
}

async function main() {
  const [{ n }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from users`);
  if (n > 0 && !force) throw new Error(`Supabase ya tiene ${n} usuario(s). Usa una base vacía (sin db:seed) o agrega --force.`);

  let total = 0;
  for (const table of ORDER) {
    const name = getTableName(table);
    if (!(await tableExists(name))) { console.log(`· ${name}: no existe en SQLite, se salta`); continue; }
    let rows = (await lite.execute(`select * from ${name}`)).rows.map((r) => ({ ...r }) as Record<string, unknown>);
    if (name === "categories") rows = parentsFirst(rows);

    const cols = Object.entries(getTableColumns(table));
    const values = rows.map((r) => {
      const v: Record<string, unknown> = {};
      for (const [key, col] of cols) {
        if (!(col.name in r)) continue; // columna nueva: usa su valor por defecto
        const raw = r[col.name];
        if (raw === null || raw === undefined) v[key] = null;
        else if (col instanceof PgBoolean) v[key] = raw === 1 || raw === "1" || raw === true;
        else if (col instanceof PgTimestamp) v[key] = new Date(Number(raw));
        else v[key] = raw;
      }
      return v;
    });

    for (let i = 0; i < values.length; i += 500) {
      await db.insert(table).values(values.slice(i, i + 500)).onConflictDoNothing();
    }
    total += values.length;
    console.log(`✔ ${name}: ${values.length}`);
  }
  console.log(`\nListo: ${total} filas copiadas a Postgres.`);
}

main()
  .then(() => pg.end())
  .then(() => process.exit(0))
  .catch(async (e) => { console.error("✖", e instanceof Error ? e.message : e); await pg.end(); process.exit(1); });
