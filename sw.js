'use strict';
const version = 'rally-2.0.2';
const scope = self.registration.scope;
const prefix = 'neon-lap:' + scope + ':';
const name = prefix + version;
const files = [
  'index.html', 'style.css', 'art.js', 'race.js', 'world.js', 'game.js', 'manifest.webmanifest',
  'profiles.js', 'vendor/three.min.js',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'
].map(file => new URL(file,scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    await cache.addAll(files.map(url => new Request(url,{cache:'reload'})));
  })());
});

// Let existing tabs finish their races before switching to a new version.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== name);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'check-cache') return;
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    const entries = await Promise.all(files.map(url => cache.match(url)));
    if (entries.every(response => response && response.ok)) event.ports[0].postMessage('cached');
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === scope ? files[0] : url.href;
  if (!files.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const hit = await cache.match(key);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok) await cache.put(key,response.clone());
    return response;
  })());
});
