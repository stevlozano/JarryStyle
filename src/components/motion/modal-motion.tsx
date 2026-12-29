"use client";

import { useEffect } from "react";
import { outline, type Box } from "./liquid";

/**
 * Movimiento de todas las ventanas: lo que se tocó se derrite en una gota que crece hasta ser la ventana, y el
 * contenido aparece de izquierda a derecha. Al cerrar, todo vuelve al mismo sitio. La forma se calcula en `liquid.ts`.
 *
 * Va una sola vez en el layout raíz y vigila los `.modal__backdrop` de HeroUI, así que una ventana nueva ya lo trae.
 * El tiempo de salida tiene que coincidir con `--modal-close-dur` (globals.css): HeroUI espera esa animación para desmontar.
 */
const OPEN_MS = 520;
const CLOSE_MS = 380;
const EASE = "cubic-bezier(0.4, 0.1, 0.1, 1)";
/** La forma llega antes; el contenido se revela mientras termina de asentarse */
const MORPH_MS = 360;
const FRAMES = 20;
const PRESSABLE = 'button, a[href], [role="button"], [role="menuitem"], [role="option"], [role="gridcell"], summary';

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

/** El desenfoque es lo que más pesa: en equipos modestos se omite y queda solo la gota. */
const haze = (px: number) => {
  const { hardwareConcurrency: cores = 8, deviceMemory: memory = 8 } = navigator as Navigator & { deviceMemory?: number };
  return cores <= 4 || memory <= 3 ? "none" : `blur(${px}px)`;
};
const CLEAR = "rgba(0, 0, 0, 0)";
/** Mientras se mueve, el fondo y la sombra los pone la gota; la ventana solo muestra su contenido */
const BARE: Keyframe = { backgroundColor: "transparent", boxShadow: "none" };
type Liquid = { layer: HTMLElement; body: HTMLElement; copy: HTMLElement; tint: string; plain: boolean };

/** Capa líquida detrás de la ventana: pinta la gota (y su sombra) también donde la ventana no llega. */
function pour(dialog: HTMLElement, el: HTMLElement, box: Box): Liquid {
  const layer = document.createElement("div"), body = document.createElement("div"), copy = el.cloneNode(true) as HTMLElement;
  const look = getComputedStyle(el);
  // Los botones con brillo llevan su color en el degradado, no en el fondo
  const fill = look.backgroundColor !== CLEAR ? look.backgroundColor : look.backgroundImage.match(/(?:rgba?|color|oklab|oklch|lab|lch|hsla?)\([^()]*\)/g)?.at(-1) ?? CLEAR;
  layer.className = "modal-liquid"; layer.setAttribute("aria-hidden", "true"); layer.inert = true;
  body.style.backgroundColor = getComputedStyle(dialog).backgroundColor;
  [copy, ...copy.querySelectorAll<HTMLElement>("*")].forEach((n) => { n.removeAttribute("id"); n.removeAttribute("aria-label"); if (n.tabIndex >= 0) n.tabIndex = -1; });
  Object.assign(copy.style, { position: "absolute", inset: "auto", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: "0", color: look.color, transform: "none", transition: "none", animation: "none" });
  body.append(copy); layer.append(body);
  dialog.closest(".modal__backdrop")!.prepend(layer);
  return { layer, body, copy, tint: fill, plain: fill === CLEAR && look.backgroundImage === "none" };
}

/** El mismo contorno para la gota y para la ventana, cuadro por cuadro. `from`/`to`: tramo del recorrido (0 origen, 1 ventana). */
function melt(dialog: HTMLElement, liquid: Liquid, box: Box, from: number, to: number, timing: KeyframeAnimationOptions) {
  const d = measure(dialog), opening = to > from;
  const shapes = Array.from({ length: FRAMES + 1 }, (_, i) => {
    const t = i / FRAMES, eased = opening ? 1 - (1 - t) ** 1.7 : t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    return outline(box, d, from + (to - from) * eased);
  });
  return [
    dialog.animate(shapes.map((s) => ({ clipPath: s(d.left, d.top) })), { ...timing, easing: "linear" }),
    // La capa ocupa toda la pantalla: nunca puede quedar sin recorte, ni un instante
    liquid.body.animate(shapes.map((s) => ({ clipPath: s() })), { ...timing, easing: "linear", fill: "both" }),
  ];
}

