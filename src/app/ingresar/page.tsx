import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalLogin } from "@/features/auth/components/portal-login";
import { getCurrentUser } from "@/server/auth/dal";

export const metadata: Metadata = { title: "Ingresar" };

export default async function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  if (await getCurrentUser()) redirect("/cliente");
  const { next } = await searchParams;
  return <PortalLogin portal="client" next={typeof next === "string" && next.startsWith("/cliente") ? next : undefined} />;
}
