"use client";

import { useEffect, useState } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

/**
 * Pantalla de error propia (reemplaza la de Next en inglés).
 * Si el error es porque se publicó una versión nueva mientras la página estaba abierta
 * (acción o archivo que ya no existe), recarga sola una vez y el usuario ni lo nota.
 */
const STALE = /server action|failed to find|chunkloaderror|loading chunk|dynamically imported module|importing a module script failed/i;
const KEY = "js-error-reload";

export function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error);
    if (!STALE.test(msg)) return;
    // Una sola recarga automática por minuto, para no entrar en bucle
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- aviso mientras se recarga
    setReloading(true);
    window.location.reload();
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center bg-[var(--page-bg,#0a0a0a)] px-6 text-sb-on">
      <div className="w-full max-w-sm text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-sb-low">
          {reloading ? <RotateCcw className="size-6 animate-spin" /> : <TriangleAlert className="size-6" />}
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{reloading ? "Actualizando…" : "No se pudo cargar"}</h1>
        <p className="mt-2 text-sm text-sb-variant">
          {reloading ? "Hay una versión nueva de la app; se está cargando." : "Puede ser la señal. Inténtalo de nuevo; tus datos no se perdieron."}
        </p>
        {!reloading && (
          <div className="mt-6 grid gap-2">
            <button type="button" onClick={() => window.location.reload()} className="h-12 rounded-full bg-sb-primary font-semibold text-sb-on-primary active:scale-[0.98]">
              Intentar de nuevo
            </button>
            <button type="button" onClick={() => retry()} className="h-12 rounded-full bg-sb-low font-semibold active:scale-[0.98]">
              Reintentar sin recargar
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
