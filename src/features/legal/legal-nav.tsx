"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BookOpen, Cookie, FileText, Scale, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { ScrollRow } from "@/components/ui/scroll-row";

const ICONS = [ShieldCheck, FileText, Cookie, Scale, BookOpen];

/** Navegación entre documentos legales con píldora deslizante. */
export function LegalNav({ docs }: { docs: readonly { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Documentos legales">
      <ScrollRow className="-mx-4 lg:mx-0 lg:overflow-visible" innerClassName="px-4 lg:w-auto lg:px-0">
      <ul className="flex gap-2 lg:flex-col lg:gap-1">
        {docs.map((d, i) => {
          const Icon = ICONS[i];
          const on = path === d.href;
          return (
            <li key={d.href} className="shrink-0">
              <Link href={d.href} aria-current={on ? "page" : undefined}
                className={cn("relative flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-medium transition-colors", on ? "text-sb-on-primary" : "bg-sb-surface text-sb-variant shadow-[var(--sb-shadow-card)] hover:text-sb-on lg:bg-transparent lg:shadow-none")}>
                {on && <motion.span layoutId="legal-pill" className="absolute inset-0 rounded-full bg-sb-primary" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
                <Icon className="relative size-4" />
                <span className="relative whitespace-nowrap">{d.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      </ScrollRow>
    </nav>
  );
}
