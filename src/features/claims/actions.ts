"use server";

import { count, eq, like } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { requireAdmin } from "@/server/auth/dal";
import { isBlocked, registerFail } from "@/server/auth/rate-limit";
import type { ActionResult } from "@/lib/action-result";

const claimSchema = z.object({
  kind: z.enum(["reclamo", "queja"]),
  fullName: z.string().trim().min(3, "Escribe tu nombre completo").max(120),
  docType: z.enum(["DNI", "CE", "Pasaporte"]),
  docNumber: z.string().trim().min(6, "Número de documento inválido").max(15),
  address: z.string().trim().min(5, "Escribe tu domicilio").max(200),
  phone: z.string().trim().regex(/^9\d{8}$/, "Celular de 9 dígitos"),
  email: z.string().trim().email("Correo inválido").optional().or(z.literal("")),
  isMinor: z.boolean(),
  guardian: z.string().trim().max(120).optional(),
  item: z.string().trim().min(3, "Indica el servicio").max(120),
  amount: z.coerce.number().min(0).max(100000).optional(),
  detail: z.string().trim().min(15, "Cuéntanos con más detalle (mín. 15 caracteres)").max(2000),
  request: z.string().trim().min(5, "Indica qué solicitas").max(1000),
  accept: z.literal(true, { message: "Debes confirmar que los datos son verdaderos" }),
});

/** Registra un reclamo o queja y devuelve su código (LR-AAAA-0001). */
export async function submitClaim(input: unknown): Promise<ActionResult<{ code: string; date: string }>> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (await isBlocked(`claim:${ip}`)) return { ok: false, error: "Demasiados envíos seguidos. Intenta en 15 minutos." };
  const p = claimSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  if (p.data.isMinor && !p.data.guardian) return { ok: false, error: "Si eres menor de edad, indica el nombre de tu padre, madre o apoderado" };
  await registerFail(`claim:${ip}`); // cuenta envíos para frenar abusos (5 cada 15 min)

  const year = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric" }).format(new Date());
  const [{ n }] = await db.select({ n: count() }).from(schema.claims).where(like(schema.claims.code, `LR-${year}-%`));
  const code = `LR-${year}-${String(n + 1).padStart(4, "0")}`;
  const d = p.data;
  await db.insert(schema.claims).values({
    code, kind: d.kind, fullName: d.fullName, docType: d.docType, docNumber: d.docNumber, address: d.address, phone: d.phone,
    email: d.email || null, isMinor: d.isMinor, guardian: d.guardian || null, item: d.item,
    amountCents: d.amount ? Math.round(d.amount * 100) : null, detail: d.detail, request: d.request,
  });
  revalidatePath("/adminbarber/reclamos");
  const date = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "long", timeStyle: "short" }).format(new Date());
  return { ok: true, data: { code, date } };
}

export async function answerClaim(id: string, response: string): Promise<ActionResult> {
  await requireAdmin();
  const text = response.trim();
  if (text.length < 10) return { ok: false, error: "Escribe una respuesta (mín. 10 caracteres)" };
  await db.update(schema.claims).set({ response: text.slice(0, 2000), status: "respondido", respondedAt: new Date() }).where(eq(schema.claims.id, id));
  revalidatePath("/adminbarber/reclamos");
  return { ok: true, message: "Respuesta registrada" };
}
