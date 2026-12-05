/* Service worker de Jarry Style
 * - Notificaciones push aunque la web esté cerrada.
 * - Modo sin internet: guarda los archivos de la app y la última versión de cada pantalla abierta.
 *   Sin señal se muestra lo guardado; los cobros hechos sin internet los guarda la página (IndexedDB) y se sincronizan al volver.
 */
const VERSION = "v3"; // al subir de versión se borran las pantallas guardadas de publicaciones anteriores
const STATIC = `jarry-static-${VERSION}`;
const PAGES = `jarry-pages-${VERSION}`;
const OFFLINE = "/offline.html";
const PRECACHE = [OFFLINE, "/icon-192.png", "/apps/admin-192.png", "/apps/dev-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Borra cachés de versiones anteriores
    for (const key of await caches.keys()) if (!key.endsWith(VERSION)) await caches.delete(key);
    await self.clients.claim();
  })());
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/apps/") ||
  /\.(?:png|svg|ico|woff2?|webmanifest)$/.test(url.pathname);

// Portal al que pertenece una ruta (para borrar sus páginas guardadas al cerrar sesión)
const portalOf = (path) => (path.startsWith("/adminbarber") ? "/adminbarber" : path.startsWith("/dev") ? "/dev" : path.startsWith("/cliente") ? "/cliente" : null);

async function forgetPortal(prefix) {
  const cache = await caches.open(PAGES);
  for (const req of await cache.keys()) if (new URL(req.url).pathname.startsWith(prefix)) await cache.delete(req);
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
  });
}

// Pantallas de ingreso: nunca se guardan ni se muestran guardadas. Una copia vieja apunta a acciones de una
// publicación anterior y al enviar el formulario el servidor responde con error ("This page couldn't load").
const isLogin = (path) => path.endsWith("/ingresar") || path === "/registro";

/** Pantallas: primero la red (datos al día); solo sin internet, la última versión guardada. */
async function navigate(request) {
  const url = new URL(request.url);
  try {
    // Con señal lenta se espera a la red (20 s) en vez de mostrar una copia que puede estar desactualizada
    const res = await withTimeout(fetch(request), self.navigator.onLine ? 20000 : 4000);
    // En un login (después de salir): se olvidan las pantallas guardadas de ese portal
    if (url.pathname.endsWith("/ingresar")) {
      const prefix = url.pathname === "/ingresar" ? "/cliente" : portalOf(url.pathname);
      if (prefix) await forgetPortal(prefix);
    }
    if (res.ok && !res.redirected && res.type === "basic" && !isLogin(url.pathname)) {
      const cache = await caches.open(PAGES);
      await cache.put(url.pathname, res.clone());
    }
    return res;
  } catch {
    const cache = await caches.open(PAGES);
    const saved = isLogin(url.pathname) ? undefined : await cache.match(url.pathname);
    return saved || (await caches.match(OFFLINE)) || Response.error();
  }
}

/** Archivos de la app (JS, CSS, iconos): de la caché al instante, se bajan una sola vez. */
async function staticFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) (await caches.open(STATIC)).put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // acciones (POST) nunca se guardan
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") return event.respondWith(navigate(request));
  if (isStatic(url)) return event.respondWith(staticFirst(request));
  // El resto (datos de navegación interna de Next) va directo a la red
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "logout") event.waitUntil(caches.delete(PAGES));
});

/* ───────── Notificaciones push ───────── */
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || "Jarry Style";
  // Cada app con su icono: barbero, dev o clientes
  const url = data.url || "/";
  const icon = url.startsWith("/adminbarber") ? "/apps/admin-192.png" : url.startsWith("/dev") ? "/apps/dev-192.png" : "/icon-192.png";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon,
      badge: "/badge-72.png",
      tag: data.tag,
      renotify: !!data.tag,
      vibrate: [80, 40, 80],
      data: { url },
    }),
  );
});

// Tocar la notificación abre (o enfoca) la pantalla correspondiente
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url === url && "focus" in c) return c.focus();
      for (const c of list) if ("navigate" in c) return c.navigate(url).then((w) => w && w.focus());
      return self.clients.openWindow(url);
    }),
  );
});
