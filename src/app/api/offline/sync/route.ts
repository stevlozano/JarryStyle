import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/server/db";
import { getCurrentAdmin } from "@/server/auth/dal";
import { addDays, todayISO } from "@/lib/time";

export const dynamic = "force-dynamic";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const op = z.discriminatedUnion("type", [
  z.object({ id: z.string().uuid(), type: z.literal("charge"), payload: z.object({ bookingId: z.string().min(1), method: z.enum(["yape", "cash"]), paidOn: date }) }),
  z.object({ id: z.string().uuid(), type: z.literal("walkin"), payload: z.object({ amountCents: z.number().int().positive().max(10_000_000), method: z.enum(["yape", "cash"]), paidOn: date }) }),
]);

/**
 * Aplica lo que el barbero hizo sin internet (cobros y ventas sueltas).
 * Idempotente: el id de cada operación es el id del pago, así reenviar no duplica ingresos.
 */
export async function POST(req: Request) {
  if (!(await getCurrentAdmin())) return Response.json({ error: "Inicia sesión" }, { status: 401 });
  const body = z.object({ items: z.array(z.unknown()).max(200) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Formato inválido" }, { status: 400 });

  const today = todayISO();
  const done: string[] = [];
  const failed: { id: string; error: string }[] = [];
  for (const raw of body.data.items) {
    const p = op.safeParse(raw);
    if (!p.success) { failed.push({ id: String((raw as { id?: unknown })?.id ?? "?"), error: "Operación inválida" }); continue; }
    const o = p.data;
    // Nunca fechas futuras ni muy antiguas (reloj del equipo mal puesto)
    const paidOn = o.payload.paidOn > today || o.payload.paidOn < addDays(today, -60) ? today : o.payload.paidOn;
    try {
      if (o.type === "walkin") {
        await db.insert(schema.payments).values({ id: o.id, method: o.payload.method, amountCents: o.payload.amountCents, paidOn }).onConflictDoNothing();
      } else {
        await db.transaction(async (tx) => {
          const b = await tx.query.bookings.findFirst({ where: eq(schema.bookings.id, o.payload.bookingId) });
          if (!b) throw new Error("La reserva ya no existe");
          // Si ya se cobró (desde otro equipo o un envío anterior) no se vuelve a cobrar
          const paid = await tx.query.payments.findFirst({ where: eq(schema.payments.bookingId, b.id) });
          if (!paid) await tx.insert(schema.payments).values({ id: o.id, bookingId: b.id, method: o.payload.method, amountCents: b.priceCents - b.discountCents, paidOn }).onConflictDoNothing();
          await tx.update(schema.bookings).set({ status: "completed" }).where(eq(schema.bookings.id, b.id));
        });
      }
      done.push(o.id);
    } catch (e) {
      failed.push({ id: o.id, error: e instanceof Error ? e.message : "Error" });
    }
  }
  if (done.length) revalidatePath("/adminbarber", "layout");
  return Response.json({ done, failed }, { headers: { "Cache-Control": "no-store" } });
}
