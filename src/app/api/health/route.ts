import { sql } from "drizzle-orm";
import { db } from "@/server/db";
import { r2Diagnose } from "@/server/storage/r2";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico de la instalación: dice qué variables faltan y si la base responde.
 * Nunca devuelve valores, solo sí/no y códigos de error de Postgres.
 */
export async function GET(req: Request) {
  const bench = new URL(req.url).searchParams.has("bench");
  const env = (k: string) => !!process.env[k]?.trim();
  const dbUrl = process.env.DATABASE_URL ?? "";
  let port = "";
  try { port = new URL(dbUrl).port; } catch { /* inválida */ }

  const checks = {
    DATABASE_URL: env("DATABASE_URL") ? (dbUrl.startsWith("postgres") ? "ok" : "no es una URL de Postgres") : "falta",
    DATABASE_URL_pooler: port === "6543" ? "ok (Transaction 6543)" : port ? `puerto ${port}: usa el pooler Transaction (6543)` : "—",
    SESSION_SECRET: (process.env.SESSION_SECRET?.length ?? 0) >= 32 ? "ok" : env("SESSION_SECRET") ? "muy corta (mínimo 32)" : "falta",
    CRON_SECRET: env("CRON_SECRET") ? "ok" : "falta",
    APP_URL: env("APP_URL") ? "ok" : "falta",
    RP_ID: env("RP_ID") ? "ok" : "falta",
    VAPID_push: env("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && env("VAPID_PRIVATE_KEY") ? "ok" : "falta",
    R2_fotos: ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].every(env) ? "ok" : "falta",
    IA_cabello_GEMINI_API_KEY: env("GEMINI_API_KEY") ? "ok" : "falta",
    IA_simulacion_CF_AI_TOKEN: env("CF_AI_TOKEN") && (env("CF_ACCOUNT_ID") || env("R2_ACCOUNT_ID")) ? "ok" : "falta",
  };

  let database: Record<string, unknown> = { conexion: "sin probar" };
  if (checks.DATABASE_URL === "ok") {
    try {
      const { rows } = await db.execute<{ tables: number; users: number | null }>(sql`
        select (select count(*)::int from information_schema.tables where table_schema = 'public') as tables,
               (select count(*)::int from pg_tables where schemaname = 'public' and tablename = 'users') as users`);
      const r = rows[0];
      database = { conexion: "ok", tablas: r.tables, tablas_creadas: r.users ? "sí" : "no: falta npm run db:push" };
      if (bench) {
        // Tiempos vistos desde el servidor (Vercel): consultas seguidas y en paralelo
        const seq: number[] = [];
        for (let i = 0; i < 5; i++) { const t = Date.now(); await db.execute(sql`select 1`); seq.push(Date.now() - t); }
        const t0 = Date.now();
        await Promise.all(Array.from({ length: 6 }, () => db.execute(sql`select 1`)));
        database.ms_seguidas = seq;
        database.ms_6_en_paralelo = Date.now() - t0;
        database.region = process.env.VERCEL_REGION ?? "local";
      }
    } catch (e) {
      const err = e as { code?: string; message?: string };
      const hint: Record<string, string> = {
        "28P01": "usuario o contraseña incorrectos en DATABASE_URL",
        ENOTFOUND: "el servidor de la URL no existe (revisa la región/host del pooler)",
        ECONNREFUSED: "conexión rechazada (puerto incorrecto)",
        ETIMEDOUT: "tiempo agotado conectando a Supabase",
        "XX000": "Supabase rechazó la conexión (¿usuario postgres.TU_PROYECTO?)",
      };
      database = { conexion: "error", codigo: err.code ?? "desconocido", pista: hint[err.code ?? ""] ?? "revisa DATABASE_URL" };
    }
  }

  let origin: string | null = null;
  try { origin = process.env.APP_URL ? new URL(process.env.APP_URL).origin : null; } catch { /* inválida */ }
  const fotosR2 = await r2Diagnose(origin).catch(() => ({ conexion: "error", pista: "falló la prueba" }));

  const ok = Object.entries(checks).every(([k, v]) => k === "DATABASE_URL_pooler" || String(v).startsWith("ok")) && database.tablas_creadas === "sí";
  return Response.json({ ok, variables: checks, base_de_datos: database, fotos_r2: fotosR2 }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
