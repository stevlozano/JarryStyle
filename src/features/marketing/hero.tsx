"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { Photo } from "@/components/ui/photo";
import { WordReveal, ease } from "@/components/motion/reveal";
import { photos } from "@/lib/photos";
import { SlideToBook } from "./slide-to-book";

export function Hero() {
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
      </div>
    </section>
  );
}
