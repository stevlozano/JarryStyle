import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jarry Style",
    short_name: "Jarry",
    description: "Reservas de barbería",
    start_url: "/cliente",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    id: "/",
    scope: "/",
    lang: "es-PE",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
