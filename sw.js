// Turnario: l'app si apre subito e si legge anche senza rete.
// La pagina va sempre prima in rete (così ricevi gli aggiornamenti), le librerie restano in cache.
const V = 'turnario-v160';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co')) return; // i dati non passano dalla cache
  if (/\.mp4$/.test(url.pathname)) return; // i video sono grandi e arrivano a pezzi: li chiede direttamente il browser
  if (url.origin === location.origin) {
    // la pagina sempre fresca dal server (GitHub Pages altrimenti la tiene in cache 10 minuti)
    const fresh = req.mode === 'navigate' || /\.html?$|\/$/.test(url.pathname) ? new Request(req, { cache: 'no-store' }) : req;
    e.respondWith(fetch(fresh).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(req, c)); return r; }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
    return;
  }
  if (/cdn\.jsdelivr\.net|unpkg\.com/.test(url.hostname)) {
    e.respondWith(caches.match(req).then((hit) => { const net = fetch(req).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(req, c)); return r; }).catch(() => hit); return hit || net; }));
  }
});
// notifiche push (turni pubblicati, cambi, richieste, annunci)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Turnario', { body: d.body || '', icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { const u = (e.notification.data && e.notification.data.url) || './'; for (const c of cs) { if ('focus' in c) { if (/dev=report/.test(u)) c.postMessage({ go: 'dirgo' }); return c.focus(); } } return self.clients.openWindow((e.notification.data && e.notification.data.url) || './'); }));
});
