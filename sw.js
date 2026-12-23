/* Evolución Defensiva TD: permite instalar el juego y usarlo sin internet */
const CACHE = 'edtd-v2';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];
const AUDIO = ['menu', 'mapa', 'mundo1', 'mundo2', 'mundo3', 'mundo4', 'mundo5', 'jefe', 'victoria', 'derrota'].map(n => 'audio/' + n + '.mp3');

async function fillAudio(cache) {
  let missing = 0;
  for (const url of AUDIO) {
    try { if (!(await cache.match(url))) await cache.add(url); } catch (e) { missing++; }
  }
  return missing;
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => { await Promise.all(CORE.map(u => c.add(u).catch(() => {}))); await fillAudio(c); }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('edtd-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'check') {
    e.waitUntil(caches.open(CACHE).then(fillAudio).then(missing => e.source.postMessage({ type: 'offline', missing })));
  }
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.headers.has('range')) return;
  const isPage = req.mode === 'navigate' || req.url.endsWith('.html');
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isPage) {
      // con internet se usa siempre la versión más nueva; sin internet, la guardada
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) cache.put('index.html', res.clone());
        return res;
      } catch (err) {
        return (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
      }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  }));
});
