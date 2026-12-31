// Shared parts of the app: building elements, sounds, screens and the pieces that every page is made of.
(() => {
const R = globalThis.Rules, I = globalThis.Icons, Store = globalThis.Store, {classOf, dayOf} = Store;
// ---- Elements ----
// h('button', {class: 'go', onclick: f}, 'Text', child, ...). Text always stays text; html is only for drawings from icons.js.
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'value') e.value = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  if (tag === 'button' && !e.type) e.type = 'button'; if (tag === 'button') e.type = props?.type || 'button';
  e.append(...kids.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false && x !== '')); return e;
}
const art = (html, cls = '') => { const t = document.createElement('template'); t.innerHTML = html.trim(); const e = t.content.firstElementChild; if (cls) e.classList.add(...cls.split(' ')); return e; };
const icon = (k, cls) => art(I.icon(k), cls), mark = c => art(I.badge(c)), pic = (k, ...a) => art(Art.pic(k, ...a));
// A move with a small figure for the piece: "♞f3"
function moveText(san, white) { const g = /^([NBRQK])(.*)$/.exec(san); return g ? [art(I.figure(g[1].toLowerCase(), white)), g[2]] : [san]; }
// Sentences may name moves ("Nxe5 was better"): the piece letters become figures, too, in the colour of the side whose turn it was (white).
// A move of the other side has a mark that nobody sees in front of it (Coach.FOE).
function sentence(text, white = true) { const out = []; let at = 0; for (const g of text.matchAll(/(\u2060?)\b(?:([NBRQK])([a-h]?[1-8]?x?[a-h][1-8][+#]?)|(O-O(?:-O)?[+#]?|[a-h]-(?:file|pawn)))/g)) { out.push(text.slice(at, g.index), h('span', {class: 'whole'}, g[2] && art(I.figure(g[2].toLowerCase(), g[1] ? !white : white)), g[3] || g[4])); at = g.index + g[0].length; } out.push(text.slice(at)); return out.map(x => typeof x === 'string' ? x.replaceAll('\u2060', '') : x); }
// A move for the ear: "knight f 3 check"
const spoken = s => /^O-O-O/.test(s) ? 'castles queenside' : /^O-O/.test(s) ? 'castles' : s.replace(/^([NBRQK])/, k => ({N: 'knight ', B: 'bishop ', R: 'rook ', Q: 'queen ', K: 'king '})[k]).replace(/x/, ' takes ').replace(/=([NBRQ])/, (_, k) => ' makes a ' + ({N: 'knight', B: 'bishop', R: 'rook', Q: 'queen'})[k]).replace(/\+/, ' check').replace(/#/, ' checkmate').replace(/([a-h])([1-8])/g, '$1 $2');
// ---- Sounds: short wooden knocks, made on the spot ----
const Sound = (() => {
  let ctx; const wake = () => { try { ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { ctx = null; } };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, {capture: true, passive: true});  // phones allow sound only after a finger was lifted
  const env = (node, t, peak, len) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); node.connect(g).connect(ctx.destination); };
  const knock = (at, pitch = 1, loud = 1) => { const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * 0.07), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7); const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), o = ctx.createOscillator(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1500 * pitch; f.Q.value = 1.1; s.connect(f); env(f, t, 0.55 * loud, 0.07); s.start(t); o.frequency.setValueAtTime(330 * pitch, t); o.frequency.exponentialRampToValueAtTime(150 * pitch, t + 0.06); env(o, t, 0.35 * loud, 0.08); o.start(t); o.stop(t + 0.1); };
  const tone = (at, freq, len = 0.3, loud = 0.12) => { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq; env(o, t, loud, len); o.start(t); o.stop(t + len + 0.02); };
  const kinds = {move: () => knock(0), capture: () => { knock(0, 1.35, 1.1); knock(0.045, 0.8, 0.8); }, castle: () => { knock(0); knock(0.11, 0.9); }, check: () => { knock(0, 1.2); tone(0.02, 880, 0.18, 0.1); }, promote: () => { knock(0); tone(0.05, 660, 0.15); tone(0.14, 990, 0.25); }, start: () => { tone(0, 523, 0.18); tone(0.12, 784, 0.3); }, end: () => { tone(0, 784, 0.25); tone(0.16, 523, 0.45); }, good: () => { tone(0, 660, 0.14); tone(0.1, 880, 0.26); }, bad: () => { tone(0, 220, 0.22, 0.14); }, tick: () => tone(0, 1200, 0.05, 0.07)};
  const play = k => { if (!Store.get('sound') || !ctx || ctx.state !== 'running') return; try { kinds[k](); } catch { /* no sound is no problem */ } };
  return {play, forMove: (p, m, q) => play(m.promo ? 'promote' : R.inCheck(q) ? 'check' : m.kind === 'castle' ? 'castle' : m.captured ? 'capture' : 'move')};
})();
// ---- Screens ----
const app = document.getElementById('app'), screens = {}; let leave = null, trail = [];
const TABS = [['home', 'Home', 'pawn'], ['puzzles', 'Puzzles', 'piece'], ['learn', 'Learn', 'cap'], ['watch', 'Watch', 'glasses'], ['more', 'More', 'bars']];
// Inside somebody's site (web/pack_app.py --site) this is no app of its own but the site's Games page: the games are its first page, and the bar below is the site's own
const HOST = globalThis.CLAUDEFISH_SITE?.back ? globalThis.CLAUDEFISH_SITE : null, FIRST = HOST ? 'games' : 'home', SITE_TABS = [['drill', 'Training'], ['analyze', 'Analyze'], ['stats', 'Stats'], ['bots', 'Make a Bot'], ['games', 'Games']], exitSite = (tab = '') => location.assign(HOST.back + (typeof tab === 'string' && tab ? '#tab=' + tab : ''));
let shown = null;  // the arguments of the open page: they keep how far it was scrolled, so that Back finds the same place
function go(name, args = {}, {back = false} = {}) {
  if (HOST && name === 'home') name = FIRST; if (name === FIRST) UI.entered = FIRST;
  const was = app.querySelector('.view, .scroll'); if (was && shown) shown.top = was.scrollTop; shown = args;
  if (leave) { try { leave(); } catch (e) { console.warn(e); } leave = null; } for (const d of document.querySelectorAll('dialog')) d.remove();
  if (!back) trail.push([name, args]); if (HOST ? name === FIRST : TABS.some(t => t[0] === name)) trail = [[name, args]]; if (trail.length > 30) trail.splice(1, 1);
  const root = h('div', {class: 'screen at-' + name}); document.title = HOST ? HOST.name || 'Games' : 'Claudefish chess'; app.replaceChildren(root); leave = screens[name](root, args) || null; const view = root.querySelector('.view, .scroll'); if (view && args.top) { const top = args.top, put = (n, at) => { if (view.scrollTop !== at) return; view.scrollTop = top; if (n && view.scrollTop < top - 1) setTimeout(put, 100, n - 1, view.scrollTop); }; put(12, view.scrollTop); } const title = root.querySelector('h1'); if (title) { title.tabIndex = -1; if (navigator.userActivation?.isActive !== false) title.focus({preventScroll: true}); }  // the page may move the focus only after a tap
}
// A quick second tap at the same place that would hit something new (the next puzzle's "Solution", "Play" on the next screen) is an accident: it does nothing
// The frame around the chosen button is for people who use the keys: it comes with Tab or an arrow and goes with a tap or a click
addEventListener('keydown', e => { if (/^(Tab|Arrow)/.test(e.key || '')) document.documentElement.classList.add('keys'); }, true); addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);
let tapped = {at: -1e9}; addEventListener('click', e => {
  if (!e.detail && !e.clientX && !e.clientY) return; const b = e.target.closest?.('button,a,label,dialog') || null, word = b ? (b.getAttribute('aria-label') || b.textContent).replace(/\d/g, '') : '', page = b?.closest('dialog') || app.firstChild, at = e.timeStamp;
  if (b && b !== tapped.b && at - tapped.at < 450 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 24 && (word !== tapped.word || (page !== tapped.page && word !== 'Back'))) { e.stopImmediatePropagation(); e.preventDefault(); return; }
  tapped = {at, b, word, page, x: e.clientX, y: e.clientY};
}, true);
// Going back never starts a game: only the one that is still going on is opened again, where it is. (A game writes its id into its arguments.)
const goBack = past => { trail.pop(); const now = Store.now.get(), over = x => typeof past === 'function' && past(x) || x[0] === 'play' && !(now && x[1].game === now.id); while (trail.length && over(trail.at(-1))) trail.pop(); if (HOST && !trail.length && UI.entered !== FIRST) return exitSite();  // a page the site itself opened leads back to the site
  const [n, a] = trail.pop() || [FIRST, {}]; go(n, n === 'play' ? {resume: now} : a); };
// The page the site asks for (its address ends in #…): it is the first one, nothing lies behind it
const enter = (...names) => { UI.entered = names[0]; trail = []; for (const n of names) go(n, {}); };
// Where the player is, as plain data, and back there again: a new version of the page loads itself without asking
const place = () => trail.map(([n, a]) => [n, n === 'play' ? {} : a]);
function restore(list) { if (HOST) return enter(FIRST); const now = Store.now.get(), ok = (Array.isArray(list) ? list : []).filter(x => Array.isArray(x) && screens[x[0]] && (!['report', 'review', 'lessons'].includes(x[0]) || Store.games.has(x[1]?.id)) && (x[0] !== 'play' || now)).map(([n, a]) => [n, n === 'play' ? {resume: now} : a || {}]), last = ok.pop() || ['home', {}]; trail = last[0] === 'home' ? [] : ok; go(...last); }
const header = (title, {left = 'back', onLeft = goBack, right = [], label} = {}) => h('header', {class: 'top o0'}, h('div', {class: 'side'}, left && h('button', {'aria-label': label || (left === 'close' ? 'Close' : 'Back'), onclick: onLeft}, icon(left))), title instanceof Node ? title : h('h1', {}, title), h('div', {class: 'side'}, right.map(([k, text, f]) => h('button', {'aria-label': text, title: text, onclick: f}, icon(k)))));
function sheet(title, content, {onClose = () => {}, cls = '', label = title} = {}) {
  const from = pressed, d = h('dialog', {'aria-label': label || 'Dialog'}), shut = () => { if (!d.isConnected) return; d.close(); d.remove(); pressed = from; onClose(); refocus(); };
  d.append(h('div', {class: 'sheet ' + cls}, h('button', {class: 'x', 'aria-label': 'Close', onclick: shut}, icon('close')), title && h('h2', {}, title), typeof content === 'function' ? content(shut) : content));
  d.addEventListener('cancel', e => { e.preventDefault(); shut(); }); d.addEventListener('click', e => { if (e.target === d) shut(); }); document.body.append(d); d.showModal(); return shut;
}
function toast(text, ms = 2600) { document.querySelector('.toast')?.remove(); const t = h('div', {class: 'toast', role: 'status'}, text); (document.querySelector('dialog[open]') || document.body).append(t); setTimeout(() => t.remove(), ms); }
const choice = (label, list, value, onpick, cls = '') => { const box = h('div', {class: 'choices ' + cls, role: 'group', 'aria-label': label}); const set = v => { for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.v === String(v))); }; box.append(...list.map(([v, ...inner]) => { const b = h('button', {class: 'choice', onclick: () => { set(v); onpick(v); }}, h('span', {}, inner)); b.dataset.v = v; return b; })); set(value); return box; };
const toggle = (label, note, value, onset) => { const b = h('button', {class: 'switch', role: 'switch', 'aria-checked': String(value), onclick: () => { value = !value; b.setAttribute('aria-checked', String(value)); onset(value); }}, h('span', {}, label, note && h('small', {}, note)), h('i')); return b; };
const when = iso => { const d = new Date(iso), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? d.toLocaleDateString('en', {weekday: 'long'}) : d.toLocaleDateString('en', {month: 'short', day: 'numeric', year: days > 300 ? 'numeric' : undefined}); };
// ---- What pages are made of ----
// A page with the tab bar: the content scrolls under a header and the bar, which let it shine through.
// {tab, title or brand, left, right: [[icon, text, f]…], foot: element over the tabs, back: true for a page below a tab}. Returns the element to fill.
function page(root, {tab = '', title = '', head, left, right = [], foot = null, back = false, wide = false} = {}) {
  if (HOST && title !== 'Games') back = true;
  const top = head || header(title, {left: back ? 'back' : left ?? null, right}), body = h('div', {class: 'wrap body' + (wide ? ' wider' : '')}), view = h('div', {class: 'view'}, body), bar = h('nav', {class: 'tabs' + (HOST ? ' site' : ''), 'aria-label': 'Main'}, HOST ? SITE_TABS.map(([k, text]) => h('button', {class: 'tab', ...(k === FIRST ? {'aria-current': 'page'} : {}), onclick: () => k !== FIRST ? exitSite(k) : back ? go(FIRST) : view.scrollTo({top: 0})}, icon('site' + k), h('span', {}, text))) : TABS.map(([k, text, i]) => h('button', {class: 'tab', ...(k === tab ? {'aria-current': 'page'} : {}), onclick: () => { if (k === tab && !back) view.scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); else go(k); }}, icon(i), h('span', {}, text)))), dock = h('div', {class: 'dock'}, foot && h('div', {class: 'wrap'}, foot), bar);
  root.classList.add('tabbed'); if (foot) root.classList.add('footed'); top.classList.add('floating'); root.append(top, view, dock); const seen = () => top.classList.toggle('lifted', view.scrollTop > 4); view.addEventListener('scroll', seen, {passive: true}); body.view = view; body.dock = dock; return body;
}
// A heading over a row of cards: section('Bots', {count: 14, link: ['View All', f]})
const section = (title, {count, link, right} = {}) => h('div', {class: 'sec'}, h('h2', {}, title), count !== undefined && h('span', {class: 'count-pill'}, count), h('span', {class: 'space'}), right || (link && h('button', {class: 'all', onclick: link[1]}, link[0])));
const rail = (...cards) => h('div', {class: 'rail', role: 'group'}, ...cards);
// A small card with a picture, a number and a word below it, such as a rating
const tile = (picture, value, label, onclick, cls = '') => h(onclick ? 'button' : 'div', {class: 'tile ' + cls, onclick}, picture, h('b', {}, value), h('span', {}, label));
// A line in a menu: picture, title, small note, something at the end
const entry = (picture, title, onclick, {note, end, cls = ''} = {}) => h('button', {class: 'entry ' + cls, onclick}, h('span', {class: 'entry-pic'}, picture), h('span', {class: 'mid'}, h('b', {}, title), note && h('small', {}, note)), end === undefined ? null : end instanceof Node ? end : h('span', {class: 'end'}, end));
// A bigger card for something to do: picture, title, note, button text
const deed = (picture, title, note, button, onclick, {cls = '', extra} = {}) => h('div', {class: 'deed ' + cls}, h('div', {class: 'deed-pic'}, picture), h('div', {class: 'mid'}, h('h3', {}, title), note && h('p', {}, note), extra), button && h('button', {class: 'go small', onclick}, button));
// A still picture of a position. look: as in Board.show
function mini(fen, {flip = false, label = 'Position', look = {}} = {}) { const host = h('div'), b = new Board(host, {coords: false}); b.root.classList.add('mini'); b.root.tabIndex = -1; b.root.setAttribute('role', 'img'); b.root.setAttribute('aria-label', label); b.flip = flip; b.set(typeof fen === 'string' ? R.fromFen(fen) : fen, {animate: false}).show(look); b.root.board = b; return b.root; }
const bar = (part, cls = '') => h('div', {class: 'meter ' + cls}, h('i', {style: `width:${Math.max(0, Math.min(100, 100 * part)).toFixed(1)}%`}));
// The screen for everything that is solved on a board: header, a line of facts, the coach, the board, and tools below.
// Returns {board, coach, say(content, mood), info(…), tools(…), tool(icon, text, f, on), go(text, f), above, below}. Close with the function the screen returns.
function boardPage(root, {title, onLeft = goBack, right = [], onMove, onTap, left = 'back', bar: withBar = false} = {}) {
  const board = new Board(h('div'), {coords: Store.get('coords'), onMove: (...a) => onMove?.(...a), onTap: (...a) => onTap?.(...a)}), coach = Study.talk('…'), facts = h('div', {class: 'facts o1'}), tools = h('div', {class: 'tools o8'}), above = h('div', {class: 'o3 slot'}), below = h('div', {class: 'o6 slot'}), eb = withBar ? UI.evalBar() : null; board.root.classList.add('o5'); board.coords(Store.get('coords'));
  root.append(header(title, {left, onLeft, right}), h('div', {class: 'two', style: 'flex:1;min-height:0'}, h('div', {class: 'left'}, board.root), h('div', {class: 'right'}, facts, eb && h('div', {class: 'evalrow o1'}, eb.el), h('div', {class: 'speech o2'}, coach), above, below, h('div', {class: 'gap low o6'}), tools)));
  const tool = (k, text, f, on = true) => h('button', {class: 'tool', disabled: !on, onclick: f}, icon(k), text), go1 = (text, f, on = true) => h('button', {class: 'go', disabled: !on, onclick: f, ...(text.length > 6 ? {style: 'font-size:17px'} : {})}, text), onSet = () => board.coords(Store.get('coords')); addEventListener('settings', onSet);
  return {board, coach, say: (c, m) => coach.say(c, m), info: (...x) => facts.replaceChildren(...x.flat(Infinity).filter(y => y !== null && y !== undefined && y !== false && y !== '')), tools: (...x) => tools.replaceChildren(...x.flat(Infinity).filter(Boolean)), tool, go: go1, above, below, bar: eb, end: () => removeEventListener('settings', onSet)};
}
// "+8" or "−7" beside a new rating
const change = n => h('span', {class: n > 0 ? 'up' : n < 0 ? 'fall' : 'same'}, n > 0 ? '+' + n : n < 0 ? '−' + -n : '±0');
const count = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
// ---- The opponents ----
const water = ['#4f8fb8', '#5b9c86', '#6b7fb5', '#3f7f9c', '#48617f', '#3b3552'];
const BOTS = [
  ['Beginner', 0, [['guppy', 'Guppy', 250, {body: '#ffd45c', fin: '#e0a52b', belly: '#fff0b8'}, 'I just learned how the pieces move. Be gentle!'], ['goldie', 'Goldie', 400, {}, 'I forget things quickly. Where was my queen again?'], ['bubbles', 'Bubbles', 600, {spikes: true, body: '#e8d27a', fin: '#c9a43c', mouth: 'o'}, 'I puff up when I am nervous. Like now.'], ['stripes', 'Stripes', 800, {body: '#f07b3a', stripes: '#fff', fin: '#d95a1c'}, 'I see simple threats. Most of the time.']]],
  ['Intermediate', 1, [['trout', 'Trout', 1000, {body: '#8fb3c9', belly: '#e6eef3', fin: '#5f879f', long: 7, hat: 'cap'}, 'Leave a piece hanging and I will take it!'], ['salmon', 'Salmon', 1200, {body: '#ee8f86', belly: '#ffd9cf', fin: '#cc655c', long: 7}, 'I swim against the current. Try to stop me.'], ['perch', 'Coach Perch', 1400, {body: '#79a672', belly: '#e3efc8', fin: '#d9703c', stripes: '#4d7a4b', hat: 'band'}, 'Two moves ahead, that is my rule.'], ['prof', 'Professor Carp', 1600, {body: '#c99a5b', belly: '#f3dfb8', fin: '#a3743a', hat: 'scholar'}, 'I have read about this opening. Have you?']]],
  ['Advanced', 3, [['pike', 'Pike', 1800, {body: '#6f9a6c', belly: '#e4ecc9', fin: '#4c7549', long: 11, teeth: true}, 'I wait. Then I strike.'], ['tuna', 'Tuna', 2000, {body: '#4d6d96', belly: '#dfe7ef', fin: '#e8b93c', long: 9}, 'Fast and precise. Watch your king.'], ['sword', 'Swordfish', 2200, {body: '#5a7fae', belly: '#dfe7ef', long: 10, sword: true, fin: '#3d5f8d'}, 'En garde!']]],
  ['Master', 4, [['reef', 'Reef Shark', 2400, {body: '#7b8794', belly: '#e4e8ec', fin: '#5a6572', long: 10, teeth: true}, 'One small mistake is enough for me.'], ['wizard', 'Merlin', 2600, {body: '#8b7bd8', belly: '#dcd5f7', fin: '#6455b5', hat: 'wizard'}, 'You will not see it coming.'], ['great', 'Great White', 2800, {body: '#a9b4be', belly: '#ffffff', fin: '#7d8993', long: 12, teeth: true, hat: 'crown'}, 'Grandmasters are a light snack.']]],
];
const all = BOTS.flatMap(([, w, l]) => l.map(([id, name, level, look, hi]) => ({id, name, level, hi, face: I.uri(I.fish({bg: water[w], ...look}))})));
const HERO = {id: 'claudefish', name: 'Claudefish', level: 9999, hi: 'Full power, or as strong as you like. Pull the slider!', face: I.uri(I.fish({bg: water[5], body: '#f08a5d', belly: '#fbd3b4', fin: '#c4502b', hat: 'crown'}))};
const BUDDY = {id: 'buddy', name: 'Buddy', level: 0, hi: 'I play at your level: stronger when you win, softer when you lose.', face: I.uri(I.fish({bg: water[1], body: '#f2a54a', hat: 'cap', long: 3}))};
const COACH = {id: 'coach', name: 'Coach', level: 0, hi: 'We play at your level, and I tell you about every move.', face: I.uri(I.coach('smile').replace('<svg class="coach"', '<svg xmlns="http://www.w3.org/2000/svg"').replace(' aria-hidden="true">', '><rect width="100" height="100" fill="#d9d6d2"/>'))};
// GM Han: an opponent with a page of his own, in three strengths
const HAN = {id: 'han', name: 'GM Han', level: 2700, hi: 'Sit down, take your time. Every game with me is a lesson.', face: I.uri(I.fish({bg: '#6b2327', body: '#f8f4ee', belly: '#ffffff', fin: '#d8412f', stripes: '#e4583f', hat: 'phones', long: 4}))}, HANS = [[1500, 'Friendly'], [2100, 'Serious'], [2700, 'Grandmaster']];
const FULL = 3200, THINK = [[2, '2 seconds'], [5, '5 seconds'], [15, '15 seconds']];  // full power without a clock
// Opponents from "Start Game": always near the player's rating. Name and looks follow from the id, so that nothing has to be stored: r<seed>-<level>
const NAMES = ['Finn', 'Coral', 'Marlin', 'Sandy', 'Koi', 'Pebble', 'Ripple', 'Skipper', 'Moss', 'Barb', 'Gill', 'Delta', 'Splash', 'Wade', 'Brooke', 'River', 'Zander', 'Betta', 'Minnow', 'Drift', 'Harbor', 'Kelp', 'Lagoon', 'Mako', 'Otto', 'Puddle', 'Reed', 'Shelly', 'Tide', 'Walter', 'Captain Cod', 'Bluegill', 'Anchor', 'Misty', 'Inky', 'Current'];
const COATS = [['#ffd45c', '#fff0b8', '#e0a52b'], ['#f07b3a', '#ffd9b8', '#c95a1c'], ['#8fb3c9', '#e6eef3', '#5f879f'], ['#ee8f86', '#ffd9cf', '#cc655c'], ['#79a672', '#e3efc8', '#d9703c'], ['#c99a5b', '#f3dfb8', '#a3743a'], ['#6fb3a8', '#dff2ec', '#3f8a7e'], ['#a98bd0', '#eadff7', '#7a5aa8'], ['#e7b0c4', '#fdeaf1', '#c07a95'], ['#8a97a5', '#e4e8ec', '#5a6572'], ['#5a7fae', '#dfe7ef', '#e8b93c'], ['#d6604f', '#ffdcc9', '#9c3526']], HATS = ['', '', '', 'cap', 'band', 'top', 'scholar', ''];
const rivals = new Map(), rival = id => { if (!rivals.has(id)) { const g = /^r([0-9a-z]+)-(\d+)$/.exec(id), n = g ? parseInt(g[1], 36) >>> 0 : 0, pickOf = (l, k) => l[Math.floor(n / k) % l.length], [body, belly, fin] = pickOf(COATS, 41); rivals.set(id, {id, name: NAMES[n % NAMES.length], level: g ? +g[2] : 1000, hi: 'Good luck, have fun!', face: I.uri(I.fish({bg: pickOf(water, 7), body, belly, fin, hat: pickOf(HATS, 503), long: Math.floor(n / 4001) % 9, ...(Math.floor(n / 97) % 5 === 0 ? {stripes: '#ffffffb0'} : {})}))}); } return rivals.get(id); };
const newRival = level => rival(`r${(crypto.getRandomValues(new Uint32Array(1))[0] >>> 1).toString(36)}-${Math.min(2900, Math.max(250, Math.round(level)))}`);
// Bots made by the player are kept in Store.part('bots').list; bots.js makes them
const own = new Map(), ownBots = () => Object.values(Store.part('bots').list || {}).filter(b => b && b.id && !b.gone).sort((a, b) => (b.made || 0) - (a.made || 0));
const custom = id => { const b = Store.part('bots').list?.[id]; if (!b) return {id, name: 'Bot', level: 1000, hi: '', face: rival('r' + (parseInt(id.slice(1), 36) >>> 1).toString(36) + '-1000').face}; const key = id + (b.at || 0); if (!own.has(key)) own.set(key, {id, name: b.name, level: b.level, hi: b.hi || 'You made me. Let’s see what I can do!', made: b, face: I.uri(I.fish({bg: water[1], ...b.look}))}); return own.get(key); };
const botOf = id => id === 'claudefish' ? HERO : id === 'buddy' ? BUDDY : id === 'coach' ? COACH : id === 'han' ? HAN : all.find(b => b.id === id) || (/^r[0-9a-z]+-\d+$/.test(id || '') ? rival(id) : /^c[0-9a-z]+$/.test(id || '') ? custom(id) : all[4]);
const buddyLevel = () => Math.min(2800, Math.max(250, Math.round((Store.profile.buddy ?? Store.profile.rating) / 10) * 10));
const levelOf = (bot, slider) => bot.id === 'claudefish' ? slider ?? FULL : bot.id === 'buddy' ? buddyLevel() : bot.id === 'coach' ? Math.min(2800, Math.max(250, Store.level())) : bot.id === 'han' ? (HANS.some(x => x[0] === slider) ? slider : HAN.level) : bot.level;
// The player's picture: their own photo, a piece, or the plain pawn
const PAWN = I.uri(I.person()), myFace = () => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(Store.profile.photo || '') ? Store.profile.photo : Store.profile.avatar && Pieces.url[Store.profile.avatar] ? I.uri(I.person(Store.profile.avatar)) : PAWN;
const face = side => side.bot ? botOf(side.bot).face : side.me ? myFace() : PAWN;
const levelText = n => n >= FULL ? 'Full power' : String(n);
// ---- Colours of the board ----
const BOARDS = {green: ['Green', '#eeeed2', '#769656'], brown: ['Wood', '#f0d9b5', '#b58863'], blue: ['Ocean', '#dee7ee', '#7fa3c4'], grey: ['Stone', '#dcdcdc', '#8b8f94'], purple: ['Violet', '#ece4f4', '#9a86bd'], coral: ['Coral', '#fbe6da', '#dd8b6c'], night: ['Night', '#8b98a8', '#4e5b6b'], sand: ['Sand', '#f6ecd2', '#c9ad74']};
function applyTheme() { const [, light, dark] = BOARDS[Store.get('board')] || BOARDS.green, s = document.documentElement.style; s.setProperty('--light', light); s.setProperty('--dark', dark); }
const outcome = g => !g.me ? '' : g.result === '1/2-1/2' ? 'draw' : g.result === '*' ? '' : (g.result === '1-0') === (g.me === 'w') ? 'win' : 'loss';
const TIMES = [['none', 'No Clock'], ['60+0', '1 min'], ['60+1', '1 | 1'], ['120+1', '2 | 1'], ['180+0', '3 min'], ['180+2', '3 | 2'], ['300+0', '5 min'], ['600+0', '10 min'], ['900+10', '15 | 10'], ['1800+0', '30 min']], timeText = t => (TIMES.find(x => x[0] === t) || TIMES[0])[1];
const MODES = {challenge: ['Challenge', 'No help'], friendly: ['Friendly', 'Hints, undo'], assisted: ['Assisted', 'Plus live ratings']};
const CLASS = {rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', untimed: 'No Clock'};
// When a file or the engine cannot be fetched: on the web the line is to blame, on the computer the program has been closed
// A browser that cannot unpack the net or lacks the fast arithmetic the engine is built with (Safari before 16.4, Firefox before 113) can never run it: say that, not that the line is bad
const OLD = typeof DecompressionStream === 'undefined' || !globalThis.WebAssembly?.validate?.(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
const LOST = globalThis.CLAUDEFISH_HOME ? 'Claudefish on this computer does not answer. If its window is closed, start it again.' : 'Please check your connection.', LOST_ENGINE = globalThis.CLAUDEFISH_HOME ? LOST : OLD ? 'This browser is too old for Claudefish’s engine. Please update it, or open this page in a newer browser.' : LOST + ' The engine is loaded once and then kept in the browser.';
globalThis.UI = {HOST, FIRST, exitSite, enter, entered: FIRST, LOST, LOST_ENGINE, h, art, icon, pic, mark, moveText, sentence, spoken, header, sheet, toast, choice, toggle, go, goBack, place, restore, screens, TABS, page, section, rail, tile, entry, deed, mini, meter: bar, boardPage, change, count, face, myFace, botOf, levelOf, levelText, outcome, when, FULL, THINK, TIMES, timeText, MODES, CLASS, BOARDS, applyTheme, buddyLevel, BOTS, stock: all, HERO, HAN, HANS, BUDDY, COACH, newRival, ownBots, water, COATS, HATS, dayOf, classOf};
// With the keyboard: when a press draws its own button anew, or a sheet closes, the button with the same name gets the focus back (else the title)
let pressed = ''; const named = b => (b.getAttribute('aria-label') || b.textContent || b.querySelector('img')?.alt || '').split(':')[0];
const refocus = () => setTimeout(() => { if (!pressed || document.activeElement !== document.body) return; const root = [...document.querySelectorAll('dialog[open]')].pop() || app, l = [...root.querySelectorAll('button')], el = l.find(b => named(b) === pressed) || l.find(b => named(b).startsWith(pressed)) || root.querySelector('h1'); if (el?.matches('h1')) el.tabIndex = -1; el?.focus({preventScroll: true}); }, 60);
addEventListener('pointerdown', () => { pressed = ''; }, true); addEventListener('click', e => { const b = e.detail ? null : e.target.closest?.('button'); if (b) { pressed = named(b); refocus(); } }, true);
globalThis.Sound = Sound;
// Two quick taps never zoom the page (two fingers still do)
document.addEventListener('dblclick', e => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); }, {passive: false});
})();
