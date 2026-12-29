"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { NewsFace, newsPanel } from "./news-card";
import { NewsStory, type StoryHandle } from "./news-story";
import type { Release } from "./releases";

const LAYER = "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent";
/** Capa nativa: encierra el foco, bloquea lo de atrás y cierra con Escape o el gesto «atrás». */
function useLayer() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return ref;
}

function Announcement({ release, onDone }: { release: Release; onDone: () => void }) {
  const layer = useLayer(), card = useRef<HTMLDivElement>(null), dim = useRef<HTMLDivElement>(null), story = useRef<StoryHandle>(null), more = useRef<HTMLButtonElement>(null);
  const [reading, setReading] = useState(false);
  // Al abrir y al volver de la historia, Enter debe abrir la novedad (la capa enfocaría «Cerrar»)
  useLayoutEffect(() => { if (!reading) more.current?.focus(); }, [reading]);
  const leave = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return onDone();
    dim.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" });
    card.current!.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(12px) scale(0.97)" }], { duration: 220, easing: "ease-in", fill: "forwards" }).finished.then(onDone, onDone);
  };
  return (
    <dialog ref={layer} aria-labelledby={reading ? "news-title" : `news-${release.id}`} className={LAYER} onCancel={(e) => { e.preventDefault(); if (reading) story.current?.close(); else leave(); }}>
      <div ref={dim} className="news-dim absolute inset-0 bg-black/55" onClick={leave} />
      <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-y-auto p-4">
        <div ref={card} inert={reading} className={cn(newsPanel, "news-rise pointer-events-auto w-full max-w-[380px] shadow-2xl ring-1 ring-white/10")}>
          <NewsFace release={release} eager>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={leave} className="h-12 rounded-full bg-white/10 text-sm font-medium transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Cerrar</button>
              <button ref={more} type="button" onClick={() => setReading(true)} className="inline-flex h-12 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-semibold text-[#0b0b0b] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Plus className="size-4" />Ver más</button>
            </div>
          </NewsFace>
        </div>
      </div>
      {reading && <NewsStory ref={story} release={release} from={() => card.current} onBack={() => setReading(false)} />}
    </dialog>
  );
}

/** Anuncia la última actualización una vez por persona en cada equipo, sin interrumpir una reserva, un análisis ni otro aviso. */
export function NewsAnnouncer({ release, userId }: { release: Release; userId: string }) {
  const path = usePathname(), working = /\/(reservar|analizador)$/.test(path);
  const [open, setOpen] = useState(false), key = `js-news-${userId}`;
  useEffect(() => {
    try { if (working || localStorage.getItem(key) === release.id) return; } catch { return; }
    let calm = 0;
    const timer = setInterval(() => {
      const typing = document.activeElement?.matches("input, textarea, select") && (document.activeElement as HTMLInputElement).value;
      const busy = document.hidden || !!typing || !!document.querySelector(".modal__backdrop, dialog[open]");
      calm = busy ? 0 : calm + 1;
      if (calm < 4) return;
      clearInterval(timer);
      try { localStorage.setItem(key, release.id); } catch { /* sin espacio: volverá a salir */ }
      setOpen(true);
    }, 400);
    return () => clearInterval(timer);
  }, [key, release.id, working]);
  return open ? <Announcement release={release} onDone={() => setOpen(false)} /> : null;
}

function StoryLayer({ release, from, onDone }: { release: Release; from: () => HTMLElement | null; onDone: () => void }) {
  const layer = useLayer(), story = useRef<StoryHandle>(null);
  return <dialog ref={layer} aria-labelledby="news-title" className={LAYER} onCancel={(e) => { e.preventDefault(); story.current?.close(); }}><NewsStory ref={story} release={release} from={from} onBack={onDone} /></dialog>;
}
/** Página «Novedades»: todas las actualizaciones, para leerlas cuando quieras. */
export function NewsList({ releases }: { releases: Release[] }) {
  const [open, setOpen] = useState<Release | null>(null), cards = useRef(new Map<string, HTMLElement>());
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {releases.map((r) => (
        <button key={r.id} type="button" ref={(el) => { if (el) cards.current.set(r.id, el); else cards.current.delete(r.id); }} onClick={() => setOpen(r)} className={cn(newsPanel, "w-full transition-transform duration-300 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sb-primary")}>
          <NewsFace release={r} heading="h3" />
        </button>
      ))}
      {open && <StoryLayer release={open} from={() => cards.current.get(open.id) ?? null} onDone={() => setOpen(null)} />}
    </div>
  );
}
