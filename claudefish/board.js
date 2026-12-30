// The chess board: shows positions with moving pieces, takes moves by tap or drag, draws highlights, arrows and badges.
(() => {
const R = globalThis.Rules, el = (cls, parent) => { const e = document.createElement('div'); e.className = cls; if (parent) parent.append(e); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
class Board {
  // onMove(move) is called with a legal move; mine: the colour the player may move ('w', 'b', 'both' or '' for nobody)
  constructor(host, {onMove = () => {}, onTap = () => {}, coords = true} = {}) {
    Object.assign(this, {onMove, onTap, pos: null, flip: false, mine: '', premoves: false, chosen: -1, pre: null, men: new Map()});
    const b = this.root = el('board', host); b.tabIndex = 0; b.setAttribute('role', 'application'); b.setAttribute('aria-label', 'Chess board. Arrow keys move the cursor, Enter picks up and puts down a piece.');
    this.marks = el('layer marks', b); this.names = el('layer names', b); this.dots = el('layer dots', b); this.pieces = el('layer pieces', b);
    this.lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.lines.setAttribute('viewBox', '0 0 80 80'); this.lines.setAttribute('class', 'layer lines'); this.lines.setAttribute('aria-hidden', 'true'); b.append(this.lines); this.badges = el('layer badges', b);
    this.voice = el('hidden', b); this.voice.setAttribute('aria-live', 'polite'); this.coords(coords);
    b.addEventListener('pointerdown', e => this.down(e)); b.addEventListener('pointermove', e => this.drag(e)); b.addEventListener('pointerup', e => this.up(e)); b.addEventListener('pointercancel', () => this.endDrag()); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => this.key(e)); b.addEventListener('blur', () => { this.cursor = -1; this.paint(); });
  }
  xy(s) { const f = s & 7, r = s >> 3; return this.flip ? [7 - f, r] : [f, 7 - r]; }
  put(e, s) { const [x, y] = this.xy(s); e.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }
  at(e) { const r = this.root.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); if (x < 0 || y < 0 || x > 7 || y > 7) return -1; return this.flip ? y * 8 + 7 - x : (7 - y) * 8 + x; }
  coords(on) { this.showCoords = on; this.names.textContent = ''; if (!on) return; for (let i = 0; i < 8; i++) { const a = el('rank ' + (i % 2 ? 'on-dark' : 'on-light'), this.names), b = el('file ' + (i % 2 ? 'on-light' : 'on-dark'), this.names); a.style.top = b.style.left = i * 12.5 + '%'; a.textContent = this.flip ? i + 1 : 8 - i; b.textContent = 'abcdefgh'[this.flip ? 7 - i : i]; } }
  turn(flip) { if (this.flip === flip) return; this.flip = flip; this.coords(this.showCoords); this.root.classList.add('still'); for (const [s, e] of this.men) this.put(e, s); this.paint(); this.arrows(this.last?.arrows || []); requestAnimationFrame(() => requestAnimationFrame(() => this.root.classList.remove('still'))); }
  // Shows a position. Pieces that moved glide to their new squares. keep: a piece the player has picked up stays picked up
  set(pos, {animate = true, keep = false} = {}) {
    const old = this.men, now = new Map(), left = [], want = []; this.pos = pos;
    for (const [s, e] of old) if (pos.board[s] === e.pc) now.set(s, e); else left.push([s, e]);
    for (let s = 0; s < 64; s++) if (pos.board[s] && !now.has(s)) want.push(s);
    this.root.classList.toggle('still', !animate || calm.matches || left.length > 6);
    // Pair every new square with the nearest piece of the same kind that has left its square.
    const pairs = []; for (const s of want) for (const [f, e] of left) if (e.pc === pos.board[s]) pairs.push([Math.hypot((s & 7) - (f & 7), (s >> 3) - (f >> 3)), s, e, f]);
    pairs.sort((a, b) => a[0] - b[0]); const used = new Set(), moved = [];
    for (const [, s, e] of pairs) if (!now.has(s) && !used.has(e)) { now.set(s, e); used.add(e); e.classList.add('gliding'); e.was = pairs.find(x => x[2] === e && x[1] === s)[3]; this.put(e, s); clearTimeout(e.rest); e.rest = setTimeout(() => e.classList.remove('gliding'), 160); moved.push([e, s]); }
    // A piece leaves a short trail; a captured one grows and fades away under the one that took it, also when that one was dropped by hand
    const glides = used.size && !this.root.classList.contains('still'), fades = used.size && animate && !calm.matches && left.length <= 6; if (glides) for (const [e, s] of moved) this.trail(e.was, s, e.pc < 'a');
    for (const [s, e] of left) if (!used.has(e)) { if (fades) { const [x, y] = this.xy(s); e.style.transformOrigin = `${x * 100 + 50}% ${y * 100 + 50}%`; e.classList.add('gone'); setTimeout(() => e.remove(), 340); } else e.remove(); }
    for (const s of want) if (!now.has(s)) { const e = el('man', this.pieces); e.pc = pos.board[s]; e.style.backgroundImage = `url("${Pieces.url[(e.pc < 'a' ? 'w' : 'b') + e.pc.toLowerCase()]}")`; this.put(e, s); now.set(s, e); }
    if (this.press && now.get(this.press.s) !== old.get(this.press.s)) { this.press = null; this.over = -1; } for (const [s, e] of now) if (e.classList.contains('held') && !this.press?.moving) { e.classList.remove('held', 'touch'); this.put(e, s); }
    if (!keep || now.get(this.chosen) !== old.get(this.chosen)) this.chosen = -1; this.men = now; this.closePicker(); this.paint(); return this;
  }
  trail(from, to, white) {
    const [a, b] = this.xy(from), [c, d] = this.xy(to), long = Math.hypot(c - a, d - b), e = document.createElement('div'); e.className = 'trail' + (white ? ' white' : ''); const n = Math.min(long, 1.6); this.pieces.prepend(e);
    e.style.cssText = `width:${n * 12.5}%;left:${(c + .5 - n) * 12.5}%;top:${(d + .5) * 12.5 - 4}%;transform:rotate(${Math.atan2(d - b, c - a)}rad)`; setTimeout(() => e.remove(), 200);
  }
  // look: {last: [from, to], tint: colour for those squares, badge: [square, svg], arrows: [{from, to, colour}], glow: {square: colour}, check: square}
  show(look = {}) { this.last = look; this.landing = !!this.pieces.querySelector('.gliding') && !this.root.classList.contains('still'); this.paint(); this.landing = false; this.arrows(look.arrows || []); return this; }
  paint() {
    const {last, tint, glow = {}, check, badge} = this.last || {}; this.marks.textContent = this.dots.textContent = this.badges.textContent = '';
    const mark = (s, cls, colour) => { const e = el('mark-square ' + cls, this.marks); this.put(e, s); if (colour) e.style.background = colour; };
    if (last) for (const s of last) if (s >= 0) mark(s, 'last', tint);
    for (const [s, c] of Object.entries(glow)) mark(+s, '', c);
    if (check >= 0) mark(check, 'check'); if (this.chosen >= 0) mark(this.chosen, 'chosen'); if (this.pre) for (const s of [this.pre.from, this.pre.to]) mark(s, 'pre'); if (this.over >= 0) mark(this.over, 'over');
    if (this.chosen >= 0 && this.pos) { const seen = new Set(); for (const m of this.targets(this.chosen)) if (!seen.has(m.to)) { seen.add(m.to); this.put(el(this.pos.board[m.to] || m.kind === 'ep' ? 'ring' : 'dot', this.dots), m.to); } }
    if (badge) { const e = el('badge', this.badges); this.put(e, badge[0]); e.innerHTML = badge[1]; const key = badge.join() + R.toFen(this.pos); if (this.fresh?.[0] !== key) this.fresh = [key, performance.now() + (this.landing ? 50 : 0)]; e.style.setProperty('--wait', this.fresh[1] - performance.now() + 'ms'); const [x, y] = this.xy(badge[0]); e.classList.toggle('at-edge', x === 7); e.classList.toggle('at-top', y === 0); }
    if (this.cursor >= 0) mark(this.cursor, 'cursor');
  }
  arrows(list) {
    const NS = 'http://www.w3.org/2000/svg'; this.lines.textContent = '';
    for (const {from, to, colour = '#ffaa00cc'} of list) {
      const [x1, y1] = this.xy(from).map(v => v * 10 + 5), [x2, y2] = this.xy(to).map(v => v * 10 + 5), dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1), p = document.createElementNS(NS, 'path');
      const w = 1.1, h = 2.6, n = 3.6;  // half width of the shaft, half width and length of the head
      const local = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l; return {l, f: (a, b) => `${(ax + ux * a - uy * b).toFixed(2)} ${(ay + uy * a + ux * b).toFixed(2)}`}; };
      if ((dx === 10 && dy === 20) || (dx === 20 && dy === 10)) {  // a knight's arrow goes round the corner
        const cx = dy > dx ? x1 : x2, cy = dy > dx ? y2 : y1, a = local(x1, y1, cx, cy), b = local(cx, cy, x2, y2), side = Math.sign((cx - x1) * (y2 - cy) - (cy - y1) * (x2 - cx));
        p.setAttribute('d', `M${a.f(3.6, -w * side)}L${a.f(a.l + w, -w * side)}L${b.f(b.l - n, -w * side)}L${b.f(b.l - n, -h * side)}L${b.f(b.l, 0)}L${b.f(b.l - n, h * side)}L${b.f(b.l - n, w * side)}L${b.f(w, w * side)}L${a.f(3.6, w * side)}Z`);
      } else { const a = local(x1, y1, x2, y2); p.setAttribute('d', `M${a.f(3.6, -w)}L${a.f(a.l - n, -w)}L${a.f(a.l - n, -h)}L${a.f(a.l, 0)}L${a.f(a.l - n, h)}L${a.f(a.l - n, w)}L${a.f(3.6, w)}Z`); }
      p.setAttribute('fill', colour); this.lines.append(p);
    }
  }
  own(s) { const c = R.colourOf(this.pos?.board[s]); return !!c && (this.mine === 'both' ? c === this.pos.turn : c === this.mine); }
  myTurn() { return this.mine === 'both' || (!!this.mine && this.pos?.turn === this.mine); }
  // Legal moves of a piece; while the opponent thinks, all moves it could make on an open board (for a move in advance)
  targets(s) {
    if (this.myTurn()) return (this.legal ||= new WeakMap()).get(this.pos)?.filter(m => m.from === s) || (this.legal.set(this.pos, R.legal(this.pos)), this.legal.get(this.pos).filter(m => m.from === s));
    if (!this.premoves) return [];
    const pc = this.pos.board[s], bare = Array(64).fill(''); bare[s] = pc; const out = R.attacksFrom(bare, s).slice(), up = this.mine === 'w' ? 8 : -8;
    if (pc.toLowerCase() === 'p') { out.push(s + up); if (s >> 3 === (this.mine === 'w' ? 1 : 6)) out.push(s + 2 * up); } if (pc.toLowerCase() === 'k' && (s === 4 || s === 60)) out.push(s + 2, s - 2);
    return out.map(to => ({from: s, to, promo: ''}));
  }
  down(e) {
    if (this.picker) { e.preventDefault(); this.closePicker(); this.chosen = -1; return this.paint(); }  // a tap beside the choice takes the pawn back
    if (e.button || this.press?.moving) return; const s = this.at(e); if (s < 0 || !this.pos) return; this.cursor = -1;  // a second finger does not disturb a drag
    if (this.pre) { this.pre = null; this.paint(); }
    if (this.chosen >= 0 && s !== this.chosen && this.targets(this.chosen).some(m => m.to === s)) { this.press = null; e.preventDefault(); return this.go(this.chosen, s); }
    if (!this.own(s) || (!this.myTurn() && !this.premoves)) { if (this.chosen >= 0) { this.chosen = -1; this.paint(); } this.onTap(s); return; }
    e.preventDefault(); this.root.setPointerCapture(e.pointerId); this.press = {s, x: e.clientX, y: e.clientY, again: this.chosen === s, id: e.pointerId, touch: e.pointerType !== 'mouse'}; this.chosen = s; this.paint();
  }
  drag(e) {
    const d = this.press; if (!d || e.pointerId !== d.id) return; const man = this.men.get(d.s); if (!man) return;
    if (!d.moving && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.moving = true; man.classList.add('held'); man.classList.toggle('touch', d.touch);
    const r = this.root.getBoundingClientRect(), q = r.width / 8; man.style.transform = `translate(${e.clientX - r.left - q / 2}px, ${e.clientY - r.top - q / 2}px)`;
    const o = this.at(e); if (o !== this.over) { this.over = o; this.paint(); }
  }
  up(e) {
    const d = this.press; if (!d || e.pointerId !== d.id) return; const s = this.at(e); this.press = null; this.over = -1;
    if (!d.moving) { if (d.again) { this.chosen = -1; } this.paint(); return; }
    const man = this.men.get(d.s), good = s !== d.s && s >= 0 && this.targets(d.s).some(m => m.to === s); if (good) this.root.classList.add('still'); man.classList.remove('held', 'touch'); this.put(man, d.s);  // a piece that cannot go there glides back
    if (good) this.go(d.s, s, true); else { if (s !== d.s) this.chosen = -1; this.paint(); }
    if (good) requestAnimationFrame(() => requestAnimationFrame(() => this.root.classList.remove('still')));
  }
  endDrag() { const d = this.press; this.press = null; this.over = -1; if (d?.moving) { const man = this.men.get(d.s); man?.classList.remove('held', 'touch'); if (man) this.put(man, d.s); } this.paint(); }
  go(from, to, dropped = false) {
    const moves = this.targets(from).filter(m => m.to === to); if (!moves.length) return;
    if (!this.myTurn()) { this.pre = {from, to}; this.chosen = -1; this.paint(); return; }
    if (moves.length > 1) return this.pick(moves, m => this.commit(m, dropped)); this.commit(moves[0], dropped);
  }
  commit(m, dropped) { this.chosen = -1; this.dropped = dropped; this.onMove(m); }
  // The move made in advance, if it is possible now
  takePremove() { const p = this.pre; this.pre = null; if (!p) return null; this.paint(); return R.legal(this.pos).find(m => m.from === p.from && m.to === p.to && (!m.promo || m.promo === 'q')) || null; }
  pick(moves, done) {
    this.closePicker(); let meant = false;  // the tap that made the move also ends on the picker and must not choose anything
    const m = moves[0], [x, y] = this.xy(m.to), box = this.picker = el('picker', this.root); box.style.left = x * 12.5 + '%'; box.style[y ? 'bottom' : 'top'] = 0; box.classList.toggle('from-below', !!y);
    for (const t of 'qnrb') { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', {q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop'}[t]); b.style.backgroundImage = `url("${Pieces.url[(m.piece < 'a' ? 'w' : 'b') + t]}")`; b.onpointerdown = e => { e.stopPropagation(); meant = true; }; b.onclick = e => { e.stopPropagation(); if (e.detail && !meant) return; this.closePicker(); if (!e.detail) this.root.focus({preventScroll: true}); done(moves.find(k => k.promo === t)); }; box.append(b); }
    const off = document.createElement('button'); off.type = 'button'; off.className = 'cancel'; off.setAttribute('aria-label', 'Cancel'); off.innerHTML = Icons.icon('close'); off.onpointerdown = e => { e.stopPropagation(); meant = true; }; off.onclick = e => { e.stopPropagation(); if (e.detail && !meant) return; this.closePicker(); this.chosen = -1; this.paint(); }; box.append(off); box.firstChild.focus({preventScroll: true});
  }
  closePicker() { this.picker?.remove(); this.picker = null; }
  key(e) {
    if (e.key === 'Escape' && this.picker) { e.preventDefault(); e.stopPropagation(); this.closePicker(); this.chosen = -1; this.paint(); return this.root.focus({preventScroll: true}); }
    if (e.target !== this.root || !this.pos) return; const d = {ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[e.key];
    const say = s => { const pc = this.pos.board[s]; this.voice.textContent = R.nameOf(s) + (pc ? `, ${pc < 'a' ? 'white' : 'black'} ${{p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'}[pc.toLowerCase()]}` : ''); };
    if (d && (this.cursor >= 0 || e.shiftKey || this.mine && d[1])) { e.preventDefault(); e.stopPropagation(); const k = this.flip ? -1 : 1, from = this.cursor >= 0 ? this.cursor : this.flip ? 51 : 12, t = this.cursor >= 0 ? R.step(from, d[0] * k, d[1] * k) : from; if (t >= 0) this.cursor = t; this.paint(); say(this.cursor); }
    else if ((e.key === 'Enter' || e.key === ' ') && this.cursor >= 0) { e.preventDefault(); const s = this.cursor; if (!this.mine) return this.onTap(s); if (this.chosen >= 0 && this.targets(this.chosen).some(m => m.to === s)) this.go(this.chosen, s); else { this.chosen = this.own(s) && this.chosen !== s ? s : -1; this.paint(); } }
    else if (e.key === 'Escape') { this.chosen = this.cursor = -1; this.pre = null; this.closePicker(); this.paint(); }
  }
}
globalThis.Board = Board;
})();
