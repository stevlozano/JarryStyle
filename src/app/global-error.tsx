"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/ui/error-screen";

/** Errores del layout raíz: debe traer su propio <html> y <body> */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-full bg-background font-sans text-foreground">
        <title>Jarry Style</title>
        <ErrorScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
