"use client";

/**
 * Cuál de las tres apps instaladas abrió esta ventana: cada manifest abre con «?app=cliente|admin|dev».
 * La app de clientes tiene alcance «/» y por dentro puede mostrar /adminbarber: por eso no basta con
 * «estoy en modo app»; hay que saber CUÁL app se abrió.
 */
export type AppKey = "cliente" | "admin" | "dev";
export const APP_KEY: Record<"client" | "admin" | "dev", AppKey> = { client: "cliente", admin: "admin", dev: "dev" };

const SESSION = "js-app";

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Lee la marca de la URL (la primera pantalla al abrir la app) y la recuerda mientras dure la ventana. */
export function launchedApp(): AppKey | null {
  try {
    const url = new URL(location.href);
    const fromUrl = url.searchParams.get("app");
    if (fromUrl === "cliente" || fromUrl === "admin" || fromUrl === "dev") {
      if (isStandalone()) sessionStorage.setItem(SESSION, fromUrl);
      // Limpia la dirección: la marca ya no hace falta
      url.searchParams.delete("app");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    const v = sessionStorage.getItem(SESSION);
    return v === "cliente" || v === "admin" || v === "dev" ? v : null;
  } catch {
    return null;
  }
}

type RelatedApp = { platform: string; url?: string; id?: string };

/**
 * Pregunta al navegador si ESTA app concreta está instalada (Chrome/Edge en Android y PC).
 * null = el navegador no lo permite (iPhone, Firefox): se usa lo que se recuerda en el equipo.
 */
export async function isInstalled(key: AppKey): Promise<boolean | null> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<RelatedApp[]> };
  if (!nav.getInstalledRelatedApps) return null;
  try {
    const apps = await nav.getInstalledRelatedApps();
    return apps.some((a) => a.platform === "webapp" && (a.url ?? "").endsWith(`/apps/${key}.webmanifest`));
  } catch {
    return null;
  }
}

/**
 * Registra el service worker (modo sin internet + notificaciones push).
 * En desarrollo NO se usa: guardaría en caché archivos que cambian con cada edición y verías código viejo.
 * Para probar push/offline en desarrollo: NEXT_PUBLIC_SW_DEV=1.
 */
export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  const devMode = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_SW_DEV !== "1";
  if (devMode) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if ("caches" in window) for (const k of await caches.keys()) if (k.startsWith("jarry-")) await caches.delete(k);
    return null;
  }
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}
