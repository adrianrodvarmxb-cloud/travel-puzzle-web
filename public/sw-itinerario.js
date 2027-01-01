// REQ-12530: última copia del itinerario para verlo sin internet. Primero la red; la copia solo si falla.
const CACHE = "itinerario-v1";
const GUARDA = /^\/(itinerario\/|_next\/static\/|fonts\/|home\/|brand\/|itinerario\.webmanifest|api\/viajes\/foto\/)/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || !GUARDA.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      // Una redirección (sesión vencida) o un error no pisan la copia buena.
      if (r.ok && !r.redirected) await cache.put(e.request, r.clone());
      return r;
    } catch (x) {
      const copia = await cache.match(e.request);
      if (copia) return copia;
      throw x;
    }
  })());
});
