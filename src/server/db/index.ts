import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "./schema";

/**
 * Postgres de Supabase con `pg` (node-postgres), el cliente que Vercel soporta oficialmente.
 * DATABASE_URL = pooler «Transaction» (puerto 6543).
 *
 * Por qué así (Vercel congela la función entre visitas):
 * - attachDatabasePool: Vercel mantiene viva la instancia el tiempo justo para cerrar las conexiones
 *   ociosas antes de congelarla. Sin esto, una conexión «muerta» dejaba colgadas todas las páginas.
 * - idleTimeoutMillis corto + query_timeout: ninguna consulta puede quedarse esperando para siempre.
 *
 * La conexión se crea en la primera consulta: importar este archivo nunca falla (el build no necesita la base).
 */
function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL: pon la cadena de conexión de Supabase en las variables de entorno (ver .env.example)");
  const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
  const pool = new Pool({
    connectionString: url,
    // Supabase exige TLS (su certificado no está en la lista de Node: se cifra sin verificar la cadena)
    ssl: local ? false : { rejectUnauthorized: false },
    max: Number(process.env.DATABASE_POOL_MAX ?? (process.env.VERCEL ? 3 : 5)),
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
    query_timeout: 20_000,
    statement_timeout: 15_000,
    keepAlive: true,
  });
  // Un error en una conexión ociosa (p. ej. el pooler la cerró) no debe tumbar el proceso
  pool.on("error", (e) => console.error("[db] conexión ociosa:", e.message));
  attachDatabasePool(pool);
  return drizzle(pool, { schema });
}

type DB = ReturnType<typeof connect>;
const globalForDb = globalThis as unknown as { db?: DB };

function instance(): DB {
  // Un solo pool por instancia (y por recarga en caliente en desarrollo)
  return (globalForDb.db ??= connect());
}

export const db = new Proxy({} as DB, {
  get(_, prop) {
    const real = instance();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
export { schema };
