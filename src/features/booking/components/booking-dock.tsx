"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/cn";

const QUERY = "(min-width: 1024px)";
/** ¿Hay espacio para la hoja de reserva al costado? En el servidor se asume que sí (en celular va oculta con CSS). */
export function useWide() {
  return useSyncExternalStore((cb) => { const m = matchMedia(QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }, () => matchMedia(QUERY).matches, () => true);
}

/** La foto del servicio «vuela» hasta la barra de la reserva. */
export function flyToDock(node: HTMLElement | null) {
  const to = document.querySelector("[data-dock] [data-thumb]")?.getBoundingClientRect();
  if (!node || !to?.width || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = node.getBoundingClientRect(), copy = node.cloneNode(true) as HTMLElement;
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: "9999", pointerEvents: "none", borderRadius: "24px", overflow: "hidden", margin: "0" });
  document.body.append(copy);
  const dx = to.left + to.width / 2 - (a.left + a.width / 2), dy = to.top + to.height / 2 - (a.top + a.height / 2), k = to.width / a.width, drop = () => copy.remove();
  copy.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 50}px) scale(.45) rotate(-6deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(3deg)`, opacity: 0.2 }], { duration: 620, easing: "cubic-bezier(.45,.05,.3,1)" }).finished.then(drop, drop);
}

/**
 * Reserva en el celular: una píldora siempre a la vista que al tocarla se convierte ahí mismo en la hoja de reserva.
 * Va directo en el `body`, para que quede fija a la pantalla y no al final de la página.
 */
export function BookingDock({ image, serviceKey, name, detail, price, action, onAction, busy, open, onOpenChange, aboveNav, children, footer }: {
  image: string; serviceKey: string; name: string; detail: string; price: string; action: string; onAction: () => void; busy: boolean;
  open: boolean; onOpenChange: (v: boolean) => void; aboveNav: boolean; children: React.ReactNode; footer: React.ReactNode;
}) {
  const pill = useRef<HTMLButtonElement>(null), close = useRef<HTMLButtonElement>(null), was = useRef(false);
  useEffect(() => {
    // El foco acompaña: al abrir entra a la hoja y al cerrar vuelve a la píldora
    if (open !== was.current) (open ? close : pill).current?.focus({ preventScroll: true });
    was.current = open;
    if (!open) return;
    // Con otra ventana encima, Escape cierra esa y no la hoja
    const key = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector(".modal__backdrop") && onOpenChange(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, onOpenChange]);
  return createPortal(
    <div>
      <div aria-hidden onClick={() => onOpenChange(false)} className={cn("cart-scrim fixed inset-0 z-[61] bg-black/45", !open && "pointer-events-none opacity-0")} />
      <motion.div initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className={cn("pointer-events-none fixed inset-x-4 z-[62] mx-auto max-w-md text-sb-on", aboveNav ? "bottom-[4.75rem] md:bottom-6" : "bottom-[max(1rem,env(safe-area-inset-bottom))]")}>
        <div className="cart-shadow">
          <div className="cart-dock relative bg-sb-surface dark:bg-sb-container" data-open={open}>
            <div role="dialog" aria-label="Tu reserva" inert={!open} className={cn("cart-body flex flex-col p-3", aboveNav ? "max-h-[min(42rem,calc(100dvh-8.5rem))]" : "max-h-[min(42rem,calc(100dvh-4rem))]")}>
              <div className="flex shrink-0 items-center gap-3 pl-1">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-2xl bg-black"><Image src={image} alt="" fill sizes="96px" className="object-cover grayscale" /></span>
                <div className="min-w-0 flex-1"><h3 className="truncate text-lg font-semibold leading-tight tracking-tight">{name}</h3><p className="text-xs text-sb-variant">{price}</p></div>
                <button ref={close} type="button" aria-label="Cerrar reserva" onClick={() => onOpenChange(false)} className="grid size-11 shrink-0 place-items-center rounded-full bg-sb-container dark:bg-sb-high"><ChevronDown className="size-5" /></button>
              </div>
              <div className="no-scrollbar mt-1 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-2 pb-3">{children}</div>
              <div className="shrink-0">{footer}</div>
            </div>
            {/* Píldora: es la misma caja, recortada a su última franja */}
            <div data-dock inert={open} className="cart-pill absolute inset-x-0 bottom-0 flex h-[60px] items-center gap-2 bg-sb-primary p-1.5 text-sb-on-primary">
              <button ref={pill} type="button" aria-expanded={open} aria-label={`Ver tu reserva: ${name}, ${detail}`} onClick={() => onOpenChange(true)} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-full text-left">
                <span data-thumb className="relative size-12 shrink-0 overflow-hidden rounded-full bg-black">
                  <AnimatePresence initial={false}><motion.span key={serviceKey} className="absolute inset-0" initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, delay: 0.3 }}><Image src={image} alt="" fill sizes="96px" className="object-cover grayscale" /></motion.span></AnimatePresence>
                </span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold leading-tight">{name}</span><span className="block truncate text-[11px] leading-snug opacity-70">{detail}</span></span>
                <ChevronUp className="size-4 shrink-0 opacity-70" />
              </button>
              <button type="button" onClick={onAction} disabled={busy} className="h-full shrink-0 rounded-full bg-sb-on-primary px-4 text-sm font-semibold tabular-nums text-sb-primary transition-transform active:scale-95 disabled:opacity-60">{action}</button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>, document.body);
}
