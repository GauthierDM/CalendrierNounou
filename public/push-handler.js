/* Ajouté au service worker de l'appli (workbox importScripts) : affiche les notifications push. */
self.addEventListener('push', (event) => {
  let data = { title: 'Planning de garde', body: 'Le planning a changé.' };
  try {
    data = Object.assign(data, event.data ? event.data.json() : {});
  } catch {
    data.body = event.data ? event.data.text() : data.body;
  }
  const scope = self.registration.scope;
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: scope + 'pwa-192.png',
      badge: scope + 'pwa-192.png',
      data: { url: scope, householdId: data.householdId },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.registration.scope));
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
