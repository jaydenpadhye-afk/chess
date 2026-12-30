// The training plan: what the player's last 100 games show, turned into one week of training with different parts of the app.
// Results, openings, endgames and clocks are known for every game at once; the kinds of mistakes come from the reviewed ones (auto.js reviews them one by one).
(() => {
const R = globalThis.Rules, {h, icon, pic, go, sheet, screens, page, section, count, meter, outcome} = globalThis.UI;
const LAST = 100, WEEK = 7 * 864e5, learn = () => Store.part('learn'), saved = () => { const p = learn().plan; return p && Array.isArray(p.items) && p.items.length ? p : null; }, cap = s => s.replace(/(^| )[a-z]/g, c => c.toUpperCase()), later = ms => new Promise(ok => setTimeout(ok, ms));
const pool = () => { const l = Store.sorted().filter(g => g.me && !g.start && outcome(g) && g.moves.split(' ').length >= 10), c = l.filter(g => g.cc); return (c.length ? c : l).slice(0, LAST); }, reviewed = l => l.filter(g => g.data && g.drills).length;
const score = l => l.length ? Math.round(100 * l.reduce((a, g) => a + ({win: 1, draw: 0.5}[outcome(g)] || 0), 0) / l.length) : 0;
// Whether a game came to an endgame, and whether the player stood clearly better (3 pawns or more) at some moment. Both never change, so they are worked out once.
const facts = new Map();
function factsOf(g) {
  const tag = `${g.moves.length}:${(g.data || '').length}`, had = facts.get(g.id); if (had?.tag === tag) return had; const f = {tag, end: false, ahead: false}; let looks = []; try { looks = JSON.parse(g.data || '{}').looks || []; } catch { /* not reviewed */ }
  try { let p = R.fromFen(R.START); g.moves.split(' ').forEach((u, i) => { p = R.play(p, R.fromUci(p, u)); if (!f.end && i > 30) f.end = Review.phaseOf(p, i + 1) === 'endgame'; const v = Array.isArray(looks[i + 1]) ? looks[i + 1][0]?.[0] : undefined, n = typeof v === 'string' ? (+v.slice(1) > 0 ? 900 : -900) : v; if (typeof n === 'number' && (p.turn === g.me ? n : -n) >= 300) f.ahead = true; }); } catch (e) { console.warn(e); }
  facts.set(g.id, f); return f;
}
async function study() {
  const l = pool(), n = l.length, lost = l.filter(g => outcome(g) === 'loss'), themes = new Map(), groups = new Map(), ends = [], thrown = []; let k = 0;
  for (const g of l) {
    if (++k % 8 === 0) await later(0); const f = factsOf(g); if (f.end) ends.push(g); if (f.ahead && outcome(g) !== 'win') thrown.push(g);
    for (const t of new Set((g.drills || []).map(d => d.theme))) if (Coach.THEME[t]) themes.set(t, (themes.get(t) || 0) + 1);
    const name = (g.opening || '').split(/[:,]/)[0].trim(); if (name && !/^(King’s Pawn|King's Pawn|Queen's Pawn|Queen’s Pawn)( Game)?$/.test(name)) { const key = g.me + name; if (!groups.has(key)) groups.set(key, {name, me: g.me, l: []}); groups.get(key).l.push(g); }
  }
  const all = score(l), openings = [...groups.values()].filter(x => x.l.length >= Math.min(4, Math.ceil(n / 5))).map(x => ({...x, score: score(x.l), cost: x.l.length * (all - score(x.l)) / 100})).sort((a, b) => b.cost - a.cost || b.l.length - a.l.length);
  return {n, l, won: l.filter(g => outcome(g) === 'win').length, lost: lost.length, drawn: l.filter(g => outcome(g) === 'draw').length, all, seen: reviewed(l), themes: [...themes].sort((a, b) => b[1] - a[1]), openings, ends, thrown, flagged: lost.filter(g => g.reason === 'time')};
}
// ---- What counts for a step ----
const days = k => Object.values(Store.part('days').d || {}).reduce((a, d) => a + (d[k] || 0), 0);
const COUNT = {
  drill: () => days('drill'), puzzle: x => x.key ? Store.part('puzzles').themes?.[x.key]?.n || 0 : days('puzzle'), random: (x, at) => Random.list().filter(r => r.win > at).length, opening: x => Store.part('openings').line?.[x.key]?.runs || 0,
  endgame: (x, at) => Object.values(learn().ends || {}).filter(e => e.at > at).length, game: () => days('game'), review: () => days('review')
};
const START = {
  drill: x => go('drill', x.key ? {theme: x.key} : {}), puzzle: x => go('solve', x.key ? {mode: 'theme', theme: x.key} : {mode: 'path'}), random: () => go('randomplay', {}), opening: x => go('line', {key: x.key}), endgame: () => { const e = Learn.next(); go(...(e ? ['endgame', {id: e.id}] : ['endgames'])); },
  game: () => go('start'), review: () => { const l = pool().filter(g => outcome(g) === 'loss'), g = l.find(g => g.alone || !g.acc) || l[0]; go(...(g ? ['report', {id: g.id}] : ['games'])); }
};
const PIC = {drill: 'target', puzzle: 'theme', random: 'dice', opening: 'book', endgame: 'tower', game: 'board', review: 'lens'};
const doneOf = (x, p) => Math.max(0, Math.min(x.need, COUNT[x.k](x, p.at) - (x.from || 0)));
// ---- Making it: one step for every part of the app, the most expensive weakness first ----
async function build(s) {
  const out = [], add = (k, sev, need, title, why, key = '') => out.push({k, key, need, title, why, sev}), of = (l, all = s.n) => `${l} of your ${s.seen < s.n && all === s.seen ? `${s.seen} reviewed` : `last ${all}`} games`, name = t => cap(Coach.THEME[t][0]);
  const [t1, t2] = s.themes, known = await Puzzles.themes().catch(() => []), pz = s.themes.slice(1, 4).concat(t1 ? [t1] : []).map(([t, n]) => [t, n, Puzzles.trains(t)]).find(x => x[2] && known.includes(x[2]));
  if (t1) add('drill', t1[1] / s.seen, 10, `Fix 10 Mistakes: ${name(t1[0])}`, `This went wrong in ${of(t1[1], s.seen)}, more than anything else.`, t1[0]); else add('drill', 0.3, 10, 'Fix 10 Mistakes', 'From your own games. I find more of them with every game I review.');
  if (pz) add('puzzle', pz[1] / s.seen * 0.9, 15, `Solve 15 Puzzles: ${Puzzles.nice(pz[2])}`, pz[0] === t1[0] ? `They train the same thing: ${name(pz[0]).toLowerCase()}.` : `${name(pz[0])}: a problem in ${of(pz[1], s.seen)}.`, pz[2]); else add('puzzle', 0.25, 15, 'Solve 15 Puzzles', 'Tactics decide most games. These are at your level.');
  if (s.thrown.length) add('random', s.thrown.length / Math.max(1, s.seen) * 1.5, 5, 'Win 5 Random Positions', `You were winning in ${of(s.thrown.length, s.seen)} and still didn’t win. Practice finishing them.`); else add('random', 0.2, 5, 'Win 5 Random Positions', 'From your own games, 20 seconds a move.');
  await Openings.ready().catch(() => {}); let op = null; for (const x of s.openings) { const line = Openings.fits(x.l.map(g => g.moves), x.me); if (line) { op = {...x, line}; break; } }
  if (op) add('opening', Math.max(0.1, 2 * op.cost / s.n), 3, `Learn ${op.line.name}`, `You score ${op.score}% with the ${op.name} as ${op.me === 'w' ? 'White' : 'Black'} (${count(op.l.length, 'game')})${op.score < s.all ? `, and ${s.all}% overall` : ''}. Play the line 3 times.`, op.line.key); else { const n = Openings.summary().next; if (n) add('opening', 0.1, 3, `Learn ${n.name}`, 'A good line to have ready. Play it 3 times.', n.key); }
  const e = score(s.ends); if (s.ends.length >= 3) add('endgame', s.ends.length / s.n * (100 - e) / 100, 3, 'Solve 3 Endgames', `${of(s.ends.length)} came to an endgame. You scored ${e}% there${e < s.all ? `, and ${s.all}% overall` : ''}.`); else add('endgame', 0.05, 3, 'Solve 3 Endgames', 'Few of your games get that far, but these are easy points.');
  if (s.flagged.length >= Math.max(2, s.n * 0.04)) add('game', s.flagged.length / s.n * 2, 2, 'Play 2 Games with More Time', `You lost ${of(s.flagged.length)} on time. Take a longer clock and use it.`); else add('game', 0.02, 2, 'Play 2 Games', 'Against Claudefish or a bot. Try out what you have trained.');
  if (s.lost) add('review', 0.15, 3, 'Look at 3 Losses', `You lost ${of(s.lost)}. Every one of them shows something to learn.`);
  return out.sort((a, b) => b.sev - a.sev);
}
// fresh: a new week. Otherwise only steps that were not started yet are replaced, once many more games are reviewed
let busy = null;
function make(fresh) {
  return busy ||= (async () => {
    const s = await study(); if (!s.n) return null; const old = fresh ? null : saved(), at = old?.at || Date.now(), kept = old ? old.items.filter(x => doneOf(x, old) > 0) : [], list = [...kept, ...(await build(s)).filter(x => !kept.some(o => o.k === x.k)).map(x => ({...x, from: ['random', 'endgame'].includes(x.k) ? 0 : COUNT[x.k](x, at)}))].sort((a, b) => b.sev - a.sev);
    learn().plan = {at, games: s.n, seen: s.seen, won: s.won, drawn: s.drawn, lost: s.lost, items: list}; Store.savePart('learn'); return learn().plan;
  })().catch(e => { console.warn(e); return null; }).finally(() => { busy = null; Store.changed(); });
}
function stale() { const p = saved(), l = pool(); if (!l.length || globalThis.Account?.starting || globalThis.Account?.busy) return ''; if (!p || Date.now() - p.at > WEEK) return 'new'; const n = reviewed(l); return n >= p.seen * 2 + 5 || n >= 20 && p.seen < 20 || n === l.length && p.seen < n || l.length >= p.games * 2 ? 'more' : ''; }
const refresh = () => { const s = busy ? '' : stale(); if (s) make(s === 'new'); };
const state = () => { const p = saved(); if (!p) return null; const l = p.items.map(x => ({...x, n: doneOf(x, p)})); return {...p, items: l, done: l.filter(x => x.n >= x.need).length, next: l.find(x => x.n < x.need) || null, day: Math.min(7, Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(p.at).setHours(0, 0, 0, 0)) / 864e5 + 1.1))}; };
// ---- The page ----
screens.plan = root => {
  const body = page(root, {tab: 'learn', title: 'Training Plan', back: true}); let gone = false, drawn = '';
  const step = x => { const over = x.n >= x.need; return h('button', {class: 'tp-step' + (over ? ' done' : ''), onclick: () => START[x.k](x), 'aria-label': `${x.title}: ${over ? 'done' : `${x.n} of ${x.need}`}`}, h('span', {class: 'tp-pic'}, pic(PIC[x.k]), over && h('i', {}, icon('check'))), h('span', {class: 'mid'}, h('b', {}, x.title), h('small', {}, x.why), h('span', {class: 'tp-bar'}, meter(x.n / x.need), h('em', {}, over ? 'Done' : `${x.n} / ${x.need}`))), icon('right')); };
  function draw() {
    const at = body.view.scrollTop, s = state(), left = pool(), r = reviewed(left), sign = JSON.stringify([s, left.length, r, !!globalThis.Account?.starting, !!globalThis.Account?.busy]); if (sign === drawn) return; drawn = sign;  // a tap must not hit a button that was just replaced
    if (!s) return body.replaceChildren(Study.talk(left.length || globalThis.Account?.busy || globalThis.Account?.starting ? 'One moment, I’m looking at your games…' : 'I make a training plan out of your last 100 games. For that I need your games first.', 'open'), ...(left.length || globalThis.Account?.starting ? [] : [h('button', {class: 'go', style: 'margin-top:18px', onclick: () => go('account')}, 'Connect chess.com')]));
    const all = s.done === s.items.length, first = s.items[0];
    body.replaceChildren(...[Study.talk(all ? 'You did it all! Ready for the next plan?' : `I looked at your last ${count(s.games, 'game')}. ${s.done ? `${s.done} of ${s.items.length} steps are done. Next: ${s.next.title}.` : `Start with the first step: it costs you the most points.`}`, all ? 'open' : 'smile'),
      h('div', {class: 'tp-sum'}, [['Won', s.won, 'win'], ['Drawn', s.drawn, 'draw'], ['Lost', s.lost, 'loss']].map(([t, n, c]) => h('div', {class: c}, h('b', {}, n), h('small', {}, t)))),
      section('This Week', {right: h('span', {class: 'all still'}, all ? 'All done!' : `Day ${s.day} of 7`)}), h('div', {class: 'tp-list'}, [...s.items.filter(x => x.n < x.need), ...s.items.filter(x => x.n >= x.need)].map(step)),
      r < left.length && h('p', {class: 'note tp-note'}, `${r} of ${left.length} games are reviewed. The more, the better the plan gets; it goes on while the app is open.`),
      h('button', {class: (all ? 'go' : 'plain') + ' wide-button', style: 'margin-top:14px', onclick: () => all ? make(true) : sheet('Make a New Plan?', shut => h('div', {class: 'stack'}, h('p', {class: 'note'}, 'I look at your last 100 games again. The steps start from zero.'), h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: shut}, 'Keep It'), h('button', {class: 'go', style: 'font-size:17px', onclick: () => { shut(); make(true); }}, 'New Plan'))))}, all ? 'Next Plan' : 'New Plan')].filter(Boolean)); body.view.scrollTop = at;
  }
  draw(); refresh(); const on = () => { if (!gone) { draw(); refresh(); } }; Store.watchers.add(on); return () => { gone = true; Store.watchers.delete(on); };
};
// For the home screen and the Learn page
function card() {
  const s = state(); if (!s && !pool().length) return null; const x = s?.next;
  return h('div', {class: 'match-box'}, h('div', {class: 'match'}, h('div', {class: 'thumb checks'}, pic(x ? PIC[x.k] : 'award')), h('div', {class: 'mid'}, h('b', {}, x ? x.title : s ? 'All Done!' : 'Your Training Plan'), h('div', {class: 'line'}, x ? `${x.n} of ${x.need} done` : s ? 'Make the next plan' : 'Made from your last 100 games'), h('span', {class: 'tag'}, s ? `${s.done} of ${s.items.length} steps` : 'New')), h('button', {class: 'go square', 'aria-label': x ? `Training plan: ${x.title}` : 'Training plan', onclick: () => x ? START[x.k](x) : go('plan')}, icon('run'))));
}
globalThis.Plan = {card, state, make, study};
})();
