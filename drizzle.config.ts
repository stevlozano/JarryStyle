import { defineConfig } from "drizzle-kit";

// drizzle-kit no lee .env.local por su cuenta
try { process.loadEnvFile(".env.local"); } catch { /* sin archivo: se usan las variables del sistema */ }

/**
 * drizzle-kit (db:push / db:studio) usa DIRECT_URL si existe: la conexión directa o el pooler
 * en modo «Session» (5432). El modo «Transaction» (6543) no sirve para cambiar el esquema.
 */
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("Define DIRECT_URL o DATABASE_URL en .env.local");

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
  // Supabase trae sus propios esquemas (auth, storage…): solo tocamos public
  schemaFilter: ["public"],
  entities: { roles: { provider: "supabase" } },
});
