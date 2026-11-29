import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalLogin } from "@/features/auth/components/portal-login";
import { getCurrentAdmin } from "@/server/auth/dal";

export const metadata: Metadata = { title: "Acceso administrador", robots: { index: false, follow: false } };

export default async function AdminIngresarPage() {
  if (await getCurrentAdmin()) redirect("/adminbarber");
  return <PortalLogin portal="admin" />;
}
