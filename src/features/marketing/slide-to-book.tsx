"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { ChevronRight, Scissors } from "lucide-react";

/** Botón "desliza para reservar" como en la referencia (también funciona con clic o Enter). */
export function SlideToBook({ href = "/reservar", label = "Desliza para reservar" }: { href?: string; label?: string }) {
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [done, setDone] = useState(false);
  const textOpacity = useTransform(x, [0, 120], [1, 0]);

  const max = () => (track.current ? track.current.offsetWidth - 56 - 8 : 200);
  const go = () => {
    setDone(true);
    animate(x, max(), { type: "spring", stiffness: 300, damping: 30 });
    setTimeout(() => router.push(href), 250);
  };

  return (
    <div ref={track} className="relative flex h-16 w-full max-w-sm items-center rounded-full border border-white/15 bg-white/10 p-1 backdrop-blur-md">
      <motion.span style={{ opacity: textOpacity }} className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1 pl-12 text-sm font-medium text-white">
        {label}
        <span className="flex text-white/40">
          {[0, 1, 2].map((i) => (
            <motion.span key={i} animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.18 }}>
              <ChevronRight className="-ml-2 size-4" />
            </motion.span>
          ))}
        </span>
      </motion.span>
      <motion.button
        type="button"
        aria-label="Reservar ahora"
        drag={done ? false : "x"}
        dragConstraints={track}
        dragElastic={0.05}
        dragMomentum={false}
        style={{ x }}
        onDragEnd={() => (x.get() > max() * 0.6 ? go() : animate(x, 0, { type: "spring", stiffness: 500, damping: 30 }))}
        onClick={go}
        whileTap={{ scale: 0.94 }}
        className="relative z-10 grid size-14 cursor-grab place-items-center rounded-full bg-white text-black shadow-lg active:cursor-grabbing"
      >
        <Scissors className="size-5" />
      </motion.button>
    </div>
  );
}
