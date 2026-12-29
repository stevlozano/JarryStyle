"use client";

import { useEffect, useRef, useState, useLayoutEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Bell, ChevronLeft, LayoutGrid, LogOut, Moon, Sun } from "lucide-react";
import { adminLogout, devLogout, logout } from "@/features/auth/actions";
import { cn } from "@/lib/cn";
import { useDarkMode, useLocalFlag } from "@/lib/use-local-flag";
import { navIcons, type NavItem, type NavSection } from "./nav-icons";

type Props = {
  portal: "client" | "admin" | "dev";
  sections: NavSection[];
  account: NavItem[];
  root: string;
  bellHref: string;
  bellCount?: number;
  user: { name: string; subtitle: string };
  children: React.ReactNode;
};

/** Al salir se borran las pantallas guardadas para el modo sin internet (nadie más las ve en este equipo). */
const forgetOfflinePages = () => { try { navigator.serviceWorker?.controller?.postMessage({ type: "logout" }); } catch { /* sin SW */ } };

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

/** Réplica del AppShell de System-Trackin, en blanco y negro. */
export function AppShell({ portal, sections, account, root, bellHref, bellCount = 0, user, children }: Props) {
  const path = usePathname();
  const [open, setOpen] = useLocalFlag(`js-sidebar-${portal}`, true);
  const [dark, toggleDark] = useDarkMode();
  const all = [...sections.flatMap((s) => s.items), ...account];
  // Opción activa: la de ruta más larga que coincide
  const active = all
    .filter((i) => (i.href === root ? path === root : path === i.href || path.startsWith(i.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const signOut = portal === "admin" ? adminLogout : portal === "dev" ? devLogout : logout;

  return (
    <div className="sb-app relative flex h-dvh overflow-hidden">
      {/* ── Menú lateral ── */}
      <aside className={cn("z-10 hidden h-dvh shrink-0 flex-col overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex", open ? "w-[244px]" : "w-[68px]")}>
        <div className={cn("flex h-14 shrink-0 items-center", open ? "gap-2.5 px-4" : "justify-center")}>
          <Link href={root} className="grid size-8 shrink-0 place-items-center rounded-lg bg-sb-primary text-sm font-bold text-sb-on-primary">J</Link>
          {open && (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[13px] font-semibold tracking-tight">Jarry Style</span>
              <span className="truncate text-[10px] font-medium text-sb-variant">{portal === "admin" ? "Panel del barbero" : portal === "dev" ? "Consola · plataforma" : "Mi cuenta"}</span>
            </span>
          )}
        </div>

        <nav className={cn("scroll-hidden flex flex-1 flex-col overflow-y-auto overflow-x-hidden px-2 py-3", open ? "gap-4" : "gap-2")}>
          {sections.map((s) => (
            <div key={s.title} className="flex flex-col gap-px">
              {open && <Heading>{s.title}</Heading>}
              {s.items.map((i) => <NavLink key={i.href} item={i} active={i === active} open={open} />)}
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-3 px-2 py-2">
          <div className="flex flex-col gap-px">
            {open && <Heading>Herramientas</Heading>}
            <ToolButton open={open} label={dark ? "Tema claro" : "Tema oscuro"} onClick={toggleDark}>
              <span className="relative size-4 shrink-0">
                <Sun className={cn("absolute inset-0 size-4 transition-all duration-200", dark ? "rotate-90 scale-0 opacity-0" : "opacity-100")} />
                <Moon className={cn("absolute inset-0 size-4 transition-all duration-200", dark ? "opacity-100" : "-rotate-90 scale-0 opacity-0")} />
              </span>
            </ToolButton>
            <ToolButton open={open} label="Colapsar" onClick={() => setOpen(!open)} muted>
              <ChevronLeft className={cn("size-4 shrink-0 transition-transform duration-200", !open && "rotate-180")} />
            </ToolButton>
          </div>
          <div className="flex flex-col gap-px pt-1">
            {open && <Heading>Cuenta</Heading>}
            {account.map((i) => <NavLink key={i.href} item={i} active={i === active} open={open} />)}
            <form action={signOut} onSubmit={forgetOfflinePages}>
              <ToolButton open={open} label="Salir" type="submit">
                <LogOut className="size-4 shrink-0" />
              </ToolButton>
            </form>
          </div>
        </div>
      </aside>

      {/* ── Contenido ── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-4 sm:px-6">
          <h1 className="truncate text-sm font-medium text-sb-variant">
            <span className="md:hidden">Jarry Style · </span>{active?.label ?? ""}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <Link href={bellHref} aria-label={bellCount ? `Avisos, ${bellCount} sin leer` : "Avisos"} className="sb-glass relative grid size-9 place-items-center rounded-full">
              <Bell className="size-4" />
              {bellCount > 0 && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRING} className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-sb-primary text-[9px] font-bold text-sb-on-primary">
                  {bellCount > 9 ? "9+" : bellCount}
                </motion.span>
              )}
            </Link>
            <Link href={account[0]?.href ?? root} aria-label={`Mi cuenta: ${user.name}`} className="sb-glass flex items-center gap-2 rounded-full px-3 py-1.5">
              <span className="grid size-6 place-items-center rounded-full bg-sb-high text-[9px] font-semibold">{initials(user.name)}</span>
              <span className="hidden text-[11px] text-sb-variant sm:block">{user.name}</span>
              <span className="hidden text-[10px] font-medium uppercase text-sb-variant sm:inline">{user.subtitle}</span>
            </Link>
          </div>
        </header>

        <main className="scroll-hidden relative flex-1 overflow-auto px-4 pb-32 sm:px-6 md:pb-8">
          <div className="mx-auto w-full max-w-6xl pt-2">{children}</div>
        </main>

        <MobileNav items={all} activeHref={active?.href} dark={dark} onToggleTheme={toggleDark} signOut={signOut} />
      </div>
    </div>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => (
  <h3 className="mb-1 px-3 text-[11px] font-medium text-sb-variant opacity-60">{children}</h3>
);

function NavLink({ item, active, open }: { item: NavItem; active: boolean; open: boolean }) {
  const Icon = navIcons[item.icon];
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={open ? undefined : item.label}
      className={cn(
        "group relative flex items-center gap-2.5 transition-colors duration-300 ease-out",
        open ? "h-[34px] rounded-full px-3" : "mx-auto size-9 justify-center rounded-[14px]",
        active ? "text-sb-on" : "text-sb-variant hover:bg-sb-on/[0.04] hover:text-sb-on",
      )}
    >
      {/* Opción activa: píldora suave que se desliza de una opción a otra */}
      {active && <motion.span layoutId="nav-pill" className={cn("absolute inset-0 bg-sb-surface shadow-[var(--sb-shadow-card)]", open ? "rounded-full" : "rounded-[14px]")} transition={SPRING} />}
      <motion.span className="relative z-10" whileTap={{ scale: 0.9 }} animate={{ scale: active ? 1.06 : 1, opacity: active ? 1 : 0.75 }} transition={{ duration: 0.25 }}>
        <Icon className="size-4 shrink-0" strokeWidth={active ? 2.3 : 2} />
      </motion.span>
      {open && <span className={cn("relative z-10 truncate text-[13px] transition-transform duration-300 group-hover:translate-x-0.5", active ? "font-semibold" : "font-normal")}>{item.label}</span>}
      {open && !!item.badge && (
        <span className="relative z-10 ml-auto inline-flex items-center gap-1 rounded-full bg-sb-high px-1.5 py-px text-[10px] font-semibold tabular-nums">
          <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" /><span className="relative size-1.5 rounded-full bg-current" /></span>
          {item.badge}
        </span>
      )}
      {!open && !!item.badge && <span className="absolute right-0.5 top-0.5 z-20 size-2 rounded-full bg-sb-primary ring-2 ring-[var(--page-bg)]" />}
    </Link>
  );
}

function ToolButton({ open, label, onClick, children, muted, type = "button" }: { open: boolean; label: string; onClick?: () => void; children: React.ReactNode; muted?: boolean; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      title={open ? undefined : label}
      className={cn(
        "group flex items-center gap-2.5 text-sb-variant transition-colors duration-300 hover:bg-sb-on/[0.04] hover:text-sb-on",
        open ? "h-[34px] w-full rounded-full px-3" : "mx-auto size-9 justify-center rounded-full",
        muted && "opacity-70",
      )}
    >
      {children}
      {open && <span className="truncate text-[13px] transition-transform duration-300 group-hover:translate-x-0.5">{label}</span>}
    </button>
  );
}

/** Barra del celular: íconos sueltos (el activo es una píldora negra que se desliza) y botón «Opciones» que se transforma en tarjeta. */
function MobileNav({ items, activeHref, dark, onToggleTheme, signOut }: { items: NavItem[]; activeHref?: string; dark: boolean; onToggleTheme: () => void; signOut: () => Promise<void> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(48);
  const morph = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const visible = items.filter((i) => i.mobile).slice(0, 4);
  const extra = items.filter((i) => !visible.includes(i));

  useLayoutEffect(() => {
    if (open && menu.current) setHeight(Math.min(menu.current.scrollHeight + (foot.current?.offsetHeight ?? 0), Math.round(window.innerHeight * 0.72)));
  }, [open, extra.length]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => morph.current && !morph.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const row = "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px]";

  return (
    <div className="md:hidden">
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[59] h-28 bg-gradient-to-t from-[var(--page-bg)] via-[color-mix(in_oklab,var(--page-bg)_80%,transparent)] to-transparent" />
      <motion.nav aria-label="Navegación" className="fixed inset-x-0 bottom-4 z-[60]" initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 400, damping: 32, mass: 0.6, delay: 0.1 }}>
        <div className="flex w-full items-end justify-between gap-2 px-4">
          <div className={cn("flex items-center gap-1 transition-[opacity,transform,filter] duration-300", open && "pointer-events-none -translate-x-3 opacity-0 blur-[2px]")} aria-hidden={open || undefined}>
            {visible.map((i) => {
              const Icon = navIcons[i.icon];
              const on = i.href === activeHref;
              return (
                <motion.button key={i.href} type="button" onClick={() => router.push(i.href)} aria-label={i.label} aria-current={on ? "page" : undefined}
                  whileTap={{ scale: 0.9 }} animate={{ width: on ? 60 : 44 }} transition={SPRING}
                  className={cn("relative flex h-11 shrink-0 items-center justify-center", on ? "text-sb-on-primary" : "text-sb-on")}>
                  {on && <motion.span layoutId="m-nav-pill" className="absolute inset-0 rounded-full bg-sb-primary shadow-[0_8px_22px_-8px_rgb(0_0_0/0.6)]" transition={SPRING} />}
                  <motion.span className="relative z-10" animate={{ scale: on ? 1.08 : 1, opacity: on ? 1 : 0.7 }} transition={{ duration: 0.2 }}>
                    <Icon className="size-[19px]" strokeWidth={on ? 2.4 : 2} />
                  </motion.span>
                  {!!i.badge && !on && <span className="absolute right-2 top-2 z-10 size-2 rounded-full bg-sb-primary ring-2 ring-[var(--page-bg)]" />}
                </motion.button>
              );
            })}
          </div>

          <div ref={morph} className="t-morph" data-open={open ? "true" : "false"} style={open ? { height } : undefined}>
            <div className="t-morph-menu flex flex-col" role="menu">
              <div className="scroll-hidden min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {/* Ancho fijo (el del menú abierto): así el alto se mide bien aunque el contenedor
                    todavía esté creciendo desde el botón de 48 px; si no, los textos se parten y sobra espacio */}
                <div ref={menu} className="flex flex-col gap-0.5 p-3 pb-2" style={{ width: "min(288px, calc(100vw - 32px))" }}>
                  <p className="px-2.5 pb-2 pt-1 text-xl font-semibold tracking-tight">Opciones</p>
                  {extra.map((i) => {
                    const Icon = navIcons[i.icon];
                    const on = i.href === activeHref;
                    return (
                      <button key={i.href} type="button" onClick={() => { setOpen(false); router.push(i.href); }} aria-current={on ? "page" : undefined}
                        className={cn(row, on ? "bg-sb-primary-soft font-semibold text-sb-on ring-1 ring-sb-on/15" : "text-sb-variant hover:bg-sb-container hover:text-sb-on")}>
                        <Icon className="size-4 shrink-0" />
                        <span className="flex-1">{i.label}</span>
                        {!!i.badge && <span className="rounded-full bg-sb-primary px-1.5 text-[10px] font-semibold text-sb-on-primary">{i.badge}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div ref={foot} className="flex shrink-0 items-center gap-2 p-2.5">
                <div className="flex flex-1 rounded-full bg-sb-container p-0.5" role="group" aria-label="Tema">
                  {([[false, "Claro", Sun], [true, "Oscuro", Moon]] as const).map(([d, l, Icon]) => (
                    <button key={l} type="button" onClick={() => dark !== d && onToggleTheme()} aria-pressed={dark === d}
                      className={cn("flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold", dark === d ? "bg-sb-surface text-sb-on shadow-sm" : "text-sb-variant")}>
                      <Icon className="size-3.5" />{l}
                    </button>
                  ))}
                </div>
                <form action={signOut} onSubmit={forgetOfflinePages}>
                  <button type="submit" className="flex shrink-0 items-center gap-1.5 rounded-full bg-sb-primary px-2.5 py-2 text-[11px] font-semibold text-sb-on-primary">
                    <LogOut className="size-3.5" />Salir
                  </button>
                </form>
              </div>
            </div>
            <button type="button" className="t-morph-plus" aria-expanded={open} aria-label="Opciones" onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}>
              <LayoutGrid className="size-5" />
            </button>
          </div>
        </div>
      </motion.nav>
    </div>
  );
}
