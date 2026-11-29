"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { track } from "@/components/telemetry/tracker";
import { ease } from "@/components/motion/reveal";
import { cn } from "@/lib/cn";

/**
 * Video de lanzamiento con reproductor propio. Registra el enganche para la consola /dev:
 * inicio, cada 5 % alcanzado, saltos hacia atrás (lo que la gente repite), final y clic en «Reservar».
 */
export function LaunchVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const seen = useRef(new Set<number>());
  const started = useRef(false);
  const last = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pct, setPct] = useState(0);

  const send = (action: string, extra: Record<string, number> = {}) => track("video", "/", { action, ...extra });

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play(); else v.pause();
  };

  return (
    <section className="bg-black py-20 text-white sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-white/50">Míralo en 20 segundos</p>
            <h2 className="mt-3 text-4xl font-semibold leading-none tracking-tight sm:text-6xl">
              Así se reserva en <span className="font-display font-normal italic">Jarry Style</span>
            </h2>
          </div>
          <Link href="/reservar" onClick={() => send("cta")} className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition-transform hover:scale-[1.03] active:scale-95">
            Reservar mi cita
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.9, ease }}
          className="group relative overflow-hidden rounded-[2rem] bg-neutral-900 shadow-[0_40px_120px_-40px_rgb(255_255_255/0.15)] ring-1 ring-white/10"
        >
          <video
            ref={ref}
            src="/video/jarry-style.mp4"
            poster="/video/jarry-style.jpg"
            playsInline
            preload="metadata"
            muted={muted}
            className="block aspect-video w-full cursor-pointer"
            onClick={toggle}
            onPlay={() => {
              setPlaying(true);
              if (!started.current) { started.current = true; send("play", { duration: Math.round(ref.current?.duration ?? 0) }); }
            }}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (!v.duration) return;
              const p = (v.currentTime / v.duration) * 100;
              setPct(p);
              if (v.seeking) return; // un salto no cuenta como visto
              const bucket = Math.floor(p / 5) * 5;
              for (let b = 5; b <= bucket; b += 5) if (!seen.current.has(b)) { seen.current.add(b); send("progress", { pct: b }); }
              last.current = v.currentTime;
            }}
            onSeeked={(e) => { last.current = e.currentTarget.currentTime; }}
            onSeeking={(e) => {
              const to = e.currentTarget.currentTime;
              if (Math.abs(to - last.current) > 0.8) send("seek", { from: Math.round(last.current * 10) / 10, to: Math.round(to * 10) / 10 });
            }}
            onEnded={() => { setPlaying(false); send("ended"); seen.current.clear(); }}
          />

          {/* Botón grande de reproducir */}
          {!playing && (
            <button type="button" onClick={toggle} aria-label="Reproducir video"
              className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-black shadow-2xl transition-transform hover:scale-110 active:scale-95 sm:size-24">
              <Play className="ml-1 size-8 fill-current" />
            </button>
          )}

          {/* Controles */}
          <div className={cn("absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-10 transition-opacity duration-300 sm:px-6", playing ? "opacity-0 group-hover:opacity-100" : "opacity-100")}>
            <button type="button" onClick={toggle} aria-label={playing ? "Pausar" : "Reproducir"} className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
              {playing ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
            </button>
            <div
              role="slider" aria-label="Progreso del video" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} tabIndex={0}
              className="relative h-1.5 flex-1 cursor-pointer rounded-full bg-white/20"
              onClick={(e) => {
                const v = ref.current; if (!v?.duration) return;
                const r = e.currentTarget.getBoundingClientRect();
                v.currentTime = ((e.clientX - r.left) / r.width) * v.duration;
              }}
            >
              <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${pct}%` }} />
            </div>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Activar sonido" : "Silenciar"} className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
