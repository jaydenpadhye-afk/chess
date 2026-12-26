// Runs one copy of the engine. Messages in: {id, do: 'load' | 'search' | 'play' | 'new', ...}; every one is answered with {id, ...} or {id, error}.
let engine, memory, text;
const view = () => new DataView(memory.buffer);
// The few services of the operating system that the compiled engine asks for.
const system = {
  clock_time_get: (id, precision, out) => { view().setBigUint64(out, BigInt(Math.round(performance.now() * 1e6)), true); return 0; },
  fd_write: (fd, parts, n, out) => { let total = 0; for (let i = 0; i < n; i++) total += view().getUint32(parts + 8 * i + 4, true); view().setUint32(out, total, true); return 0; },
  environ_sizes_get: (a, b) => { view().setUint32(a, 0, true); view().setUint32(b, 0, true); return 0; },
  proc_exit: code => { throw new Error('the engine stopped (' + code + ')'); },
};
const imports = {wasi_snapshot_preview1: new Proxy(system, {get: (o, k) => o[k] || (() => 0)})};
const HEAD = 18;  // web/pack.py puts the net into a WebAssembly module: this many bytes come before the data
async function unzip(bytes) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
  return new Uint8Array(await out.arrayBuffer());
}
// Undoes web/pack.py: writes the net, exactly as the program uses it, to the engine's memory.
function restore(raw, net) {
  const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), {zones, row, step, attFrom, attTo} = head;
  const count = zones * row, low = raw.subarray(4 + n), high = low.subarray(count), w = new Int16Array(net.buffer, net.byteOffset, count);
  for (let z = 0; z < zones; z++) {
    const from = z ? (z % 4 ? row : 4 * row) : 0;
    for (let i = z * row, end = i + row; i < end; i++) { const v = low[i] | high[i] << 8, d = (v >> 1) ^ -(v & 1); w[i] = from ? w[i - from] + d : d; }
  }
  if (step > 1) for (let i = 0; i < count; i++) w[i] *= step;
  const rest = high.subarray(count), att = attTo - attFrom, between = attFrom - 2 * count;
  for (let i = 0; i < att; i++) { const v = rest[i]; net[attFrom + i] = (v >> 1) ^ -(v & 1); }
  net.set(rest.subarray(att, att + between), 2 * count); net.set(rest.subarray(att + between), attTo);
}
const put = s => { const b = new TextEncoder().encode(s + '\0'); new Uint8Array(memory.buffer, text, b.length).set(b); };
const get = () => { const u = new Uint8Array(memory.buffer, text, 65536); return new TextDecoder().decode(u.subarray(0, u.indexOf(0))); };
const place = ({fen, moves = []}) => { put(fen + '|' + moves.join(' ')); if (engine.position() !== moves.length) throw new Error('illegal position or move'); };
const jobs = {
  async load({wasm, net, hash = 16}) {
    const {instance} = await WebAssembly.instantiate(wasm, imports);
    engine = instance.exports; memory = engine.memory; engine._initialize(); engine.start(hash); text = engine.buffer();
    const raw = await unzip(new Uint8Array(net).subarray(HEAD)); restore(raw, new Uint8Array(memory.buffer, engine.netData(), engine.netBytes())); engine.netDone(); return {};
  },
  search(job) {
    if (job.fresh) engine.newGame(); place(job); const t = performance.now(); engine.search(job.lines ?? 1, job.depth || 0, job.nodes || 0, job.ms || 0);
    const [first, ...rest] = get().trim().split('\n'), [depth, nodes] = first.split(' ').map(Number);
    return {depth, nodes, ms: performance.now() - t, lines: rest.map(l => { const [kind, value, d, ...pv] = l.split(' '); return {[kind]: +value, depth: +d, pv}; })};
  },
  play(job) { if (job.level >= 1800) engine.newGame(); place(job); engine.playLevel(job.level, job.seed || 0); return {move: get()}; },  // a strong level is a very short look: what an earlier long one has left behind would make it far too strong
  new() { engine.newGame(); return {}; },
};
onmessage = async ({data}) => { try { postMessage({id: data.id, ...await jobs[data.do](data)}); } catch (e) { postMessage({id: data.id, error: String(e && e.message || e)}); } };
