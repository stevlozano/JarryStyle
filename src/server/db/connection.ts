import type { Options, PostgresType } from "postgres";

/** Opciones de conexión compartidas por la app, el seed y los scripts. */
export function pgOptions(url: string): Options<Record<string, PostgresType>> {
  const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
  return {
    // El pooler de Supabase en modo «Transaction» (6543) no admite sentencias preparadas
    prepare: false,
    // Supabase exige TLS; una base local no
    ssl: local ? false : "require",
    // En Vercel cada función es una instancia aparte: 1 conexión por instancia basta y no agota el pooler
    max: Number(process.env.DATABASE_POOL_MAX ?? (process.env.VERCEL ? 1 : 5)),
    idle_timeout: 20,
    connect_timeout: 15,
  };
}
