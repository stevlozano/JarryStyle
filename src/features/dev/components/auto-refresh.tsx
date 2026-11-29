"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/** Recarga los datos del servidor cada N segundos mientras la pestaña está a la vista. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) { router.refresh(); setTick((n) => n + 1); } }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sb-surface px-3 py-1.5 text-[11px] text-sb-variant shadow-[var(--sb-shadow-card)]">
      <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-70" /><span className="relative size-1.5 rounded-full bg-emerald-500" /></span>
      En vivo · cada {seconds}s <RefreshCw key={tick} className="size-3 animate-[spin_0.6s_ease-out_1]" />
    </span>
  );
}
