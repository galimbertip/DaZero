// GPverse — DaZero · service worker: prima la rete (sempre l'ultima versione), la cache serve solo offline
const CACHE = 'dazero-v0.2.1';
const FILE = ['./', 'index.html', 'manifest.webmanifest', 'src/dati.js', 'src/economia.js', 'src/sprite.js', 'src/mappa.js', 'src/ui.js', 'src/main.js',
  'vendor/phaser.min.js', 'icone/icon-192.png', 'icone/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('dazero-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).origin === location.origin) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
