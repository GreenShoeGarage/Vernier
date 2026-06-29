/*
 * VERNIER service worker (optional sidecar)
 *
 * Field Instrument 049 / Green Shoe Garage
 *
 * This file is OPTIONAL. The main vernier.html runs fully without it via file://
 * or any HTTP origin. Deploy this file in the same directory as vernier.html
 * when serving over HTTP/HTTPS and VERNIER will register it automatically.
 *
 * It gives the installed PWA an offline cache for the main HTML and Google Fonts
 * so the app keeps working when the network is unavailable.
 *
 * Licensed under GPL-3.0
 */

'use strict';

const CACHE = 'vernier-v0.3.0';
const PRECACHE = [
  './',
  'vernier.html'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Network-first for same-origin HTML so updates to vernier.html appear on next online load.
  // Falls back to cache when offline.
  if (url.origin === location.origin && (req.destination === 'document' || url.pathname.endsWith('.html'))) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('vernier.html')))
    );
    return;
  }

  // Cache-first for Google Fonts (CSS and font files): these rarely change.
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => cached))
    );
    return;
  }

  // Default: try network, fall back to cache.
  event.respondWith(fetch(req).catch(() => caches.match(req)));
});
