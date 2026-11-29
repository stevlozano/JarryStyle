import type { AgendaItem } from "./components/agenda-list";
import type { listBookings } from "./queries";

type Row = Awaited<ReturnType<typeof listBookings>>[number];

export const toAgendaItem = (b: Row): AgendaItem => ({
  id: b.id,
  startMin: b.startMin,
  endMin: b.endMin,
  status: b.status,
  service: b.service,
  clientName: b.clientName,
  clientPhone: b.clientPhone,
  isMember: Boolean(b.isMember),
  totalCents: b.priceCents - b.discountCents,
  paidWith: b.paidWith,
});

/** Estado real de una cita según la hora actual (lo que el barbero necesita saber de un vistazo). */
export type Phase = "now" | "next" | "upcoming" | "overdue" | "paid" | "done" | "no_show" | "cancelled";

export type AgendaRow = {
  id: string;
  date: string;
  startMin: number;
  endMin: number;
  phase: Phase;
  service: string;
  clientName: string;
  clientPhone: string | null;
  isMember: boolean;
  visits: number;
  note: string | null;
  promo: string | null;
  priceCents: number;
  discountCents: number;
  totalCents: number;
  paidWith: "yape" | "cash" | null;
  paidCents: number | null;
};

export function toAgendaRows(rows: Row[], today: string, nowMin: number): AgendaRow[] {
  const nextToday = rows.find((b) => b.date === today && (b.status === "confirmed" || b.status === "pending") && b.startMin > nowMin)?.id;
  return rows.map((b) => {
    let phase: Phase;
    if (b.status === "cancelled") phase = "cancelled";
    else if (b.status === "no_show") phase = "no_show";
    else if (b.status === "completed") phase = b.paidWith ? "paid" : "done";
    else if (b.date < today || (b.date === today && b.endMin <= nowMin)) phase = "overdue";
    else if (b.date === today && b.startMin <= nowMin) phase = "now";
    else if (b.id === nextToday) phase = "next";
    else phase = "upcoming";
    return {
      id: b.id,
      date: b.date,
      startMin: b.startMin,
      endMin: b.endMin,
      phase,
      service: b.service,
      clientName: b.clientName,
      clientPhone: b.clientPhone,
      isMember: Boolean(b.isMember),
      visits: Number(b.visits ?? 0),
      note: b.note,
      promo: b.promo,
      priceCents: b.priceCents,
      discountCents: b.discountCents,
      totalCents: b.priceCents - b.discountCents,
      paidWith: b.paidWith,
      paidCents: b.paidCents,
    };
  });
}
