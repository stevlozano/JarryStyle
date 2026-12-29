"use client";
import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import { ArrowLeft, ArrowDown, Newspaper } from "lucide-react";
import { Cover } from "./news-card";
import type { Release } from "./releases";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)", OPEN = 760, CLOSE = 520;
type Box = { x: number; y: number; w: number; h: number; r: number };
export type StoryHandle = { close: () => void };

const boxOf = (el: Element): Box => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 }; };
const clip = (b: Box) => `inset(${b.y}px ${innerWidth - b.x - b.w}px ${innerHeight - b.y - b.h}px ${b.x}px round ${b.r}px)`;
const FULL = "inset(0px 0px 0px 0px round 0px)";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Copia de los textos de la tarjeta, en su mismo sitio: así se desvanecen y no desaparecen de golpe. */
function ghost(root: HTMLElement, card: HTMLElement, frames: Keyframe[], timing: KeyframeAnimationOptions) {
  const text = card.querySelector<HTMLElement>("[data-text]")!, b = boxOf(text), copy = text.cloneNode(true) as HTMLElement;
  [copy, ...copy.querySelectorAll("[id]")].forEach((n) => n.removeAttribute("id"));
  copy.inert = true;
  Object.assign(copy.style, { position: "absolute", left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, pointerEvents: "none" });
  root.append(copy);
  const a = copy.animate(frames, { fill: "both", ...timing }), drop = () => copy.remove();
  a.finished.then(drop, drop);
  return a;
}

/** Historia a pantalla completa. Crece desde la tarjeta `from`: el fondo se abre, la portada viaja y se inclina. */
export function NewsStory({ release, from, onBack, ref }: { release: Release; from: () => HTMLElement | null; onBack: () => void; ref?: React.Ref<StoryHandle> }) {
  const root = useRef<HTMLDivElement>(null), article = useRef<HTMLElement>(null), busy = useRef(false);

  /** Portada colocada justo encima de la de la tarjeta */
  const over = (card: HTMLElement): Keyframe => {
    const cover = root.current!.querySelector<HTMLElement>("[data-cover]")!, a = boxOf(card.querySelector("[data-cover]")!);
    const anims = cover.getAnimations(); anims.forEach((x) => x.cancel());
    const b = boxOf(cover), k = a.w / b.w;
    return { transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${k})`, borderRadius: `${a.r / k}px` };
  };

  useLayoutEffect(() => {
    const el = root.current!, card = from();
    el.querySelector<HTMLElement>("[data-scroll]")!.focus({ preventScroll: true });
    if (still() || !card) return;
    const t: KeyframeAnimationOptions = { duration: OPEN, easing: EASE, fill: "backwards" };
    const start = over(card), cover = el.querySelector<HTMLElement>("[data-cover]")!, tilt = el.querySelector<HTMLElement>("[data-tilt]")!;
    const all = [
      ghost(el, card, [{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: "ease-out" }),
      el.animate([{ clipPath: clip(boxOf(card)) }, { clipPath: FULL }], t),
      cover.animate([start, { transform: "none", borderRadius: getComputedStyle(cover).borderRadius }], t),
      tilt.animate([{ transform: "none" }, { transform: getComputedStyle(tilt).transform }], t),
      ...Array.from(el.querySelectorAll("[data-in]"), (n, i) => n.animate([{ opacity: 0, transform: "translateY(18px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0px)" }], { duration: 460, delay: 190 + i * 55, easing: EASE, fill: "backwards" })),
    ];
    return () => all.forEach((a) => a.cancel());
    // Solo al abrir: `from` y `over` leen la pantalla en ese instante
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (busy.current) return;
    busy.current = true;
    const el = root.current!, card = from();
    if (still() || !card) return onBack();
    const tilt = el.querySelector<HTMLElement>("[data-tilt]")!, cover = el.querySelector<HTMLElement>("[data-cover]")!;
    // Si se leyó hasta abajo, la portada vuelve a estar a la vista para poder regresar a la tarjeta
    el.querySelector("[data-scroll]")!.scrollTop = 0;
    const t: KeyframeAnimationOptions = { duration: CLOSE, easing: EASE, fill: "forwards" }, end = over(card);
    el.querySelectorAll("[data-in]").forEach((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" }));
    tilt.animate([{ transform: getComputedStyle(tilt).transform }, { transform: "none" }], t);
    cover.animate([{ transform: "none", borderRadius: getComputedStyle(cover).borderRadius }, end], t);
    const last = el.animate([{ clipPath: FULL }, { clipPath: clip(boxOf(card)) }], t);
    ghost(el, card, [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: CLOSE });
    last.finished.then(onBack, onBack);
  };
  useImperativeHandle(ref, () => ({ close }));

  return (
    <div ref={root} className="absolute inset-0 bg-[#0b0b0b] text-white">
      <div data-scroll tabIndex={-1} className="outline-none scroll-hidden h-full overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[820px] px-5 pb-28 sm:px-8">
          <div data-in className="sticky top-0 z-10 -mx-2 pb-3 pt-[max(1.25rem,env(safe-area-inset-top))]">
            <button type="button" onClick={close} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0b0b0b]/85 px-4 text-sm text-white/75 ring-1 ring-white/10 backdrop-blur transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><ArrowLeft className="size-4" />Cerrar</button>
          </div>
          <header className="pb-12 pt-8 text-center sm:pt-14">
            <h2 id="news-title" data-in className="text-balance text-4xl font-medium tracking-[-0.03em] sm:text-5xl">{release.title}</h2>
            <div data-in><button type="button" onClick={() => article.current?.scrollIntoView({ behavior: still() ? "auto" : "smooth" })} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0b0b0b] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><ArrowDown className="size-4" />Saber más</button></div>
          </header>
          <Cover release={release} eager className="news-tilted origin-top-left rounded-2xl" />
          <article ref={article} data-in className="mx-auto max-w-[660px] scroll-mt-20 pt-16 text-[15px] leading-[1.7] text-white/70">
            <p className="flex items-center gap-3 text-xs"><span>{release.date}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-medium text-white"><Newspaper className="size-3.5" aria-hidden />Novedades</span></p>
            <h3 className="mt-6 text-[26px] font-medium leading-tight tracking-[-0.02em] text-white">{release.heading}</h3>
            <p className="mt-3">{release.intro}</p>
            {release.sections.map((s) => (
              <section key={s.title} className="mt-11">
                <h4 className="text-xl font-medium tracking-[-0.01em] text-white">{s.title}</h4>
                {s.items.map((i) => <p key={i.title} className="mt-3"><strong className="font-semibold text-white">{i.title}</strong> {i.text}</p>)}
              </section>
            ))}
            {release.more.length > 0 && <section className="mt-11"><h4 className="text-xl font-medium tracking-[-0.01em] text-white">Más cambios</h4><ul className="mt-3 list-disc space-y-1.5 pl-5">{release.more.map((m) => <li key={m}>{m}</li>)}</ul></section>}
          </article>
        </div>
      </div>
    </div>
  );
}
