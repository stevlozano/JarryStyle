import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalLogin } from "@/features/auth/components/portal-login";
import { getCurrentDev } from "@/server/auth/dal";

export const metadata: Metadata = { title: "Consola de desarrollo", robots: { index: false, follow: false } };

export default async function DevIngresar() {
  if (await getCurrentDev()) redirect("/dev");
  return <PortalLogin portal="dev" />;
}
