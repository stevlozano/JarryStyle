"use client";

import type { ActionResult } from "@/lib/action-result";
import { chargeBooking, registerWalkIn } from "@/features/admin/actions";
import { enqueue, isNetworkError, limaToday } from "./queue";

const SAVED: ActionResult = { ok: true, message: "Sin internet: guardado en este equipo. Se sincroniza solo al volver la conexión." };

/** Cobrar una reserva; sin internet se guarda en la cola y se aplica al reconectar. */
export async function chargeOrQueue(bookingId: string, method: "yape" | "cash"): Promise<ActionResult> {
  if (!navigator.onLine) { await enqueue({ type: "charge", payload: { bookingId, method, paidOn: limaToday() } }); return SAVED; }
  try { return await chargeBooking(bookingId, method); } catch (e) {
    if (!isNetworkError(e)) throw e;
    await enqueue({ type: "charge", payload: { bookingId, method, paidOn: limaToday() } });
    return SAVED;
  }
}

/** Venta suelta; sin internet se guarda en la cola y se aplica al reconectar. */
export async function walkInOrQueue(amount: number, method: "yape" | "cash"): Promise<ActionResult> {
  if (!(amount > 0)) return { ok: false, error: "Monto inválido" };
  const payload = { amountCents: Math.round(amount * 100), method, paidOn: limaToday() };
  if (!navigator.onLine) { await enqueue({ type: "walkin", payload }); return SAVED; }
  try { return await registerWalkIn(amount, method); } catch (e) {
    if (!isNetworkError(e)) throw e;
    await enqueue({ type: "walkin", payload });
    return SAVED;
  }
}
