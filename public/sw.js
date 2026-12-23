// Guarda apenas arquivos estáticos e a tela offline. Páginas com dados pessoais nunca entram no cache.
const CACHE = "platify-v3";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/offline.html", "/icons/192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
  } else if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(
      caches.match(e.request).then(
        (hit) =>
          hit ??
          fetch(e.request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(e.request, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// Conquista desbloqueada: chega do servidor mesmo com o app fechado.
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data.json();
  } catch {
    // Sem conteúdo legível ainda é preciso mostrar algo: o iPhone cancela inscrições silenciosas.
  }
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || "Platin.aí", {
        body: data.body || "Há novidade nas suas conquistas.",
        icon: data.icon || "/icons/192.png",
        badge: "/icons/badge.png",
        tag: data.tag,
        data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/painel" },
      }),
      self.clients.matchAll({ type: "window" }).then((list) => list.forEach((c) => c.postMessage("conquista"))),
    ]),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/painel", location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (list) => {
      const open = list[0];
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url).catch(() => self.clients.openWindow(url));
    }),
  );
});
