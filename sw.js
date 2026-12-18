// Service worker: lets the portfolio open from the home screen and show its pages offline.
// Always asks the server first and skips the browser's saved copy (cache: 'no-cache'), so a file you upload to GitHub shows up on the next visit.
// The saved copy is used only when the visitor is offline. The admin pages are never saved.
const CACHE = 'portfolio-v14';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'fb.js', 'firebase-config.js', 'i18n.js', 'resume.html', 'resume.js', 'consent.js', 'project.html', 'project.js', 'project.css', 'stats.js', 'share.js', 'tools.html', 'tools.js', 'tools.css', 'learn.html', 'learn.js', 'learn.css', 'qr-lib.js', 'icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /\.(mp4|webm|mov|m4v)$/i.test(u.pathname) || r.headers.has('range')) return;   // big videos are streamed, never saved
  if (/admin/i.test(u.pathname)) { e.respondWith(fetch(r, { cache: 'no-cache' })); return; }   // admin: always fresh, never saved
  e.respondWith(fetch(r, { cache: 'no-cache' }).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then((m) => m || caches.match('index.html'))));
});
