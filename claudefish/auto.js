// Reviews the newest 100 games (the training plan is made of them; from the 21st on with a quicker look) of the chess.com account by itself, so that their mistakes are ready to practice. It works only while nobody waits for the engine:
// never next to a game against Claudefish or on the analysis board, and a review the player asks for goes first. What it has found up to then is kept (see Review.look).
(() => {
const NEWEST = 100, CLOSE = 20, GROUP = 'auto', later = ms => new Promise(ok => setTimeout(ok, ms)), {count, toast, place} = globalThis.UI;
const AWAY = new Set(['play', 'randomplay', 'spar', 'endgame', 'analysis', 'explorer', 'match', 'versus', 'scan', 'makebot']), failed = new Set(); let on = false, now = '', did = 0, more = 0;
const wanted = () => globalThis.Account?.on && Store.get('autoReview'), recent = () => Store.sorted().filter(g => g.cc && g.me && g.moves.split(' ').length >= 10).slice(0, NEWEST), open = () => recent().filter(g => !g.acc && !failed.has(g.id));
const calm = () => wanted() && Engine.ready && !Study.busy && !AWAY.has(place().at(-1)?.[0]);
function told() { if (!did) return; const n = did, m = more; did = more = 0; toast(`${count(n, 'game')} reviewed. ${m ? `${count(m, 'new position')} to practice.` : 'No new mistakes!'}`); }
async function work() {
  if (on) return; on = true;
  try {
    while (wanted()) {
      const g = open()[0]; if (!g) { if (calm()) told(); break; } if (!calm()) { await later(1500); continue; }
      now = g.id; const watch = setInterval(() => { if (!calm() || !Store.games.has(g.id)) Engine.drop(GROUP); }, 400);
      try { if (matchMedia('(pointer: fine)').matches) Engine.grow(2); const n = await Study.byItself(g, GROUP, recent().indexOf(g) >= CLOSE); if (n >= 0) { did++; more += n; } } catch (e) { if (!e.dropped) { console.warn(e); failed.add(g.id); } } finally { clearInterval(watch); now = ''; }
      await later(300);
    }
  } finally { on = false; }
}
function set(v) { Store.set('autoReview', v); if (v) work(); else Engine.drop(GROUP); }
// For the account page: how far it is
function state() { const l = recent(), left = open().length; return {on: !!wanted(), total: l.length, done: l.filter(g => g.acc).length, left, working: !!now}; }
let seen = ''; Store.watchers.add(() => { const s = [wanted(), open().length].join(); if (s === seen) return; seen = s; if (wanted() && open().length) work(); });
globalThis.Auto = {work, set, state};
})();
