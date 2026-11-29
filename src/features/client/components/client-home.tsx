"use client";

import { MoreLink } from "@/components/ui/more-link";
import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { CalendarDays, ChevronRight, Clock, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Avatar } from "@heroui/react";
import { formatPEN } from "@/lib/money";
import { ease } from "@/components/motion/reveal";
import { CategoryTabs } from "@/components/ui/category-tabs";

type Svc = { id: string; name: string; durationMin: number; priceCents: number; discountCents: number; rootId: string | null; image: string };
type Props = {
  name: string;
  greeting: string;
  unread: number;
  promo: { title: string; description: string | null; badge: string; image: string } | null;
  next: { service: string; when: string } | null;
  roots: { id: string; name: string }[];
  services: Svc[];
};


export function ClientHome({ name, greeting, promo, next, roots, services }: Props) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const shown = useMemo(
    () => services.filter((s) => (cat === "all" || s.rootId === cat) && s.name.toLowerCase().includes(q.trim().toLowerCase())),
    [services, cat, q],
  );

  return (
    <LayoutGroup>
      <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07 } } }} className="flex flex-col gap-6">
        {/* Saludo */}
        <motion.div variants={item} className="flex items-center gap-3">
          <Avatar className="size-12">
            <Avatar.Fallback className="bg-foreground text-lg text-background">{name[0]}</Avatar.Fallback>
          </Avatar>
          <div className="flex-1">
            <p className="text-xs text-muted">{greeting}</p>
            <p className="text-lg font-semibold leading-tight">{name}</p>
          </div>
        </motion.div>

        {/* Buscador */}
        <motion.div variants={item} className="flex gap-2">
          <label className="sbf-search flex-1">
            <Search className="size-4 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar corte, barba, spa…" className="w-full bg-transparent text-sm outline-none placeholder:text-muted" />
            {q && <button onClick={() => setQ("")} aria-label="Limpiar búsqueda"><X className="size-4 text-muted" /></button>}
          </label>
          <Link href="/cliente/servicios" aria-label="Ver todas las carpetas" className="grid size-12 place-items-center rounded-full bg-foreground text-background">
            <SlidersHorizontal className="size-4" />
          </Link>
        </motion.div>

        {/* Banner promo con foto */}
        {promo && (
          <motion.div variants={item}>
            <Link href="/cliente/promociones" className="group relative flex h-44 overflow-hidden rounded-[2rem] bg-black text-white sm:h-52">
              <div className="absolute inset-y-0 right-0 w-3/5">
                <Image src={promo.image} alt="" fill sizes="60vw" className="object-cover grayscale transition-transform duration-700 group-hover:scale-105" />
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-black via-black/85 to-transparent" />
              <div className="relative flex w-2/3 flex-col justify-center p-6">
                <p className="text-2xl font-semibold leading-tight sm:text-3xl">{promo.title}</p>
                <span className="mt-4 inline-flex w-fit items-center rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition-transform group-hover:translate-x-1">Reservar ahora</span>
              </div>
              <span className="absolute right-4 top-4 rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur">{promo.badge}</span>
            </Link>
          </motion.div>
        )}

        {/* Próxima cita */}
        {next && (
          <motion.div variants={item}>
            <Link href="/cliente/reservas" className="flex items-center gap-4 sb-card p-3 pr-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-foreground text-background"><CalendarDays className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">Tu próxima cita</p>
                <p className="truncate font-semibold">{next.service}</p>
                <p className="truncate text-xs text-muted first-letter:uppercase">{next.when}</p>
              </div>
              <ChevronRight className="size-5 text-muted" />
            </Link>
          </motion.div>
        )}

        {/* Categorías */}
        <motion.section variants={item}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Categorías</h2>
            <MoreLink href="/cliente/servicios">Ver todo</MoreLink>
          </div>
          <CategoryTabs layoutId="home-cat" value={cat} onChange={setCat}
            tabs={[{ id: "all", name: "Todos", count: services.length }, ...roots.map((r) => ({ id: r.id, name: r.name, count: services.filter((s) => s.rootId === r.id).length }))]} />
        </motion.section>

        {/* Servicios */}
        <motion.div variants={item} layout className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {shown.map((s) => (
              <motion.div key={s.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.3, ease }}
                className="group sb-card flex flex-col p-2">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[1.2rem] bg-black">
                  <Image src={s.image} alt="" fill sizes="(max-width: 1024px) 50vw, 300px" className="object-cover grayscale transition-transform duration-500 group-hover:scale-105" />
                  {s.discountCents > 0 && <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-black">−{formatPEN(s.discountCents)}</span>}
                </div>
                <p className="mt-2.5 truncate px-1.5 text-sm font-semibold">{s.name}</p>
                <p className="flex items-center gap-1 px-1.5 text-xs text-muted"><Clock className="size-3" /> {s.durationMin} min</p>
                <div className="mt-2 flex items-center justify-between px-1.5 pb-1">
                  <span className="font-semibold tabular-nums">{formatPEN(s.priceCents - s.discountCents)}</span>
                  <Link href={`/cliente/reservar?s=${s.id}`} aria-label={`Reservar ${s.name}`} className="grid size-9 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-110 active:scale-95">
                    <Plus className="size-4" />
                  </Link>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
        {shown.length === 0 && <p className="py-6 text-center text-sm text-muted">Nada coincide con “{q}”.</p>}
      </motion.div>
    </LayoutGroup>
  );
}

const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } };
