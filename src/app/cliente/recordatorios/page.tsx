import { Bell, BellRing, Clock } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/server/auth/dal";
import { getMyReminders } from "@/features/client/queries";
import { MarkRemindersRead } from "@/features/client/components/mark-read";

const fmt = (d: Date) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short" }).format(d);

export default async function Recordatorios() {
  const user = await requireUser();
  const { delivered, scheduled } = await getMyReminders(user.id);
  return (
    <>
      <MarkRemindersRead when={delivered.some((r) => !r.readAt)} />
      <PageHeader title="Recordatorios" description="El sistema te avisa automáticamente 24 h y 2 h antes de cada cita." />
      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted"><BellRing className="size-4" /> Recibidos</h2>
          <ul className="grid gap-2">
            {delivered.length === 0 && <li className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted">Sin avisos todavía.</li>}
            {delivered.map((r) => (
              <li key={r.id} className="flex gap-3 sb-card p-4">
                <span className={r.readAt ? "mt-1 size-2 shrink-0 rounded-full bg-transparent" : "mt-1 size-2 shrink-0 rounded-full bg-foreground"} />
                <div>
                  <p className="text-sm font-medium">{r.message}</p>
                  <p className="mt-1 text-xs text-muted">{fmt(r.sendAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted"><Clock className="size-4" /> Programados</h2>
          <ul className="grid gap-2">
            {scheduled.length === 0 && <li className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted">Nada programado.</li>}
            {scheduled.map((r) => (
              <li key={r.id} className="flex gap-3 rounded-3xl bg-black p-4 text-white">
                <Bell className="mt-0.5 size-4 shrink-0 text-white/60" />
                <div>
                  <p className="text-sm">{r.message}</p>
                  <p className="mt-1 text-xs text-white/50">Se enviará: {fmt(r.sendAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
