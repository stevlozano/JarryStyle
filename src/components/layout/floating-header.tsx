"use client";

import { useState } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { Logo } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/link-button";
import { cn } from "@/lib/cn";

const SPRING = { type: "spring", stiffness: 260, damping: 30, mass: 0.8 } as const;

/**
 * Header público: arriba es una barra normal a todo el ancho; al bajar se vuelve una píldora flotante
 * (radio 50px, vidrio y sombra) y al volver arriba regresa a su posición original.
 */
export function FloatingHeader({ dark, loggedIn }: { dark?: boolean; loggedIn: boolean }) {
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 });
  const [floating, setFloating] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > 24;
    if (next !== floating) setFloating(next);
  });

  // Sobre la foto oscura y al flotar usa vidrio negro; en páginas claras, vidrio blanco
  const onDark = dark || false;

  return (
    <>
      {/* Progreso de lectura de la página */}
      <motion.div aria-hidden style={{ scaleX: progress }} className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-white mix-blend-difference" />
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center">
        <motion.div
          initial={false}
          animate={floating
            ? { maxWidth: 880, marginTop: 12, borderRadius: 50, paddingLeft: 10, paddingRight: 10, paddingTop: 8, paddingBottom: 8 }
            : { maxWidth: 1152, marginTop: 0, borderRadius: 0, paddingLeft: 24, paddingRight: 24, paddingTop: 16, paddingBottom: 16 }}
          transition={SPRING}
          className={cn(
            "pointer-events-auto flex w-full items-center justify-between transition-[background-color,box-shadow,border-color,backdrop-filter,color] duration-500",
            "mx-3 border",
            floating
              ? onDark
                ? "border-white/10 bg-black/70 text-white shadow-[0_18px_50px_-18px_rgb(0_0_0/0.8)] backdrop-blur-xl"
                : "border-black/5 bg-white/75 text-black shadow-[0_18px_50px_-20px_rgb(0_0_0/0.35)] backdrop-blur-xl"
              : onDark
                ? "border-transparent bg-transparent text-white"
                : "border-transparent bg-transparent text-foreground",
          )}
        >
          <Logo inverted={onDark} className={floating ? "pl-1" : undefined} />
          <nav className="flex items-center gap-2">
            {loggedIn ? (
              <LinkButton href="/cliente" size="sm" variant={onDark ? "secondary" : "primary"} className={onDark ? "bg-white text-black hover:bg-white/90" : undefined}>Mi panel</LinkButton>
            ) : (
              <>
                <LinkButton href="/ingresar" size="sm" variant="ghost" className={onDark ? "text-white hover:bg-white/10" : undefined}>Ingresar</LinkButton>
                <LinkButton href="/reservar" size="sm" variant={onDark ? "secondary" : "primary"} className={onDark ? "bg-white text-black hover:bg-white/90" : undefined}>Reservar</LinkButton>
              </>
            )}
          </nav>
        </motion.div>
      </header>
      {/* En páginas claras reserva el espacio de la barra (sobre la foto del inicio no hace falta) */}
      {!dark && <div aria-hidden className="h-[72px]" />}
    </>
  );
}
