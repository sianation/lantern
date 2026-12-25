// The app itself is kept for offline use here. Sound files are kept by app.js, in the "lantern-audio" cache.
// Change VERSION on every release (npm run release does it) so phones pick up the new files.
const VERSION = '9f94b6c949';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'core.js', 'art.js', 'catalog.json', 'manifest.webmanifest', 'fonts/averia.woff2', 'fonts/figtree.woff2', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('lantern-' + VERSION)
  .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('lantern-') && k !== 'lantern-audio' && k !== 'lantern-' + VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;
  e.respondWith(caches.open('lantern-' + VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
