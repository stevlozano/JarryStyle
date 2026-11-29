import { formatDate } from "@/lib/time";
import { formatPEN } from "@/lib/money";

/** Días de anticipación para el primer aviso de cobro */
export const SOON_DAYS = 3;

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

/** Suma meses respetando el día de cobro (31 ene + 1 mes → 28/29 feb). */
export function addMonths(iso: string, n: number, anchorDay?: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const day = anchorDay ?? d;
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, last));
  return first.toISOString().slice(0, 10);
}

export const CYCLES = [1, 2, 3, 6, 12] as const;

/** «al mes», «cada 2 meses», «al año» */
export const cycleLabel = (m: number) => (m === 1 ? "al mes" : m === 12 ? "al año" : `cada ${m} meses`);
export const cycleName = (m: number) => ({ 1: "Mensual", 2: "Bimestral", 3: "Trimestral", 6: "Semestral", 12: "Anual" } as Record<number, string>)[m] ?? `Cada ${m} meses`;

/** Próximas fechas de cobro a partir del primer cobro. */
export function schedule(first: string, cycle: number, count = 6, day = Number(first.slice(8))) {
  return Array.from({ length: count }, (_, i) => addMonths(first, i * cycle, day));
}

export type PlanTone = "ok" | "soon" | "today" | "overdue" | "off";
export type Billing = "subscription" | "one_time";

export const BILLING_LABEL: Record<Billing, string> = { subscription: "Suscripción", one_time: "Pago único" };

/** «S/ 79 al mes» o «S/ 1,500 pago único» */
export const priceLabel = (cents: number, billing: Billing, cycle = 1) => `${formatPEN(cents)} ${billing === "one_time" ? "pago único" : cycleLabel(cycle)}`;

export function planState(
  p: { status: "active" | "suspended"; nextDueOn: string; billing?: Billing; paidOffAt?: Date | null },
  today: string,
): { tone: PlanTone; label: string; days: number } {
  const days = daysBetween(today, p.nextDueOn);
  if (p.status === "suspended") return { tone: "off", label: "Suspendido", days };
  // Compra única ya pagada: nunca vence ni genera avisos
  if (p.billing === "one_time" && p.paidOffAt) return { tone: "ok", label: "Pagado", days };
  if (p.billing === "one_time") {
    if (days < 0) return { tone: "overdue", label: `Saldo vencido hace ${-days} ${-days === 1 ? "día" : "días"}`, days };
    if (days === 0) return { tone: "today", label: "Saldo vence hoy", days };
    if (days <= SOON_DAYS) return { tone: "soon", label: `Saldo vence en ${days} ${days === 1 ? "día" : "días"}`, days };
    return { tone: "ok", label: "Saldo pendiente", days };
  }
  if (days < 0) return { tone: "overdue", label: `Vencido hace ${-days} ${-days === 1 ? "día" : "días"}`, days };
  if (days === 0) return { tone: "today", label: "Vence hoy", days };
  if (days <= SOON_DAYS) return { tone: "soon", label: `Vence en ${days} ${days === 1 ? "día" : "días"}`, days };
  return { tone: "ok", label: "Al día", days };
}

export type NoticeKind = "due_soon" | "due_today" | "overdue" | "paid" | "manual";

/** Texto del aviso (sirve para WhatsApp y para el panel). */
export function planMessage(kind: NoticeKind, v: { name: string; plan: string; priceCents: number; dueOn: string; cycleMonths?: number; billing?: Billing; balanceCents?: number }) {
  const first = v.name.trim().split(/\s+/)[0];
  const date = formatDate(v.dueOn, { weekday: undefined });
  const amount = formatPEN(v.priceCents);
  const per = `${amount} ${cycleLabel(v.cycleMonths ?? 1)}`;
  if (v.billing === "one_time") {
    const saldo = formatPEN(v.balanceCents ?? v.priceCents);
    switch (kind) {
      case "due_soon": return `Hola ${first} 👋 El saldo de tu compra del sistema Jarry Style (${v.plan}) es ${saldo} y vence el ${date}.`;
      case "due_today": return `Hola ${first}, hoy ${date} vence el saldo de tu compra del sistema Jarry Style (${saldo}). Envíanos tu pago por Yape o transferencia.`;
      case "overdue": return `Hola ${first}, el saldo de tu compra del sistema Jarry Style (${saldo}) venció el ${date}. Regulariza tu pago para evitar la suspensión del panel.`;
      case "paid": return (v.balanceCents ?? 0) <= 0
        ? `¡Gracias ${first}! Tu compra del sistema Jarry Style (${v.plan}) quedó pagada por completo. Es tuya, sin mensualidades.`
        : `¡Gracias ${first}! Registramos tu pago. Saldo pendiente de tu compra: ${saldo} (vence el ${date}).`;
      default: return `Hola ${first}, te recordamos el saldo de tu compra del sistema Jarry Style: ${saldo}, vence el ${date}.`;
    }
  }
  switch (kind) {
    case "due_soon":
      return `Hola ${first} 👋 Tu plan ${v.plan} de Jarry Style (${per}) vence el ${date}. Paga a tiempo para que tu agenda siga activa.`;
    case "due_today":
      return `Hola ${first}, hoy ${date} vence tu plan ${v.plan} de Jarry Style (${amount}). Envíanos tu pago por Yape o transferencia para seguir activo.`;
    case "overdue":
      return `Hola ${first}, tu plan ${v.plan} de Jarry Style venció el ${date} y está pendiente (${amount}). Regulariza tu pago para evitar la suspensión del panel.`;
    case "paid":
      return `¡Gracias ${first}! Registramos tu pago del plan ${v.plan}. Tu panel queda activo hasta el ${date}.`;
    default:
      return `Hola ${first}, te recordamos tu plan ${v.plan} de Jarry Style (${per}), próximo vencimiento: ${date}.`;
  }
}

/** Enlace de WhatsApp con el mensaje listo (abre la app o WhatsApp Web). */
export const waLink = (phone: string, text: string) => `https://wa.me/${phone.startsWith("51") ? phone : `51${phone}`}?text=${encodeURIComponent(text)}`;
