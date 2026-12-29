import type { Metadata } from "next";
import { PushPrompt } from "@/features/push/push-prompt";
import { NewsAnnouncer } from "@/features/news/news";
import { RELEASES } from "@/features/news/releases";
import { OfflineStatus } from "@/features/offline/offline-status";
import { AppShell } from "@/components/layout/app-shell";
import type { NavItem, NavSection } from "@/components/layout/nav-icons";
import { requireAdmin } from "@/server/auth/dal";
import { PlanBanner } from "@/features/plans/components/plan-banner";

export const metadata: Metadata = { title: "Panel del barbero", robots: { index: false, follow: false } };

const sections: NavSection[] = [
  {
    title: "Cómo vamos",
    items: [
      { href: "/adminbarber", label: "Resumen", icon: "chart", mobile: true },
      { href: "/adminbarber/ingresos", label: "Ingresos", icon: "wallet", mobile: true },
    ],
  },
  {
    title: "Mi agenda",
    items: [
      { href: "/adminbarber/reservas", label: "Agenda", icon: "calendar", mobile: true },
      { href: "/adminbarber/clientes", label: "Clientes", icon: "users" },
      { href: "/adminbarber/analizador", label: "Analizador", icon: "face" },
    ],
  },
  {
    title: "Mi catálogo",
    items: [
      { href: "/adminbarber/catalogo", label: "Cortes y carpetas", icon: "folders", mobile: true },
      { href: "/adminbarber/promociones", label: "Promociones", icon: "tag" },
    ],
  },
  {
    title: "Configuración",
    items: [
      { href: "/adminbarber/condiciones", label: "Condiciones", icon: "sliders" },
      { href: "/adminbarber/reclamos", label: "Reclamaciones", icon: "key" },
    ],
  },
];
const account: NavItem[] = [
  { href: "/adminbarber/perfil", label: "Mi perfil", icon: "user" },
  { href: "/adminbarber/novedades", label: "Novedades", icon: "news" },
  { href: "/adminbarber/seguridad", label: "Seguridad", icon: "shield" },
];

// Panel privado: siempre por sesión, nunca se pre-genera en el build
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: LayoutProps<"/adminbarber">) {
  const user = await requireAdmin();
  return (
    <AppShell portal="admin" sections={sections} account={account} root="/adminbarber" bellHref="/adminbarber/reservas?r=hoy" user={{ name: user.name, subtitle: "Admin" }}>
      <OfflineStatus sync />
      <PlanBanner userId={user.id} />
      <PushPrompt portal="admin" />
      <NewsAnnouncer release={RELEASES.admin[0]} userId={user.id} />
      {children}
    </AppShell>
  );
}
