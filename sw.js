// Service worker: works offline, updates on request.
// Bump CACHE with every release (it follows the app version and build).
const CACHE = 'photo3d-0.11.0-2026.12.31-1';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/config.js', 'js/depth.js', 'js/depth-worker.js', 'js/relief.js', 'js/sculpt.js', 'js/stack.js', 'js/export.js',
  'js/theme.js', 'js/cleanup.js', 'js/view3d.js', 'js/profiles.js',
  'js/mesh.js', 'js/finish.js', 'js/face.js', 'js/crystal.js', 'js/gcode.js', 'js/projects.js', 'js/projectfile.js',
  'js/i18n.js', 'js/i18n-table.js',
  'js/help.js', 'js/help-text.js', 'js/help-es.js', 'js/help-fr.js', 'js/help-de.js', 'js/help-pt.js', 'js/support.js', 'js/coffee.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('photo3d-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

// Reply notifications from the support desk (P3D-023, tipline FORMAT.md TPL-149).
// The push carries only { title, no, app }, never the reply itself.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Reply to your Photo3D report', {
    body: 'Tap to read it in My tickets.', tag: d.no || 'photo3d-support', data: d, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const no = (e.notification.data && e.notification.data.no) || '';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const w = list.find((c) => c.url.startsWith(self.registration.scope));
    if (w) { w.postMessage({ type: 'ticket', no }); return w.focus(); }
    return clients.openWindow(self.registration.scope + (no ? '?ticket=' + encodeURIComponent(no) : ''));
  }));
});

// Same-origin files: cache first. The depth model and its runtime come from
// Hugging Face and jsDelivr; transformers.js keeps those in its own cache.
// three.js (3D view) comes from jsDelivr and is kept in its own cache, so the
// 3D view works offline after its first use.
const LIB = 'p3dlib-three-0.187.0';
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && url.href.startsWith('https://cdn.jsdelivr.net/npm/three@0.187.0/')) {
    e.respondWith(caches.open(LIB).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
