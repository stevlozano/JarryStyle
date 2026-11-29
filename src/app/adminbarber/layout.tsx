import type { Metadata, Viewport } from "next";

/** App instalable del barbero: su propio nombre, icono y alcance (/adminbarber), aparte de la de clientes. */
export const metadata: Metadata = {
  manifest: "/apps/admin.webmanifest",
  applicationName: "Jarry Barbero",
  appleWebApp: { capable: true, title: "Jarry Barbero", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/apps/admin.svg", type: "image/svg+xml" }, { url: "/apps/admin-192.png", sizes: "192x192" }], apple: "/apps/admin-apple.png" },
};

export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function AdminAppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
