/* Caché para que la app funcione sin conexión. Se actualiza sola cuando cambia la versión. */
const V = "doca-pdf-editor-v17";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
