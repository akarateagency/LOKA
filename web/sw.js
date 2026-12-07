// Service worker minimal pour Loka PWA.
// Objectif : rendre l'app installable + un offline shell basique. On NE met
// volontairement PAS en cache agressif les bundles JS (ils sont hashés et
// changent à chaque build) ni les appels Supabase (données temps réel).
const CACHE = 'loka-shell-v1';
const SHELL = ['/', '/manifest.json', '/pwa/icon-192.png', '/pwa/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Ne jamais intercepter les appels API (Supabase, tuiles de carte) : toujours réseau.
  if (url.origin !== self.location.origin) return;

  // Navigation (SPA) : réseau d'abord, repli sur le shell en cache si hors-ligne.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/'))
    );
    return;
  }

  // Autres GET same-origin : cache d'abord, sinon réseau (et on met en cache au passage).
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((resp) => {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          return resp;
        })
    )
  );
});
