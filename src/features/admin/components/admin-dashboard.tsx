"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { LayoutGroup, motion } from "motion/react";
import { Banknote, CalendarCheck, CalendarDays, Smartphone, TrendingUp, Users, Wallet } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { ease } from "@/components/motion/reveal";
import { Card, CardHead, StatGrid } from "@/components/ui/sb";
import { PageHeader } from "@/components/ui/page-header";
import { formatPEN } from "@/lib/money";
import { cn } from "@/lib/cn";
import { MoreLink } from "@/components/ui/more-link";
import { AgendaList, type AgendaItem } from "./agenda-list";

type Money = { yape: number; cash: number; total: number };
type Props = {
  name: string;
  dateLabel: string;
  income: { today: Money; month: Money };
  week: { label: string; total: number; isToday: boolean }[];
  bookingsToday: number;
  clients: number;
  newClients: number;
  top: { name: string; n: number; image: string }[];
  agenda: AgendaItem[];
};

const pen = (n: number) => formatPEN(Math.round(n));
const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;

export function AdminDashboard(p: Props) {
  const [range, setRange] = useState<"today" | "month">("today");
  const m = p.income[range];
  const max = Math.max(1, ...p.week.map((w) => w.total));
  const yapePct = m.total ? Math.round((m.yape / m.total) * 100) : 0;

  return (
    <LayoutGroup>
      <PageHeader
        title={`Hola, ${p.name}`}
        description={<span className="first-letter:uppercase">{p.dateLabel} · lo más importante de tu barbería de un vistazo.</span>}
        action={
          <>
            <Link href="/adminbarber/ingresos" className="sbf-chip"><Wallet className="size-3.5" /> Ingresos</Link>
            <Link href="/adminbarber/reservas" className="sbf-chip active"><CalendarDays className="size-3.5" /> Agenda</Link>
          </>
        }
      />

      <StatGrid
        className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
        items={[
          { label: "Ingresos hoy", value: <CountUp value={p.income.today.total} format={pen} />, icon: Wallet },
          { label: "Yape hoy", value: <CountUp value={p.income.today.yape} format={pen} />, icon: Smartphone },
          { label: "Efectivo hoy", value: <CountUp value={p.income.today.cash} format={pen} />, icon: Banknote },
          { label: "Reservas hoy", value: <CountUp value={p.bookingsToday} />, icon: CalendarCheck },
          { label: "Clientes", value: <CountUp value={p.clients} />, icon: Users, hint: `+${p.newClients} este mes` },
          { label: "Ingresos del mes", value: <CountUp value={p.income.month.total} format={pen} />, icon: TrendingUp },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        {/* Entrada de dinero: Yape vs físico */}
        <Card className="sb-anim-item-in overflow-hidden">
          <CardHead title="Entrada de dinero">
            <div className="flex gap-1.5" role="tablist">
              {([["today", "Hoy"], ["month", "Mes"]] as const).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={range === id} onClick={() => setRange(id)} className={cn("sbf-chip relative overflow-hidden", range === id && "border-transparent")}>
                  {range === id && <motion.span layoutId="range-pill" className="absolute inset-0 rounded-full bg-sb-primary" transition={SPRING} />}
                  <span className={cn("relative", range === id && "text-sb-on-primary")}>{label}</span>
                </button>
              ))}
            </div>
          </CardHead>
          <div className="p-5">
            <CountUp key={range} value={m.total} format={pen} className="block text-4xl font-semibold tracking-tight tabular-nums" />
            <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-sb-container">
              <motion.span className="h-full bg-sb-primary" initial={{ width: 0 }} animate={{ width: `${yapePct}%` }} transition={{ duration: 0.8, ease }} />
              <motion.span className="h-full bg-sb-primary/30" initial={{ width: 0 }} animate={{ width: `${m.total ? 100 - yapePct : 0}%` }} transition={{ duration: 0.8, ease, delay: 0.1 }} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-box bg-sb-low p-3">
                <p className="flex items-center gap-1.5 text-[11px] text-sb-variant"><span className="size-2 rounded-full bg-sb-primary" /> Yape · {yapePct}%</p>
                <p className="mt-1 font-semibold tabular-nums">{pen(m.yape)}</p>
              </div>
              <div className="rounded-box bg-sb-low p-3">
                <p className="flex items-center gap-1.5 text-[11px] text-sb-variant"><span className="size-2 rounded-full bg-sb-primary/30" /> Físico · {m.total ? 100 - yapePct : 0}%</p>
                <p className="mt-1 font-semibold tabular-nums">{pen(m.cash)}</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Últimos 7 días */}
        <Card className="sb-anim-item-in flex flex-col overflow-hidden [animation-delay:60ms]">
          <CardHead title="Últimos 7 días"><span className="text-[11px] text-sb-variant">Mes: {pen(p.income.month.total)}</span></CardHead>
          <div className="flex min-h-44 flex-1 items-end gap-2 p-5" role="img" aria-label="Ingresos de los últimos 7 días">
            {p.week.map((w, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <motion.div className={cn("w-full rounded-lg", w.isToday ? "bg-sb-primary" : "bg-sb-primary/12")} initial={{ height: 0 }}
                    animate={{ height: `${Math.max(4, (w.total / max) * 100)}%` }} transition={{ duration: 0.8, ease, delay: 0.15 + i * 0.05 }} title={pen(w.total)} />
                </div>
                <span className={cn("text-[10px] uppercase tracking-wider", w.isToday ? "font-semibold" : "text-sb-variant/60")}>{w.label}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="sb-anim-item-in overflow-hidden [animation-delay:120ms]">
          <CardHead title="Agenda de hoy"><MoreLink href="/adminbarber/reservas">Ver todo</MoreLink></CardHead>
          <div className="px-5 pb-3 pt-3">
            {p.agenda.length === 0 ? <p className="py-8 text-center text-sm text-sb-variant/70">No hay citas hoy.</p> : <AgendaList items={p.agenda} />}
          </div>
        </Card>
        <Card className="sb-anim-item-in overflow-hidden [animation-delay:180ms]">
          <CardHead title="Más pedidos del mes" />
          <ul className="flex flex-col gap-2 p-4">
            {p.top.length === 0 && <li className="py-6 text-center text-sm text-sb-variant/70">Sin datos aún.</li>}
            {p.top.map((t, i) => (
              <motion.li key={t.name} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.06 }} className="flex items-center gap-3 rounded-box p-1.5 hover:bg-sb-low">
                <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-black">
                  <Image src={t.image} alt="" fill sizes="44px" className="object-cover grayscale" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{t.name}</span>
                <span className="rounded-full bg-sb-container px-2 py-0.5 text-[11px] font-semibold tabular-nums">{t.n}</span>
              </motion.li>
            ))}
          </ul>
        </Card>
      </div>
    </LayoutGroup>
  );
}
