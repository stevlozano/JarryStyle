import "server-only";
import { and, asc, eq, isNull, or, gte, lte } from "drizzle-orm";
import { db, schema } from "@/server/db";
import type { Category, Promotion, Service } from "@/server/db/schema";
import { todayISO } from "@/lib/time";

export type CategoryNode = Category & { children: CategoryNode[]; services: Service[] };

export async function getCatalog(opts: { includeInactive?: boolean } = {}) {
  const [cats, svcs] = await Promise.all([
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name)),
    db
      .select()
      .from(schema.services)
      .where(opts.includeInactive ? undefined : eq(schema.services.active, true))
      .orderBy(asc(schema.services.name)),
  ]);
  return { categories: cats, services: svcs, tree: buildTree(cats, svcs) };
}

export function buildTree(cats: Category[], svcs: Service[]): CategoryNode[] {
  const map = new Map<string, CategoryNode>();
  cats.forEach((c) => map.set(c.id, { ...c, children: [], services: [] }));
  const roots: CategoryNode[] = [];
  map.forEach((node) => {
    if (node.parentId && map.has(node.parentId)) map.get(node.parentId)!.children.push(node);
    else roots.push(node);
  });
  svcs.forEach((s) => s.categoryId && map.get(s.categoryId)?.services.push(s));
  return roots;
}

export async function getActivePromotions(): Promise<Promotion[]> {
  const today = todayISO();
  return db
    .select()
    .from(schema.promotions)
    .where(
      and(
        eq(schema.promotions.active, true),
        or(isNull(schema.promotions.startsOn), lte(schema.promotions.startsOn, today)),
        or(isNull(schema.promotions.endsOn), gte(schema.promotions.endsOn, today)),
      ),
    );
}

/** Mejor descuento aplicable a un servicio (por servicio, carpeta o carpeta padre). */
export function bestDiscount(service: Service, promos: Promotion[], cats: Category[]) {
  const ancestors = new Set<string>();
  let cur = cats.find((c) => c.id === service.categoryId);
  while (cur) {
    ancestors.add(cur.id);
    cur = cats.find((c) => c.id === cur!.parentId);
  }
  let best: { promo: Promotion; cents: number } | null = null;
  for (const p of promos) {
    const applies =
      (p.serviceId && p.serviceId === service.id) ||
      (p.categoryId && ancestors.has(p.categoryId)) ||
      (!p.serviceId && !p.categoryId);
    if (!applies) continue;
    const cents =
      p.kind === "percent" ? Math.round((service.priceCents * p.value) / 100) : Math.min(p.value, service.priceCents);
    if (!best || cents > best.cents) best = { promo: p, cents };
  }
  return best;
}
