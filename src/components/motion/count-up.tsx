"use client";

import { useEffect, useRef } from "react";
import { animate, useInView } from "motion/react";

/** Número que cuenta hasta su valor al aparecer. */
export function CountUp({ value, format = (n) => String(Math.round(n)), className }: { value: number; format?: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => (el.textContent = format(v)) });
    return () => c.stop();
  }, [inView, value, format]);
  return <span ref={ref} className={className}>{format(0)}</span>;
}
