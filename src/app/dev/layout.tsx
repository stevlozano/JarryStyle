import type { Metadata, Viewport } from "next";

/** App instalable de la consola: su propio nombre, icono y alcance (/dev), aparte de barbero y clientes. */
export const metadata: Metadata = {
  manifest: "/apps/dev.webmanifest",
  applicationName: "Jarry Dev",
  appleWebApp: { capable: true, title: "Jarry Dev", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/apps/dev.svg", type: "image/svg+xml" }, { url: "/apps/dev-192.png", sizes: "192x192" }], apple: "/apps/dev-apple.png" },
};

export const viewport: Viewport = { themeColor: "#111827" };

export default function DevAppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
