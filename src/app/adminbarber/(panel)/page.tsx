import { getDashboard, listBookings } from "@/features/admin/queries";
import { AdminDashboard } from "@/features/admin/components/admin-dashboard";
import { toAgendaItem } from "@/features/admin/agenda";
import { requireAdmin } from "@/server/auth/dal";
import { formatDate } from "@/lib/time";
import { photos, serviceImage } from "@/lib/photos";

export default async function AdminHome() {
  const user = await requireAdmin();
  const d = await getDashboard();
  const today = await listBookings({ from: d.today, to: d.today });
  return (
    <AdminDashboard
      name={user.name}
      dateLabel={formatDate(d.today)}
      income={{ today: d.incomeToday, month: d.incomeMonth }}
      week={d.week.map((w) => ({ label: formatDate(w.day, { weekday: "short", day: undefined, month: undefined }).slice(0, 2), total: w.total, isToday: w.day === d.today }))}
      bookingsToday={d.bookingsToday}
      clients={d.clients}
      newClients={d.newClients}
      top={d.topServices.map((t) => ({ ...t, image: t.name ? serviceImage({ name: t.name }) : photos.comb }))}
      agenda={today.map(toAgendaItem)}
    />
  );
}
