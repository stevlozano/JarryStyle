import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

// Aplica scripts/face-migrate.sql (solo agrega tablas/columnas). Uso: npx tsx --env-file=.env.local scripts/face-migrate.ts
async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  await client.query(readFileSync(join(__dirname, "face-migrate.sql"), "utf8"));
  const r = await client.query("select count(*)::int as n from face_analyses");
  console.log("face_analyses lista, filas:", r.rows[0].n);
  await client.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
