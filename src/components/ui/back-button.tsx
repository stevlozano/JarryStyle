"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Volver: regresa a la página anterior si vino de esta misma web; si entró directo (enlace externo,
 * pestaña nueva), lleva a `fallback` para no sacarlo del sitio.
 */
export function BackButton({ fallback = "/", label = "Volver", className, dark }: { fallback?: string; label?: string; className?: string; dark?: boolean }) {
  const router = useRouter();
  const go = () => {
    let sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch {}
    if (sameSite && window.history.length > 1) router.back();
    else router.push(fallback);
  };
  return (
    <button
      type="button"
      onClick={go}
      className={cn(
        "group inline-flex h-10 items-center gap-2 rounded-full pl-2 pr-4 text-sm font-medium transition-colors",
        dark ? "bg-white/10 text-white hover:bg-white/20" : "bg-sb-surface text-sb-on shadow-[var(--sb-shadow-card)] hover:bg-sb-container",
        className,
      )}
    >
      <span className={cn("grid size-7 place-items-center rounded-full transition-transform group-hover:-translate-x-0.5", dark ? "bg-white text-black" : "bg-sb-primary text-sb-on-primary")}>
        <ArrowLeft className="size-3.5" />
      </span>
      {label}
    </button>
  );
}
