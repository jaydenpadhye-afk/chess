// Starts the app and switches on what this place offers: saving across devices, Claude's explanations and the coach's voice.
(() => {
const R = globalThis.Rules;
// After an update of the page the player is taken back to the same place
const hot = globalThis.claude?.hot; let up = false; const boot = d => { if (up) return; up = true; Store.load(); setTimeout(() => globalThis.Study?.recount(), 4000); if (d?.now && !Store.now.get()) Store.now.set(d.now); UI.applyTheme(); Store.watchers.add(UI.applyTheme); { const to = /^#(random|randomplay|account|plan|games|han)$/.exec(location.hash)?.[1], way = to === 'randomplay' ? ['random', to] : [to]; if (to) history.replaceState(null, '', location.pathname + location.search); if (to && UI.HOST) UI.enter(...way); else { UI.restore(d?.trail); if (to) for (const n of way) UI.go(n, {}); } } globalThis.Account?.start(); setTimeout(() => globalThis.Awards?.check(), 3000); };
hot?.snapshot?.(() => ({trail: UI.place(), now: Store.now.get()})); if (hot?.ready) { hot.ready(boot); setTimeout(boot, 2500); } else boot(hot?.data);
Review.loadBook().catch(() => {});
// The engine is 19 MB the first time. Inside somebody's website it is fetched once the visitor touches the app, not for a mere look at it.
{ const warm = () => Engine.load().catch(e => console.warn(e)); if (globalThis.CLAUDEFISH_SITE) for (const e of ['pointerdown', 'keydown']) addEventListener(e, warm, {once: true, capture: true}); else setTimeout(warm, 400); }
// On the computer: the program was closed, and it is back. What waits to be saved is tried again at once.
if (globalThis.CLAUDEFISH_HOME) Engine.hear(back => { UI.toast(back ? 'Claudefish is back at full strength.' : 'Claudefish on this computer does not answer. Is its window still open? Until it is back, the smaller engine of the browser plays.', back ? 2600 : 8000); if (back) for (const f of [...Store.wakers]) f(); });
{ const f = document.getElementById('font'), on = () => { f.media = 'all'; }; if (f) f.sheet ? on() : f.addEventListener('load', on); }  // the page does not wait for the letters
const use = async name => { try { return await globalThis.claude?.use?.(name) || null; } catch { return null; } };
use('tts').then(t => { if (!t) return; globalThis.Voice = {speak: s => { t.speak(s.slice(0, 600), {language: 'en'}).catch(e => { if (e?.code === 'not_granted') globalThis.Voice = null; }); }, stop: () => { try { t.stop(); } catch { /* nothing was speaking */ } }}; });
if (!globalThis.claude?.use && globalThis.speechSynthesis) globalThis.Voice = {speak: s => { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(s.slice(0, 600)), {lang: 'en-US'})); }, stop: () => speechSynthesis.cancel()};  // on the computer and on a plain web page the browser itself reads aloud
use('sample').then(sample => {
  if (!sample) return; const saved = new Map(), words = (p, pv, n = 8) => { const out = []; let q = p; for (const u of pv.slice(0, n)) { const m = R.fromUci(q, u); if (!m) break; out.push((q.turn === 'w' ? q.full + '. ' : out.length ? '' : q.full + '... ') + R.san(q, m)); q = R.play(q, m); } return out.join(' '); };
  globalThis.Ask = {async explain(rev, i, me, onText) {
    const key = rev.game.moves.join() + i, had = saved.get(key); if (had) { onText(had); return had; } const p = rev.pos[i], x = rev.weights[i], after = rev.looks[i + 1], c = Coach.comment(rev, i, me), score = l => Review.show(p.turn === 'w' ? l : Review.flip(l)), you = me ? (p.turn === me ? 'the student' : "the student's opponent") : p.turn === 'w' ? 'White' : 'Black';
    const does = Coach.deeds(p, rev.moves[i], {prev: rev.moves[i - 1], ply: i}).map(d => d.text).join('; '), facts = [`Position before the move (FEN): ${R.toFen(p)}`, `Game so far: ${rev.sans.slice(0, i).map((s, k) => (rev.pos[k].turn === 'w' ? rev.pos[k].full + '. ' : '') + s).join(' ') || '(start)'}`, `${you} played ${rev.sans[i]}. The engine calls it: ${Icons.NAME[rev.names[i]]}.`, `Engine's best move and line: ${x.best ? words(p, x.best.pv) + ' (' + score(x.best) + ')' : 'none'}`, `Expected play after ${rev.sans[i]}: ${after.lines[0] ? words(rev.pos[i + 1], after.lines[0].pv) + ' (' + score(x.line) + ')' : 'the game is over'}`, `What the move does: ${does || 'no direct threat or capture'}`, `The coach already said: ${c.text}`].join('\n');
    const r = await sample(`You are a friendly chess coach. The student is rated about ${Store.profile.rating}. Explain the move below in 2 to 4 short sentences of plain English: why it was good or bad, what the idea behind the best move is, and one thing to look for next time. Use only the facts given and what you can check on the position; the engine's lines are right, so never contradict them. Scores are in pawns, from White's view. No lists, no headings, no markdown.\n\n${facts}`, {modelTier: 'complex', onText: t => onText(t.text)});
    saved.set(key, r.text); onText(r.text); return r.text;
  }};
});
})();
