import "server-only";
import { db, schema } from "@/server/db";
import { bestDiscount, getActivePromotions, getCatalog } from "@/features/catalog/queries";
import { todayISO } from "@/lib/time";
import { serviceImage } from "@/lib/photos";
import { getPublicMonth, getSettings } from "./queries";
import type { FlowService } from "./components/booking-flow";

/** Prepara los datos del flujo de reserva para un mes `YYYY-MM`. */
export async function loadBookingFlow(m: string | undefined, withDiscounts: boolean) {
  const today = todayISO();
  const valid = m && /^\d{4}-\d{2}$/.test(m) && m >= today.slice(0, 7) ? m : today.slice(0, 7);
  const [year, month] = valid.split("-").map(Number);
  const [{ categories, services }, monthData, settings, promos] = await Promise.all([
    getCatalog(),
    getPublicMonth(year, month - 1),
    getSettings(),
    withDiscounts ? getActivePromotions() : Promise.resolve([]),
  ]);
  const allCats = withDiscounts ? await db.select().from(schema.categories) : categories;
  const flowServices: FlowService[] = services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    durationMin: s.durationMin,
    priceCents: s.priceCents,
    categoryId: s.categoryId,
    image: serviceImage(s),
    discountCents: withDiscounts ? (bestDiscount(s, promos, allCats)?.cents ?? 0) : 0,
  }));
  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId })),
    services: flowServices,
    month: { year, month: month - 1, ...monthData },
    hours: { openMin: settings.openMin, closeMin: settings.closeMin, stepMin: settings.slotStepMin },
  };
}