const WIPE = "linear-gradient(105deg, #000 40%, transparent 60%)";
/** El contenido se va viendo de izquierda a derecha, de borroso a nítido. */
function reveal(dialog: HTMLElement) {
  return Array.from(dialog.children, (c, i) => c.animate([
    { maskImage: WIPE, maskSize: "300% 100%", maskRepeat: "no-repeat", maskPosition: "100% 0", filter: haze(7) },
    { maskImage: WIPE, maskSize: "300% 100%", maskRepeat: "no-repeat", maskPosition: "0% 0", filter: "none" },
  ], { duration: OPEN_MS - 190 - Math.min(i, 3) * 20, delay: 190 + Math.min(i, 3) * 20, easing: "cubic-bezier(0.3, 0.3, 0.4, 1)", fill: "backwards" }));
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
      let liquid: Liquid | null = null, shape: Animation | null = null;
      const stop = () => { running.forEach((a) => a.cancel()); running = []; hidden?.cancel(); hidden = null; liquid?.layer.remove(); liquid = null; shape = null; };

      const enter = () => {
        if (reduced.matches) return;
        const timing: KeyframeAnimationOptions = { duration: OPEN_MS, easing: EASE, fill: "backwards" };
        if (origin) {
          const box = visible(origin.el) ? measure(origin.el) : origin.box;
          const wet = (liquid = pour(dialog, origin.el, box)), full = getComputedStyle(dialog).backgroundColor;
          const forms = melt(dialog, wet, box, 0, 1, { duration: MORPH_MS, fill: "backwards" });
          shape = forms[0];
          running = [
            ...forms, ...reveal(dialog),
            wet.copy.animate([{ opacity: 1, filter: "none" }, { opacity: 0, filter: haze(6) }], { duration: 150, easing: "ease-out", fill: "forwards" }),
            dialog.animate([BARE, BARE], { duration: MORPH_MS }),
            dialog.animate([{ boxShadow: "0 0 0 0 transparent" }, {}], { duration: OPEN_MS - MORPH_MS, delay: MORPH_MS }),
          ];
          if (!wet.plain && wet.tint !== CLEAR) running.push(wet.body.animate([{ backgroundColor: wet.tint }, { backgroundColor: full }], { duration: 190, easing: "ease-in-out" }));
          forms[0].finished.then(() => { if (liquid === wet) { wet.layer.remove(); liquid = null; } }, () => {});
          // Lo que se tocó «se convierte» en la ventana: no se ve en su sitio mientras está abierto
          hidden = origin.el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" });
        } else {
          running = [dialog.animate([{ opacity: 0, transform: "translateY(16px) scale(0.97)" }, { opacity: 1, transform: "none" }], timing)];
        }
      };

      const exit = () => {
        // Si se cierra a medio abrir, regresa desde donde va y no desde el final
        const t = shape?.playState === "running" ? Number(shape.effect?.getComputedTiming().progress ?? 1) : 1;
        const from = 1 - (1 - t) ** 1.7;
        stop();
        if (reduced.matches) return;
        let target = origin;
        while (target && !visible(target.el)) target = target.parent;
        const timing: KeyframeAnimationOptions = { duration: CLOSE_MS, easing: EASE, fill: "forwards" };
        if (target) {
          const box = measure(target.el), wet = (liquid = pour(dialog, target.el, box)), full = getComputedStyle(dialog).backgroundColor;
          running = [
            ...melt(dialog, wet, box, from, 0, { duration: CLOSE_MS, fill: "forwards" }),
            ...Array.from(dialog.children, (c) => c.animate([{ opacity: t, filter: "none" }, { opacity: 0, filter: haze(8) }], { duration: 230, easing: "ease-in", fill: "forwards" })),
            dialog.animate([BARE, BARE], { duration: CLOSE_MS, fill: "forwards" }),
            // Lo que se tocó vuelve a formarse dentro de la gota
            wet.copy.animate([{ opacity: 0, filter: haze(6) }, { opacity: 0, filter: haze(6), offset: 0.55 }, { opacity: 1, filter: "none" }], { duration: CLOSE_MS, fill: "forwards" }),
          ];
          if (wet.plain) running.push(wet.layer.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: CLOSE_MS, fill: "forwards" }));
          else if (wet.tint !== CLEAR) running.push(wet.body.animate([{ backgroundColor: full }, { backgroundColor: full, offset: 0.45 }, { backgroundColor: wet.tint }], { duration: CLOSE_MS, fill: "forwards" }));
          hidden = target.el.animate([{ opacity: 0 }, { opacity: 0, offset: wet.plain ? 0.8 : 0.99 }, { opacity: 1 }], { duration: CLOSE_MS });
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
