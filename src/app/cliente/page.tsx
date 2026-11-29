import { requireUser } from "@/server/auth/dal";
import { getMyBookings, countUnreadReminders } from "@/features/client/queries";
import { bestDiscount, getActivePromotions, getCatalog } from "@/features/catalog/queries";
import { ClientHome } from "@/features/client/components/client-home";
import { formatPEN } from "@/lib/money";
import { formatDate, minToLabel, nowMinutes, todayISO } from "@/lib/time";
import { photos, serviceImage } from "@/lib/photos";

function greeting() {
  const m = nowMinutes();
  return m < 12 * 60 ? "Buenos días" : m < 19 * 60 ? "Buenas tardes" : "Buenas noches";
}

export default async function ClienteHome() {
  const user = await requireUser();
  const [bookings, unread, promos, { categories, services }] = await Promise.all([
    getMyBookings(user.id),
    countUnreadReminders(user.id),
    getActivePromotions(),
    getCatalog(),
  ]);
  const today = todayISO();
  const next = bookings
    .filter((b) => b.status === "confirmed" && b.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)[0];
  const rootOf = (id: string | null) => {
    let c = categories.find((x) => x.id === id);
    while (c?.parentId) c = categories.find((x) => x.id === c!.parentId);
    return c?.id ?? null;
  };
  const p = promos[0];

  return (
    <ClientHome
      name={user.name}
      greeting={greeting()}
      unread={unread}
      promo={p ? { title: p.title, description: p.description, badge: p.kind === "percent" ? `−${p.value}%` : `−${formatPEN(p.value)}`, image: photos.fade } : null}
      next={next ? { service: next.service, when: `${formatDate(next.date)} · ${minToLabel(next.startMin)}` } : null}
      roots={categories.filter((c) => !c.parentId).map((c) => ({ id: c.id, name: c.name }))}
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        durationMin: s.durationMin,
        priceCents: s.priceCents,
        discountCents: bestDiscount(s, promos, categories)?.cents ?? 0,
        rootId: rootOf(s.categoryId),
        image: serviceImage(s),
      }))}
    />
  );
}
