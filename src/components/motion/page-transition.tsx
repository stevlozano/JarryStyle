"use client";

import { motion } from "motion/react";

/** Cambio de pantalla: fundido corto; los bloques de la página suben en cascada (.sb-page). */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="sb-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}
