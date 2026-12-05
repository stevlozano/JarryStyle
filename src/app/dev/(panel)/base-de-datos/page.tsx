import { Database, HardDrive, Rows3 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHead, StatGrid } from "@/components/ui/sb";
import { getDatabase } from "@/features/dev/queries";
import { DataCleaner } from "@/features/dev/components/data-cleaner";

const kb = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`);

export default async function DevDatabase() {
  const d = await getDatabase();
  const total = d.counts.reduce((a, c) => a + c.n, 0);
  const max = Math.max(1, ...d.counts.map((c) => c.n));
  return (
    <>
      <PageHeader title="Base de datos" description="Motor, tamaño y filas de cada tabla en Postgres (Supabase). Todas las tablas tienen RLS activado: solo el servidor puede leerlas." />
      <StatGrid
        className="grid-cols-1 sm:grid-cols-3"
        items={[
          { label: "Motor", value: <span className="block truncate text-base">{d.engine}</span>, icon: Database },
          { label: "Tamaño", value: d.sizeBytes === null ? "—" : kb(d.sizeBytes), icon: HardDrive },
          { label: "Filas totales", value: total.toLocaleString("es-PE"), icon: Rows3 },
        ]}
      />
      <Card className="mt-4 overflow-hidden">
        <CardHead title="Limpiar datos"><span className="text-[11px] text-sb-variant">Elige qué vaciar · las cuentas se quedan</span></CardHead>
        <DataCleaner counts={{ ...Object.fromEntries(d.counts.map((c) => [c.table, c.n])), clients: d.clients }} />
      </Card>
      <Card className="mt-4 overflow-hidden">
        <CardHead title="Filas por tabla" />
        <ul className="flex flex-col gap-1 p-3">
          {[...d.counts].sort((a, b) => b.n - a.n).map((c) => (
            <li key={c.table} className="relative overflow-hidden rounded-box px-4 py-3">
              <span className="absolute inset-y-0 left-0 rounded-box bg-sb-low" style={{ width: `${(c.n / max) * 100}%` }} />
              <span className="relative flex items-center justify-between text-sm"><code>{c.table}</code><span className="font-semibold tabular-nums">{c.n.toLocaleString("es-PE")}</span></span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
