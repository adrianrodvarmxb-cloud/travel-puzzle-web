// REQ-12520: solo avisos; no intercepta la navegación ni guarda páginas.
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let aviso = { body: 'Tienes un aviso de tu viaje.', url: '/mi-cuenta/reservas' };
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('/api/push?e=' + encodeURIComponent(sub.endpoint));
      if (r.ok) aviso = await r.json();
    } catch (_) { /* sin red: aviso genérico */ }
    await self.registration.showNotification('Travel Puzzle', { body: aviso.body, icon: '/brand/app-192.png', data: { url: aviso.url } });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(new URL(event.notification.data.url, self.location.origin).href));
});
