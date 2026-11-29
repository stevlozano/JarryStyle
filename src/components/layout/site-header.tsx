import { getCurrentUser } from "@/server/auth/dal";
import { FloatingHeader } from "./floating-header";

export async function SiteHeader({ dark }: { dark?: boolean }) {
  const user = await getCurrentUser();
  return <FloatingHeader dark={dark} loggedIn={!!user} />;
}
