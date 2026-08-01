// SwadLink staff push notifications service worker.
// Registered at the root scope so it can control the whole app.
// Deliberately self-contained: no caching logic, no build step imports.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'SwadLink', body: event.data.text() };
  }

  const title = payload.title || 'SwadLink';
  const options = {
    body: payload.body || '',
    tag: payload.tag,
    data: { url: payload.url || '/staff/dashboard' },
    icon: '/swadlink-logo.png',
    badge: '/swadlink-logo.png',
    // Keep the alert on screen until a staff member interacts with it.
    // Honored by Chrome/Edge; Firefox ignores it (acceptable trade-off).
    requireInteraction: true,
    vibrate: [200, 100, 200],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/staff/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(url) && 'focus' in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
