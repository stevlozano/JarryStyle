import { desc } from "drizzle-orm";
import { PageHeader } from "@/components/ui/page-header";
import { ClaimsBoard, type ClaimRow } from "@/features/claims/claims-board";
import { db, schema } from "@/server/db";
import { requireAdmin } from "@/server/auth/dal";

const fmt = (d: Date) => new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "medium" }).format(d);

/** Suma días hábiles (lunes a viernes). */
function addBusinessDays(from: Date, n: number) {
  const d = new Date(from);
  let left = n;
  while (left > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) left--; }
  return d;
}
function businessDaysBetween(a: Date, b: Date) {
  let n = 0; const d = new Date(a); const sign = b >= a ? 1 : -1;
  while (sign > 0 ? d < b : d > b) { d.setDate(d.getDate() + sign); if (d.getDay() !== 0 && d.getDay() !== 6) n += sign; }
  return n;
}

export default async function AdminReclamos() {
  await requireAdmin();
  const rows = await db.select().from(schema.claims).orderBy(desc(schema.claims.createdAt));
  const now = new Date();
  const data: ClaimRow[] = rows.map((c) => {
    const deadline = addBusinessDays(c.createdAt, 15);
    return {
      ...c, createdAt: fmt(c.createdAt), respondedAt: c.respondedAt ? fmt(c.respondedAt) : null,
      deadline: fmt(deadline), daysLeft: businessDaysBetween(now, deadline),
    };
  });
  const pending = data.filter((d) => d.status === "nuevo").length;
  return (
    <>
      <PageHeader title="Libro de Reclamaciones" description={`${pending} pendientes. Por ley tienes 15 días hábiles para responder cada reclamo o queja.`} />
      <ClaimsBoard rows={data} />
    </>
  );
}
