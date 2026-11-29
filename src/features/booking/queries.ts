import "server-only";
import { and, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { db, schema } from "@/server/db";
import { addDays, monthDays, nowMinutes, todayISO, weekday } from "@/lib/time";
import { occupancy, type Interval } from "./availability";

export async function getSettings() {
  const s = await db.query.settings.findFirst();
  if (s) return s;
  const [created] = await db.insert(schema.settings).values({ id: "main" }).returning();
  return created;
}

export type PublicBusy = Interval & { service: string };

export type PublicDay = {
  date: string;
  open: boolean;
  count: number;
  occupancy: number;
  /** Intervalos ocupados SIN datos personales (solo hora y tipo de servicio) */
  busy: PublicBusy[];
};

/** Calendario universal: muestra qué horas están ocupadas, nunca quién reservó. */
export async function getPublicMonth(year: number, month: number): Promise<{ days: PublicDay[]; today: string; nowMin: number; maxDate: string }> {
  const settings = await getSettings();
  const days = monthDays(year, month);
  const today = todayISO();
  const maxDate = addDays(today, settings.maxDaysAhead);
  const [rows, off] = await Promise.all([
    db
      .select({ date: schema.bookings.date, start: schema.bookings.startMin, end: schema.bookings.endMin, service: schema.services.name })
      .from(schema.bookings)
      .innerJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
      .where(
        and(
          gte(schema.bookings.date, days[0]),
          lte(schema.bookings.date, days[days.length - 1]),
          ne(schema.bookings.status, "cancelled"),
        ),
      ),
    db.select().from(schema.timeOff).where(inArray(schema.timeOff.date, days)),
  ]);
  const work = new Set(settings.workDays.split(",").map(Number));
  const offSet = new Set(off.map((o) => o.date));
  return {
    today,
    nowMin: nowMinutes(),
    maxDate,
    days: days.map((date) => {
      const busy = rows
        .filter((r) => r.date === date)
        .map((r) => ({ start: r.start, end: r.end, service: r.service }))
        .sort((a, b) => a.start - b.start);
      const open = work.has(weekday(date)) && !offSet.has(date) && date >= today && date <= maxDate;
      return { date, open, busy, count: busy.length, occupancy: occupancy(settings, busy) };
    }),
  };
}

export async function getBusyForDate(date: string): Promise<Interval[]> {
  const rows = await db
    .select({ start: schema.bookings.startMin, end: schema.bookings.endMin })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.date, date), ne(schema.bookings.status, "cancelled")));
  return rows.map((r) => ({ start: r.start, end: r.end }));
}
