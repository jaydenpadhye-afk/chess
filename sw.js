/* Offline helper: keeps a copy of both apps and the Stockfish engine on the device.
   Pages: the newest version from the internet whenever it answers within 3 seconds, otherwise the saved copy (so it still opens offline).
   Everything else (engine files, icons): the saved copy right away, refreshed in the background. */
const CACHE = 'chess-offline-v29';
const FILES = ['./', './index.html', './openings/', './openings/index.html', './drills/', './drills/index.html',
  './drills/stockfish-19-lite-single.js', './drills/stockfish-19-lite-single.wasm', './drills/stockfish-license.txt',
  './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const path = new URL(r.url).pathname, isPage = r.mode === 'navigate' || path.endsWith('/') || path.endsWith('.html');
  // The Claudefish app (its own folder) is not saved here: its many files must all come from the same version, so the browser fetches them itself.
  // Without the internet its page cannot open; then a small page says so and leads back.
  if (/\/claudefish(\/|$)/.test(path)) {
    if (r.mode === 'navigate') e.respondWith(fetch(r).catch(() => new Response('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Claudefish</title>' +
      '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#070b11;color:#8ea3b6;font-family:system-ui,sans-serif;text-align:center"><p>Claudefish needs the internet to open.<br><br><a style="color:#38c8f5" href="../drills/">Back to chess.fun</a></p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
    return;
  }
  if (isPage) { e.respondWith(caches.open(CACHE).then(async c => {
    const saved = async () => await c.match(r, { ignoreSearch: true }) || await c.match(path.endsWith('/') ? path + 'index.html' : path, { ignoreSearch: true }) || await c.match('./index.html');
    const net = fetch(r, { cache: 'no-store' }).then(res => { if (res && res.ok) c.put(r, res.clone()); return res && res.ok ? res : null; }).catch(() => null);
    const first = await Promise.race([net, new Promise(done => setTimeout(() => done(null), 3000))]);
    return first || await saved() || await net || new Response('Offline and not saved yet. Open this page once while online.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  })); return; }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net; if (res) return res;
    let page = null;
    if (r.mode === 'navigate') { const p = new URL(r.url).pathname; page = await c.match(p.endsWith('/') ? p + 'index.html' : p + '/index.html') || await c.match('./index.html'); }
    return page || new Response('Offline and not saved yet. Open this page once while online.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }));
});
