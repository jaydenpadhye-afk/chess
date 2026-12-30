/* Offline helper: keeps a copy of both apps and the Stockfish engine on the device.
   Pages: the newest version from the internet whenever it answers within 3 seconds, otherwise the saved copy (so it still opens offline).
   Everything else (engine files, icons): the saved copy right away, refreshed in the background. */
const CACHE = 'chess-offline-v36';
const FILES = ['./', './index.html', './openings/', './openings/index.html', './drills/', './drills/index.html',
  './drills/stockfish-19-lite-single.js', './drills/stockfish-19-lite-single.wasm', './drills/stockfish-license.txt', './drills/montserrat.woff2',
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
      '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#070b11;color:#8ea3b6;font-family:system-ui,sans-serif;text-align:center"><p>Claudefish needs the internet to open.<br><br><a style="color:#38c8f5" href="' + new URL('drills/', self.registration.scope).pathname + '">Back to chess.fun</a></p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
    return;
  }
  if (isPage) { e.respondWith(caches.open(CACHE).then(async c => {
    const saved = async () => await c.match(r, { ignoreSearch: true }) || await c.match(path.endsWith('/') ? path + 'index.html' : path, { ignoreSearch: true });
    let said = null;                                     // what the server answered when it was not the page: "not found" and the like
    const net = fetch(r, { cache: 'no-store' }).then(res => { if (res && res.ok) { if (!res.redirected) c.put(r, res.clone()); return res; } said = res || null; return null; }).catch(() => null);
    const first = await Promise.race([net, new Promise(done => setTimeout(() => done(null), 3000))]);
    const page = first || await saved() || await net; if (page) return page;
    // A page that is not saved. The server's own "not found" is shown as it is. Without any answer the visitor is sent to the saved training page.
    // (Before version 58 the saved start page was shown in both cases, under the wrong address: its "go to drills/" then led one folder deeper, again and again.)
    if (said) return said;
    const home = new URL('drills/', self.registration.scope);
    if (r.mode === 'navigate' && path !== home.pathname && await c.match(home.href, { ignoreSearch: true })) return Response.redirect(home.href, 302);
    return new Response('Offline and not saved yet. Open this page once while online.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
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
