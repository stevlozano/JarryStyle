import type { Metadata } from "next";
import { PushCard } from "@/features/push/push-card";
import { OfflineStatus } from "@/features/offline/offline-status";
import { AppShell } from "@/components/layout/app-shell";
import type { NavItem, NavSection } from "@/components/layout/nav-icons";
import { requireDev } from "@/server/auth/dal";
import { PlanAlerts } from "@/features/plans/components/plan-alerts";
import { countPlanAlerts } from "@/features/plans/queries";

export const metadata: Metadata = { title: "Consola", robots: { index: false, follow: false } };

const sections: NavSection[] = [
  {
    title: "Plataforma en vivo",
    items: [
      { href: "/dev", label: "Resumen general", icon: "chart", mobile: true },
      { href: "/dev/en-vivo", label: "En vivo", icon: "bell", mobile: true },
      { href: "/dev/actividad", label: "Actividad", icon: "calendar", mobile: true },
      { href: "/dev/usuarios", label: "Usuarios", icon: "users" },
    ],
  },
  {
    title: "Negocio",
    items: [
      { href: "/dev/admins", label: "Admins y cobros", icon: "wallet" },
      { href: "/dev/planes", label: "Mis planes", icon: "tag" },
    ],
  },
  { title: "Producto", items: [{ href: "/dev/video", label: "Video · enganche", icon: "tag", mobile: true }] },
  {
    title: "Seguridad e infraestructura",
    items: [
      { href: "/dev/seguridad", label: "Seguridad", icon: "shield" },
      { href: "/dev/base-de-datos", label: "Base de datos", icon: "folders" },
    ],
  },
];
const account: NavItem[] = [{ href: "/dev/cuenta", label: "Mi cuenta", icon: "user" }];

// Panel privado: siempre por sesión, nunca se pre-genera en el build
export const dynamic = "force-dynamic";

export default async function DevLayout({ children }: LayoutProps<"/dev">) {
  const dev = await requireDev();
  const alerts = await countPlanAlerts();
  return (
    <AppShell portal="dev" sections={sections} account={account} root="/dev" bellHref={alerts ? "/dev/admins" : "/dev/seguridad"} bellCount={alerts} user={{ name: dev.name, subtitle: "Dev" }}>
      <PlanAlerts />
      <OfflineStatus />
      <PushCard portal="dev" dismissible className="mb-4" />
      {children}
    </AppShell>
  );
}
