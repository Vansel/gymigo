const CACHE = "gymigo-build";
const ASSETS = [];
const STATIC = ["/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png", ...ASSETS];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(STATIC)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("gymigo-") && key !== CACHE).map(key => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      return (await caches.match("/", { cacheName: CACHE })) ?? Response.error();
    }));
  } else if (STATIC.includes(url.pathname)) {
    event.respondWith(caches.match(request, { cacheName: CACHE }).then(value => value ?? fetch(request)));
  }
});

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data?.json() ?? {}; } catch { /* use the default notification */ }
  event.waitUntil(self.registration.showNotification(payload.title ?? "Gymigo", {
    body: payload.body ?? "Czas na trening!",
    tag: payload.tag ?? "gymigo",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
    return clients.find(client => new URL(client.url).origin === self.location.origin)?.focus() ?? self.clients.openWindow("/");
  }));
});
