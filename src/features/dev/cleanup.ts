/** Grupos de datos que el dev puede vaciar desde Base de datos. Las cuentas admin/dev y las Condiciones nunca se tocan. */
export type CleanGroupId = "bookings" | "events" | "time_off" | "temp" | "claims" | "plan_history" | "promotions" | "catalog" | "clients";

export type CleanGroup = {
  id: CleanGroupId;
  label: string;
  hint: string;
  tables: string[];
  /** Entra en «Dejar limpio» */
  preset?: boolean;
  /** Grupos que se marcan solos (dependencias de la base) */
  requires?: CleanGroupId[];
  danger?: boolean;
};

export const CLEAN_GROUPS: CleanGroup[] = [
  { id: "bookings", label: "Reservas, cobros y recordatorios", hint: "Agenda, ingresos (Yape/efectivo) y recordatorios de citas", tables: ["bookings", "payments", "reminders"], preset: true },
  { id: "events", label: "Telemetría y actividad", hint: "Visitas, en línea, intentos de ingreso y enganche del video", tables: ["events"], preset: true },
  { id: "time_off", label: "Días bloqueados", hint: "Feriados y vacaciones del barbero", tables: ["time_off"], preset: true },
  { id: "temp", label: "Datos temporales de seguridad", hint: "Retos de huella y bloqueos de login: caducan solos", tables: ["auth_challenges", "rate_limits"], preset: true },
  { id: "claims", label: "Libro de reclamaciones", hint: "En producción la ley pide conservarlo 2 años: bórralo solo si son pruebas", tables: ["claims"] },
  { id: "plan_history", label: "Historial de cobros y avisos de planes", hint: "Los planes de los admins se quedan; solo se borra el historial", tables: ["plan_payments", "plan_notices"] },
  { id: "promotions", label: "Promociones", hint: "Descuentos creados por el barbero", tables: ["promotions"] },
  { id: "catalog", label: "Catálogo: servicios y carpetas", hint: "Obliga a borrar también reservas y promociones", tables: ["services", "categories"], requires: ["bookings", "promotions"] },
  { id: "clients", label: "Cuentas de clientes", hint: "Borra a los clientes registrados y sus huellas. El admin y el dev se quedan", tables: ["users"], danger: true },
];

export const CLEAN_PRESET = CLEAN_GROUPS.filter((g) => g.preset).map((g) => g.id);

/** Marca las dependencias: elegir catálogo arrastra reservas y promociones. */
export function withRequirements(ids: CleanGroupId[]): CleanGroupId[] {
  const out = new Set(ids);
  for (const id of ids) for (const r of CLEAN_GROUPS.find((g) => g.id === id)?.requires ?? []) out.add(r);
  return CLEAN_GROUPS.map((g) => g.id).filter((id) => out.has(id));
}
