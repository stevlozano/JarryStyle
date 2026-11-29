"use client";

import { motion } from "motion/react";

export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden bg-background py-5" aria-hidden>
      <motion.div className="flex w-max gap-10" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 30, ease: "linear", repeat: Infinity }}>
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-10 whitespace-nowrap font-display text-3xl italic text-foreground/80">
            {t} <span className="size-2 rounded-full bg-foreground" />
          </span>
        ))}
      </motion.div>
    </div>
  );
}
