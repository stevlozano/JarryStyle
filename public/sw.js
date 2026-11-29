/* Service worker de Jarry Style: recibe las notificaciones push aunque la web esté cerrada. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Necesario para que el navegador ofrezca «Instalar app». No guarda nada en caché: todo va a la red.
self.addEventListener("fetch", () => {});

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
