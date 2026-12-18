// Service worker de Dale Cancha (odd/tasks/fase-1-2.md S11).
// Solo maneja avisos push. A propósito no cachea páginas: los horarios y
// estados de reserva tienen que verse siempre frescos.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let datos = { titulo: "Dale Cancha", cuerpo: "", url: "/" };
  try {
    datos = { ...datos, ...event.data.json() };
  } catch {
    // payload vacío o no JSON: se muestra el aviso genérico
  }
  event.waitUntil(
    self.registration.showNotification(datos.titulo, {
      body: datos.cuerpo,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: datos.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if (v.url === url && "focus" in v) return v.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
