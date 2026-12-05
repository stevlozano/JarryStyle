import type { Metadata } from "next";

/** El analizador se instala como su propia app: abre directo aquí, con su nombre e ícono. */
export const metadata: Metadata = {
  title: "Analizador facial",
  manifest: "/apps/analizador.webmanifest",
  applicationName: "Jarry Analizador",
  appleWebApp: { capable: true, title: "Analizador", statusBarStyle: "black-translucent" },
};

export default function AnalizadorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
