"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { MapPin, Scissors } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { WordReveal, ease } from "@/components/motion/reveal";
import { photos } from "@/lib/photos";
import { SlideToBook } from "./slide-to-book";

export type HeroInfo = { openNow: boolean; statusLabel: string; address: string | null; fromPrice: string | null; mapsUrl: string | null };

export function Hero({ info }: { info: HeroInfo }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.15]);
  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);

  return (
    <section ref={ref} className="relative h-[100svh] min-h-[640px] overflow-hidden bg-black text-white">
      <motion.div style={{ scale, y }} className="absolute inset-0" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, ease }}>
        <Photo src={photos.hero} alt="Barbero arreglando la barba de un cliente" priority sizes="100vw" className="h-full w-full" />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/10" />

      <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-end px-5 pb-12 sm:px-6 sm:pb-20">
        <h1 className="max-w-3xl text-[clamp(2.9rem,8.5vw,6.5rem)] font-semibold leading-[0.95] tracking-tight">
          <WordReveal text="Descubre tu" delay={0.2} />
          <br />
          <WordReveal text="mejor estilo hoy" delay={0.4} className="font-display font-normal italic" />
        </h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease, delay: 0.9 }}
          className="mt-5 max-w-md text-white/65"
        >
          Descubre la barbería que combina estilo, precisión y confianza. Reserva tu hora en segundos y llega sin esperas.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease, delay: 1.1 }} className="mt-8">
          <SlideToBook />
        </motion.div>
        {/* Datos reales de la barbería: si está abierta ahora, dónde queda y desde cuánto cuesta */}
        <motion.ul
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease, delay: 1.3 }}
          className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-white/75"
        >
          <li className="flex items-center gap-2">
            <span className="relative flex size-2">
              {info.openNow && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" />}
              <span className={info.openNow ? "relative size-2 rounded-full bg-emerald-400" : "relative size-2 rounded-full bg-white/40"} />
            </span>
            <span className={info.openNow ? "font-medium text-white" : undefined}>{info.statusLabel}</span>
          </li>
          {info.address && (
            <li>
              {info.mapsUrl
                ? <a href={info.mapsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline-offset-4 hover:text-white hover:underline"><MapPin className="size-4" /> {info.address}</a>
                : <span className="flex items-center gap-2"><MapPin className="size-4" /> {info.address}</span>}
            </li>
          )}
          {info.fromPrice && <li className="flex items-center gap-2"><Scissors className="size-4" /> Servicios desde <span className="font-semibold tabular-nums text-white">{info.fromPrice}</span></li>}
        </motion.ul>
      </div>
    </section>
  );
}
