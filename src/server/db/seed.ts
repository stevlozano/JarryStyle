/* Datos iniciales: npm run db:seed */
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import bcrypt from "bcryptjs";
import * as schema from "./schema";
import { pgOptions } from "./connection";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("Define DATABASE_URL en .env.local");
const client = postgres(url, { ...pgOptions(url), max: 1 });
const db = drizzle(client, { schema });

async function main() {
  const email = process.env.ADMIN_EMAIL ?? "admin@jarrystyle.pe";
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("Define ADMIN_PASSWORD en .env.local");

  await db.insert(schema.settings).values({ id: "main", shopName: "Jarry Style", yapeNumber: "999 999 999", address: "Plaza de Armas 123" }).onConflictDoNothing();

  const existing = await db.query.users.findFirst({ where: (u, { eq }) => eq(u.email, email) });
  if (!existing) {
    await db.insert(schema.users).values({ name: "Jarry", phone: "900000000", email, role: "admin", passwordHash: await bcrypt.hash(password, 12) });
    console.log(`✔ Admin creado: ${email}`);
  }

  // Cuenta de desarrollador: entra solo por /dev
  const devEmail = process.env.DEV_EMAIL;
  const devPassword = process.env.DEV_PASSWORD;
  if (devEmail && devPassword) {
    const dev = await db.query.users.findFirst({ where: (u, { eq }) => eq(u.email, devEmail) });
    if (!dev) {
      await db.insert(schema.users).values({ name: "Developer", phone: "900000001", email: devEmail, role: "dev", passwordHash: await bcrypt.hash(devPassword, 12) });
      console.log(`✔ Dev creado: ${devEmail}`);
    }
  }

  const hasCats = await db.query.categories.findFirst();
  if (hasCats) return console.log("✔ Catálogo ya existe, nada que sembrar");

  const [cortes, barba, spa] = await db
    .insert(schema.categories)
    .values([
      { name: "Cortes", icon: "scissors", sortOrder: 0 },
      { name: "Barba", icon: "brush", sortOrder: 1 },
      { name: "Spa", icon: "sparkles", sortOrder: 2 },
    ])
    .returning();
  const [fade, clasico, facial] = await db
    .insert(schema.categories)
    .values([
      { name: "Degradados", parentId: cortes.id, sortOrder: 0 },
      { name: "Clásicos", parentId: cortes.id, sortOrder: 1 },
      { name: "Faciales", parentId: spa.id, sortOrder: 0 },
    ])
    .returning();

  await db.insert(schema.services).values([
    { name: "Low Fade", categoryId: fade.id, durationMin: 40, priceCents: 2500, description: "Degradado bajo con acabado a navaja" },
    { name: "Mid Fade + diseño", categoryId: fade.id, durationMin: 50, priceCents: 3000, description: "Degradado medio con línea o diseño" },
    { name: "Corte clásico", categoryId: clasico.id, durationMin: 30, priceCents: 2000, description: "Tijera y máquina, estilo tradicional" },
    { name: "Corte niño", categoryId: clasico.id, durationMin: 25, priceCents: 1500 },
    { name: "Perfilado de barba", categoryId: barba.id, durationMin: 20, priceCents: 1200, description: "Contorno con navaja y toalla caliente" },
    { name: "Barba completa", categoryId: barba.id, durationMin: 30, priceCents: 1800 },
    { name: "Limpieza facial", categoryId: facial.id, durationMin: 35, priceCents: 3500, description: "Exfoliación, vapor y mascarilla negra" },
    { name: "Corte + barba + facial", categoryId: spa.id, durationMin: 80, priceCents: 6000, description: "Experiencia completa" },
  ]);

  await db.insert(schema.promotions).values([
    { title: "20% en tu próximo corte", description: "Para clientes registrados en toda la carpeta Cortes", kind: "percent", value: 20, categoryId: cortes.id },
    { title: "S/ 5 menos en Spa", description: "Descuento fijo en servicios de Spa", kind: "fixed", value: 500, categoryId: spa.id },
  ]);
  console.log("✔ Catálogo de ejemplo creado");
}

main().then(() => client.end()).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
