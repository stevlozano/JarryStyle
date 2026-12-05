"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { Bell, CalendarDays, Check, Clock, House, LayoutGrid, Scissors, Search, Sparkles, SprayCan, Tag } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { photos } from "@/lib/photos";

/**
 * Tres pantallas de la app con el diseño actual. En escritorio se mueven con el scroll (parallax);
 * en el celular son un carrusel que se desliza con el dedo.
 */
export function PhonePreview() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y1 = useTransform(scrollYProgress, [0, 1], [80, -40]);
  const y2 = useTransform(scrollYProgress, [0, 1], [20, -20]);
  const y3 = useTransform(scrollYProgress, [0, 1], [120, -60]);

  return (
    <div ref={ref} className="w-full min-w-0">
      {/* Escritorio */}
      <div className="relative hidden justify-center gap-5 md:flex">
        <motion.div style={{ y: y1 }} className="hidden lg:block"><Welcome /></motion.div>
        <motion.div style={{ y: y2 }}><Home /></motion.div>
        <motion.div style={{ y: y3 }}><Booking /></motion.div>
      </div>
      {/* Celular: carrusel */}
      <div className="sb-scroll-x -mx-5 flex gap-4 px-5 pb-6 pt-2 md:hidden" style={{ scrollSnapType: "x mandatory" }}>
        {[<Welcome key="a" />, <Home key="b" />, <Booking key="c" />].map((s, i) => (
          <div key={i} className="shrink-0" style={{ scrollSnapAlign: "center" }}>{s}</div>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-muted md:hidden">Desliza para ver más pantallas →</p>
    </div>
  );
}

function Frame({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <div className={`relative h-[540px] w-[262px] overflow-hidden rounded-[2.8rem] border-[7px] border-neutral-900 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.55)] ${dark ? "bg-black" : "bg-[#f6f6f7]"}`}>
      <div className="absolute left-1/2 top-2 z-30 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
      {children}
    </div>
  );
}

/** Pantalla 1: bienvenida con «desliza para reservar» */
function Welcome() {
  return (
    <Frame dark>
      <Photo src={photos.heroAlt} alt="" className="absolute inset-0" shade="bottom" sizes="262px" />
      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        <p className="text-[26px] font-semibold leading-[1.05]">Descubre tu <span className="font-display font-normal italic">mejor estilo</span> hoy</p>
        <p className="mt-2 text-[10px] text-white/60">Reserva en segundos y llega sin esperas.</p>
        <div className="mt-4 flex h-12 items-center rounded-full bg-white/10 p-1 backdrop-blur">
          <span className="grid size-10 place-items-center rounded-full bg-white text-black"><Scissors className="size-4" /></span>
          <span className="flex-1 text-center text-[11px]">Desliza para reservar ›››</span>
        </div>
      </div>
    </Frame>
  );
}

/** Pantalla 2: inicio del cliente */
function Home() {
  const cats = [
    { n: "Todos", c: 8, I: LayoutGrid, on: true },
    { n: "Cortes", c: 4, I: Scissors },
    { n: "Barba", c: 2, I: SprayCan },
    { n: "Spa", c: 2, I: Sparkles },
  ];
  return (
    <Frame>
      <div className="space-y-3 p-3.5 pt-10 text-black">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-black text-[10px] font-semibold text-white">C</span>
          <div className="flex-1"><p className="text-[9px] text-neutral-500">Buenos días</p><p className="text-xs font-semibold">Carlos</p></div>
          <span className="relative grid size-8 place-items-center rounded-full bg-white shadow-sm"><Bell className="size-3.5" /><span className="absolute -right-0.5 -top-0.5 grid size-3.5 place-items-center rounded-full bg-black text-[7px] font-bold text-white">2</span></span>
        </div>
        <div className="flex h-8 items-center gap-2 rounded-full bg-white px-3 text-[10px] text-neutral-400 shadow-sm"><Search className="size-3" /> Buscar corte, barba, spa…</div>
        <div className="relative h-[104px] overflow-hidden rounded-[18px] bg-black text-white">
          <Photo src={photos.fade} alt="" className="absolute inset-y-0 right-0 w-3/5" sizes="160px" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/85 to-transparent" />
          <div className="relative p-3">
            <p className="w-2/3 text-[13px] font-semibold leading-tight">20% en tu próximo corte</p>
            <span className="mt-2.5 inline-block rounded-full bg-white px-3 py-1 text-[9px] font-semibold text-black">Reservar ahora</span>
          </div>
          <span className="absolute right-2 top-2 rounded-full bg-white/20 px-1.5 py-0.5 text-[8px] backdrop-blur">−20%</span>
        </div>
        <div className="-mx-3.5 flex gap-1.5 overflow-hidden px-3.5">
          {cats.map(({ n, c, I, on }) => (
            <span key={n} className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-1.5 text-[9px] font-medium ${on ? "sb-gloss" : "bg-white text-neutral-600 shadow-sm"}`}>
              <I className="size-2.5" /> {n} <span className={`rounded-full px-1 text-[7px] ${on ? "bg-white/20" : "bg-neutral-100"}`}>{c}</span>
            </span>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[{ p: photos.clipper, n: "Mid Fade", pr: "S/ 24", d: "−S/ 6" }, { p: photos.beard, n: "Barba completa", pr: "S/ 18" }].map((s) => (
            <div key={s.n} className="rounded-[16px] bg-white p-1.5 shadow-[0_6px_18px_-12px_rgb(0_0_0/0.4)]">
              <div className="relative">
                <Photo src={s.p} alt="" className="h-[72px] rounded-box" sizes="115px" />
                {s.d && <span className="absolute left-1 top-1 rounded-full bg-white px-1 text-[7px] font-semibold">{s.d}</span>}
              </div>
              <p className="mt-1.5 truncate px-0.5 text-[10px] font-semibold">{s.n}</p>
              <p className="flex items-center gap-0.5 px-0.5 text-[8px] text-neutral-500"><Clock className="size-2" /> 30 min</p>
              <div className="flex items-center justify-between px-0.5 pb-0.5 pt-1"><span className="text-[10px] font-semibold">{s.pr}</span><span className="sb-gloss grid size-5 place-items-center rounded-full text-[11px] leading-none">+</span></div>
            </div>
          ))}
        </div>
      </div>
      {/* Barra inferior: íconos sueltos con píldora activa y botón Opciones */}
      <div className="absolute inset-x-3 bottom-3 flex items-end justify-between">
        <div className="flex items-center gap-1">
          <span className="sb-gloss grid h-8 w-11 place-items-center rounded-full"><House className="size-3.5" /></span>
          {[CalendarDays, Scissors, Tag].map((I, i) => <span key={i} className="grid h-8 w-8 place-items-center text-neutral-700"><I className="size-3.5" /></span>)}
        </div>
        <span className="grid size-9 place-items-center rounded-full border border-neutral-200 bg-white shadow-md"><LayoutGrid className="size-3.5" /></span>
      </div>
    </Frame>
  );
}

/** Pantalla 3: hoja de reserva */
function Booking() {
  const days = [["Ma", 24, 2], ["Mi", 25, 1], ["Ju", 26, 0], ["Vi", 27, 3], ["Sá", 28, 1]] as const;
  return (
    <Frame>
      <Photo src={photos.razor} alt="" className="h-36" sizes="262px" />
      <div className="relative -mt-6 space-y-2.5 rounded-t-[22px] bg-white p-3.5 text-black">
        <div className="flex items-start justify-between">
          <div><p className="text-[13px] font-semibold">Perfilado de barba</p><p className="text-[9px] text-neutral-500">20 min · S/ 12.00</p></div>
        </div>
        <div className="grid grid-cols-2 rounded-full bg-neutral-100 p-0.5 text-[9px] font-medium">
          <span className="sb-gloss rounded-full py-1.5 text-center">Reservar</span><span className="py-1.5 text-center text-neutral-500">Detalle</span>
        </div>
        <p className="text-[10px] font-semibold">Noviembre 2026</p>
        <div className="flex gap-1">
          {days.map(([w, d, o], i) => (
            <span key={d} className={`flex h-11 w-[38px] flex-col items-center justify-center gap-0.5 rounded-box text-[9px] ${i === 1 ? "sb-gloss ring-2 ring-black ring-offset-1" : "ring-1 ring-neutral-200"}`}>
              <span className={i === 1 ? "text-white/70" : "text-neutral-400"}>{w}</span>
              <span className="font-semibold">{d}</span>
              <span className="flex gap-px">{[0, 1, 2].map((k) => <span key={k} className={`size-[3px] rounded-full ${k < o ? (i === 1 ? "bg-white" : "bg-black") : i === 1 ? "bg-white/25" : "bg-black/15"}`} />)}</span>
            </span>
          ))}
        </div>
        <div className="flex items-baseline justify-between"><p className="text-[10px] font-semibold">Hora</p><p className="text-[8px] text-neutral-400">6 libres · 2 ocupadas</p></div>
        <div className="flex gap-1 text-[9px]">
          {["10:30", "11:30", "12:00"].map((t, i) => (
            <span key={t} className={`rounded-full px-2.5 py-1.5 ${i === 1 ? "sb-gloss" : i === 0 ? "text-neutral-300 line-through" : "ring-1 ring-neutral-200"}`}>{t}</span>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-box bg-neutral-100 px-2.5 py-2 text-[9px]"><CalendarDays className="size-3" /><span className="flex-1">Miércoles, 25 de noviembre</span><span className="font-medium">11:30 – 11:50</span></div>
        <div className="sb-gloss flex items-center justify-center gap-1.5 rounded-full py-2.5 text-[10px] font-semibold"><Check className="size-3" /> Reservar ahora · S/ 12.00</div>
      </div>
    </Frame>
  );
}
