// Loads Claudefish and hands out work to one or more copies of it, the most urgent first.
(() => {
const FILES = {wasm: 'claudefish.wasm', net: 'net.wasm'}, SIZE = 19.5e6, KEEP = 'claudefish-' + (globalThis.CLAUDEFISH_FILES || '1');
let parts = null, loading = null, share = 0, counter = 0; const crew = [], queue = [], ears = new Set();
// The net is big, so it is kept in the browser after the first visit. Works without that, too; a cupboard that does not answer is not waited for.
const within = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms, null))]);
const cupboard = () => new Promise(ok => { try { const r = indexedDB.open('claudefish-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
const stored = (db, mode, act) => new Promise(ok => { if (!db) return ok(null); try { const t = db.transaction('files', mode), r = act(t.objectStore('files')); r.onsuccess = () => ok(r.result ?? null); r.onerror = t.onerror = t.onabort = () => ok(null); } catch { ok(null); } });
// A line that stays silent for half a minute (or silence ms) is given up and tried once more
async function download(url, onBytes = () => {}, halt = {on: false, stops: new Set()}, {again = true, silence = 30000} = {}) {
  const stop = new AbortController(); halt.stops.add(stop); let quiet = 0; const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), silence); }; alive();
  try {
    const r = await fetch(url, {signal: stop.signal}); if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), {sure: true}); if (!r.body) { const b = await r.arrayBuffer(); onBytes(b.byteLength); return b; }
    const chunks = [], reader = r.body.getReader(); let n = 0; for (;;) { const {done, value} = await reader.read(); alive(); if (done) break; chunks.push(value); n += value.length; onBytes(n); }
    const all = new Uint8Array(n); let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; } return all.buffer;
  } catch (e) { if (again && !e.sure && !halt.on) { onBytes(0); return download(url, onBytes, halt, {again: false, silence}); } throw e; } finally { clearTimeout(quiet); halt.stops.delete(stop); }
}
const sumOf = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x => x.toString(16).padStart(2, '0')).join(''), sums = () => globalThis.crypto?.subtle ? globalThis.CLAUDEFISH_SUMS : null;
// Whether these are really the engine and the net, and not the page of some hotel's Wi-Fi. Where that can't be found out they count as good.
async function genuine(p) { const want = sums(); if (want) for (const k of ['wasm', 'net']) if (!(await sumOf(p[k])).startsWith(want[k])) return false; return true; }
// An update mostly changes the small file only. The net that the version before has left here is used again, if it is the very same one.
async function sameNet(db) { const want = sums(); if (want) for (const r of await within(stored(db, 'readonly', s => s.getAll()), 5000) || []) if (r?.net && (await sumOf(r.net)).startsWith(want.net)) return r.net; return null; }
async function fetchParts(progress, anew = false) {
  const db = await within(cupboard(), 1500), old = anew ? null : await within(stored(db, 'readonly', s => s.get(KEEP)), 5000); if (old && old.wasm && old.net) { progress(1); return {wasm: old.wasm, net: old.net, db, kept: true}; }
  const have = anew ? null : await sameNet(db).catch(() => null); let a = 0, b = have ? have.byteLength : 0; const halt = {on: false, stops: new Set()}, show = () => { if (!halt.on) progress(Math.min(0.99, (a + b) / SIZE)); };
  try { const [wasm, net] = await Promise.all([download(FILES.wasm, n => { a = n; show(); }, halt), have || download(FILES.net, n => { b = n; show(); }, halt)]), got = {wasm, net, db, sure: true}; if (!await genuine(got)) throw new Error('the engine arrived damaged'); progress(1); return got; } catch (e) { halt.on = true; for (const s of halt.stops) s.abort(); throw e; }  // one file without the other is no use
}
// In the program for the computer (src/app.cpp) the full-strength engine works outside the browser. It joins the crew for the orders that name a power:
// so many times as many positions as the copy in the browser would look at. Everywhere else, and when the program has been closed, the copies here do them.
const home = globalThis.CLAUDEFISH_HOME, usual = () => crew.filter(w => !w.strong), fits = (w, job) => !!w.strong === !!(job.order.power && crew.length > usual().length), hears = new Set();
// The program was closed, or the computer fell asleep in the middle of a search: the strong engine has left the crew. As soon as the program answers again,
// it joins again. Whoever listens (Engine.hear) is told when it really does not answer (false), and when it is back (true).
let calling = 0, told = false; const say = on => { if (told === on) return; told = on; for (const f of hears) f(!on); };
const call = () => { calling ||= setTimeout(async () => { calling = 0; try { if (!(await fetch('version.js', {cache: 'no-store', signal: AbortSignal.timeout?.(8000)})).ok) throw 0; } catch { say(true); return call(); } if (crew.length === usual().length) { enlist(new Outside(), true); next(); } say(false); }, 3000); };
class Outside {
  postMessage({id, power, fen, moves = [], lines = 1, depth = 0, nodes = 0, ms = 0}) {
    const line = this.line = new AbortController(), body = [[Math.max(1, lines), depth, Math.round(nodes * power), ms].join(' '), fen, moves.join(' ')].join('\n');
    fetch('engine', {method: 'POST', headers: {'X-Claudefish': '1'}, body, signal: line.signal}).then(r => r.json()).then(r => this.onmessage({data: {...r, id}})).catch(e => { if (!line.signal.aborted) this.onerror(e); });
  }
  terminate() { this.line?.abort(); }
}
function enlist(worker, strong = false) {
  const w = {worker, strong, busy: null, clock: 0}; crew.push(w);
  w.worker.onmessage = ({data}) => { const job = w.busy; if (!job || job.id !== data.id) return; if (data.error && job.load) return fire(w, new Error(data.error)); w.busy = null; clearTimeout(w.clock); data.error ? job.fail(new Error(data.error)) : job.done(data); next(); };
  w.worker.onerror = w.worker.onmessageerror = e => { e.preventDefault?.(); fire(w, new Error(e.message || 'the engine could not start')); }; return w;
}
function hire() {
  const w = enlist(new Worker('worker.js')); return new Promise((done, fail) => { give(w, {id: ++counter, load: true, done, fail, order: {do: 'load', wasm: parts.wasm, net: parts.net}}, 90000); });
}
// The only copy has to start: a phone that is short of memory for a moment gets two more tries. The stored files are to blame only if they are not genuine.
async function first() {
  for (let n = 0; ; n++) try { return await hire(); } catch (e) { if (!parts.sure && !(parts.sure = await genuine(parts))) throw Object.assign(e, {damaged: true}); if (n >= 2) throw e; await new Promise(ok => setTimeout(ok, 1500 * (n + 1))); }
}
// Hands over a piece of work. A copy that does not answer in a very long time is replaced, but not when the phone was asleep in between.
function give(w, job, span) { w.busy = job; const watch = () => { const due = Date.now() + span; w.clock = setTimeout(() => { if (w.busy !== job) return; if (Date.now() - due > 5000) watch(); else fire(w, new Error('the engine does not answer')); }, span); }; watch(); w.worker.postMessage({...job.order, id: job.id}); }
const failAll = e => { loading = null; share = 0; ears.clear(); for (const j of queue.splice(0)) j.fail(e); };
// A copy that could not start, died or does not answer leaves the crew. Its work goes to another copy, once. Without any copy everything that waits fails, and the next load() starts anew. Whoever wanted a new copy hears of it and sees to the rest.
function fire(w, e) {
  const at = crew.indexOf(w), job = w.busy; if (at < 0) return; crew.splice(at, 1); w.busy = null; clearTimeout(w.clock); w.worker.terminate();
  if (job && !job.load && !job.again) { job.again = true; queue.unshift(job); } else if (job) job.fail(e); if (w.strong) call(); if (usual().length) return next(); if (job?.load) return; if (!parts) return failAll(e); first().then(next, failAll);
}
function next() {
  const here = usual(); for (const w of crew) {
    if (w.busy || !queue.length) continue;
    // The first copy keeps itself free for the game when there are others.
    let at = -1; queue.forEach((j, i) => { if (fits(w, j) && !(w === here[0] && here.length > 1 && j.rank > 1 && here.some(o => o !== w && !o.busy)) && (at < 0 || j.rank < queue[at].rank)) at = i; });
    if (at < 0) continue; const job = queue.splice(at, 1)[0], o = job.order; give(w, job, 30000 + (o.ms || 0) * 2 + (o.nodes || 0) * (w.strong && o.power || 1) / 5);  // only the strong engine looks at power times as much
  }
}
// rank 0: the opponent's move, 1: what the player is waiting for, 2: a review, 3: work ahead while nobody is waiting
const ask = (order, rank = 1, group = '') => new Promise((done, fail) => { queue.push({id: ++counter, order, rank, group, done, fail}); usual().length || loading ? next() : Engine.load().catch(() => {}); });
const late = () => Object.assign(new Error('no longer needed'), {dropped: true});
function drop(group) {
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].group === group) queue.splice(i, 1)[0].fail(late());
  for (const w of crew) if (w.strong && w.busy?.group === group) { const job = w.busy; w.busy = null; clearTimeout(w.clock); w.worker.terminate(); job.fail(late()); setTimeout(next); }  // its searches are long, but it can stop in the middle
}
const Engine = {
  // Everybody who waits hears how far the download is, also those who come later
  load(progress = () => {}) {
    if (share < 1) { ears.add(progress); if (share) progress(share); } const tell = x => { share = x; for (const f of ears) f(x); if (x === 1) ears.clear(); };
    return loading ||= (async () => {
      const keep = () => { const p = parts; if (!p.kept) { p.kept = true; stored(p.db, 'readwrite', s => { s.clear(); return s.put({wasm: p.wasm, net: p.net}, KEEP); }); } };  // takes the place of what was there
      share = 0; parts ||= await fetchParts(tell); tell(1);
      try { await first(); } catch (e) { if (!e.damaged) { keep(); throw e; } parts = null; share = 0; parts = await fetchParts(tell, true); tell(1); await first(); }  // what was kept is damaged: once more from the server
      if (home && crew.length === usual().length) enlist(new Outside(), true); keep(); next();
    })().catch(e => { failAll(e); throw e; });
  },
  get size() { return usual().length; }, get ready() { return usual().some(w => !w.busy?.load); }, get threads() { return crew.length > usual().length ? home.threads : 0; }, get share() { return share; },
  // More copies make reviews faster; each needs about 80 MB of memory.
  async grow(n) { const cores = navigator.hardwareConcurrency || 2, phone = matchMedia('(pointer: coarse)').matches; n = Math.min(n, phone ? 2 : 4, Math.max(1, cores - 1)); while (parts && usual().length < n) { try { await hire(); } catch { break; } } next(); },
  search: (order, rank, group) => ask({do: 'search', ...order}, rank, group),
  play: order => ask({do: 'play', ...order}, 0),
  hear(f) { hears.add(f); }, drop, download,
};
globalThis.Engine = Engine;
})();
