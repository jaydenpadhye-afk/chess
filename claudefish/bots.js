// The player's own bots: how they play (Bots.move) and the page where they are made (screen 'makebot').
(() => {
const R = globalThis.Rules, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// ---- How a bot plays ----
// A number from 0 to 1 that depends only on what is given: all chance in a game comes from its seed. (Below 1800 a move can also depend on what the engine still remembers.)
const chance = (...a) => { let x = 0x9E3779B9; for (const v of a) { x = Math.imul(x ^ (v >>> 0), 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16; } return (x >>> 0) / 2 ** 32; };
const by = (rows, x) => { let i = 0; while (i + 2 < rows.length && x > rows[i + 1][0]) i++; const [a, u] = rows[i], [b, v] = rows[i + 1]; return u + (v - u) * clamp((x - a) / (b - a), 0, 1); };  // values between the rows of a table
const points = line => 100 * Review.chanceOf(line, 0.0037), V = R.VALUE, low = c => c.toLowerCase();
// What a style likes and avoids, in points of winning chances. ideas: how many moves it thinks of; give: how much a liked move may be worse than the one a player of its strength would choose.
const STYLES = {
  balanced: {ideas: 1, give: 0},
  attacker: {ideas: 5, give: 3.5, take: 1.6, check: 2.6, zone: 1.5, near: 1.1, storm: 1.8, offer: 1.5, threat: 1.2, back: -1.8, queens: -3.5, castle: 0.4},
  solid: {ideas: 5, give: 1.5, take: -0.3, check: -0.8, open: -2.4, loose: -2.6, castle: 3, home: 1.2, shield: -2.2, offer: -4, storm: -1.2, queens: 1.2, zone: -0.2},
  trickster: {ideas: 5, give: 5, threat: 3, offer: 3.2, check: 1, second: 2, trap: 0.22, loose: 0.5, queens: -1.5, zone: 0.4, back: 0.3},
};
// How much stronger or weaker a bot has to play so that it is as strong as it says: [level, change]. Found in games of 40 against the normal player of the same level (800, 1400, 2000).
// The plain bot is that player itself. From 1800 on a bot chooses in another way (see move), hence the steps there.
const TUNE = {balanced: [[400, 0], [2600, 0]], attacker: [[400, 0], [2600, 0]], solid: [[400, 0], [1799, 0], [1800, 100], [2600, 100]], trickster: [[400, 0], [800, 0], [1400, 60], [1799, 60], [1800, 330], [2600, 330]],
  rarely: [[400, -275], [800, -275], [1400, -210], [1799, -210], [1800, -450], [2600, -450]], often: [[400, 150], [800, 150], [1400, 30], [1799, 30], [1800, 150], [2600, 150]]};
// Big mistakes per move that are normal at a level
const slips = level => clamp(0.25 * Math.exp(-(level - 600) / 500), 0.004, 0.25);
// What a move does, in the words of the styles
function traits(p, m, q) {
  const c = p.turn, foe = R.other(c), k = low(m.piece || p.board[m.from]), king = R.kingOf(p.board, foe), mine = R.kingOf(p.board, c), far = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3))), up = c === 'w' ? 1 : -1, rise = ((m.to >> 3) - (m.from >> 3)) * up, full = p.board.filter(Boolean).length > 14, t = {};
  const zone = (board, s) => R.attacksFrom(board, s).filter(x => far(x, king) <= 1).length, take = m.captured ? low(m.captured) : '', check = R.inCheck(q);
  t.take = take ? 0.4 + V[take] / 6 : 0; t.check = check ? 1 : 0; t.queens = take === 'q' && k === 'q' ? 1 : 0; t.castle = m.kind === 'castle' ? 1 : 0;
  t.zone = k === 'k' || k === 'p' ? 0 : clamp((zone(q.board, m.to) - zone(p.board, m.from)) / 2, -1, 1.5); t.near = 'nbrq'.includes(k) ? clamp((far(m.from, king) - far(m.to, king)) / 3, -0.6, 1) : 0;
  t.back = rise < 0 && k !== 'k' && !take ? 1 : 0; t.home = 'nb'.includes(k) && (m.from >> 3) === (c === 'w' ? 0 : 7) && rise > 0 ? 1 : 0;
  const side = Math.abs((m.to & 7) - (king & 7)) <= 2, own = Math.abs((m.from & 7) - (mine & 7)) <= 1 && full; t.storm = k === 'p' && full && side && !own && (c === 'w' ? m.to >> 3 : 7 - (m.to >> 3)) >= 3 ? 1 : 0; t.shield = k === 'p' && own && Math.abs((mine & 7) - 3.5) > 1 ? 1 : 0;
  t.open = full && k === 'p' && take ? 1 : 0; let worst = 0; for (let s = 0; s < 64; s++) { const x = q.board[s]; if (!x || R.colourOf(x) !== c || low(x) === 'k' || low(x) === 'p') continue; const a = R.attackers(q.board, s, foe); if (!a.length) continue; const least = Math.min(...a.map(y => V[low(q.board[y])] || 9)), v = V[low(x)], safe = R.attackers(q.board, s, c).length; worst = Math.max(worst, safe ? v - least : v); }
  t.loose = clamp(worst / 3, 0, 2); const paid = take ? V[take] : 0; t.offer = worst - paid >= 2 ? 1 : 0;
  t.threat = 0; if (!check) { const n = {...q, turn: c, ep: -1}; for (const x of R.legal(n)) if (x.captured && low(x.captured) !== 'p') t.threat = Math.max(t.threat, clamp(R.exchange(n, x) / 4, 0, 1.2)); }
  return t;
}
const liking = (style, t) => Object.entries(t).reduce((a, [k, v]) => a + (style[k] || 0) * v, 0);
// The first moves: as the player has chosen, then what is known, and attackers and tricksters like a gambit
function opening(b, level, p, moves, seed) {
  const n = moves.length, set = x => x && x !== 'any' && R.fromUci(p, x) ? x : ''; if (!n && set(b.white)) return b.white; if (n === 1 && moves[0] === 'e2e4' && set(b.e4)) return b.e4; if (n === 1 && moves[0] === 'd2d4' && set(b.d4)) return b.d4;
  const mine = (n % 2 ? (moves[0] === 'e2e4' && moves[1] === b.e4) || (moves[0] === 'd2d4' && moves[1] === b.d4) : moves[0] === b.white) ? 4 : 0, stay = (level >= 2400 ? 14 : level >= 1600 ? 10 : level >= 1000 ? 6 : 3) + mine, book = n < stay ? Review.bookAt(p) : null; if (!book || !book.next.length) return '';
  const top = book.next[0][1], bold = {attacker: 4, trickster: 5, solid: 0.15}[b.style] || 1, list = book.next.filter(([u, k]) => k >= top * (level >= 1600 ? 0.12 : 0.03) && R.fromUci(p, u)).map(([u, k]) => { const at = Review.bookAt(R.play(p, R.fromUci(p, u))); return [u, (b.style === 'trickster' ? k ** 0.7 : k) * (/Gambit|Attack/.test(at?.name || '') ? bold : 1)]; });
  let x = chance(seed, n, 1) * list.reduce((a, l) => a + l[1], 0); for (const [u, k] of list) { x -= k; if (x <= 0) return u; } return list[0]?.[0] || '';
}
// A mate in one or two moves is always played. This look is exact: a short one of the engine misses the quiet first moves. Mate in two means that no answer holds; the answer that held last time is tried first.
const mated = q => R.inCheck(q) && !R.legal(q).length, holds = (q, r) => { const x = R.play(q, r); return !R.legal(x).some(m => mated(R.play(x, m))); };
function mateSoon(p, legal) {
  for (const m of legal) if (mated(R.play(p, m))) return m; let last = null;
  for (const m of legal) { const q = R.play(p, m), l = R.legal(q), old = last && l.find(r => r.from === last.from && r.to === last.to); if (!l.length || (old && holds(q, old))) continue; last = l.find(r => holds(q, r)); if (!last) return m; }
  return null;
}
// The move of one of the player's bots. Up to 1800 it thinks of a few moves a person of its strength might play and takes the one it likes best;
// from there on it chooses among the engine's best moves after a very short look.
async function move(bot, {p, start = R.START, moves = [], seed = 1}) {
  const b = bot.made || {}, level = clamp(b.level || bot.level || 1200, 400, 2600), n = moves.length, legal = R.legal(p); if (!legal.length) return ''; if (legal.length === 1) return R.uci(legal[0]);
  const mate = mateSoon(p, legal); if (mate) return R.uci(mate); const known = start === R.START ? opening(b, level, p, moves, seed) : ''; if (known) return known;
  const name = STYLES[b.style] ? b.style : 'balanced', style = STYLES[name], how = b.mistakes === 'rarely' || b.mistakes === 'often' ? b.mistakes : 'now', own = clamp(level + by(TUNE[name], level) + (how === 'now' ? 0 : by(TUNE[how], level)), 250, 2900), strong = level >= 1800;
  const order = {fen: start, moves}, luck = k => chance(seed, n, k), nodes = strong ? Math.round(5 * Math.exp(by([[1800, Math.log(80)], [2100, Math.log(180)], [2300, Math.log(340)], [2500, Math.log(750)], [2700, Math.log(2000)], [2900, Math.log(9000)]], own))) : 9000;
  const play = async (at, k, high = 1790) => (await Engine.play({...order, level: Math.round(clamp(at, 250, high)), seed: Math.floor(luck(k) * 2 ** 32)})).move, plain = name === 'balanced' && how === 'now';
  // The engine remembers what it saw. After a long look for a review or the evaluation bar a short one would be far stronger than it should be, so it has to forget that first.
  if (strong) await Engine.search({do: 'new'}, 0); const normal = name === 'balanced' && strong ? await play(own, 10, 2900) : ''; if (plain) return normal || play(own, 10);
  const look = await Engine.search({...order, fresh: strong, lines: Math.min(6, legal.length), nodes}, 0), best = look.lines[0]; if (!best) return '';
  const top = points(best), costs = new Map(look.lines.map(l => [l.pv[0], Math.max(0, top - points(l))])), after = u => R.play(p, R.fromUci(p, u));
  const cost = async u => { if (!costs.has(u)) { const r = await Engine.search({fen: start, moves: [...moves, u], lines: 1, nodes: strong ? nodes : 3000}, 0), l = r.lines[0]; costs.set(u, Math.max(0, top - (l ? points(Review.flip(l)) : 50))); } return costs.get(u); };
  // The usual move and everything else that comes to mind
  let usual, ideas; if (strong) { const near = look.lines.filter(l => top - points(l) <= by([[1800, 4], [2200, 2.5], [2600, 1.5]], level)); ideas = near.map(l => l.pv[0]); usual = ideas[0]; if (normal) { usual = normal; ideas = [usual]; } }
  else { usual = await play(own, 10); ideas = [usual]; for (let k = 1; k < (p.board.filter(Boolean).length > 7 ? style.ideas : 2); k++) {  // with few pieces the look is deep and slow
       const u = await play(own, 10 + k); if (!ideas.includes(u)) ideas.push(u); } }
  const base = await cost(usual), give = style.give * by([[400, 1.6], [1400, 1], [2600, 0.6]], level); let pick = usual, joy = -1e9;
  for (const u of ideas) {
    const c = await cost(u); if (u !== usual && (c > base + give || c < base - Math.max(2, give))) continue;  // about as good as the usual move: a style neither gives away more nor repairs the mistakes of the level
    const t = name === 'balanced' ? {} : traits(p, R.fromUci(p, u), after(u)); if (name === 'trickster') t.second = c > 0.3 && c < 6 ? 1 : 0;
    if (style.trap && c <= base + give && ideas.length > 1) { const seen = {fen: start, moves: [...moves, u]}, q = after(u); if (R.legal(q).length > 2) { const reply = (await Engine.play({...seen, level: clamp(level, 250, 1600), seed: Math.floor(luck(40) * 2 ** 32)})).move, r = await Engine.search({...seen, lines: 4, nodes: 3000}, 0), l = r.lines.find(x => x.pv[0] === reply); t.trap = clamp(points(r.lines[0]) - points(l || r.lines[r.lines.length - 1]), 0, 25); } }
    const j = liking(style, t) - c * (strong ? 1.2 : 0.35) + luck(20 + ideas.indexOf(u)) * (strong ? 2.2 : 1.2); if (j > joy) { joy = j; pick = u; }
  }
  // Mistakes: 'rarely' looks twice before every second bad move, 'often' overlooks something now and then, wherever the game still can be lost
  if (how === 'rarely' && luck(30) < 0.5) {
    if (strong) { const far = {lines: 1, nodes: Math.min(60000, 6 * nodes)}, l = (await Engine.search({...order, ...far}, 0)).lines[0]; if (l.pv[0] !== pick) { const r = (await Engine.search({fen: start, moves: [...moves, pick], ...far}, 0)).lines[0]; if (r && points(l) - points(Review.flip(r)) >= 10) pick = l.pv[0]; } }
    else for (let k = 0; k < 4 && await cost(pick) >= 10; k++) { const u = await play(own + 200, 50 + k); if (await cost(u) < await cost(pick)) pick = u; }
  }
  if (how === 'often' && n > 7 && top > 12 && await cost(pick) < 10 && luck(31) < 0.012 + slips(level)) { const most = by([[400, 50], [1400, 38], [2600, 16]], level); for (let k = 0; k < 6; k++) { const u = await play(Math.min(1500, level - 450), 60 + k), c = await cost(u); if (c >= 9 && c <= most) { pick = u; break; } } }
  return pick;
}
globalThis.Bots = {move, STYLES, TUNE, traits};
if (!globalThis.UI) return;  // tests in Node only need the moves
// ---- The page where a bot is made ----
const {h, art, icon, pic, header, sheet, toast, choice, go, goBack, screens, COATS, water} = globalThis.UI, I = globalThis.Icons, any = l => l[Math.floor(Math.random() * l.length)];
const NAMES = ['Captain Splash', 'Sir Finley', 'Nibbles', 'Baron Bass', 'Lady Gill', 'Snapper', 'Admiral Carp', 'Ziggy', 'Turbo', 'Pickle', 'Mister Haddock', 'Duchess Reef', 'Forky', 'Checkfin', 'Tango', 'Old Barnacle', 'Bubble Trouble', 'Rocky', 'Doctor Hook', 'Nemesis'];
const HELLO = {balanced: 'A bit of everything. Let’s play!', attacker: 'Hide your king. I am coming!', solid: 'Nothing gets past my wall.', trickster: 'Careful. Every gift has a hook in it.'};
const KINDS = [['balanced', 'compass', 'Balanced', 'A bit of everything.'], ['attacker', 'swords', 'Attacker', 'Captures, checks, and a march on your king.'], ['solid', 'tower', 'Solid', 'Keeps its pieces safe and the game calm.'], ['trickster', 'gift', 'Trickster', 'Sets traps and offers gifts.']];
const SLIPS = {rarely: ['Rarely', 'Steady play with few big mistakes.'], now: ['Now and Then', 'Like most players of this strength.'], often: ['Often', 'Plays well, then suddenly overlooks something.']};
// What can be chosen for the fish: title and [name, options for Icons.fish]…
const LOOKS = [
  ['Color', COATS.map(([body, belly, fin], i) => [['Yellow', 'Orange', 'Silver blue', 'Salmon pink', 'Green', 'Brown', 'Teal', 'Purple', 'Pink', 'Gray', 'Blue', 'Red'][i] || 'Color ' + (i + 1), {body, belly, fin}])],
  ['Hat', [['None', ''], ['Cap', 'cap'], ['Headband', 'band'], ['Top hat', 'top'], ['Wizard hat', 'wizard'], ['Graduation cap', 'scholar'], ['Crown', 'crown'], ['Headphones', 'phones'], ['Eye patch', 'patch']].map(([n, hat]) => [n, {hat}])],
  ['Pattern', [['Plain', ''], ['White stripes', '#ffffffd0'], ['Dark stripes', '#0000003d'], ['Gold stripes', '#f7c631d0'], ['Red stripes', '#c93c2ed0']].map(([n, stripes]) => [n, {stripes}])],
  ['Shape', [['Round', 0], ['Oval', 4], ['Long', 8], ['Very long', 12]].map(([n, long]) => [n, {long}])],
  ['Face', [['Smile', {teeth: false, mouth: 'smile'}], ['Teeth', {teeth: true, mouth: 'smile'}], ['Surprised', {teeth: false, mouth: 'o'}]]],
  ['Extras', [['None', {spikes: false, sword: false}], ['Spikes', {spikes: true, sword: false}], ['Sword', {spikes: false, sword: true}], ['Spikes and sword', {spikes: true, sword: true}]]],
  ['Water', water.map((bg, i) => [['Blue', 'Green', 'Violet', 'Deep blue', 'Slate', 'Midnight'][i] || 'Water ' + (i + 1), {bg}])],
];
const someLook = () => { const o = {}; for (const [title, list] of LOOKS) Object.assign(o, (title === 'Extras' || title === 'Pattern' || title === 'Face') && Math.random() < 0.55 ? list[0][1] : any(list)[1]); return o; };
const wears = (look, part) => Object.entries(part).every(([k, v]) => (look[k] ?? ({hat: '', stripes: '', long: 0, teeth: false, mouth: 'smile', spikes: false, sword: false})[k]) === v);
const DICE = '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4.4" fill="currentColor"/>' + [[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.75" fill="#45423f"/>`).join('') + '</svg>';
Bots.DICE = DICE; const faceOf = look => I.uri(I.fish({bg: water[1], ...look})), rank = n => n < 900 ? 'Beginner' : n < 1700 ? 'Intermediate' : n < 2300 ? 'Advanced' : 'Master';
screens.makebot = (root, args = {}) => {
  const list = Store.part('bots').list || {}, old = args.id && list[args.id] && !list[args.id].gone ? list[args.id] : null; if (!old) delete args.id;
  // Everything chosen so far is kept in args, so that nothing is lost when the page loads itself anew
  const d = args.draft ||= old ? {suggest: old.name, ...JSON.parse(JSON.stringify(old)), look: {bg: water[1], ...old.look}, hi: Object.values(HELLO).includes(old.hi) ? '' : old.hi || ''} : {suggest: any(NAMES), name: '', level: Math.round(clamp(Store.level(), 400, 2600) / 50) * 50, style: 'balanced', mistakes: 'now', speed: 'normal', white: 'any', e4: 'any', d4: 'any', look: someLook(), hi: ''};
  const same = () => JSON.stringify({...d, look: {}}) + JSON.stringify(Object.entries(d.look).sort()); let was = args.was ||= same();
  const nameOf = () => (d.name || '').trim() || d.suggest, helloOf = () => (d.hi || '').trim() || HELLO[d.style];
  const face = h('img', {alt: ''}), title = h('h2', {}), rating = h('div', {class: 'rating'}), says = h('span'), hero = h('div', {class: 'hero'}, h('div', {class: 'bot-tank'}, face, h('button', {class: 'bot-dice', 'aria-label': 'Surprise me with another fish', onclick: () => { d.look = someLook(); if (!old && !d.name) { d.suggest = any(NAMES.filter(x => x !== d.suggest)); name.placeholder = d.suggest; } draw(true); }}, art(DICE))), h('div', {}, title, rating, h('div', {class: 'bubble'}, says)));
  const name = h('input', {type: 'text', maxlength: 24, value: d.name, placeholder: d.suggest, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', oninput: e => { d.name = e.target.value; draw(); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }});
  const hi = h('input', {type: 'text', maxlength: 80, value: d.hi, placeholder: HELLO[d.style], autocomplete: 'off', enterkeyhint: 'done', oninput: e => { d.hi = e.target.value; draw(); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); }});
  const rows = LOOKS.map(([title, l]) => { const cells = l.map(([n, part]) => { const img = h('img', {alt: '', draggable: 'false'}), b = h('button', {class: 'bot', 'aria-label': `${title}: ${n}`, onclick: () => { Object.assign(d.look, part); draw(true); }}, img); return {part, img, b}; }); return {cells, el: h('div', {class: 'bot-dress', role: 'group', 'aria-label': title}, h('h3', {}, title), h('div', {class: 'rail'}, cells.map(c => c.b)))}; });
  const near = h('div', {class: 'about-as'}), number = h('b', {class: 'bot-strength'}), slider = h('input', {class: 'strength-slide', type: 'range', min: 400, max: 2600, step: 50, value: d.level, 'aria-label': 'Strength', oninput: e => { d.level = +e.target.value; draw(); }});
  const kinds = KINDS.map(([k, p, n, text]) => { const b = h('button', {class: 'style-card', onclick: () => { d.style = k; hi.placeholder = HELLO[k]; draw(); }}, pic(p), h('b', {}, n), h('small', {}, text)); b.dataset.v = k; return b; }), slip = h('p', {class: 'note'}), hand = text => h('h2', {class: 'h2'}, text);
  function draw(looks = false) {
    title.textContent = nameOf(); rating.textContent = `${d.level} · ${rank(d.level)}`; says.textContent = helloOf(); number.textContent = d.level; slider.style.setProperty('--p', `${(d.level - 400) / 22}%`); slider.setAttribute('aria-valuetext', `${d.level}, ${rank(d.level)}`); slip.textContent = SLIPS[d.mistakes][1]; for (const b of kinds) b.setAttribute('aria-pressed', String(b.dataset.v === d.style));
    const like = UI.stock.reduce((a, b) => Math.abs(b.level - d.level) < Math.abs(a.level - d.level) ? b : a); near.replaceChildren(h('img', {src: like.face, alt: ''}), h('span', {}, 'About as strong as ', h('b', {}, like.name)));
    if (looks) { face.src = faceOf(d.look); for (const r of rows) for (const c of r.cells) { c.img.src = faceOf({...d.look, ...c.part}); c.b.setAttribute('aria-pressed', String(wears(d.look, c.part))); } }
  }
  function save() {
    const part = Store.part('bots'), id = args.id || 'c' + Date.now().toString(36), now = Date.now(), l = part.list ||= {}, {suggest, ...rest} = d; l[id] = {...rest, id, name: nameOf().slice(0, 24), hi: helloOf().slice(0, 80), look: {...d.look}, made: l[id]?.made || now, at: now}; Store.savePart('bots'); args.id = id; const [page, its] = UI.place().at(-2) || []; if (page === 'setup') its.bot = id; if (page === 'match' && its.wish) its[its.wish] = id; d.suggest = l[id].name; was = args.was = same(); globalThis.Awards?.check(); return id;
  }
  function leave() {
    if (same() === was) return goBack(); sheet(args.id ? 'Save Your Changes?' : 'Save Your Bot?', shut => h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: () => { shut(); goBack(); }}, 'Don’t Save'), h('button', {class: 'go', onclick: () => { save(); shut(); toast(`${nameOf()} is saved.`); goBack(); }}, 'Save')));
  }
  const remove = () => sheet(`Delete ${nameOf()}?`, shut => h('div', {class: 'stack'}, h('p', {class: 'note', style: 'text-align:center'}, 'Your games against it stay in your history.'), h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: shut}, 'Keep It'), h('button', {class: 'go red', onclick: () => { const r = Store.part('bots').list[args.id]; r.gone = true; r.at = Date.now(); Store.savePart('bots'); shut(); toast(`${r.name} swam away.`); goBack(); }}, 'Delete'))));
  root.append(header(old ? 'Change Bot' : 'Make a Bot', {onLeft: leave}), h('div', {class: 'scroll'}, h('div', {class: 'wrap'}, hero, h('label', {class: 'field'}, h('span', {}, 'Name'), name), rows.map(r => r.el),
    hand('Strength'), h('div', {class: 'bot-power'}, number, near), slider, hand('Style'), h('div', {class: 'style-cards'}, kinds), hand('Big Mistakes'), choice('Big mistakes', Object.entries(SLIPS).map(([k, [n]]) => [k, n]), d.mistakes, v => { d.mistakes = v; draw(); }), slip, hand('Speed'), choice('Speed', [['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Thinker']], d.speed, v => { d.speed = v; }),
    hand('First Move as White'), choice('First move as White', [['any', 'Any'], ['e2e4', 'e4'], ['d2d4', 'd4'], ['c2c4', 'c4'], ['g1f3', 'Nf3']], d.white, v => { d.white = v; }, 'loose'), hand('Against 1.e4'), choice('Against 1.e4', [['any', 'Any'], ['e7e5', 'e5'], ['c7c5', 'Sicilian'], ['e7e6', 'French'], ['c7c6', 'Caro-Kann']], d.e4, v => { d.e4 = v; }, 'five'), hand('Against 1.d4'), choice('Against 1.d4', [['any', 'Any'], ['d7d5', 'd5'], ['g8f6', 'Nf6']], d.d4, v => { d.d4 = v; }, 'loose'),
    h('label', {class: 'field', style: 'margin-top:24px'}, h('span', {}, 'Greeting'), hi), old && h('button', {class: 'link wide', onclick: remove}, icon('trash'), 'Delete This Bot'))),
    h('footer', {class: 'foot'}, h('div', {class: 'wrap'}, h('button', {class: 'plain', onclick: () => { save(); toast(`${nameOf()} is saved.`); goBack(); }}, 'Save'), h('button', {class: 'go', onclick: () => { const id = save(); if (UI.place().at(-2)?.[0] === 'setup') goBack(); else go('setup', {bot: id}); }}, 'Play'))));
  draw(true); for (const r of rows) { const on = r.cells.find(c => c.b.getAttribute('aria-pressed') === 'true'), box = on?.b.parentNode; if (on) setTimeout(() => { box.scrollLeft = Math.max(0, on.b.offsetLeft - box.offsetLeft - 60); }, 0); }
};
})();
