/* Offline helper: keeps a copy of the site, Claudefish and the Stockfish engine on the device.
   Pages: the newest version from the internet whenever it has arrived whole within 2 seconds, otherwise the saved copy (so it still opens offline).
   Everything else (engine files, icons): the saved copy right away, refreshed in the background. */
importScripts('claudefish/files.js');
const CACHE = 'chess-offline-v49', FISH = 'claudefish-' + CLAUDEFISH_FILES.version, BIG = 'fishdata', FISHDIR = new URL('claudefish/', self.registration.scope).href;
const FILES = ['./', './index.html', './openings/', './openings/index.html', './drills/', './drills/index.html',
  './drills/stockfish-19-lite-single.js', './drills/stockfish-19-lite-single.wasm', './drills/stockfish-license.txt', './drills/duel-1.json', './drills/montserrat.woff2',
  './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
// A copy that has arrived whole, without a trace of a redirect: Safari refuses to open a page from one that was redirected
const plain = async res => new Response(await res.blob(), { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } });
// Claudefish is saved as one set: all its files or none, so that a page and its scripts are always of the same version. What did not change is taken from the set before.
async function saveFish() {
  const c = await caches.open(FISH), old = (await caches.keys()).filter(k => k.startsWith('claudefish-') && k !== FISH), one = async ([n, v]) => {
    const url = FISHDIR + n + '?v=' + v; if (await c.match(url)) return;
    for (const k of old) { const hit = await (await caches.open(k)).match(url); if (hit) return c.put(url, hit); }
    const res = await fetch(url, { cache: 'no-cache' }); if (!res.ok) throw new Error(n); await c.put(url, await plain(res)); };
  const list = Object.entries(CLAUDEFISH_FILES.files); for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(one));
}
self.addEventListener('install', e => {
  // 'no-cache' asks whether a file has changed instead of loading all of them again with every update
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(async f => {
    if (/stockfish-19-/.test(f)) { const had = await caches.match(new URL(f, self.registration.scope).href); if (had) return c.put(f, had); }  // 7 MB with its version in its name: never loaded twice
    return c.add(new Request(f, { cache: 'no-cache' })); }).map(p => p.catch(() => {})))).then(saveFish).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // The Claudefish set before this one stays, for a page that is just opening with it
  e.waitUntil(caches.keys().then(ks => { const fish = ks.filter(k => k.startsWith('claudefish-') && k !== FISH); return Promise.all(ks.filter(k => k.startsWith('chess-offline-') && k !== CACHE || fish.slice(0, -1).includes(k)).map(k => caches.delete(k))); })
    .then(() => caches.open(BIG)).then(async c => { const now = Object.entries(CLAUDEFISH_FILES.big).map(([n, v]) => FISHDIR + n + '?v=' + v); for (const r of await c.keys()) if (!now.includes(r.url)) await c.delete(r); }).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const path = new URL(r.url).pathname, isPage = r.mode === 'navigate' || path.endsWith('/') || path.endsWith('.html');
  // The Claudefish app: from the saved set right away. A script or style names its version (?v=…) and gets exactly that one; other files come from the newest set.
  // The big ones (puzzles, Watch) are saved when they are used for the first time. The engine's net it keeps itself.
  if (/\/claudefish(\/|$)/.test(path)) {
    const name = path.split('/claudefish/')[1], asked = new URL(r.url).searchParams.get('v'), saved = async () => {
      if (name === undefined || r.cache === 'no-store') return null; const v = asked || CLAUDEFISH_FILES.files[name || 'index.html']; if (!v) return null; const url = FISHDIR + (name || 'index.html') + '?v=' + v;
      for (const k of (await caches.keys()).filter(k => k.startsWith('claudefish-'))) { const hit = await (await caches.open(k)).match(url); if (hit) return hit; } return null; };
    const big = CLAUDEFISH_FILES.big[name]; if (big) return e.respondWith((async () => {
      const url = FISHDIR + name + '?v=' + big, c = await caches.open(BIG).catch(() => null), hit = await c?.match(url).catch(() => null); if (hit) return hit;
      const res = await fetch(r); if (res.ok && c) { const copy = res.clone(); e.waitUntil(plain(copy).then(x => c.put(url, x)).catch(() => {})); } return res; })());
    if (r.mode !== 'navigate') { if (name && (asked || CLAUDEFISH_FILES.files[name])) e.respondWith(saved().catch(() => null).then(hit => hit || fetch(r))); return; }
    e.respondWith(saved().catch(() => null).then(hit => hit || fetch(r)).catch(() => new Response('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>chess.fun</title>' +
      '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#070b11;color:#8ea3b6;font-family:system-ui,sans-serif;text-align:center"><p>This page needs the internet to open.<br><br><a style="color:#38c8f5" href="' + new URL('drills/', self.registration.scope).pathname + '">Back to chess.fun</a></p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
    return;
  }
  if (isPage) { e.respondWith(caches.open(CACHE).then(async c => {
    const saved = async () => await c.match(r, { ignoreSearch: true }) || await c.match(path.endsWith('/') ? path + 'index.html' : path, { ignoreSearch: true });
    let said = null;                                     // what the server answered when it was not the page: "not found" and the like
    const net = fetch(r, { cache: 'no-store' }).then(async res => { if (res && res.ok) { if (res.redirected) return res; const whole = await plain(res); c.put(r, whole.clone()); return whole; } said = res || null; return null; }).catch(() => null);
    const first = await Promise.race([net, new Promise(done => setTimeout(() => done(null), 2000))]);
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
