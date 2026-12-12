// Service worker: lets the portfolio open from the home screen and show its pages offline.
// Network first (so updates appear right away), cache as a fallback. The admin pages are never cached.
const CACHE = 'portfolio-v11';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'fb.js', 'firebase-config.js', 'i18n.js', 'resume.html', 'resume.js', 'project.html', 'project.js', 'project.css', 'stats.js', 'share.js', 'tools.html', 'tools.js', 'tools.css', 'learn.html', 'learn.js', 'learn.css', 'qr-lib.js', 'icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /admin/i.test(u.pathname) || /\.(mp4|webm|mov|m4v)$/i.test(u.pathname) || r.headers.has('range')) return;   // big videos are streamed, never cached
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then((m) => m || caches.match('index.html'))));
});
