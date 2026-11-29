import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";
import { pgOptions } from "./connection";

/**
 * Postgres de Supabase. Usa la cadena del pooler («Transaction», puerto 6543) en DATABASE_URL:
 * aguanta muchas conexiones cortas (ideal en Vercel). Con ese modo no hay sentencias preparadas.
 */
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Define DATABASE_URL con la cadena de conexión de Supabase (ver .env.example)");

const client = globalForDb.pg ?? postgres(url, pgOptions(url));
// En desarrollo, la recarga en caliente no debe abrir un pool nuevo en cada cambio
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema });
export { schema };
