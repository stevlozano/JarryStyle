import type { Metadata, Viewport } from "next";
import { DM_Sans, Instrument_Serif } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { ModalMotion } from "@/components/motion/modal-motion";
import { Tracker } from "@/components/telemetry/tracker";
import { AppLaunchMarker } from "@/features/push/install-app";
import "./globals.css";

const sans = DM_Sans({ variable: "--font-sans-app", subsets: ["latin"], fallback: ["system-ui", "Helvetica Neue", "Arial", "sans-serif"] });
const display = Instrument_Serif({ variable: "--font-display-app", subsets: ["latin"], weight: "400", style: ["normal", "italic"], fallback: ["Georgia", "Times New Roman", "serif"] });

// Todo el sitio se genera por visita: casi todas las páginas leen la base (catálogo, horarios, datos del negocio)
// o la sesión. Así `next build` en Vercel nunca necesita conectarse a Supabase.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Jarry Style — Barbería", template: "%s · Jarry Style" },
  description: "Reserva tu corte en segundos. Calendario en vivo, promociones y recordatorios automáticos.",
  applicationName: "Jarry Style",
  appleWebApp: { capable: true, title: "Jarry Style", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  // App de clientes. /adminbarber y /dev tienen su propia app instalable (ver sus layout.tsx)
  manifest: "/apps/cliente.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [{ color: "#0a0a0a" }],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${sans.variable} ${display.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Tema guardado (claro/oscuro) antes de pintar, sin parpadeo */}
        <script dangerouslySetInnerHTML={{ __html: `try{var d=localStorage.getItem("theme")==="dark";var e=document.documentElement;e.classList.toggle("dark",d);e.classList.toggle("light",!d);e.dataset.theme=d?"dark":"light"}catch(_){document.documentElement.classList.add("light")}` }} />
      </head>
      <body className="min-h-full bg-background font-sans text-foreground">
        {children}
        <Toaster />
        <ModalMotion />
        <Tracker />
        <AppLaunchMarker />
      </body>
    </html>
  );
}
