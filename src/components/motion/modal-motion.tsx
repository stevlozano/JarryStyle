"use client";

import { useEffect } from "react";

/**
 * Movimiento de todos los modales: nacen del botón (o tarjeta) que se tocó, crecen hasta su sitio y al
 * cerrarse vuelven a él. Solo mueve; el diseño sigue siendo el de cada modal.
 *
 * Va una sola vez en el layout raíz y vigila los `.modal__backdrop` de HeroUI, así que un modal nuevo ya lo trae.
 * El tiempo de salida tiene que coincidir con `--modal-close-dur` (globals.css): HeroUI espera esa animación para desmontar.
 */
const OPEN_MS = 520;
const CLOSE_MS = 380;
const EASE = "cubic-bezier(0.4, 0.1, 0.1, 1)";
/** Espacio extra del recorte ya abierto, para que se vea la sombra del modal */
const SHADOW = 90;
const PRESSABLE = 'button, a[href], [role="button"], [role="menuitem"], [role="option"], [role="gridcell"], summary';

type Box = { left: number; top: number; width: number; height: number; radius: number };
type Origin = { el: HTMLElement; box: Box; at: number; parent: Origin | null };

function measure(el: HTMLElement): Box {
  const r = el.getBoundingClientRect();
  const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return { left: r.left, top: r.top, width: r.width, height: r.height, radius: Math.min(radius, r.width / 2, r.height / 2) };
}

/** ¿Sigue a la vista? (pudo borrarse, quedar en un menú cerrado o fuera de la pantalla) */
function visible(el: HTMLElement) {
  if (!el.isConnected || !(el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
}

/** El modal colocado sobre el botón y recortado a su tamaño: el contenido no se estira ni se deforma. */
function atOrigin(dialog: HTMLElement, box: Box): Keyframe {
  const d = dialog.getBoundingClientRect();
  const x = box.left + box.width / 2 - (d.left + d.width / 2);
  const y = box.top + box.height / 2 - (d.top + d.height / 2);
  const cutX = Math.max(0, (d.width - box.width) / 2);
  const cutY = Math.max(0, (d.height - box.height) / 2);
  return { transform: `translate(${x}px, ${y}px)`, clipPath: `inset(${cutY}px ${cutX}px round ${box.radius}px)` };
}

/** El modal en su sitio; `out` abre el recorte hacia afuera para dejar ver la sombra. */
function atRest(dialog: HTMLElement, out = 0): Keyframe {
  const radius = parseFloat(getComputedStyle(dialog).borderTopLeftRadius) || 0;
  return { transform: "translate(0px, 0px)", clipPath: `inset(${-out}px ${-out}px round ${radius + out}px)` };
}

export function ModalMotion() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const origins = new WeakMap<Element, Origin>();
    const cleanups = new Map<HTMLElement, () => void>();
    let last: Origin | null = null;

    const remember = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ") return;
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(PRESSABLE) : null;
      if (!el) return;
      const host = el.closest(".modal__backdrop");
      last = { el, box: measure(el), at: performance.now(), parent: (host && origins.get(host)) ?? null };
    };

    const attach = (backdrop: HTMLElement) => {
      const dialog = backdrop.querySelector<HTMLElement>(".modal__dialog");
      if (!dialog || cleanups.has(backdrop)) return;
      const origin = last && performance.now() - last.at < 1500 ? last : null;
      if (origin) origins.set(backdrop, origin);

      let running: Animation[] = [];
      let hidden: Animation | null = null;
      const stop = () => { running.forEach((a) => a.cancel()); running = []; hidden?.cancel(); hidden = null; };

      const enter = () => {
        if (reduced.matches) return;
        const timing: KeyframeAnimationOptions = { duration: OPEN_MS, easing: EASE, fill: "backwards" };
        if (origin) {
          const box = visible(origin.el) ? measure(origin.el) : origin.box;
          running = [
            dialog.animate([atOrigin(dialog, box), { ...atRest(dialog), offset: 0.92 }, atRest(dialog, SHADOW)], timing),
            dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, easing: "ease-out", fill: "backwards" }),
            ...Array.from(dialog.children, (c) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 50, easing: "ease-out", fill: "backwards" })),
          ];
          // El botón «se convierte» en el modal: no se ve en su sitio mientras está abierto
          hidden = origin.el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" });
        } else {
          running = [dialog.animate([{ opacity: 0, transform: "translateY(16px) scale(0.97)" }, { opacity: 1, transform: "none" }], timing)];
        }
      };

      const exit = () => {
        // Si se cierra a medio abrir, sale desde donde va y no desde el final
        const now = getComputedStyle(dialog);
        const midway = running.some((a) => a.playState === "running") && now.clipPath !== "none";
        const from: Keyframe = midway ? { transform: now.transform, clipPath: now.clipPath } : atRest(dialog);
        const opacity = now.opacity;
        stop();
        if (reduced.matches) return;
        let target = origin;
        while (target && !visible(target.el)) target = target.parent;
        const timing: KeyframeAnimationOptions = { duration: CLOSE_MS, easing: EASE, fill: "forwards" };
        if (target) {
          const to = atOrigin(dialog, measure(target.el));
          running = [
            dialog.animate([from, to], timing),
            dialog.animate([{ opacity }, { opacity, offset: 0.45 }, { opacity: 0 }], { ...timing, easing: "linear" }),
            target.el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: CLOSE_MS }),
          ];
        } else {
          running = [dialog.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(12px) scale(0.97)" }], { ...timing, duration: 220 })];
        }
      };

      let exiting = false;
      const states = new MutationObserver(() => {
        const next = backdrop.hasAttribute("data-exiting");
        if (next === exiting) return;
        exiting = next;
        if (next) exit(); else stop();
      });
      states.observe(backdrop, { attributes: true, attributeFilter: ["data-exiting"] });
      cleanups.set(backdrop, () => { states.disconnect(); stop(); cleanups.delete(backdrop); });
      enter();
    };

    // Los modales se montan como hijos directos del body
    const mounts = new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        if (n.matches(".modal__backdrop")) attach(n);
        else n.querySelectorAll<HTMLElement>(".modal__backdrop").forEach(attach);
      }
      for (const [backdrop, cleanup] of cleanups) if (!backdrop.isConnected) cleanup();
    });
    mounts.observe(document.body, { childList: true });
    addEventListener("pointerdown", remember, true);
    addEventListener("keydown", remember, true);
    return () => {
      mounts.disconnect();
      removeEventListener("pointerdown", remember, true);
      removeEventListener("keydown", remember, true);
      cleanups.forEach((c) => c());
    };
  }, []);
  return null;
}
