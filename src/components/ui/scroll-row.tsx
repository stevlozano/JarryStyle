"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Fila deslizable horizontal (chips, pestañas, filtros):
 * - se desliza libre hasta el final (sin imán que la regrese al inicio),
 * - el borde se desvanece solo del lado donde queda contenido oculto,
 * - la opción activa (aria-selected / aria-current) se centra sola al cambiar,
 * - con mouse se puede arrastrar.
 */
export function ScrollRow({ className, innerClassName, children, label }: { className?: string; innerClassName?: string; children: React.ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const atStart = el.scrollLeft <= 2;
      const atEnd = el.scrollLeft >= max - 2;
      el.dataset.fade = max <= 2 ? "none" : atStart ? "end" : atEnd ? "start" : "both";
    };
    const center = (smooth: boolean) => {
      const active = el.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]');
      if (!active || el.scrollWidth <= el.clientWidth) return;
      const target = active.offsetLeft - el.clientWidth / 2 + active.offsetWidth / 2;
      el.scrollTo({ left: Math.max(0, target), behavior: smooth ? "smooth" : "auto" });
    };
    update();
    center(false);
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    const mo = new MutationObserver(() => { center(true); update(); });
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "aria-current"] });

    // Arrastrar con el mouse (en táctil ya se desliza con el dedo)
    let down = false, startX = 0, startLeft = 0, moved = false;
    const onDown = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; down = true; moved = false; startX = e.clientX; startLeft = el.scrollLeft; };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) { moved = true; el.dataset.drag = "true"; }
      el.scrollLeft = startLeft - dx;
    };
    const onUp = () => { down = false; delete el.dataset.drag; };
    const onClick = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("click", onClick, true);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect(); mo.disconnect();
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("click", onClick, true);
    };
  }, []);

  return (
    <div ref={ref} className={cn("sb-scroll-x min-w-0 max-w-full", className)} aria-label={label}>
      <div className={cn("w-max", innerClassName)}>{children}</div>
    </div>
  );
}
