"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@heroui/react";
import { CloudOff, RefreshCw } from "lucide-react";
import { QUEUE_EVENT, listQueue, removeFromQueue } from "./queue";

/**
 * Aviso de conexión + sincronización automática.
 * - Sin internet: se ve la última versión guardada de cada pantalla (service worker) y los cobros se guardan en el equipo.
 * - Al volver la conexión (o al abrir la app): envía lo pendiente y refresca los datos.
 */
export function OfflineStatus({ sync = false }: { sync?: boolean }) {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const busy = useRef(false);

  const count = useCallback(async () => { if (sync) setPending((await listQueue().catch(() => [])).length); }, [sync]);

  const flush = useCallback(async () => {
    if (!sync || busy.current || !navigator.onLine) return;
    const items = await listQueue().catch(() => []);
    if (!items.length) return;
    busy.current = true; setSyncing(true);
    try {
      const r = await fetch("/api/offline/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
      if (!r.ok) return; // sesión vencida u otro problema: se reintenta luego
      const { done, failed } = (await r.json()) as { done: string[]; failed: { id: string; error: string }[] };
      await removeFromQueue([...done, ...failed.map((f) => f.id)]);
      if (done.length) toast.success(`Sincronizado: ${done.length} ${done.length === 1 ? "operación hecha" : "operaciones hechas"} sin internet`);
      for (const f of failed) toast.danger(`No se pudo sincronizar un cobro: ${f.error}`);
      router.refresh();
    } catch { /* sin red todavía */ } finally { busy.current = false; setSyncing(false); count(); }
  }, [sync, router, count]);

  useEffect(() => {
    const up = () => { setOnline(true); flush(); };
    const down = () => setOnline(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- estado inicial de la conexión en el cliente
    setOnline(navigator.onLine);
    count(); flush();
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    window.addEventListener(QUEUE_EVENT, count);
    const t = setInterval(flush, 30_000);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); window.removeEventListener(QUEUE_EVENT, count); clearInterval(t); };
  }, [count, flush]);

  if (online && pending === 0) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
      {online ? <RefreshCw className={`size-4 shrink-0 ${syncing ? "animate-spin" : ""}`} /> : <CloudOff className="size-4 shrink-0" />}
      <p className="flex-1">
        {online
          ? <>Conexión recuperada. {syncing ? "Sincronizando…" : `${pending} pendiente(s) por enviar.`}</>
          : <><b>Sin internet.</b> Ves la última versión guardada.{sync && " Los cobros y ventas se guardan en este equipo y se envían solos al volver la conexión."}{pending > 0 && ` Pendientes: ${pending}.`}</>}
      </p>
      {online && pending > 0 && !syncing && <button type="button" onClick={flush} className="rounded-full px-3 py-1 text-xs font-semibold underline-offset-2 hover:underline">Sincronizar ahora</button>}
    </div>
  );
}
