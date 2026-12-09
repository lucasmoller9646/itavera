// Service worker: o app abre sem conexão e se atualiza sozinho.
// - index.html, version.json e config.json: rede primeiro (com sinal sempre chega a versão nova do GitHub); sem sinal, a cópia guardada.
// - ícones, manifest: cópia guardada primeiro, renovada em segundo plano.
const CACHE = 'manejo-itavera-v7';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES).catch(() => c.addAll(['./', './index.html']))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('manejo-itavera-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const redePrimeiro = req => fetch(req, { cache: 'no-store' }).then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // fontes, mapas e servidor: sempre à rede
  const p = url.pathname;
  if (e.request.mode === 'navigate' || p.endsWith('/') || p.endsWith('/index.html') || p.endsWith('/version.json') || p.endsWith('/config.json')) { e.respondWith(redePrimeiro(e.request)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => { const net = fetch(e.request).then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; }).catch(() => hit); return hit || net; }));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
