import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";
import { pgOptions } from "./connection";

/**
 * Postgres de Supabase. Usa la cadena del pooler («Transaction», puerto 6543) en DATABASE_URL:
 * aguanta muchas conexiones cortas (ideal en Vercel). Con ese modo no hay sentencias preparadas.
 *
 * La conexión se abre recién en la primera consulta: importar este archivo nunca falla,
 * así `next build` (que importa todas las rutas) funciona aunque la base no esté configurada aún.
 */
function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL: pon la cadena de conexión de Supabase en las variables de entorno (ver .env.example)");
  return drizzle(postgres(url, pgOptions(url)), { schema });
}

type DB = ReturnType<typeof connect>;
const globalForDb = globalThis as unknown as { db?: DB };

function instance(): DB {
  // En desarrollo, la recarga en caliente no debe abrir un pool nuevo en cada cambio (en Vercel también se reutiliza por instancia)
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
