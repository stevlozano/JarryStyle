"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";

const HANDLE = 120;
const PAD = 8;
const SPRING = { type: "spring", stiffness: 380, damping: 32, mass: 0.8 } as const;

/** Barra «arrastra para ingresar» (réplica de System-Trackin): el botón se desliza con resorte y deja estela. */
export function SlideToSubmit({ label, loading = false, onComplete }: { label: string; loading?: boolean; onComplete: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [max, setMax] = useState(0);
  const x = useMotionValue(0);
  const [done, setDone] = useState(false);
  const fill = useTransform(x, (v) => v + HANDLE);
  const hint = useTransform(x, [0, Math.max(max, 1) * 0.45], [1, 0]);
  const fillOpacity = useTransform(x, [0, Math.max(max, 1)], [0.04, 0.22]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMax(el.clientWidth - HANDLE - PAD * 2));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Al terminar de cargar (error o 2FA) el botón vuelve al inicio
  useEffect(() => {
    if (!loading && done) {
      const t = setTimeout(() => { setDone(false); animate(x, 0, SPRING); }, 300);
      return () => clearTimeout(t);
    }
  }, [loading, done, x]);

  const complete = () => {
    setDone(true);
    animate(x, max, SPRING);
    onComplete();
  };

  return (
    <div ref={track} className="relative h-[72px] select-none overflow-hidden rounded-[50px] bg-white/[0.07]" style={{ padding: PAD }}>
      <motion.div aria-hidden className="absolute rounded-[50px] bg-white" style={{ left: PAD, top: PAD, bottom: PAD, width: fill, opacity: fillOpacity }} />
      <motion.span aria-hidden style={{ opacity: hint }} className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1 pl-28 text-lg text-white/60">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} animate={{ opacity: [0.2, 1, 0.2], x: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}>›</motion.span>
        ))}
      </motion.span>
      <motion.button
        type="button"
        aria-label={label}
        drag={loading ? false : "x"}
        dragConstraints={{ left: 0, right: max }}
        dragElastic={0.04}
        dragMomentum={false}
        onDragEnd={() => (x.get() > max * 0.8 ? complete() : animate(x, 0, SPRING))}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), complete())}
        onClick={() => x.get() < 4 && complete()}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        style={{ x, width: HANDLE, touchAction: "none" }}
        className="relative grid h-14 cursor-grab place-items-center rounded-[50px] bg-white text-sm font-semibold text-black shadow-[0_4px_18px_rgb(255_255_255/0.25)] active:cursor-grabbing"
      >
        {loading ? (
          <motion.span className="size-5 rounded-full border-2 border-black/20 border-t-black" animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} />
        ) : (
          label
        )}
      </motion.button>
    </div>
  );
}
