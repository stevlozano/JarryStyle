import { minToLabel, nowMinutes, todayISO, weekday } from "@/lib/time";

export const WEEK_DAYS = [
  { d: 1, l: "Lunes" }, { d: 2, l: "Martes" }, { d: 3, l: "Miércoles" }, { d: 4, l: "Jueves" },
  { d: 5, l: "Viernes" }, { d: 6, l: "Sábado" }, { d: 0, l: "Domingo" },
];

/**
 * ¿Está abierta la barbería ahora? (hora de Lima). Lo usan la portada y el pie de página,
 * así los dos siempre dicen lo mismo.
 */
export function openStatus(s: { workDays: string; openMin: number; closeMin: number }) {
  const work = new Set(s.workDays.split(",").map(Number));
  const today = weekday(todayISO());
  const now = nowMinutes();
  const openNow = work.has(today) && now >= s.openMin && now < s.closeMin;
  const closesSoon = openNow && s.closeMin - now <= 60;
  const nextOpen = WEEK_DAYS.map((_, i) => (today + i + (openNow || now < s.openMin ? 0 : 1)) % 7).find((d) => work.has(d));
  const nextLabel = nextOpen === today ? "hoy" : WEEK_DAYS.find((x) => x.d === nextOpen)?.l.toLowerCase();
  const hours = `${minToLabel(s.openMin)} – ${minToLabel(s.closeMin)}`;
  const label = openNow
    ? closesSoon ? `Abierto · cierra ${minToLabel(s.closeMin)}` : `Abierto hoy · ${hours}`
    : nextLabel ? `Cerrado · abre ${nextLabel} ${minToLabel(s.openMin)}` : "Cerrado";
  return { openNow, closesSoon, nextLabel, today, work, hours, label };
}
