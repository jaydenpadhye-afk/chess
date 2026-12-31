// After the game: the report, the review move by move, lessons, practice and the analysis board.
(() => {
const R = globalThis.Rules, {h, art, icon, mark, moveText, sentence, spoken, header, sheet, toast, go, screens, face, strip, evalBar, outcome, count} = globalThis.UI;
const later = ms => new Promise(ok => setTimeout(ok, ms)), cap = s => s[0].toUpperCase() + s.slice(1), DAY = 864e5;
// The coach with a speech bubble; content: text or elements
function talk(content, mood = 'smile') {
  const pic = h('div', {style: 'display:contents'}), bubble = h('div', {class: 'bubble', 'aria-live': 'polite', onscroll: () => more()}), el = h('div', {class: 'talk'}, pic, bubble), more = () => el.classList.toggle('longer', bubble.scrollTop + bubble.clientHeight < bubble.scrollHeight - 9); let had = '';
  el.say = (c, m = 'smile') => { if (m !== had) { pic.replaceChildren(art(Icons.coach(m))); had = m; } bubble.replaceChildren(...[c].flat(2).filter(Boolean).map(x => typeof x === 'string' ? h('p', {}, sentence(x)) : x)); fit(); if (!el.isConnected) requestAnimationFrame(fit); }; const fit = () => { const box = el.parentElement; el.classList.remove('tight', 'longer'); if (box?.classList.contains('speech')) { bubble.scrollTop = 0; if (bubble.scrollHeight > bubble.clientHeight + 1 || el.offsetHeight > box.clientHeight - parseFloat(getComputedStyle(box).paddingBottom)) { el.classList.add('tight'); more(); } } }; el.say(content, mood); document.fonts?.ready.then(fit); return el;
}
const headline = (cls, san, white, text, chip) => h('div', {class: 'line'}, mark(cls), h('b', {}, moveText(san, white), ' ', text), chip && h('span', {class: 'chip'}, chip));
// ---- Reviews: made once, then saved with the game ----
// One review at a time, because it uses every copy of the engine; the one asked for last goes first. Another one has to wait then, but what it has found so far is kept (see Review.look), and it goes on afterwards, also when the player looks at something else.
const ready = new Map(), jobs = new Map(), queue = [], renew = new Set(), gameOf = g => ({start: g.start || R.START, moves: g.moves ? g.moves.split(' ') : [], ratings: {w: g.w?.rating, b: g.b?.rating}}); let working = null;
const unwanted = () => Object.assign(new Error('no longer needed'), {dropped: true});
// A review that was made while the list of openings could not be had is completed as soon as it is opened with the list
// Reviews that were saved with an older way of counting get today's accuracy and rating: when they are opened, and the others little by little
const COUNT = 2, marksOf = rev => ({acc: {w: rev.sides.w.accuracy, b: rev.sides.b.accuracy}, rating: {w: rev.sides.w.rating, b: rev.sides.b.rating}, count: COUNT});
const remark = (g, rev) => { const now = Store.games.get(g.id); if (!now?.acc || now.count === COUNT || now.data !== g.data) return; for (const x of new Set([g, now])) Object.assign(x, marksOf(rev)); Store.saveGame(now); };
async function recount() {
  const old = Store.sorted(true).filter(g => g.data && g.acc && g.count !== COUNT), done = []; if (!old.length) return;
  for (const g of old) { try { done.push([g.id, g.data, marksOf(await Review.open(gameOf(g), g.data))]); } catch { /* it is made anew when it is opened */ } await new Promise(ok => setTimeout(ok, 40)); }
  const list = done.map(([id, data, m]) => { const g = Store.games.get(id); return g && g.data === data && g.count !== COUNT ? Object.assign(g, m) : null; }).filter(Boolean); if (list.length) Store.saveGames(list);
}
const stored = g => Review.open(gameOf(g), g.data).then(r => { if (!ready.has(g.id)) { ready.set(g.id, r); remark(g, r); if (r.opening && !g.opening) keep(g, r); } return ready.get(g.id); });
// For practice and lessons a review that is there is good enough, also while it is made once more
const forget = id => { ready.delete(id); renew.delete(id); };  // the place is taken by another try of a random position
const settled = g => ready.has(g.id) ? Promise.resolve(ready.get(g.id)) : g.data ? stored(g).catch(() => prepare(g)) : prepare(g);
function prepare(g, onProgress = () => {}) {
  let j = jobs.get(g.id);
  if (!j && !renew.has(g.id)) { if (ready.has(g.id)) return Promise.resolve(ready.get(g.id)); if (g.data) return stored(g).catch(e => { console.warn(e); renew.add(g.id); return prepare(g, onProgress); }); }
  if (!j) { j = {id: g.id, g, tell: new Set(), aside: false}; j.done = new Promise((ok, no) => Object.assign(j, {ok, no})); j.done.catch(() => {}); jobs.set(g.id, j); }
  Engine.drop('auto'); j.tell.add(onProgress); if (working === j) return j.done; const at = queue.indexOf(j); if (at >= 0) queue.splice(at, 1); queue.unshift(j);
  if (working) { working.aside = true; Engine.drop('review' + working.id); } else work(); return j.done;
}
async function work() {
  while (queue.length) { const j = working = queue.shift(); j.aside = false; try { const rev = await make(j); jobs.delete(j.id); j.ok(rev); } catch (e) { if (e.dropped && Store.games.has(j.id)) queue.push(j); else { jobs.delete(j.id); j.no(e); } } } working = null;
}
async function make(j) {
  const {g, id} = j, onProgress = (x, t) => { for (const f of j.tell) f(x, t); }; let part = 0; await Engine.load(x => { part = x; onProgress(0.25 * x, 'Loading Claudefish…'); }); if (j.aside || !Store.games.has(id)) throw unwanted();
  Engine.grow(4); const from = part && part < 1 ? 0.25 : 0, rating = (g.me && g[g.me].rating) || Store.profile.rating, rev = await Review.run(gameOf(g), {depth: Store.get('depth'), rating, onProgress: x => onProgress(from + (1 - from) * x, ''), group: 'review' + id});
  if (!Store.games.has(id)) throw unwanted(); ready.set(id, rev); renew.delete(id); keep(g, rev); return rev;  // a game that was deleted meanwhile stays deleted
}
// The same without anybody waiting (auto.js): how many positions to practice came of it, or -1 when the player was faster
async function byItself(g, group, quick) {
  const rev = await Review.run(gameOf(g), {depth: quick ? 'fast' : Store.get('depth'), rating: g[g.me].rating || Store.profile.rating, group, rank: 3}), here = Store.games.get(g.id); if (!here || here.acc) return -1;
  keep(here, rev, true); return (here.drills || []).length;
}
// What stays with the game: the engine's findings, accuracy, skills and the positions to practice
function keep(g, rev, alone = false) {
  const now = Store.games.get(g.id) || g, first = !now.acc, me = g.me, out = {data: Review.pack(rev), ...marksOf(rev), opening: rev.opening || g.opening || ''};
  if (me) {
    const old = new Map((now.drills || []).map(d => [d.ply, d])); out.drills = rev.moves.map((_, i) => i).filter(i => rev.pos[i].turn === me && ['mistake', 'miss', 'blunder'].includes(rev.names[i]) && rev.weights[i].before > 0.12 && (rev.names[i] !== 'mistake' || rev.weights[i].loss >= 0.1)).map(i => old.get(i) || {ply: i, theme: Coach.trouble(rev, i).theme, group: groupOf(rev, i), cls: rev.names[i], box: 0, due: Date.now()});
    if (first && !g.random) { out.skills = learnt(skillsOf(rev, me), g[me].rating || Store.profile.rating); Store.saveProfile(); }
    const k = Coach.praise(rev, me); if (k >= 0) { const word = cap(Coach.WORD[rev.moves[k].piece.toLowerCase()]); out.star = {ply: k, cls: rev.names[k], what: rev.names[k] === 'brilliant' ? word + ' Sacrifice' : word + ' Move'}; }
  }
  for (const x of new Set([g, now])) { delete x.star; Object.assign(x, out); if (alone) x.alone = true; } Store.saveGame(now); if (first && !alone && !g.random) Store.active('review'); else globalThis.Awards?.check();
}
// The four skills in one game: {accuracy, moves, faint}. Moves in a game that is decided anyway say little: they only count if there are no others, and then less (faint). A few moves say little, too, so the accuracy of the whole game counts like PRIOR moves.
// PAR sets the skills level, for open games and for decided ones: a usual player of a rating gets about that rating in each of them (measured on 58 players in 29 games).
const PAR = {opening: [7, -8], tactics: [33, -19], strategy: [8, -3], endgame: [4, -16]}, PRIOR = 6;
function skillsOf(rev, me) {
  const sets = Object.fromEntries(Review.SKILLS.map(k => [k, [[], []]])), all = rev.sides[me].accuracy ?? 0;
  rev.moves.forEach((m, i) => {
    const p = rev.pos[i], x = rev.weights[i], c = rev.names[i]; if (p.turn !== me || c === 'forced') return;
    const decided = +(Math.max(x.before, x.after) < 0.1 || Math.min(x.before, x.after) > 0.9), add = k => sets[k][decided].push(c === 'book' ? 0 : x.loss), phase = Review.phaseOf(p, i); if (phase !== 'middlegame') add(phase); if (c === 'book') return;
    const wrong = ['mistake', 'miss', 'blunder'].includes(c), sharp = wrong || x.gap >= 0.10 || x.best?.mate || ['brilliant', 'great', 'tricky'].includes(c) || (m.captured && x.gap >= 0.05 && !Review.landsOnLast(rev, i));
    if (sharp && !(phase === 'middlegame' && Review.BAD.has(c) && Coach.trouble(rev, i).kind === 'plan')) add('tactics'); else if (phase === 'middlegame') add('strategy');
  });
  return Object.fromEntries(Review.SKILLS.map(k => { const d = sets[k][0].length > 1 ? 0 : 1, l = sets[k][d], n = l.length; return [k, n > 1 + d ? {accuracy: Math.min(100, (n * (Review.accuracyOf(l) + PAR[k][d]) + PRIOR * all) / (n + PRIOR)), moves: n, faint: !!d} : null]; }));
}
// One more game for the player's skill numbers. They begin at the player's rating and move by small steps. v: how they are counted; numbers of an older kind start again
function learnt(game, rating) {
  const s = Store.profile.skills, out = {v: 2}; for (const k of Review.SKILLS) {
    const a = game[k], o = s[k]?.v === 2 ? s[k] : null, n = o ? o.n : 0, r = o ? o.r : rating; if (!a) { if (o) out[k] = {r: Math.round(r), change: 0}; continue; }
    const most = Math.max(10, 30 / (n + 1)), now = r + Math.max(-most, Math.min(most, (Review.ratingOf(a.accuracy) - r) / (n < 8 ? 6 : 10))) * (a.faint ? 0.25 : 1); s[k] = {r: now, n: n + 1, acc: o ? o.acc * 0.8 + a.accuracy * 0.2 : a.accuracy, v: 2}; out[k] = {r: Math.round(now), change: Math.round(now) - Math.round(r)};
  } return out;
}
const pgnOf = g => R.writePgn({tags: {Event: g.pasted ? 'Game' : 'Game against Claudefish', Date: (g.played || g.at.slice(0, 10)).replace(/-/g, '.'), White: g.w.name, Black: g.b.name, ...(g.w.rating ? {WhiteElo: Math.min(g.w.rating, 3200)} : {}), ...(g.b.rating ? {BlackElo: Math.min(g.b.rating, 3200)} : {})}, moves: gameOf(g).moves, start: g.start || R.START, result: g.result});
async function copy(g) { const pgn = pgnOf(g); try { await navigator.clipboard.writeText(pgn); toast('Copied. Paste it anywhere.'); } catch { sheet('Game as Text (PGN)', h('textarea', {rows: 10, readonly: true, value: pgn, 'aria-label': 'The game', onfocus: e => e.target.select()})); } }
// ---- The evaluation graph ----
function graph(rev, onPick) {
  const W = Math.max(200, Math.min(innerWidth, 520) - 32), H = 70, n = Math.max(1, rev.pos.length - 1), pts = rev.pos.map((_, i) => [i / n * W, H * (0.5 - (Review.whiteChance(Review.whiteLine(rev, i), 0.0052) - 0.5) * 0.83)]), t = pts.map((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return 0; const d1 = (p[1] - a[1]) / (p[0] - a[0]), d2 = (b[1] - p[1]) / (b[0] - p[0]); return d1 * d2 <= 0 ? 0 : 2 * d1 * d2 / (d1 + d2); });
  let d = `M0 ${H}L0 ${pts[0][1].toFixed(2)}`; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], k = (x1 - x0) / 3; d += `C${(x0 + k).toFixed(2)} ${(y0 + t[i - 1] * k).toFixed(2)} ${(x1 - k).toFixed(2)} ${(y1 - t[i] * k).toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`; } d += `L${W} ${H}Z`;
  const dots = rev.moves.map((_, i) => Coach.isKey(rev, i) ? `<circle cx="${Math.min(W - 4, Math.max(4, pts[i + 1][0])).toFixed(1)}" cy="${Math.min(H - 5, Math.max(5, pts[i + 1][1])).toFixed(1)}" r="4" fill="${Icons.COLOUR[rev.names[i]]}"/>` : '').join('');
  const e = art(`<svg class="graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evaluation during the game"><path d="${d}" fill="#fff"/><path d="M0 ${H / 2}H${W}" stroke="#8e8e93" stroke-width="1" vector-effect="non-scaling-stroke"/>${dots}</svg>`);
  if (onPick) e.addEventListener('click', ev => { const r = e.getBoundingClientRect(); onPick(Math.min(rev.moves.length - 1, Math.max(0, Math.round((ev.clientX - r.left) / r.width * n) - 1))); }); return e;
}
// ---- The report ----
let spot = null;  // where the player left a report, to come back to the same place from a move
const FIRST = ['brilliant', 'great', 'tricky', 'best', 'mistake', 'miss', 'blunder'], EVERY = ['brilliant', 'great', 'tricky', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
screens.report = (root, args) => {
  const {id} = args, g = Store.games.get(id); if (!g) { setTimeout(() => go('home')); return; } let gone = false, wide = false; const back = spot?.id === id ? spot : null, body = h('div', {class: 'wrap report'}), start = h('button', {class: 'go', disabled: true, onclick: () => go('review', {id, ply: 0})}, 'Start Review');
  if (g.alone) { delete g.alone; Store.saveGame(g); Store.active('review'); }  // reviewed by itself: it counts from the moment the player looks at it
  if (back) args.top = back.top; spot = null; globalThis.Openings?.ready().catch(() => {}); root.append(header('Game Review', {left: 'close', onLeft: () => { UI.goBack(x => !['home', 'games', 'stats', 'profile', ...(g.random ? ['random', 'randomplay'] : [])].includes(x[0])); spot = null; }, right: [['lens', 'Analysis Board', () => go('analysis', {...gameOf(g), flip: g.me === 'b'})], ['gear', 'Settings', () => menu(g)]]}), h('div', {class: 'scroll'}, body), h('footer', {class: 'foot'}, h('div', {class: 'wrap'}, start)));
  const coach = talk('Let me look at your game…'), fill = h('i'), text = h('p', {class: 'note', style: 'text-align:center;margin-top:10px'}); const wait = [coach, h('div', {class: 'progress', role: 'progressbar', 'aria-label': 'Review'}, fill), text]; if (renew.has(id) || (!ready.has(id) && !g.data)) body.append(...wait);
  (async () => {
    try { const rev = await prepare(g, (x, t) => { fill.style.transform = `scaleX(${x})`; text.textContent = t; }), o = await openingOf(g, rev); if (gone) return; draw(rev, o); start.disabled = !rev.moves.length; }
    catch (e) { if (gone || e.dropped) return; console.warn(e); body.replaceChildren(coach); coach.say('Something went wrong while I looked at the game.', 'flat'); body.append(h('button', {class: 'plain', onclick: () => go('report', {id}, {back: true})}, 'Try Again')); }
  })();
  function draw(rev, o) {
    const won = c => g.result === (c === 'w' ? '1-0' : '0-1'), row = (label, a, mid, b) => [h('span', {class: 'label'}, label), a, mid || h('span'), b, h('span')], box = (c, v) => h('div', {class: 'score' + (c === 'w' ? ' white' : '')}, v ?? '–'), counts = h('div', {class: 'rows'}), more = h('button', {class: 'more', 'aria-label': 'All kinds of moves', 'aria-expanded': 'false', onclick: () => fillRows(true)}, icon('down'));
    const fillRows = all => { counts.replaceChildren(...(all ? EVERY : FIRST).map(k => h('div', {class: 'table'}, row(Icons.NAME[k], ...['w', 'b'].flatMap((c, i) => [h('span', {class: 'count', style: `color:${Icons.COLOUR[k]}`}, rev.sides[c].counts[k]), i ? null : mark(k)]).filter(Boolean))))); if (all) { more.remove(); wide = true; } }; fillRows(!!back?.wide);
    const pic = c => h('div', {}, h('div', {class: 'name', style: 'text-overflow:ellipsis' + (g[c].name.length > 11 ? ';font-size:14px;line-height:20px;letter-spacing:-0.2px' : '')}, g[c].name), h('img', {class: 'face' + (won(c) ? ' won' : c === 'w' ? ' white' : ''), src: face({...g[c], me: g.me === c}), alt: won(c) ? 'Winner' : ''})), mine = g.me && g.skills ? skillsOf(rev, g.me) : null, got = g.me ? Coach.showed(rev, g.me) : null, gotSheet = l => sheet('Skills You Showed', shut => h('div', {class: 'stack'}, l.length ? l.map(({theme, plies}) => h('div', {class: 'lesson bare'}, h('h3', {}, Coach.THEME[theme][0]), h('p', {}, Coach.THEME[theme][1]), h('div', {class: 'jump'}, plies.slice(0, 4).map(k => h('button', {onclick: () => { shut(); go('review', {id, ply: k}); }}, mark(rev.names[k]), numbered(rev, k), ' ', h('span', {}, moveText(rev.sans[k], rev.pos[k].turn === 'w'))))))) : h('p', {}, 'Forks, pins, good defenses and other skills that you show in a game are counted here. None this time. Next game!'))), lessons = g.me ? Coach.lessons(rev, g.me, {lostOnTime: g.reason === 'time' && outcome(g) === 'loss'}) : [];
    body.replaceChildren(talk(g.random ? tryWords(g, rev) : Coach.verdict(rev, g.me, g), outcome(g) === 'win' ? 'open' : 'smile'), graph(rev, i => go('review', {id, ply: i})), h('div', {style: 'height:14px'}), h('div', {class: 'table'}, row('Players', pic('w'), null, pic('b'))), h('div', {style: 'height:15px'}), h('div', {class: 'table'}, row('Accuracy', box('w', rev.sides.w.accuracy?.toFixed(1)), null, box('b', rev.sides.b.accuracy?.toFixed(1)))), h('hr', {class: 'rule'}), ...(got ? [h('button', {class: 'table skills-row', onclick: () => gotSheet(got)}, row('Skills', h('span', {class: 'count'}, got.length ? '+' + got.length : '0'), h('span', {class: 'skill-star'}, art(`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.4" fill="#1a8fd8"/><path d="${Icons.star(12, 12.3, 7.2)}" fill="#fff"/></svg>`)), h('span'))), h('hr', {class: 'rule'})] : []), counts, more, h('hr', {class: 'rule', style: 'margin-top:4px'}),
      h('div', {class: 'table'}, row('Game Rating', box('w', rev.sides.w.rating), null, box('b', rev.sides.b.rating))), ...(rev.moves.length >= 16 && Math.max(rev.sides.w.open, rev.sides.b.open) < 9 ? [h('p', {class: 'note early'}, 'This game was decided early. Moves after that count much less.')] : []), h('hr', {class: 'rule'}),
      ...(mine ? [h('h2', {class: 'section'}, 'Advanced Stats'), ...Review.SKILLS.map(k => { const s = g.skills.v === 2 && g.skills[k], a = mine[k]; return h('div', {class: 'skill'}, h('span', {class: 'label'}, cap(k)), a ? mark(Review.grade(a.accuracy)) : h('span', {style: 'text-align:center;color:var(--faint)', 'aria-label': 'Not in this game'}, '–'), h('span', {class: 'value'}, s && h('span', {}, s.r), s && s.change ? h('span', {class: s.change > 0 ? 'up' : 'fall'}, (s.change > 0 ? '↑' : '↓') + Math.abs(s.change)) : null)); }), h('button', {class: 'link wide', style: 'margin:14px 0 2px', onclick: () => go('stats')}, icon('stats'), 'View All Stats'), h('hr', {class: 'rule'})] : []),
      ...(lessons.length ? [h('h2', {class: 'section'}, 'Key Lessons'), ...lessonCards(g, rev, lessons)] : []), openingCard(g, rev, o), h('button', {class: 'plain', onclick: () => g.random ? go('randomplay', {}) : go('start')}, g.random ? 'Next Position' : 'New Game'));
  }
  return () => { gone = true; spot = {id, top: body.parentElement.scrollTop, wide}; };
};
function menu(g) {
  sheet('This Game', shut => h('div', {class: 'stack'}, h('button', {class: 'plain', onclick: () => { shut(); copy(g); }}, icon('paste'), 'Copy Game (PGN)'),
    h('button', {class: 'plain', onclick: () => { shut(); renew.add(g.id); go('report', {id: g.id}, {back: true}); }}, icon('retry'), 'Review Again'), h('button', {class: 'plain', onclick: () => { shut(); UI.settings(); }}, icon('gear'), 'Settings'), h('button', {class: 'plain', style: 'color:#ff9a8f', onclick: () => { shut(); sheet('Delete This Game?', no => h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: no}, 'Keep It'), h('button', {class: 'plain', style: 'color:#ff9a8f', onclick: () => { no(); Store.dropGame(g.id); go('home'); }}, 'Delete'))); }}, icon('trash'), 'Delete Game')));
}
const numbered = (rev, i) => `${rev.pos[i].full}${rev.pos[i].turn === 'w' ? '.' : '…'}`;
function lessonCards(g, rev, list) {
  return list.map(l => { const i = l.plies.length ? l.plies.reduce((a, b) => rev.weights[b].loss > rev.weights[a].loss ? b : a) : -1, pic = i >= 0 ? h('div') : null;
    const card = h('div', {class: 'lesson' + (pic ? '' : ' bare')}, pic, h('h3', {}, l.title), h('p', {}, l.text), l.plies.length > 0 && h('div', {class: 'jump'}, l.plies.slice(0, 4).map(k => h('button', {onclick: () => go('review', {id: g.id, ply: k}), 'aria-label': `Go to move ${numbered(rev, k)} ${rev.sans[k]}`}, mark(rev.names[k]), numbered(rev, k), ' ', h('span', {}, moveText(rev.sans[k], rev.pos[k].turn === 'w'))))), globalThis.Puzzles?.train(l.theme));
    if (pic) { const b = new Board(pic, {coords: false}), m = rev.moves[i]; b.root.classList.add('mini'); b.root.tabIndex = -1; b.root.setAttribute('role', 'img'); b.root.setAttribute('aria-label', `Position after ${rev.sans[i]}`); b.flip = g.me === 'b'; b.set(rev.pos[i + 1], {animate: false}).show({last: [m.from, m.to], tint: Icons.COLOUR[rev.names[i]] + '80'}); pic.replaceWith(b.root); } return card; });
}
// The opening of the game: where it left the learning path, and the way back to that line. The lines are made ready while the review is computed, so that the card comes with the rest of the page and nothing moves later; when they are not there in time, there is no card.
// What the report of a random position says: it was won, or one move ended the try
function tryWords(g, rev) {
  const mine = rev.names.map((c, i) => i).filter(i => rev.pos[i].turn === g.me), slow = mine.filter(i => Review.BAD.has(rev.names[i])).length;
  if (outcome(g) === 'win') return slow ? `You won this position! ${slow === 1 ? 'One move' : `${slow} moves`} could still be better.` : 'You won this position, and I have nothing to complain about!';
  if (g.reason === 'time') return 'The 20 seconds were over. Let’s see what to look for here!'; if (g.reason === 'checkmate') return 'Checkmate. Let’s see how it came to that!'; if (g.reason === 'draw') return 'Only a draw. Let’s see where the win was!';
  return mine.length === 1 ? 'Your first move ended this try. Let’s see why!' : `${count(mine.length, 'move')}, and the last one ended this try. Let’s see why!`;
}
const openingOf = (g, rev) => g.me && !g.start && globalThis.Openings ? Promise.race([globalThis.Openings.met(rev, g.me).catch(() => null), new Promise(r => setTimeout(r, 800, null))]) : null;
function openingCard(g, rev, o) {
  if (!o) return ''; const pic = h('div'), i = o.at - 1, m = rev.moves[i], card = h('div', {class: 'opening-card'}, h('h2', {class: 'section'}, 'Your Opening'), h('div', {class: 'lesson'}, pic, h('h3', {}, o.name), h('p', {}, sentence(o.text, g.me === 'w')), h('button', {class: 'plain small train', onclick: () => go('line', {key: o.key})}, icon('cap'), o.done ? 'Practice This Line' : 'Learn This Line')));
  const b = new Board(pic, {coords: false}); b.root.classList.add('mini'); b.root.tabIndex = -1; b.root.setAttribute('role', 'img'); b.root.setAttribute('aria-label', `Position after ${rev.sans[i]}`); b.flip = g.me === 'b'; b.set(rev.pos[o.at], {animate: false}).show({last: [m.from, m.to]}); pic.replaceWith(b.root); return card;
}
// ---- Positions to solve: one judge and one set of words, for Retry in the review and for "Your Mistakes" (drills.js) ----
// The seven things to practice: name, picture, and the question that is the first hint
const THEMES = {
  castle: ['Development & Castling', 'tower', 'Is your king safe yet? What still has to happen before you can castle?'],
  checks: ['Checks & Double Attacks', 'swords', 'Before you move: what checks and double attacks does your opponent have next turn?'],
  loose: ['Loose Pieces & Counting', 'target', 'Count attackers and defenders. Is anything not protected enough?'],
  active: ['Active Pieces', 'compass', 'Which piece could be doing more, or which enemy piece can you push around?'],
  king: ['King Safety', 'crown', 'Compare the two kings. Whose is in more danger, and what should that make you do?'],
  endgame: ['Endgames', 'cap', 'Endgame thinking: passed pawns and active rooks.'],
  tactic: ['Tactics', 'bulb', 'There is a tactic here. Look at every check, every capture and every threat first, even the ones that give up material.'],
};
// The themes of reviewed games (Coach.THEME) belong to one of the seven
const GROUP = {development: 'castle', king: 'king', backrank: 'king', defence: 'checks', hanging: 'loose', unsafe: 'loose', count: 'loose', free: 'loose', trade: 'loose', recapture: 'loose', draw: 'endgame', centre: 'active', file: 'active', threat: 'active', plan: 'active', time: 'active', endgame: 'endgame', passed: 'endgame', endking: 'endgame', promotion: 'endgame', fork: 'tactic', pin: 'tactic', skewer: 'tactic', discovered: 'tactic', mate: 'tactic', tactic: 'tactic', sacrifice: 'tactic'};
function groupOf(rev, i) {
  const t = Coach.trouble(rev, i), end = Review.phaseOf(rev.pos[i], i) === 'endgame'; if (t.kind === 'mated') return 'king'; if (t.kind === 'missedMate') return 'tactic'; if (t.kind === 'tactic') return 'checks'; if (t.kind === 'loses') return end ? 'endgame' : 'checks';
  return end && t.kind === 'plan' ? 'endgame' : GROUP[t.theme] || 'active';
}
// A position as a card: {p, was: the position before, prev: the opponent's last move, best, line: how it goes on after it, played: the mistake, cls: what kind, lines: what the engine said about the position, next: and after the mistake, k, ply, theme, white}.
// Stored positions (drills.js) can also bring idea, hint, spot, common (nobody's own mistake), and fine and near: moves that were checked before.
const cardOf = (rev, i) => ({p: rev.pos[i], was: rev.pos[i - 1], prev: rev.moves[i - 1], best: rev.looks[i].lines[0].pv[0], line: rev.looks[i].lines[0].pv.slice(1), played: rev.game.moves[i], lines: rev.looks[i].lines, k: rev.k, ply: i, cls: rev.names[i], next: rev.looks[i + 1].lines[0], theme: groupOf(rev, i), white: rev.pos[i].turn === 'w'});
const low = x => x.toLowerCase(), pass = p => ({...p, turn: R.other(p.turn), ep: -1}), QUICK = 150000, SURE = 400000;
// The engine's view of the position after a move, from the side of the one who moves: {cp} or {mate}, pv: the answers. mate counts the move itself. What was found stays with the card.
const view = l => { const x = {...Review.flip(l), pv: l.pv}; if (x.mate > 0) x.mate++; return x; };
function after(c, u, nodes = QUICK, rank = 1) {
  if (u === c.played && c.next) return Promise.resolve(view(c.next)); const all = c.seen ||= new Map(), key = u + nodes, had = all.get(key); if (had && (had.ready || had.rank <= rank)) return had.job;
  const job = (async () => {
    const q = R.play(c.p, R.fromUci(c.p, u)), end = R.ending(q); if (end) return end === 'checkmate' ? {mate: 1, pv: []} : {cp: 0, pv: [], end};
    await Engine.load(); return view((await Engine.search({fen: R.toFen(q), lines: 1, nodes}, rank, 'quiz')).lines[0]);
  })(), it = {job, rank, ready: false}; all.set(key, it); job.then(v => { it.ready = true; it.v = v; }, () => { if (all.get(key) === it) all.delete(key); }); return job;
}
const warm = c => { for (const u of [c.best, c.played]) if (u) after(c, u, QUICK, 3).catch(() => {}); }, knownBest = c => c.lines?.[0] ? {...c.lines[0], pv: c.line} : null;
// 'fine' (up to half a pawn less, or it changes nothing that matters), 'near' (up to a pawn and a half) or 'no'. ref and now: the views after the best move and after the try; k: see Review.chanceOf
const worth = x => x.mate !== undefined ? (x.mate > 0 ? 900 : -900) : Math.max(-900, Math.min(900, x.cp));
function grade(ref, now, k) {
  if (ref.mate > 0 && ref.mate <= 3) return now.mate > 0 ? 'fine' : 'no';  // a short checkmate: nothing else solves it
  if (now.mate < 0) { if (!(ref.mate < 0)) return 'no'; const sooner = now.mate - ref.mate; return sooner <= 1 ? 'fine' : now.mate > -3 ? 'no' : 'near'; }
  const a = worth(ref), b = worth(now), lost = a - b, chance = Review.chanceOf({cp: a}, k) - Review.chanceOf({cp: b}, k); return lost <= 50 || chance <= 0.03 ? 'fine' : lost <= 150 || chance <= 0.08 ? 'near' : 'no';
}
// Judges a try: {ok: 'best', 'fine', 'near' or 'no', ref, now}. Throws when the move cannot be checked. The move from the game is never an answer.
async function judge(c, u) {
  if (u === c.best) return {ok: 'best', ref: knownBest(c), now: knownBest(c)}; if (R.ending(R.play(c.p, R.fromUci(c.p, u))) === 'checkmate') return {ok: 'best', ref: null, now: {mate: 1, pv: []}};
  if (u === c.played && c.next && c.lines) return {ok: 'no', ref: knownBest(c), now: view(c.next)}; const known = c.lines?.find(l => l.pv[0] === u), listed = c.fine ? (c.fine.includes(u) ? 'fine' : c.near?.includes(u) ? 'near' : 'no') : ''; let ref = null, now = null, ok = listed;
  const ask = async nodes => { [ref, now] = await Promise.all([after(c, c.best, nodes), after(c, u, nodes)]); if (c.lines?.[0].mate > 0 && !(ref.mate > 0)) ref = knownBest(c); }, close = () => { const d = worth(ref) - worth(now); return Math.abs(d - 50) < 16 || Math.abs(d - 150) < 21 || (ref.mate > 0) !== (now.mate > 0) || (ref.mate < 0) !== (now.mate < 0); };
  try { await (listed ? Promise.race([ask(QUICK), later(6000).then(() => { throw new Error('slow'); })]) : ask(QUICK)); if (!listed && close()) await ask(SURE); ok ||= grade(ref, now, c.k); }
  catch (e) { if (!listed && !known) throw e; ref = knownBest(c); now = known ? {...known, pv: known.pv.slice(1)} : null; ok ||= grade(ref, now, c.k); }
  return {ok: u === c.played ? 'no' : ok, ref, now};
}
// ---- What to say about it. Everything is looked up on the board or in the engine's lines ----
const FOE = Coach.FOE, theirs = t => t.replace(/\b(?=[NBRQK][a-h1-8x]*[a-h][1-8])/g, FOE), HARD = new Set(['mate', 'fork', 'pin', 'skewer', 'discovered', 'promotion', 'free']);
const onlyMaybe = (m, prev) => m.captured && prev && prev.to === m.to && prev.captured === undefined, takesBack = (m, prev) => !!m.captured && prev?.to === m.to && prev.captured !== '';  // of a stored position nobody knows whether the opponent took something there
function sharpest(p, m, prev) {  // the strongest thing a move does; a threat only if the capture is really good
  const list = Coach.deeds(p, m, {prev}), d = list.find(x => HARD.has(x.theme) && !(x.theme === 'free' && onlyMaybe(m, prev))); if (d) return d; const t = list.find(x => x.theme === 'threat'); if (!t) return null; if (/checkmate/.test(t.text)) return t;
  const s = / on ([a-h][1-8])$/.exec(t.text), q = pass(R.play(p, m)); return s && R.legal(q).some(x => x.captured && R.nameOf(x.to) === s[1] && R.exchange(q, x) >= 2) ? t : null;
}
const STAND = [[500, 'you are winning'], [200, 'you are clearly better'], [80, 'you are a little better'], [-80, 'the game is about equal'], [-200, 'you are a little worse'], [-500, 'you are clearly worse'], [-1e9, 'you are losing']], stand = x => STAND.find(([v]) => worth(x) > v)[1], PAWNS = ['', 'half a pawn', 'a pawn', 'a pawn and a half', 'two pawns', 'two and a half pawns', 'three pawns'];
function gap(ref, now) { if (!ref || !now) return ''; const raw = x => x.mate !== undefined ? worth(x) * 9 : x.cp, a = stand(ref), b = stand(now), lost = raw(ref) - raw(now); return lost < 40 ? '' : a !== b ? `With the best move ${a}. After this ${b}.` : PAWNS[Math.round(lost / 50)] ? `The best move is about ${PAWNS[Math.round(lost / 50)]} better.` : 'The best move is much better.'; }
// Follows a line and adds up what both sides capture, up to the last calm moment: {won, lost, net, ply, steps, calms: every calm moment}, seen from the one who begins. Calm: the one to move cannot win anything at once, or only a pawn when much more has changed hands
const calm = (q, net) => { const g = R.legal(q).reduce((g, m) => m.captured || m.promo ? Math.max(g, R.exchange(q, m)) : g, 0); return g < 1 || (g < 2 && Math.abs(net) >= 3); }, points = l => l.reduce((n, x) => n + (isNew(x) ? R.VALUE[x[1]] - 1 : R.VALUE[x]), 0);
function tally(p, us, max = 9) {
  let q = p; const won = [], lost = [], steps = [], calms = [], made = new Map();  // made: where the new queens stand. One that is captured again was only a pawn
  for (const u of us.slice(0, max)) {
    const m = R.fromUci(q, u); if (!m) break; const [l, o] = steps.length % 2 ? [lost, won] : [won, lost]; if (m.captured && made.has(m.to)) { o.splice(o.indexOf('+' + made.get(m.to)), 1); made.delete(m.to); l.push('p'); } else if (m.captured) l.push(low(m.captured));
    if (made.has(m.from)) { made.set(m.to, made.get(m.from)); made.delete(m.from); } if (m.promo) { l.push('+' + m.promo); made.set(m.to, m.promo); } steps.push({p: q, m, u}); q = R.play(q, m); const net = points(won) - points(lost); if (calm(q, net)) calms.push({won: won.slice(), lost: lost.slice(), ply: steps.length, net});
  }
  return {won: [], lost: [], ply: 0, net: 0, ...calms.at(-1), steps, calms};
}
// What a line costs or brings, in words. A new queen is something a side gets, not something the other one loses; a long list is cut. end: how much material the one to move has more at its end
const isNew = x => x[0] === '+', lead = p => R.material(p.board, p.turn) - R.material(p.board, R.other(p.turn)), trim = t => { const l = t.split(/, | and /); return l.length < 3 ? t : `${l[0]}, ${l[1]} and more`; }, price = (a, b) => { const t = Coach.price(a, b); if (t.startsWith('the exchange')) return t; const [x, y] = t.split(' for ').map(trim); return !y ? x : / more$/.test(x) ? 'material' : `${x} for ${y}`; };
function split(a, b) { const all = a.filter(isNew), n = Math.max(0, all.length - b.filter(isNew).length), fresh = all.slice(0, n), rest = a.filter(x => !isNew(x)).concat(all.slice(n)), old = price(rest, b); return !n ? [old, ''] : old ? [old, price(fresh, [])] : ['', price(a, b)]; }
const costs = s => { const [old, fresh] = split(s.lost, s.won); return [old && `you lose ${old}`, fresh && `your opponent gets ${fresh}`].filter(Boolean).join(' and '); }, gains = (s, v = '') => { const [old, fresh] = split(s.won, s.lost); return [old && `win${v} ${old}`, fresh && `get${v} ${fresh}`].filter(Boolean).join(' and '); };
// Words about material are only right if it happens soon (at the next calm moment, or one later if there is a threat) and if the engine's opinion agrees; if it does not, the other side gets something in return
const costly = (p, s, x, sharp) => s.net <= -1 && s.calms.filter(c => c.ply > 1).slice(0, sharp ? 2 : 1).some(c => c.net <= -1) && (!x || (x.mate !== undefined ? x.mate < 0 : x.cp <= Math.max(-500, 100 * (lead(p) + s.net) + 150)));
const worthy = (p, s, x) => s.net >= 1 && s.calms.slice(0, s.net >= 2 ? 3 : 2).some(c => c.net >= 1) && (!x || (x.mate !== undefined ? x.mate > 0 : x.cp >= Math.min(500, 100 * (lead(p) + s.net) - 100)));
// What the best move brings: the least of what the review and the check just now have found. Once it was said it stays the same
function harvest(c, x) { if (c.brings) return c.brings; const lines = [x?.pv, c.line, c.seen?.get(c.best + QUICK)?.v?.pv].filter(l => l?.length); return c.brings = (lines.length ? lines : [[]]).map(l => tally(c.p, [c.best, ...l])).reduce((a, b) => b.net < a.net ? b : a); }
// Why a try is not the answer, told by what the opponent does next: {text, line: the moves that show it}
function fallout(c, u, {ref, now}) {
  const p = c.p, us = p.turn, m = R.fromUci(p, u), q = R.play(p, m), bm = R.fromUci(p, c.best), pv = now?.pv || [], all = [u, ...pv], r = pv.length ? R.fromUci(q, pv[0]) : null, foe = r ? FOE + R.san(q, r) : '', name = s => Coach.WORD[low(q.board[s])], back = takesBack(bm, c.prev);
  if (now?.end) return {text: now.end === 'stalemate' ? 'This is stalemate: the king has no move, but it is not in check. That is a draw!' : 'After this nobody can win anymore. That is a draw.', line: [u]};
  if (now?.mate < 0) { const n = -now.mate; return {text: n === 1 ? `This allows ${foe}, and that is checkmate.` : `This allows a forced checkmate in ${n}. It starts with ${foe}.`, line: all.slice(0, 2 * n)}; }
  const M = (ref || c.lines?.[0])?.mate; if (M > 0 && M <= 3 && !(now?.mate <= M)) return {text: M === 1 ? 'There is a checkmate in one move here. Look at every check!' : `There is a forced checkmate in ${M} here.${R.inCheck(R.play(p, bm)) ? ' Look at every check!' : ' It starts with a quiet move.'}`, line: all.slice(0, 4), miss: true};
  const real = tally(p, all), ideal = harvest(c, ref), d = r && sharpest(q, r, m), cost = r && real.net < ideal.net && costly(p, real, now, d) ? costs(real) : '', prize = ideal.net > real.net && worthy(p, ideal, ref) && (back || !ref || worth(ref) > -80);
  const missed = () => ({text: back ? `Look again at the ${Coach.WORD[low(bm.captured)]} that has just come to ${R.nameOf(bm.to)}.` : `There is a way to ${gains(ideal)} here.`, line: all.slice(0, 4), miss: true}); if (prize && ideal.net >= 2 && ideal.net > -real.net) return missed();
  if (cost) {
    const line = all.slice(0, Math.max(2, real.ply)); if (r.captured && R.exchange(q, r) >= 1) {
      const sq = r.kind === 'ep' ? r.to + (us === 'w' ? 8 : -8) : r.to, what = name(sq), by = low(r.piece), where = `${what} on ${R.nameOf(sq)}`, tail = cost === `you lose ${what === 'queen' ? 'the' : 'a'} ${what}` ? '' : ` In the end ${cost}.`;
      if (r.to === m.to) return {text: m.captured ? `After ${foe} ${cost}.` : `The ${what} is not safe on ${R.nameOf(sq)}: ${'kq'.includes(by) ? 'the' : 'a'} ${Coach.WORD[by]} can take it.${tail}`, line};
      const was = !R.inCheck(p) && Coach.wins(pass(p)).some(x => x.m.to === r.to); return {text: `${was ? `Your ${where} was under attack, and now ${foe} takes it.` : `This leaves your ${where} without enough protection, and ${foe} takes it.`}${tail}`, line};
    }
    return {text: d ? `This allows ${foe}, which ${theirs(d.text)}.${d.theme === 'promotion' && !split(real.lost, real.won)[0] ? '' : ` ${cap(cost)}.`}` : `After ${foe} ${cost}.`, line};
  }
  if (prize) return missed();
  const s = gap(ref, now); return {text: [d ? `This allows ${foe}, which ${theirs(d.text)}.` : '', s].filter(Boolean).join(' ') || 'There is a stronger move.', line: all.slice(0, 4)};
}
// What a good move brings, in a sentence. now: the engine's view after it, if there is one
function merit(c, u, now) {
  const p = c.p, us = p.turn, m = R.fromUci(p, u), q = R.play(p, m), pv = now?.pv?.length ? now.pv : u === c.best ? c.line : [], check = R.inCheck(q); if (check && !R.legal(q).length) return 'Checkmate!'; if (now?.mate > 1) return `It forces checkmate in ${now.mate}.`;
  if (takesBack(m, c.prev)) return `It takes ${c.prev.captured ? 'back ' : ''}the ${Coach.WORD[low(m.captured)]} on ${R.nameOf(m.to)}.`;
  const s = u === c.best ? harvest(c, now) : tally(p, [u, ...pv]), prize = worthy(p, s, now) ? gains(s, 's') : '', d = sharpest(p, m, c.prev), list = Coach.deeds(p, m, {prev: c.prev, ply: c.ply ?? 99}).filter(x => !['sacrifice', 'threat', ...(m.captured ? ['centre', 'space'] : [])].includes(x.theme));
  if (d?.theme === 'promotion') return `It ${d.text}.`; if (prize) return !d || d.theme === 'free' ? (d && prize === `wins ${low(m.captured) === 'q' ? 'the' : 'a'} ${Coach.WORD[low(m.captured)]}` ? `It ${d.text}.` : `It ${prize}.`) : `It ${d.text}${/ and /.test(d.text) ? ', and it' : ' and'} ${prize}.`;
  if (d) return `It ${d.text}.`; if (list.length) return `It ${list[0].text}.`; const v = now ? worth(now) : c.lines?.[0] ? worth(c.lines[0]) : null; return v === null ? '' : v >= 80 ? 'It keeps your advantage.' : v > -80 ? 'It keeps the game equal.' : u === c.best ? 'It is the best way to hold on.' : 'It holds on as well.';
}
// Where the dearest piece that a line wins stands before it begins
function victim({steps, ply}) {
  const home = new Map(); let best = -1, value = 0; steps.slice(0, ply).forEach(({m}, i) => { const at = home.get(m.to) ?? m.to, own = home.get(m.from) ?? m.from; home.delete(m.from); if (m.captured && i % 2 === 0 && R.VALUE[low(m.captured)] > value) { value = R.VALUE[low(m.captured)]; best = m.kind === 'ep' ? -1 : at; } home.set(m.to, own); }); return best;
}
// The second hint for a position without a hint of its own: what to look at, without the move
function nudge(c) {
  if (c.hint) return {text: c.hint, spot: c.spot ?? -1};
  const p = c.p, bm = R.fromUci(p, c.best), q = R.play(p, bm), foe = R.kingOf(p.board, R.other(p.turn)), own = R.kingOf(p.board, p.turn), M = c.lines?.[0]?.mate; if (M > 0 && M < 6) return {text: M === 1 ? 'You can give checkmate right now.' : `There is a forced checkmate in ${M}.`, spot: foe};
  const s = harvest(c), won = s.net >= 2 && worthy(p, s, c.lines?.[0]) ? gains(s) : '', back = takesBack(bm, c.prev) && !!c.prev.captured, sharp = back ? null : sharpest(p, bm, c.prev); if (won && !back && !sharp) return {text: `${R.inCheck(q) ? 'Look at every check. One of them' : bm.captured ? 'Look at every capture. One of them' : 'There is a way to'} ${R.inCheck(q) || bm.captured ? gains(s, 's') : won}.`, spot: victim(s)};
  const deeds = Coach.deeds(p, bm, {prev: c.prev, ply: c.ply ?? 99}).filter(x => x.theme !== 'threat' && !(bm.captured && ['centre', 'space'].includes(x.theme))), d = sharp || (back && !(deeds[0]?.theme === 'defence' && /checkmate/.test(deeds[0].text)) ? {theme: 'recapture', text: ''} : deeds[0]), line = k => Coach.through(q, bm.to).find(x => x.kind === k)?.a ?? -1, on = d && / on ([a-h][1-8])/.test(d.text) ? R.squareOf(/ on ([a-h][1-8])/.exec(d.text)[1]) : -1;
  const says = {promotion: ['A pawn is close to its goal.', bm.from], free: ['Something of theirs is not protected well enough.', bm.kind === 'ep' ? -1 : bm.to], fork: ['One move attacks two things at the same time.', Coach.hits(q, bm.to)[0]?.s ?? -1], pin: ['One of their pieces can be pinned. Look along the lines.', line('pin')], skewer: ['Two of their pieces stand behind each other. Look along the lines.', line('skewer')], discovered: ['One of your pieces stands in the way of another one.', -1], recapture: ['They have just taken something. Take it back the right way.', bm.to], king: ['Where would your king be safer?', own], trade: ['A trade helps you here.', bm.to], sacrifice: ['The best move gives something up. Look for it!', -1], check: ['Look at every check.', foe], development: ['One of your pieces is still at home.', -1], centre: ['Think about the center.', -1], passed: ['A pawn that nobody can stop wants to run.', bm.from], file: ['Your rook could do more.', bm.from], endking: ['In the endgame the king is a strong piece.', own], space: ['A pawn move gains space here.', -1]};
  if (d?.theme === 'threat') return /checkmate/.test(d.text) ? {text: 'You can threaten checkmate.', spot: foe} : {text: 'You can attack something of theirs.', spot: on};
  if (d?.theme === 'defence') return /checkmate/.test(d.text) ? {text: 'They threaten checkmate. How can you stop it?', spot: own} : R.inCheck(p) ? {text: 'You are in check. Look at every way out.', spot: own} : /^brings/.test(d.text) ? {text: 'One of your pieces is under attack.', spot: bm.from} : {text: 'One of your pieces needs help.', spot: on};
  const x = says[d?.theme]; return x ? {text: x[0], spot: x[1]} : R.inCheck(q) ? {text: says.check[0], spot: foe} : {text: bm.captured ? 'Look at every capture, also at the ones that look harmless.' : 'No capture and no check this time. Improve your position with a quiet move.', spot: -1};
}
function aim(c) { if (c.common || c.hint || !c.lines) return c.theme; const m = R.fromUci(c.p, c.best), sharp = c.lines[0]?.mate > 0 || tally(c.p, [c.best, ...(c.line || [])]).net >= 2 || !!sharpest(c.p, m, c.prev); return c.theme === 'tactic' && !sharp ? (m.captured ? 'loose' : 'active') : c.theme === 'castle' && (m.captured || sharp) ? 'loose' : c.theme; }
const question = c => c.theme === 'castle' && !new RegExp(c.p.turn === 'w' ? '[KQ]' : '[kq]').test(c.p.castle) ? 'Which of your pieces is not in the game yet?' : (THEMES[c.theme] || THEMES.tactic)[2];
// Texts that come with a position name moves of both sides. This finds out whose they are, so that the small figures get the right colour; a move that fits nowhere stays a plain letter.
function whose(c, text) {
  const tries = [c.p], known = new Map(), bare = s => s.replace(/[+#]$/, ''); for (const u of [c.best, c.played]) { const m = u && R.fromUci(c.p, u); if (m) { tries.push(R.play(c.p, m)); const s = R.san(c.p, m); known.set(bare(s), {q: tries.at(-1), s}); } }
  return text.replace(/\b(?:([NBRQK])[a-h]?[1-8]?x?[a-h][1-8]|O-O-O|O-O|[a-h]x[a-h][1-8]|[a-h][1-8])(?:=[NBRQ])?[+#]?/g, (s, piece) => {
    const own = known.get(bare(s)); if (own && (s === bare(s) || s === own.s)) { tries.push(own.q); known.delete(bare(s)); return s; }
    for (const from of [x => x, pass]) for (let i = tries.length - 1; i >= 0; i--) { const q = from(tries[i]); if (from === pass && R.inCheck(tries[i])) continue; const m = R.fromSan(q, bare(s)); if (!m) continue; tries.push(R.play(q, m)); return piece && q.turn !== c.p.turn ? FOE + s : s; } return piece ? piece + FOE + s.slice(1) : s; });
}
// ---- When a position comes back ----
// Boxes 0 to 5, like the boxes for word cards: a position comes back after 0, 1, 3, 7, 14 and 30 days; in box 4 and 5 it is mastered. how: right at the 'first' try, 'clean' (within three tries, no hint), with a 'hint', or 'shown'.
// A repeat in the same session does not count in the statistics, and nothing climbs more than one box a day. n: how often it came, ok: how often the first try was right
const DAYS = [0, 1, 3, 7, 14, 30], MASTER = 4, boxOf = r => Math.min(5, Math.max(0, r?.box || 0)), inDays = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return +d; };
function score(r, how, again = false) {
  const b = boxOf(r), climbed = b > 0 && r.at && UI.dayOf(r.at) === UI.dayOf() && r.ok, box = how === 'shown' ? 0 : again ? 1 : how === 'first' && !climbed ? Math.min(5, b + 1) : how === 'clean' ? Math.max(1, b) : b;
  if (!again) { r.n = (r.n || 0) + 1; r.ok = (r.ok || 0) + (how === 'first' ? 1 : 0); } r.box = box; r.at = Date.now(); r.due = how === 'shown' ? r.at : inDays(DAYS[Math.max(1, box)]); return r;
}
// The same for a mistake from a reviewed game; its row stays with the game
function drilled(g, ply, how, again) { const d = (g.drills || []).find(x => x.ply === ply); if (d) { score(d, how, again); Store.saveGame(g); } Store.active('drill'); }
const due = () => Store.sorted().flatMap(g => (g.data && g.me ? g.drills || [] : []).filter(d => d.due <= Date.now()).map(d => ({g, d})));
// ---- One position on the board ----
// Takes moves, judges and explains them, gives hints in four steps (question, hint, piece, move) and plays lines. intro(): what the coach says first.
// mode: 'ask', 'busy', 'wrong', 'line', 'solved'; change(): it is another one now, the buttons have to be drawn again. done(how, u): solved, see score(). resume: {u, how, tries} of a position that was solved before the player looked at something else
const PIN = '#6fb7ff99', BLUE = '#4a9df0d9', YELLOW = '#facb46d9', CHIP = {first: () => 'First try', clean: n => `Try ${n + 1}`, hint: () => 'With hints', shown: () => ''};
function quiz({board, say, card: c, intro, change = () => {}, done = () => {}, resume = null, had = null}) {
  const p = c.p, white = p.turn === 'w', bm = R.fromUci(p, c.best), bestSan = R.san(p, bm), last = c.prev ? [c.prev.from, c.prev.to] : null, checkOn = q => R.inCheck(q) ? R.kingOf(q.board, q.turn) : -1, idea = c.idea && whose(c, c.idea), kind = aim(c);
  let mode = 'ask', tries = 0, stage = 0, free = true, over = false, round = 0, wrong = null, walk = null, timer = 0, solved = null, tip = null;
  const set = m => { mode = m; change(); }, text = (t, w = white) => t && h('p', {}, sentence(t, w)), small = t => h('p', {class: 'small'}, sentence(t, white)), line = (first, ...x) => h('div', {class: 'line'}, first, h('b', {}, x)), lamp = () => h('span', {class: 'lamp'}, icon('hint'));
  // The position with everything the hints have shown so far
  function place(animate = true) { const look = {last, check: checkOn(p)}; if (stage === 2 && tip.spot >= 0) look.glow = {[tip.spot]: PIN}; if (stage >= 3) look.glow = {[bm.from]: PIN}; if (stage === 4) look.arrows = [{from: bm.from, to: bm.to, colour: BLUE}]; board.pre = null; board.premoves = false; board.mine = p.turn; board.set(p, {animate}).show(look); }
  const told = () => !stage ? intro() : stage === 1 ? [line(lamp(), (THEMES[kind] || THEMES.tactic)[0]), text(question({...c, theme: kind}))] : stage === 2 ? [line(lamp(), 'Hint'), text(tip.text)] : stage === 3 ? [line(lamp(), bm.kind === 'castle' ? 'The king moves' : ['Move the ', Coach.WORD[low(bm.piece)], ' on ', R.nameOf(bm.from)]), text(bm.kind === 'castle' ? 'Which king move brings a rook into the game, too?' : 'It is lit up. Where does it go?')] : [line(mark('best'), moveText(bestSan, white), ' is the move'), text(idea || merit(c, c.best, knownBest(c))), small('Now play it on the board.')];
  function ask(animate) { clearInterval(timer); walk = null; if (stage === 2 && !tip) { tip = nudge(c); tip.text = whose(c, tip.text); } place(animate); say(told(), 'smile'); set('ask'); }
  async function move(m) {
    if (mode !== 'ask' || over) return; const turn = ++round, u = R.uci(m), q = R.play(p, m), t0 = performance.now(); board.mine = ''; board.set(q, {animate: !board.dropped}).show({last: [m.from, m.to], check: checkOn(q)}); board.dropped = false; Sound.forMove(p, m, q); set('busy');
    const up = () => Engine.ready ?? Engine.size, slow = setTimeout(() => say(up() ? 'Let me check that…' : 'One moment, Claudefish is loading…'), up() ? 900 : 300); let v;
    try { v = await judge(c, u); } catch { if (over || turn !== round) return; place(); say([text('I could not check this move, because Claudefish could not load.'), small('Please try again when you are online.')], 'flat'); return set('ask'); } finally { clearTimeout(slow); }
    await later(Math.max(0, 380 - (performance.now() - t0))); if (over || turn !== round) return; if (v.ok === 'best' || v.ok === 'fine') return win(u, v);
    const again = v.ok === 'near' && free; if (again) free = false; else tries++; const f = fallout(c, u, v), lost = v.ref && v.now ? Review.chanceOf({cp: worth(v.ref)}, c.k) - Review.chanceOf({cp: worth(v.now)}, c.k) : 0, cls = u === c.played && Icons.NAME[c.cls] ? c.cls : v.ok === 'near' ? 'inaccuracy' : f.miss && !(v.now?.mate < 0) && (!v.now || worth(v.now) > -80) ? 'miss' : v.now?.mate < 0 || lost > 0.2 ? 'blunder' : 'mistake', r = v.now?.pv?.length ? R.fromUci(q, v.now.pv[0]) : null, l = v.now && !v.now.end ? (white ? v.now : Review.flip(v.now)) : null;
    wrong = {u, cls, line: f.line, arrow: r && {from: r.from, to: r.to, colour: YELLOW}, say: () => [headline(cls, R.san(p, m), white, u === c.played ? (c.common ? 'is the usual mistake' : 'was your move') : v.ok === 'near' ? 'is not the best' : Coach.HEAD[cls], l && Review.show(l)), text(f.text), again && small('Close! This try does not count.')]}; Sound.play('bad'); showWrong();
  }
  function showWrong() { const m = R.fromUci(p, wrong.u), q = R.play(p, m); clearInterval(timer); walk = null; board.mine = ''; board.set(q).show({last: [m.from, m.to], tint: Icons.COLOUR[wrong.cls] + '80', badge: [m.to, Icons.badge(wrong.cls)], arrows: wrong.arrow ? [wrong.arrow] : [], check: checkOn(q)}); say(wrong.say(), wrong.cls === 'blunder' ? 'oh' : 'flat'); set('wrong'); }
  // Back to the position. After three wrong tries the hints come by themselves.
  function again() { if (over || !wrong || solved) return; if (tries >= 3) stage = Math.max(stage, Math.min(4, tries - 2)); wrong = null; ask(); }
  function win(u, v) { const n = tries + (had?.tries || 0), s = Math.max(stage, had?.stage || 0); solved = {u, how: s === 4 ? 'shown' : s || n > 2 ? 'hint' : n ? 'clean' : 'first', tries: n, now: v.now, ref: v.ref}; Sound.play('good'); done(solved.how, u); showSolved(); }
  function showSolved() {
    const {u, how, now, ref} = solved, m = R.fromUci(p, u), q = R.play(p, m), top = u === c.best || checkOn(q) >= 0 && !R.legal(q).length, cls = top ? 'best' : 'excellent', M = c.lines?.[0]?.mate; clearInterval(timer); walk = null; board.mine = ''; board.set(q).show({last: [m.from, m.to], tint: Icons.COLOUR[cls] + '80', badge: [m.to, Icons.badge(cls)], check: checkOn(q)});
    const same = now && ref && now.mate === undefined && worth(now) >= worth(ref) - 10; say([headline(cls, R.san(p, m), white, top ? 'is best!' : 'works, too!', CHIP[how](solved.tries)), text(u === c.best ? idea || merit(c, u, knownBest(c)) : merit(c, u, now)), !top && text(same ? `It is as good as ${bestSan}.` : now?.mate > 0 && M > 0 && M < now.mate ? `Even faster is ${bestSan}: checkmate in ${M}.` : `The best move is ${bestSan}.${idea ? ' ' + idea : ''}`)], 'open'); set('solved');
    if (u === c.best && !c.line.length) after(c, u).then(x => { if (over || !solved || !x.pv.length) return; c.line = x.pv; if (mode === 'solved') change(); }).catch(() => {});
  }
  // ---- Lines, played on the board move by move ----
  function play(us, cls) { clearInterval(timer); const pos = [p], ms = [], sans = []; for (const u of us) { const q = pos[pos.length - 1], m = R.fromUci(q, u); if (!m) break; sans.push(R.san(q, m)); ms.push(m); pos.push(R.play(q, m)); } walk = {pos, ms, sans, k: -1, cls, end: R.legal(pos.at(-1)).length ? sum(us.slice(0, ms.length)) : ''}; set('line'); step(0); run(); }
  function run() { clearInterval(timer); timer = setInterval(() => { if (over || !walk || walk.k >= walk.ms.length - 1) return clearInterval(timer); step(walk.k + 1, true); }, 1400); }
  function step(k, byItself = false) {
    if (!byItself) clearInterval(timer); if (!walk || k < 0 || k >= walk.ms.length) return; const {pos, ms, sans, cls, end} = walk, m = ms[k], q = pos[k + 1], w = pos[k].turn === 'w', mine = w === white, first = k ? '' : cls, stop = k === ms.length - 1; if (k > walk.k) Sound.forMove(pos[k], m, q); walk.k = k; board.mine = '';
    board.set(q).show({last: [m.from, m.to], ...(first ? {tint: Icons.COLOUR[first] + '80', badge: [m.to, Icons.badge(first)]} : {}), check: checkOn(q)}); const d = sharpest(pos[k], m, ms[k - 1] || c.prev), does = d ? `It ${d.text}.` : m.captured ? `It takes the ${Coach.WORD[low(m.captured)]}.` : m.kind === 'castle' ? 'The king gets safe.' : R.inCheck(q) ? 'Check!' : '';
    say([h('div', {class: 'line'}, first && mark(first), h('b', {}, mine ? 'You: ' : 'Your opponent: ', moveText(sans[k], w)), h('span', {class: 'chip'}, `${k + 1} of ${ms.length}`)), text(does || (stop && end ? '' : stop ? 'And the game goes on.' : k ? 'A quiet move.' : 'Watch what comes next.'), w), stop && end && text(end)], cls === 'best' || cls === 'excellent' ? 'smile' : 'flat'); change();
  }
  // What a whole line has brought, if things are quiet at its end
  const sum = us => { const s = tally(p, us), a = R.fromUci(p, us[0]); return s.ply < us.length || takesBack(a, c.prev) ? '' : s.net <= -1 ? `In this line ${costs(s)}.` : s.net >= 1 ? `In this line you ${gains(s)}.` : ''; };
  const goodLine = () => { const pv = solved.u === c.best && c.line.length ? c.line : solved.now?.pv || [], us = [solved.u, ...pv], s = tally(p, us), M = solved.u === c.best ? c.lines?.[0]?.mate : solved.now?.mate; return us.slice(0, M > 0 ? 2 * M - 1 : Math.min(9, Math.max(3, s.net >= 1 ? s.ply : 5))); };
  const me = {
    move, again, get mode() { return mode; }, get stage() { return stage; }, get tries() { return tries; }, get solved() { return solved && {u: solved.u, how: solved.how, tries: solved.tries}; }, get at() { return walk ? [walk.k, walk.ms.length] : [0, 0]; },
    hint() { if (over || solved || mode === 'busy') return; stage = Math.min(4, stage + 1); wrong = null; ask(); }, answer() { if (over || solved || mode === 'busy') return; stage = 4; wrong = null; ask(); },
    // A tap on the board brings the position back, and the piece that was tapped is picked up at once
    tap(s) { if (solved || !wrong || (mode !== 'wrong' && mode !== 'line')) return; again(); if (board.own(s)) { board.chosen = s; board.paint(); } },
    show() { if (solved) play(goodLine(), solved.u === c.best ? 'best' : 'excellent'); else if (wrong) play(wrong.line, wrong.cls); }, get more() { return !!solved && goodLine().length > 1; },
    // What was played in the game, and what comes of it
    async mistake() { const turn = ++round, slow = setTimeout(() => say('Let me look at that again…'), 250); let v; try { v = {ref: await after(c, c.best), now: await after(c, c.played)}; } catch { if (over || turn !== round) return; showSolved(); return toast('I cannot show this right now.'); } finally { clearTimeout(slow); } if (over || turn !== round) return; play(fallout(c, c.played, v).line, Icons.NAME[c.cls] ? c.cls : v.now.mate < 0 ? 'blunder' : 'mistake'); },
    replay() { step(0); run(); }, back() { step(walk.k - 1); }, forward() { step(walk.k + 1); }, leaveLine() { if (solved) showSolved(); else if (wrong) showWrong(); }, stop() { over = true; round++; clearInterval(timer); Engine.drop('quiz'); },
    // The buttons that belong to the state it is in. next: {text, f, cls} for the big one; extra: more small ones when it is solved
    tools(tool, big, {skip, next, extra = []}) {
      if (mode === 'line') return [tool('retry', 'Replay', me.replay), tool('left', 'Back', me.back, walk.k > 0), tool('right', 'Forward', me.forward, walk.k < walk.ms.length - 1), solved ? big('Continue', me.leaveLine) : big('Try Again', again)];
      if (mode === 'solved') return [tool('show', 'Line', me.show, me.more), ...extra, next]; const on = mode !== 'busy', hint = tool('hint', stage ? 'More Help' : 'Hint', me.hint, on && stage < 4), best = tool('best', 'Solution', me.answer, on && stage < 4); return mode === 'wrong' ? [tool('show', 'Show', me.show, wrong.line.length > 1), hint, best, big('Try Again', again)] : [hint, best, skip];
    },
  };
  if (resume) { solved = {...resume, now: null, ref: null}; showSolved(); } else { ask(); Engine.load().then(() => { if (!over) warm(c); }).catch(() => {}); } return me;
}
const moveful = (t, white) => sentence(t, white);
// ---- The review, move by move ----
const BETTER = '#4be01ef0';
screens.review = (root, args) => {
  const {id} = args, g = Store.games.get(id); let gone = false, rev = null, i = args.ply || 0, mode = 'game', line = null, task = null, timer = 0, home = null, ahead = null, round = 0;  // home: the game's own review and place, while rev is a side line that the player tries; ahead: its moves while they are being judged
  if (!g) { setTimeout(() => go('home')); return; }
  const board = new Board(h('div'), {coords: Store.get('coords'), onMove: m => task ? task.move(m) : attempt(m), onTap: s => task?.tap(s)}), bar = evalBar(), coach = talk('…'), list = strip({onPick: k => { if (mode === 'line') return walk(k); if (home) back(); jump(k); }, onBack: () => mode === 'line' ? walk(line.k - 1) : jump(i - 1), onNext: () => mode === 'line' ? walk(line.k + 1) : jump(i + 1)}), tools = h('div', {class: 'tools o8'}); board.flip = g.me === 'b'; board.coords(Store.get('coords'));
  board.root.classList.add('o5'); list.el.classList.add('o7'); root.append(header('Game Review', {onLeft: () => args.from ? UI.goBack() : go('report', {id}), right: [['lens', 'Analysis Board', () => go('analysis', {start: g.start, moves: rev ? rev.game.moves : gameOf(g).moves, at: i + 1, flip: board.flip})], ['gear', 'Settings', options]]}), h('div', {class: 'two', style: 'flex:1;min-height:0'}, h('div', {class: 'left'}, board.root), h('div', {class: 'right'}, h('div', {class: 'evalrow o1'}, bar.el), h('div', {class: 'speech o2'}, coach), h('div', {class: 'gap low o6'}), list.el, h('div', {class: 'gap low o7'}), tools)));
  const me = g.me || '', n = () => rev.moves.length, tool = (k, text, f, on = true) => h('button', {class: 'tool', disabled: !on, onclick: f}, icon(k), text), next = (text, f) => h('button', {class: 'go', onclick: f, ...(text.length > 6 ? {style: 'font-size:17px'} : {})}, text), bad = () => me && rev.pos[i].turn === me && Review.BAD.has(rev.names[i]);
  // What the coach says about the next move is worked out while the player reads, so that the pieces move at once
  const words = new WeakMap(), comment = k => { let l = words.get(rev); if (!l) words.set(rev, l = []); return l[k] ||= Coach.comment(rev, k, me); }; let early = 0;
  function say(content, mood) { coach.say(content, mood); }
  // Any move may be played on the board, for either side: it is judged like a move of the game. A move that the game has, too, just goes on in the game.
  function attempt(m) {
    if (!rev || gone) return; const u = R.uci(m), before = ahead || (mode === 'line' ? [...rev.game.moves.slice(0, i), ...line.ms.slice(0, line.k + 1).map(R.uci)] : rev.game.moves.slice(0, i + 1)), all = [...before, u], real = (home?.rev || rev).game.moves, p = board.pos;
    let base = 0; while (base < all.length && all[base] === real[base]) base++; if (base === all.length) { back(); return jump(base - 1); }
    const q = R.play(p, m), my = ++round, white = p.turn === 'w', san = R.san(p, m), game = home?.rev || rev; home ||= {rev, i}; home.base = base; stopLine(); Engine.drop('try'); ahead = all; mode = 'wait'; globalThis.Voice?.stop();
    Sound.forMove(p, m, q); board.set(q, {animate: !board.dropped}).show({last: [m.from, m.to], check: R.inCheck(q) ? R.kingOf(q.board, q.turn) : -1}); board.dropped = false; board.mine = 'both'; aside();
    tools.classList.add('four'); tools.replaceChildren(tool('star', 'Skills', null, false), tool('show', 'Show', null, false), tool('undo', 'Undo', () => undo(all)), next('Resume', leave)); const slow = setTimeout(() => { if (!gone && my === round) say([h('div', {class: 'line'}, h('b', {}, moveText(san, white))), h('p', {}, 'Let me check that…')]); }, 250);
    Review.extend(game, base, all.slice(base)).then(x => { if (gone || my !== round) return; rev = x; i = all.length - 1; ahead = null; mode = 'game'; draw(); }, e => { if (gone || my !== round || e?.dropped) return; say('I could not check this move, because Claudefish could not load. Please try again when you are online.', 'flat'); }).finally(() => clearTimeout(slow));
  }
  // The list of moves stays with the game: at the move after which the player tried something else
  function aside() { const r = home.rev; list.set({sans: r.sans, first: (r.pos[0].full - 1) * 2 + (r.pos[0].turn === 'b' ? 1 : 0), now: home.base - 1, marks: r.names.map((c, k) => Coach.isKey(r, k) ? c : ''), canBack: true, canNext: false}); }
  function undo(all) { const k = all.length - 2, own = home && rev !== home.rev; if (home && k < home.base) { back(); return jump(k); } if (own && k < n()) return jump(k); leave(); }
  function back() { round++; ahead = null; Engine.drop('try'); if (home) { rev = home.rev; i = home.i; home = null; } }
  const leave = () => { const k = home ? home.i : i; back(); jump(k); };
  // The move is taken back, and the player looks for another one
  function instead() { const at = i, white = rev.pos[at].turn === 'w', l = rev.looks[at].lines[0], m = Store.get('arrows') && l && R.fromUci(rev.pos[at], l.pv[0]); jump(at - 1); if (m) board.arrows([{from: m.from, to: m.to, colour: BETTER}]); say([h('div', {class: 'line'}, h('b', {}, `Try Any Move for ${white ? 'White' : 'Black'}`)), h('p', {}, 'Play it on the board, and I will rate it. The arrow shows the best one.')]); }
  function jump(k) { stopLine(); task?.stop(); task = null; mode = 'game'; if (ahead) { round++; ahead = null; Engine.drop('try'); } if (home && k < home.base) back(); if (home && k >= n()) return; if (k >= n()) return go('lessons', {id}); i = Math.max(-1, k); const m = rev.moves[i]; if (m) Sound.forMove(rev.pos[i], m, rev.pos[i + 1]); draw(); }
  function draw() {
    clearTimeout(early); early = setTimeout(() => { if (!gone && rev && i + 1 < n()) comment(i + 1); }, 320); args.ply = home ? home.i : i; const marks = rev.names.map((c, k) => Coach.isKey(rev, k) ? c : ''); board.mine = 'both'; board.pre = null; if (home) aside(); else list.set({sans: rev.sans, first: (rev.pos[0].full - 1) * 2 + (rev.pos[0].turn === 'b' ? 1 : 0), now: i, marks, canBack: i >= 0, canNext: true}); const show = Store.get('arrows'), arrow = (p, l, colour) => { const m = show && l?.pv?.[0] && R.fromUci(p, l.pv[0]); return m ? [{from: m.from, to: m.to, colour}] : []; };  // the only arrow: the best move instead of the one played
    if (i < 0) { board.set(rev.pos[0]).show({}); bar.set(Review.whiteLine(rev, 0)); say(rev.opening ? `This game began with the ${rev.opening.split(':')[0]}. Let's go through it!` : "Let's go through the game!"); tools.replaceChildren(tool('star', 'Skills', null, false), tool('show', 'Show', null, false), next('Next', () => jump(0))); return; }
    const m = rev.moves[i], c = comment(i), after = rev.looks[i + 1], q = rev.pos[i + 1], l = Review.whiteLine(rev, i + 1), reply = after.lines[0] && !rev.over[i + 1] ? R.fromUci(q, after.lines[0].pv[0]) : null, better = ['best', 'brilliant', 'great', 'forced', 'book'].includes(c.cls) || rev.weights[i].best?.pv[0] === rev.game.moves[i] ? null : rev.weights[i].best, chip = l.done ? (l.done === 'w' ? '1-0' : '0-1') : Review.show(l);
    board.set(q).show({last: [m.from, m.to], ...(home ? {} : {tint: Icons.COLOUR[c.cls] + '80'}), badge: [m.to, Icons.badge(c.cls)], arrows: arrow(rev.pos[i], better, BETTER), check: R.inCheck(q) ? R.kingOf(q.board, q.turn) : -1}); bar.set(l);
    // On a small screen the last sentences wait behind "Why?", so that the button is always in view
    const said = c.text.split(/(?<=[.!?]) (?=\S)/), tell = k => say([headline(c.cls, rev.sans[i], rev.pos[i].turn === 'w', c.head, chip), h('p', {}, sentence(said.slice(0, k).join(' '), rev.pos[i].turn === 'w'), c.cls !== 'forced' && ' ', c.cls !== 'forced' && h('button', {class: 'why', onclick: () => skills(c)}, 'Why?'))], c.mood), box = coach.querySelector('.bubble'); for (let k = said.length; k > 0; k--) { tell(k); if (box.scrollHeight <= box.clientHeight + 2) break; } if (Store.get('voice')) globalThis.Voice?.speak(`${spoken(rev.sans[i])} ${c.head} ${c.text.replace(/\b[NBRQKO][a-hx1-8O-]*[a-h1-8O][+#]?\b/g, spoken)}`);
    tools.classList.toggle('four', true); const show1 = tool('show', 'Show', showLine, !!reply), takeBack = () => undo(rev.game.moves.slice(0, i + 1));
    if (home) return Review.BAD.has(c.cls) || c.cls === 'inaccuracy' ? tools.replaceChildren(h('button', {class: 'go red', onclick: takeBack}, 'Retry'), show1, tool('resume', 'Resume', leave)) : tools.replaceChildren(tool('star', 'Skills', () => skills(c)), show1, tool('undo', 'Undo', takeBack), next('Resume', leave));
    tools.replaceChildren(tool('star', 'Skills', () => skills(c)), show1, bad() ? tool('retry', 'Retry', retry) : tool('pawn', 'Try', instead), next('Next', () => jump(i + 1)));
  }
  // Plays out moves that did not happen: what follows, or what would have been best
  function showLine() { const pv = rev.looks[i + 1].lines[0].pv.slice(0, 7); startLine(rev.pos[i], [rev.game.moves[i], ...pv], 0, rev.names[i], true); }
  function startLine(p, us, k, cls, run) {
    const pos = [p], sans = [], ms = []; for (const u of us) { const m = R.fromUci(pos[pos.length - 1], u); if (!m) break; sans.push(R.san(pos[pos.length - 1], m)); ms.push(m); pos.push(R.play(pos[pos.length - 1], m)); } line = {pos, sans, ms, k: -1, cls, run}; mode = 'line'; board.pre = null; if (!run) bar.set(p.turn === 'w' ? rev.weights[i].best : Review.flip(rev.weights[i].best));
    tools.classList.remove('four'); tools.replaceChildren(tool('retry', 'Replay', () => { walk(0); auto(); }), tool('left', 'Back', () => walk(line.k - 1)), tool('right', 'Forward', () => walk(line.k + 1)), next('Continue', () => jump(i))); walk(k); if (run) auto();
  }
  function auto() { clearInterval(timer); timer = setInterval(() => { if (gone || !line || line.k >= line.ms.length - 1) return clearInterval(timer); walk(line.k + 1, true); }, 1000); }
  const stopLine = () => { clearInterval(timer); line = null; };
  function walk(k, byItself = false) {
    if (!byItself) clearInterval(timer); if (!line || k < 0 || k >= line.ms.length) return; const fwd = k > line.k; line.k = k; const {pos, ms, sans} = line, m = ms[k], q = pos[k + 1], white = pos[k].turn === 'w', first = k === 0 ? line.cls : ''; if (fwd) Sound.forMove(pos[k], m, q);
    board.mine = 'both'; board.set(q).show({last: [m.from, m.to], ...(first ? {tint: Icons.COLOUR[first] + '80', badge: [m.to, Icons.badge(first)]} : {}), check: R.inCheck(q) ? R.kingOf(q.board, q.turn) : -1}); const d = Coach.deeds(pos[k], m, {prev: ms[k - 1] || rev.moves[i - 1], ply: i + k})[0], text = d ? `It ${d.text}.` : '';
    say([first ? headline(first, sans[k], white, first === 'best' ? 'is best' : Coach.HEAD[first]) : h('div', {class: 'line', style: 'margin-bottom:4px'}, h('b', {}, moveText(sans[k], white), ` ${line.run ? 'could follow' : 'would follow'}`)), h('p', {}, sentence(text || (first === 'best' ? 'Tap Forward to see how it goes on.' : 'And the game goes on.'), white))]);
    list.set({sans, first: (line.pos[0].full - 1) * 2 + (line.pos[0].turn === 'b' ? 1 : 0), now: k, marks: [line.cls], canBack: k > 0, canNext: k < ms.length - 1});
  }
  function retry() {
    stopLine(); task?.stop(); mode = 'retry'; const at = i, c = cardOf(rev, at), big = (text, f, cls = 'go') => h('button', {class: cls, onclick: f, ...(text.length > 6 ? {style: 'font-size:17px'} : {})}, text);
    list.set({sans: rev.sans.slice(0, at), first: (rev.pos[0].full - 1) * 2 + (rev.pos[0].turn === 'b' ? 1 : 0), now: at - 1, canBack: at > 0, canNext: true}); bar.set(Review.whiteLine(rev, at));
    const buttons = () => tools.replaceChildren(...task.tools(tool, big, {skip: big('Skip', () => jump(at + 1), 'plain'), next: big('Next', () => jump(at + 1)), extra: [tool('retry', 'Again', retry), tool('undo', 'Mistake', () => task.mistake())]})); tools.classList.remove('four'); task = null;
    task = quiz({board, say, card: c, intro: () => [h('div', {class: 'line'}, h('b', {}, 'Find a better move!')), h('p', {}, sentence(`You played ${rev.sans[at]}. What is stronger here?`, c.white))], done: how => drilled(g, at, how), change: () => { if (task) buttons(); }}); buttons();
  }
  // The whole answer to "Why?": what goes wrong, the line, the better move, both side by side, and the rule to keep
  function skills(c) {
    const x = Coach.explain(rev, i, me), white = rev.pos[i].turn === 'w', at = i, answer = h('p', {style: 'margin-top:10px;white-space:pre-wrap'}), askBtn = h('button', {class: 'plain', hidden: !globalThis.Ask, onclick: async () => { askBtn.disabled = true; answer.textContent = 'Claude is thinking…'; try { await Ask.explain(rev, at, me, t => { answer.textContent = t; }); } catch (e) { answer.textContent = e?.code === 'rate_limited' ? 'Too many questions at once. Please try again in a moment.' : 'Claude cannot answer right now.'; askBtn.disabled = false; } }}, icon('ask'), 'Ask Claude Why');
    sheet(h('span', {class: 'why-title'}, mark(c.cls), h('span', {}, moveText(rev.sans[at], white), ' ', c.head.replace(/!$/, ''))), shut => h('div', {class: 'why-page'}, x.parts.map(p => h('section', {class: 'why-part is-' + p.key}, h('h3', {}, moveful(p.title, white)), p.text && h('p', {}, sentence(p.text, white)), p.list?.length > 0 && h('ul', {}, p.list.map(t => h('li', {}, sentence(t, white)))),
      p.line?.length > 0 && h('ol', {class: 'why-line'}, p.line.map(l => h('li', {}, h('b', {}, moveText(l.san, l.white)), h('span', {}, sentence(l.text, l.white))))), p.u?.length > 1 && h('button', {class: 'plain small', onclick: () => { shut(); startLine(rev.pos[at], p.u, 0, p.cls, true); }}, icon('show'), 'Play It on the Board'),
      p.table && h('table', {class: 'why-table'}, h('thead', {}, h('tr', {}, h('th', {}), p.names.map((n, k) => h('th', {}, mark(k ? 'best' : c.cls), ' ', moveText(n, white))))), h('tbody', {}, p.table.map(([n, a, b]) => h('tr', {}, h('th', {}, n), h('td', {}, a), h('td', {}, b))))), p.key === 'rule' && globalThis.Puzzles?.train(p.theme))), askBtn, answer), {label: 'Why?'});
  }
  function options() { sheet('Options', shut => h('div', {class: 'stack'}, h('button', {class: 'plain', onclick: () => { shut(); board.turn(!board.flip); }}, icon('flip'), 'Flip Board'), h('button', {class: 'plain', onclick: () => { shut(); UI.settings(); }}, icon('gear'), 'Settings'))); }
  const keysOn = e => { if (!rev || e.defaultPrevented || e.target.closest('input, textarea, dialog')) return; if (e.key === 'ArrowLeft') list.el.firstChild.click(); if (e.key === 'ArrowRight') list.el.lastChild.click(); }, onSettings = () => { board.coords(Store.get('coords')); if (rev && mode === 'game') draw(); }; addEventListener('keydown', keysOn); addEventListener('settings', onSettings);
  settled(g).then(r => { if (gone) return; rev = r; i = Math.min(i, n() - 1); board.set(i >= 0 ? rev.pos[i] : rev.pos[0], {animate: false}); draw(); }).catch(() => go('report', {id}));
  return () => { gone = true; Engine.drop('try'); stopLine(); task?.stop(); globalThis.Voice?.stop(); removeEventListener('keydown', keysOn); removeEventListener('settings', onSettings); };
};
// ---- What to take away ----
screens.lessons = (root, {id}) => {
  const g = Store.games.get(id); if (!g) { setTimeout(() => go('home')); return; } let gone = false; const body = h('div', {class: 'wrap report'}); root.append(header('Key Lessons', {onLeft: () => go('review', {id, ply: gameOf(g).moves.length - 1})}), h('div', {class: 'scroll'}, body), h('footer', {class: 'foot'}, h('div', {class: 'wrap'}, UI.HOST ? h('button', {class: 'go', onclick: () => go('games')}, 'My Games') : [h('button', {class: 'plain', onclick: () => go('home')}, 'Home'), h('button', {class: 'go', onclick: () => go('start')}, 'New Game')])));
  settled(g).then(async rev => { const o = await openingOf(g, rev); if (gone) return; const list = g.me ? Coach.lessons(rev, g.me, {lostOnTime: g.reason === 'time' && outcome(g) === 'loss'}) : [], star = g.me ? Coach.praise(rev, g.me) : -1, open = (g.drills || []).length;
    body.append(talk(!g.me ? 'That was the whole game!' : list.length ? `That was the game! ${list.length === 1 ? 'One thing' : list.length === 2 ? 'Two things' : 'Three things'} to take away:` : 'Nothing to complain about. Very well played!', list.length ? 'smile' : 'open'), ...lessonCards(g, rev, list),
      star >= 0 && h('div', {class: 'lesson bare'}, h('h3', {}, 'What Went Well'), h('p', {}, sentence(`${numbered(rev, star)} ${rev.sans[star]}: ${Coach.comment(rev, star, g.me).text}`, rev.pos[star].turn === 'w')), h('div', {class: 'jump'}, h('button', {onclick: () => go('review', {id, ply: star})}, mark(rev.names[star]), 'Look Again'))) || '', openingCard(g, rev, o), open > 0 && h('button', {class: 'plain', style: 'margin:4px 0 12px', onclick: () => go('practice', {only: id})}, icon('puzzle'), open === 1 ? 'Practice This Position' : `Practice These ${open} Positions`) || ''); }).catch(() => go('report', {id}));
  return () => { gone = true; };
};
// Practice with the mistakes of one game, or with everything that waits: see drills.js
screens.practice = (root, args = {}) => { root.classList.add('at-drill'); return screens.drill(root, args); };
// ---- Analysis board: both sides can be moved, the engine shows its best lines ----
screens.analysis = (root, {start = R.START, moves = [], flip = false, at: from}) => {
  start ||= R.START; let gone = false, round = 0; const all = moves.slice(), pos = [R.fromFen(start)], sans = []; for (const u of all) { const p = pos[pos.length - 1], m = R.fromUci(p, u); sans.push(R.san(p, m)); pos.push(R.play(p, m)); } let at = from ?? all.length;
  // Nothing that was tried gets lost: left keeps every line under its moves up to the one where it was left. Back in the game that came with it, the game's own moves are shown again.
  const left = new Map(), put = (l, k) => { if (k < all.length) left.set(all.slice(0, k + 1).join(), all.slice()); let n = 0; while (n < l.length && l[n] === all[n]) n++; all.splice(n, all.length, ...l.slice(n)); sans.length = n; pos.length = n + 1; for (const u of all.slice(n)) { const p = pos[pos.length - 1], m = R.fromUci(p, u); sans.push(R.san(p, m)); pos.push(R.play(p, m)); } };
  const board = new Board(h('div'), {coords: Store.get('coords'), onMove: m => { const p = pos[at], u = R.uci(m), l = [...all.slice(0, at), u]; if (all[at] !== u) put(left.get(l.join()) || l, at); at++; Sound.forMove(p, m, pos[at]); draw(); }}), bar = evalBar(), lines = h('div', {class: 'engine-lines o2'}), list = strip({onPick: i => to(i + 1), onBack: () => to(at - 1), onNext: () => to(at + 1)}); board.flip = flip; board.coords(Store.get('coords')); board.root.classList.add('o5'); list.el.classList.add('o7');
  const name = h('p', {class: 'note o3', style: 'text-align:center;padding:4px 16px 8px;min-height:32px'}); root.append(header('Analysis', {onLeft: () => UI.goBack()}), h('div', {class: 'two', style: 'flex:1;min-height:0'}, h('div', {class: 'left'}, board.root), h('div', {class: 'right'}, h('div', {class: 'evalrow o1'}, bar.el), lines, h('div', {class: 'gap o2'}), name, h('div', {class: 'gap low o6'}), list.el, h('div', {class: 'tools o8'}, [['undo', 'Reset', () => { left.clear(); put(moves, all.length); to(from ?? all.length); }], ['flip', 'Flip', () => board.turn(!board.flip)], ['left', 'Back', () => to(at - 1)], ['right', 'Forward', () => to(at + 1)]].map(([k, t, f]) => h('button', {class: 'tool', onclick: f}, icon(k), t))))));
  const to = i => { const k = moves.findIndex((u, n) => all[n] !== u); if (k >= 0 && i <= k) put(moves, k); at = Math.min(all.length, Math.max(0, i)); draw(); };
  async function draw() {
    const p = pos[at], m = at ? R.fromUci(pos[at - 1], all[at - 1]) : null, turn = ++round, white = p.turn === 'w'; Engine.drop('analysis'); lines.replaceChildren(); board.mine = 'both'; board.set(p).show({last: m ? [m.from, m.to] : null, check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1}); list.set({sans, first: (pos[0].full - 1) * 2 + (pos[0].turn === 'b' ? 1 : 0), now: at - 1, canBack: at > 0, canNext: at < all.length}); Review.loadBook().then(() => { if (turn === round) name.textContent = Review.bookAt(p)?.name || ''; }).catch(() => {});
    const end = R.ending(p); if (end) { lines.replaceChildren(h('p', {class: 'note'}, {checkmate: 'Checkmate.', stalemate: 'Stalemate.', material: 'Not enough pieces to win.', fifty: 'Draw by the 50-move rule.'}[end] || '')); bar.set(end === 'checkmate' ? {done: white ? 'b' : 'w'} : {cp: 0}); return; }
    const old = bar.el.lastChild; if (/M|^\d-\d$/.test(old.textContent)) old.textContent = '';
    try { await Engine.load(x => { if (!gone && x < 1) lines.replaceChildren(h('p', {class: 'note'}, `Loading Claudefish… ${Math.round(100 * x)}%`)); }); for (const nodes of [30000, 80000, 150000, 200000, 250000, 250000, 170000]) { if (gone || turn !== round) return; const r = await Engine.search({fen: start, moves: all.slice(0, at), lines: 3, nodes, power: nodes > 50000 ? 20 : 5}, 1, 'analysis'); if (gone || turn !== round) return; const L = r.lines.map(l => white ? l : Review.flip(l)); bar.set(L[0]); lines.replaceChildren(...L.map((l, i) => { let q = p; const text = []; for (const u of r.lines[i].pv.slice(0, 9)) { const k = R.fromUci(q, u); if (!k) break; text.push(q.turn === 'w' || !text.length ? ` ${q.full}.${q.turn === 'w' ? '' : '..'} ` : ' ', ...moveText(R.san(q, k), q.turn === 'w')); q = R.play(q, k); } const v = Review.show(l); return h('button', {class: 'engine-line', 'aria-label': `Play ${r.lines[i].pv[0]}`, onclick: () => { if (turn === round) board.onMove(R.fromUci(p, r.lines[i].pv[0])); }}, h('b', {class: v[0] === '-' ? 'minus' : ''}, v), h('span', {}, text)); })); } } catch (e) { if (!e.dropped && !gone && turn === round) { bar.set(null); lines.replaceChildren(h('p', {class: 'note bad'}, 'The engine could not start. ' + UI.LOST), h('button', {class: 'plain small', style: 'min-height:44px;margin-top:8px;padding:0 22px;justify-self:center', onclick: draw}, 'Try Again')); } }
  }
  const keysOn = e => { if (e.defaultPrevented || e.target.closest('input, textarea, dialog')) return; if (e.key === 'ArrowLeft') to(at - 1); if (e.key === 'ArrowRight') to(at + 1); }; addEventListener('keydown', keysOn);
  draw(); return () => { gone = true; round++; Engine.drop('analysis'); removeEventListener('keydown', keysOn); };
};
// ---- Accuracy over time ----
function trend(list) {
  const W = 398, H = 150, L = 30, B = 20, lo = Math.min(50, Math.floor((Math.min(...list.map(x => x.value)) - 5) / 10) * 10), x = i => L + 8 + (W - L - 58) * (list.length > 1 ? i / (list.length - 1) : 0.5), y = v => 10 + (H - B - 14) * (1 - (v - lo) / (100 - lo)), ticks = [lo, Math.round((lo + 100) / 20) * 10, 100], last = list.length - 1;
  const e = art(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Accuracy of the last ${list.length} games, from ${list[0].value.toFixed(1)} to ${list[last].value.toFixed(1)}">${ticks.map(t => `<path d="M${L} ${y(t)}H${W}" stroke="#4a4743"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end" font-size="11.5" fill="#9a9895" font-family="system-ui">${t}</text>`).join('')}<path d="M${list.map((p, i) => `${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('L')}" fill="none" stroke="#81b64c" stroke-width="2.4" stroke-linejoin="round"/>${list.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="${i === last ? 5 : 3.6}" fill="#81b64c" stroke="#292624" stroke-width="1.6"/>`).join('')}<text x="${x(last) + 9}" y="${y(list[last].value) + 4.5}" font-size="13" font-weight="700" fill="#fff" font-family="system-ui">${list[last].value.toFixed(1)}</text></svg>`);
  e.style.cursor = 'pointer'; e.addEventListener('click', ev => { const r = e.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W; let b = 0; list.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(b) - px)) b = i; }); go('report', {id: list[b].id}); }); return e;
}
globalThis.Study = {forget, recount, get busy() { return !!working; }, byItself, talk, headline, trend, due, prepare, settled, quiz, warm, cardOf, groupOf, THEMES, GROUP, MASTER, boxOf, judge, grade, fallout, merit, nudge, whose, drilled, score, copy, pgnOf, gameOf, lessonCards};
})();
