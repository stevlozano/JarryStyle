/** Lógica pura de disponibilidad (sin BD) — fácil de testear y reutilizar. */
export type Interval = { start: number; end: number };

export type DayRules = {
  openMin: number;
  closeMin: number;
  slotStepMin: number;
  bufferMin: number;
};

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

/** Horarios de inicio libres para un servicio de `duration` minutos. */
export function freeStarts(
  rules: DayRules,
  busy: Interval[],
  duration: number,
  notBefore = -1,
): number[] {
  const out: number[] = [];
  const blocked = busy.map((b) => ({ start: b.start, end: b.end + rules.bufferMin }));
  for (let s = rules.openMin; s + duration <= rules.closeMin; s += rules.slotStepMin) {
    if (s <= notBefore) continue;
    const slot = { start: s, end: s + duration };
    if (!blocked.some((b) => overlaps(slot, b))) out.push(s);
  }
  return out;
}

/** Porcentaje del día ocupado (para el calendario público). */
export function occupancy(rules: DayRules, busy: Interval[]): number {
  const total = rules.closeMin - rules.openMin;
  if (total <= 0) return 1;
  const used = busy.reduce((acc, b) => acc + (Math.min(b.end, rules.closeMin) - Math.max(b.start, rules.openMin)), 0);
  return Math.min(1, Math.max(0, used / total));
}
