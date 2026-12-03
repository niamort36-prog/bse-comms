// Service worker BSE COMMS : permet l'installation et un mode dégradé hors ligne.
// - Pages (navigation) : réseau d'abord, cache en secours.
// - Fichiers statiques du site : cache d'abord (noms versionnés par Vite).
// - Supabase (API, temps réel) : jamais mis en cache.
const CACHE = 'bse-comms-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Supabase, polices : réseau direct

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});

// ---------------------------------------------------------------- Notifications Web Push
// Envoyées par la fonction serveur « notify » : alerte même écran éteint / app fermée.
// Si l'app est déjà ouverte et visible, elle sonne elle-même : pas de notification en double.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { data = { title: 'BSE COMMS', body: event.data?.text() }; }
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!data.urgent && wins.some((w) => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(data.title || 'BSE COMMS', {
      body: data.body || '',
      tag: data.tag,
      renotify: true,
      icon: 'logo.png',
      badge: 'icon.svg',
      vibrate: data.vibrate || undefined,
      requireInteraction: Boolean(data.urgent),
      data: { conv: data.conv },
    });
  })());
});

// Appui sur la notification : ouvre (ou ramène) l'app sur l'écran Canaux, au bon onglet
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const conv = event.notification.data?.conv;
  const url = new URL(`./#/canaux${conv ? `?conv=${encodeURIComponent(conv)}` : ''}`, self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = wins.find((w) => w.url.startsWith(self.registration.scope));
    if (win) { await win.focus(); return win.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  })());
});
