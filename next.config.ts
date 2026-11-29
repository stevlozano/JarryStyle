import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Renderizado dinámico clásico: los paneles dependen de la sesión en cada request.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["postgres", "web-push"],
  // Discos NTFS/externos (fuseblk) no avisan los cambios: `npm run dev:poll` revisa los archivos cada segundo
  ...(process.env.NEXT_POLL ? { watchOptions: { pollIntervalMs: 1000 } } : {}),
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
  },
};

export default nextConfig;
