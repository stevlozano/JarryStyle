import { PushPrompt } from "@/features/push/push-prompt";
import { NewsAnnouncer } from "@/features/news/news";
import { RELEASES } from "@/features/news/releases";
import { OfflineStatus } from "@/features/offline/offline-status";
import { AppShell } from "@/components/layout/app-shell";
import type { NavItem, NavSection } from "@/components/layout/nav-icons";
import { requireUser } from "@/server/auth/dal";
import { countUnreadReminders } from "@/features/client/queries";

// Panel privado: siempre por sesión, nunca se pre-genera en el build
export const dynamic = "force-dynamic";

export default async function ClienteLayout({ children }: LayoutProps<"/cliente">) {
  const user = await requireUser();
  const unread = await countUnreadReminders(user.id);
  const sections: NavSection[] = [
    {
      title: "Mi barbería",
      items: [
        { href: "/cliente", label: "Inicio", icon: "home", mobile: true },
        { href: "/cliente/reservar", label: "Reservar", icon: "calendar", mobile: true },
        { href: "/cliente/reservas", label: "Mis reservas", icon: "scissors", mobile: true },
      ],
    },
    {
      title: "Para ti",
      items: [
        { href: "/cliente/promociones", label: "Promociones", icon: "tag", mobile: true },
        { href: "/cliente/servicios", label: "Tipos de corte", icon: "folders" },
        { href: "/cliente/recordatorios", label: "Recordatorios", icon: "bell", badge: unread },
      ],
    },
  ];
  const account: NavItem[] = [
    { href: "/cliente/perfil", label: "Mi perfil", icon: "user" },
    { href: "/cliente/novedades", label: "Novedades", icon: "news" },
    { href: "/cliente/configuracion", label: "Configuración", icon: "settings" },
  ];
  return (
    <AppShell portal="client" sections={sections} account={account} root="/cliente" bellHref="/cliente/recordatorios" bellCount={unread} user={{ name: user.name, subtitle: "Cliente" }}>
      <OfflineStatus />
      <PushPrompt portal="client" />
      <NewsAnnouncer release={RELEASES.client[0]} userId={user.id} />
      {children}
    </AppShell>
  );
}
