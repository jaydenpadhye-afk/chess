// The Learn tab: next lesson, daily plan, endgames with exact answers, free practice from any position, coordinates.
// ---- The endgame exercises ----
// Every goal and every sentence was checked with exact tables (tables.js) or with long looks of two strong engines.
// fen: the player moves first. goal: win or draw. end: what solves it: mate, queen (a new queen that is safe), rook or pawn (the other side loses its last one), hold (so many moves without losing).
// exact: small enough for tables.js. rule: the short reminder. steps: a text with a position, lit and red squares, arrows, box (all squares the lonely king can still reach) or line (moves that are shown).
(() => {
const row = (n, from = 'a', to = 'h') => [...'abcdefgh'].filter(f => f >= from && f <= to).map(f => f + n).join(' '), area = (from, low, to) => { const o = []; for (let r = low; r <= 8; r++) o.push(row(r, from, to)); return o.join(' '); };
const GROUPS = [
  ['The Essentials', [
    {id: 'queen', name: 'Queen Mate', fen: '8/8/8/4k3/8/8/3Q4/4K3 w - - 0 1', goal: 'win', end: 'mate', exact: true, rule: 'Keep the queen a knight’s move away from him, then bring your king.', steps: [
      {text: 'Put the queen a knight’s move away from the king. Now he is locked in this box. When he steps, follow him and make it smaller.', fen: '8/8/8/4k3/8/3Q4/8/4K3 b - - 0 1', box: true},
      {text: 'When he has only two squares left at the edge, stop. The queen waits there, and your king walks over.', fen: '7k/8/8/6Q1/8/8/8/4K3 w - - 0 1', lit: 'h7 h8', arrows: 'e1f2 f2f3 f3f4 f4f5 f5f6'},
      {text: 'Careful! The king isn’t in check, but he has no move. That’s stalemate, only a draw.', fen: '7k/8/6Q1/8/8/8/8/4K3 b - - 0 1', red: 'h8'},
      {text: 'This is the goal: the queen right in front of him, protected by your king. Checkmate!', fen: '6k1/6Q1/6K1/8/8/8/8/8 b - - 0 1', arrows: 'g6g7'}]},
    {id: 'rook', name: 'Rook Mate', fen: '8/8/8/4k3/8/8/3R4/4K3 w - - 0 1', goal: 'win', end: 'mate', exact: true, rule: 'The rook is the wall. Give check when the kings face each other.', steps: [
      {text: 'The rook builds a wall that the king can’t cross. He has to stay in this box, and you make it smaller step by step.', fen: '8/8/8/4k3/8/8/3R4/4K3 b - - 0 1', box: true},
      {text: 'The kings face each other, and yours guards the squares between them. Now a check from the side pushes him back a rank.', fen: '8/8/4k3/8/4K3/8/8/7R w - - 0 1', lit: 'd5 e5 f5', arrows: 'h1h6'},
      {text: 'When he attacks the rook, or when you need a waiting move, slide it along its rank. The wall stays, and he has to move.', fen: '8/8/6k1/7R/4K3/8/8/8 w - - 0 1', lit: row(5, 'a', 'g'), arrows: 'h5a5'},
      {text: 'At the edge the same check is mate: your king takes away the squares in front of him.', fen: '4k2R/8/4K3/8/8/8/8/8 b - - 0 1', lit: 'd7 e7 f7', arrows: 'h8e8'}]},
    {id: 'rooks', name: 'Two Rooks', fen: '8/8/8/4k3/8/8/R6R/4K3 w - - 0 1', goal: 'win', end: 'mate', exact: true, rule: 'One rook guards a rank, the other one checks on the next.', steps: [
      {text: 'One rook guards a rank that the king can’t cross. The other one checks on the next rank, and he has to go back.', fen: '8/8/8/4k3/R7/8/7R/4K3 w - - 0 1', lit: row(4, 'b'), arrows: 'h2h5'},
      {text: 'Then they change jobs: the rook behind passes the other one and gives the next check. It’s like climbing a ladder.', fen: '8/8/4k3/7R/R7/8/8/4K3 w - - 0 1', lit: row(5, 'a', 'g'), arrows: 'a4a6'},
      {text: 'If he attacks a rook, slide it along its rank to the other side. The wall stays, and he is far away from it.', fen: '8/8/6k1/7R/R7/8/8/4K3 w - - 0 1', arrows: 'h5b5', lit: 'b5'},
      {text: 'At the edge the ladder ends with checkmate.', fen: 'R3k3/7R/8/8/8/8/8/4K3 b - - 0 1', arrows: 'a8e8', lit: row(7, 'a', 'g')}]},
    {id: 'kingpawn', name: 'King and Pawn', fen: '8/4k3/8/8/8/4K3/4P3/8 w - - 0 1', goal: 'win', end: 'queen', exact: true, rule: 'The king goes first, the pawn follows.', steps: [
      {text: 'The king goes first! Once he stands on d4, e4 or f4, the pawn gets through, no matter whose move it is.', lit: 'd4 e4 f4', arrows: 'e3e4'},
      {text: 'Face to face, the one who has to move must give way. A small step of the pawn hands the turn to Black.', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', arrows: 'e2e3', lit: 'd5 e5 f5'},
      {text: 'Your king on the sixth rank and the pawn right behind him: that’s won, no matter who moves. Only on the a-file and the h-file it isn’t.', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', lit: 'e6'}]},
    {id: 'lucena', name: 'The Lucena Bridge', short: 'Lucena Bridge', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: 'win', end: 'queen', rule: 'Check his king away, then put the rook on the fourth rank.', steps: [
      {text: 'Your king stands in the way of his own pawn, and he can’t get out: the rook guards the a-file, and Black’s king guards c7 and c8.', red: 'a7 a8 c7 c8'},
      {text: 'First chase the king away with a check. He has to go to the e-file.', arrows: 'c1d1'},
      {text: 'Now build the bridge: the rook goes to the fourth rank. Your king walks out, and when the checks come, the rook steps in between.', line: 'Rd1+ Ke7 Rd4 Ra1 Kc7 Rc1+ Kb6 Rb1+ Kc6 Rc1+ Kb5 Rb1+ Rb4'}]},
    {id: 'bishops', name: 'Two Bishops', fen: '8/8/8/4k3/8/8/2BB4/4K3 w - - 0 1', goal: 'win', end: 'mate', exact: true, rule: 'Keep the bishops side by side, and bring your king.', steps: [
      {text: 'Side by side, the bishops build a wall. The king can’t get through and has to stay in this box.', fen: '8/8/4k3/8/3BB3/8/8/4K3 b - - 0 1', box: true},
      {text: 'The bishops can’t do it alone. Bring your king: he takes away more squares, and the box gets smaller.', fen: '4k3/8/8/3BB3/4K3/8/8/8 w - - 0 1', arrows: 'e4f5 f5f6', box: true},
      {text: 'Push him into a corner. There one bishop gives check, and the other one and your king guard the way out.', fen: 'k7/8/1K6/8/4BB2/8/8/8 b - - 0 1', arrows: 'e4a8 f4b8', lit: 'a7 b7'}]},
    {id: 'queenrook', name: 'Queen Against Rook', short: 'Queen and Rook', fen: '8/8/8/3rk3/8/8/3Q4/4K3 w - - 0 1', goal: 'win', end: 'rook', exact: true, hard: true, rule: 'Push them to the edge. When the rook leaves its king, look for a double attack.', steps: [
      {text: 'When the rook strays from its king, look for a double attack. Here Qe5+ hits them both.', fen: '7k/8/8/8/8/8/1r6/4Q1K1 w - - 0 1', arrows: 'e1e5', lit: 'h8 b2'},
      {text: 'So Black keeps the rook next to his king. Bring your own king up, and push them both to the edge.', fen: '8/8/8/3r4/4k3/2Q5/8/4K3 w - - 0 1', arrows: 'e1e2'},
      {text: 'This is where you want them. Black has to move, and every move loses quickly.', fen: '1k6/1r6/2K5/Q7/8/8/8/8 b - - 0 1', lit: 'b8 b7'}]},
    {id: 'rookpawn', name: 'Rook and Pawn Against Rook', short: 'Rook and Pawn', fen: '8/1k6/8/3KP3/8/8/r7/2R5 w - - 0 1', goal: 'win', end: 'queen', rule: 'Your rook keeps his king away. King and pawn walk together.', steps: [
      {text: 'Your rook on the c-file is a wall: Black’s king can’t come back to stop the pawn. That decides this endgame.', lit: 'c2 c3 c4 c5 c6 c7 c8'},
      {text: 'Now king and pawn walk up together. Stay close to the pawn: your king protects it on the way.', arrows: 'd5d6 e5e6'},
      {text: 'If the checks don’t stop, bring your rook between them. That’s the bridge from the Lucena position.', fen: '8/1P2k3/8/1K6/3R4/8/8/1r6 w - - 0 1', arrows: 'd4b4'}]},
  ]],
  ['Pawn Endings', [
    {id: 'opposition', name: 'The Opposition', short: 'Opposition', fen: '8/8/4k3/8/5K2/2P5/8/8 w - - 0 1', goal: 'win', end: 'queen', exact: true, rule: 'Face the other king with one square in between. Then he has to give way.', steps: [
      {text: 'Face to face, neither king can go forward, and whoever has to move must give way. The other one has the opposition.', fen: '8/8/4k3/8/4K3/2P5/8/8 b - - 0 1', lit: 'd5 e5 f5'},
      {text: 'Here only Ke4 wins. Follow him from side to side, always face to face, until you can walk past him.', arrows: 'f4e4'},
      {text: 'Leave the pawn at home. It’s your reserve! Later, when he blocks your way again, one small step of the pawn hands the turn to him.', fen: '8/2k5/8/2K5/8/2P5/8/8 w - - 0 1', arrows: 'c3c4'}]},
    {id: 'hold', name: 'Hold With the Opposition', short: 'Hold the Draw', fen: '8/4k3/8/3KP3/8/8/8/8 b - - 0 1', goal: 'draw', end: 'hold', hold: 12, exact: true, rule: 'Stay in front of the pawn. Step straight back, then face the king.', steps: [
      {text: 'Your king can hold this alone. He has to stay in front of the pawn and face White’s king when he comes forward.', arrows: 'e7d7', lit: 'e6 e7 e8'},
      {text: 'When the pawn gets to the sixth rank, step straight back. Every other move loses!', fen: '8/4k3/4P3/4K3/8/8/8/8 b - - 0 1', arrows: 'e7e8', red: 'd8 f8'},
      {text: 'Now you can answer his next step and face him again.', fen: '4k3/8/3KP3/8/8/8/8/8 b - - 0 1', arrows: 'e8d8'},
      {text: 'In the end White can only protect the pawn, and it’s stalemate. A draw!', fen: '4k3/4P3/4K3/8/8/8/8/8 b - - 0 1', lit: 'e8'}]},
    {id: 'square', name: 'The Square of the Pawn', short: 'The Square', fen: '8/8/8/8/P4k2/8/8/7K w - - 0 1', goal: 'win', end: 'queen', exact: true, rule: 'A king who gets into the square catches the pawn.', steps: [
      {text: 'Can he catch the pawn? Picture a square from the pawn to the last rank. If the king gets into it, he is in time.', lit: area('a', 4, 'e')},
      {text: 'Black’s king is one step outside. If you wait, he gets in. So push at once!', arrows: 'a4a5', lit: area('a', 4, 'e')},
      {text: 'After a5 the square is smaller, and he comes one step too late.', fen: '8/8/8/P7/5k2/8/8/7K b - - 0 1', lit: area('a', 5, 'd')}]},
    {id: 'keysquares', name: 'Key Squares', fen: '8/6k1/8/8/2P5/8/8/4K3 w - - 0 1', goal: 'win', end: 'queen', exact: true, rule: 'Bring your king to b6, c6 or d6, on the side where Black’s king isn’t.', steps: [
      {text: 'The pawn on c4 has three key squares: b6, c6 and d6. Once your king stands on one of them, the pawn gets through, no matter whose move it is.', lit: 'b6 c6 d6'},
      {text: 'Black’s king comes from the right, so walk around on the left. Don’t waste a step, and leave the pawn alone.', lit: 'b6 c6 d6', arrows: 'e1d2 d2c3 c3b4 b4b5 b5b6'}]},
    {id: 'outside', name: 'The Outside Passed Pawn', short: 'Outside Pawn', fen: '8/8/3k2p1/5p1p/P2K1P1P/6P1/8/8 w - - 0 1', goal: 'win', end: 'queen', chase: 0, rule: 'The far pawn lures his king away. Yours eats on the other side.', steps: [
      {text: 'Your pawn on the a-file runs alone, far away from all the others. Black’s king has to go after it.', arrows: 'a4a8'},
      {text: 'While he catches it, your king walks to the other side and takes the pawns there.', fen: '8/8/Pk4p1/5p1p/3K1P1P/6P1/8/8 w - - 0 1', arrows: 'd4e5 e5f6 f6g6'}]},
    {id: 'breakthrough', name: 'The Breakthrough', short: 'Breakthrough', fen: '8/ppp5/8/PPP3k1/8/8/8/6K1 w - - 0 1', goal: 'win', end: 'queen', rule: 'Push the pawn in the middle first.', steps: [
      {text: 'Three against three, and it looks blocked. But your pawns are far ahead: give two away, and the third gets through.', arrows: 'b5b6'},
      {text: 'Start in the middle! If the a-pawn takes, push the c-pawn, and the way is free for your a-pawn.', line: 'b6 axb6 c6 bxc6 a6'},
      {text: 'If the c-pawn takes, push the a-pawn, and your c-pawn gets through.', line: 'b6 cxb6 a6 bxa6 c6'}]},
    {id: 'connected', name: 'Two Connected Pawns', short: 'Connected Pawns', fen: '8/8/3k4/3P4/2P5/8/8/7K w - - 0 1', goal: 'win', end: 'queen', exact: true, rule: 'Bring your king first. The pawns can wait.', steps: [
      {text: 'Two pawns on neighboring files look after each other. If the king takes the one behind, the other one runs, and he can’t catch it.', fen: '8/8/8/3P4/1kP5/8/8/7K b - - 0 1', line: 'Kxc4 d6 Kc5 d7 Kc6 d8=Q'},
      {text: 'But don’t push too early: here c5+ would throw the win away. Bring your king first, then all three walk up together.', arrows: 'h1g2 g2f3 f3e4 e4d4', red: 'c5'}]},
  ]],
  ['Rook Endings', [
    {id: 'philidor', name: 'The Philidor Defense', short: 'Philidor Defense', fen: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', goal: 'draw', end: 'hold', hold: 12, push: 4, rule: 'Rook on the sixth rank until the pawn gets there, then checks from behind.', steps: [
      {text: 'White has a pawn more, but you can hold. Put your rook on the sixth rank: White’s king can’t get past it.', arrows: 'a1a6', lit: row(6, 'b')},
      {text: 'Wait there, back and forth. When the pawn steps onto the sixth rank, go all the way down with your rook.', fen: '4k3/7R/r3P3/3K4/8/8/8/8 b - - 0 1', arrows: 'a6a1'},
      {text: 'Then give checks from behind. The pawn can’t cover its king anymore.', fen: '4k3/7R/3KP3/8/8/8/8/r7 b - - 0 1', arrows: 'a1d1'}]},
    {id: 'behind', name: 'Rook Behind the Pawn', short: 'Rook Behind', fen: '8/8/5k2/P6r/8/3K4/8/1R6 w - - 0 1', goal: 'win', end: 'queen', rule: 'Rooks belong behind passed pawns.', steps: [
      {text: 'Black attacks your pawn. The best place for your rook is behind it: from a1 it protects the pawn all the way up.', arrows: 'b1a1'},
      {text: 'With every step of the pawn your rook gets more room, and the rook in front of it gets less.', fen: 'r7/8/P4k2/8/8/3K4/8/R7 w - - 0 1', lit: 'a2 a3 a4 a5', red: 'a7'},
      {text: 'Then your king walks over and helps the pawn through.', fen: 'r7/8/P4k2/8/8/3K4/8/R7 w - - 0 1', arrows: 'd3c4 c4b5 b5b6 b6b7'}]},
  ]],
  ['Queens, Bishops, Knights', [
    {id: 'queenpawn', name: 'Queen Against Pawn', short: 'Queen and Pawn', fen: '8/6K1/8/8/Q7/8/3kp3/8 w - - 0 1', goal: 'win', end: 'pawn', exact: true, rule: 'Force his king in front of his pawn, then bring your king one step closer.', steps: [
      {text: 'The pawn needs only one more step, and your king is far away. The queen has to stop it with checks.', red: 'e1'},
      {text: 'Force his king to e1, in front of his own pawn. Now the pawn is stuck, and your king has time for one step.', fen: '8/6K1/8/8/8/3Q4/4p3/4k3 w - - 0 1', lit: 'e1', arrows: 'g7f6'},
      {text: 'Then start again with the checks, until your king is close enough to help. Here Qxe2 is even checkmate.', fen: '8/8/8/8/8/3Q1K2/4p3/4k3 w - - 0 1', arrows: 'd3e2'}]},
    {id: 'stalemate', name: 'The Stalemate Trick', short: 'Stalemate Trick', fen: '8/6K1/8/8/8/1Q6/p7/1k6 b - - 0 1', goal: 'draw', end: 'hold', hold: 10, exact: true, rule: 'Check on the b-file? Go to the corner. Otherwise stay next to the pawn.', steps: [
      {text: 'White has a queen, and you have only a pawn. But it’s one step from the last rank, and White’s king is far away.', lit: 'a1'},
      {text: 'The queen gives check on the b-file. Go to the corner, in front of your own pawn!', arrows: 'b1a1', red: 'c1'},
      {text: 'Now you have no move left. If White’s king comes closer, it’s stalemate: a draw. So he never gets the time for it.', fen: '8/6K1/8/8/8/1Q6/p7/k7 w - - 0 1', lit: 'a1'},
      {text: 'With a pawn on c2 it works, too. From the corner you let the pawn go, because taking it is stalemate.', fen: '8/8/3K4/8/8/1Q6/2p5/k7 w - - 0 1', arrows: 'b3c2'}]},
    {id: 'wrongbishop', name: 'The Wrong Bishop', short: 'Wrong Bishop', fen: '8/8/2K5/8/7P/4kB2/8/8 b - - 0 1', goal: 'draw', end: 'hold', hold: 10, exact: true, rule: 'Run to the corner on h8 and stay there.', steps: [
      {text: 'White is a bishop and a pawn ahead. But the pawn has to queen on h8, a dark square, and this bishop only walks on light ones.', lit: 'h8', arrows: 'h4h8'},
      {text: 'If your king reaches the corner, nobody can drive him out. So run! Don’t take the bishop, or the pawn is too fast.', arrows: 'e3f4 f4f5 f5g6 g6h7', red: 'f3', lit: 'h8'}]},
    {id: 'oppositebishops', name: 'Opposite-Colored Bishops', short: 'Opposite Bishops', fen: '8/4k3/8/3P2b1/2P1K3/5B2/8/8 b - - 0 1', goal: 'draw', end: 'hold', hold: 12, rule: 'King on d6, and the bishop watches c5.', steps: [
      {text: 'Two pawns down, and still a draw! White’s bishop only walks on light squares. It can never touch the dark ones.', lit: 'd6 c5'},
      {text: 'Block the pawns on a dark square. On d6 your king stands firm.', arrows: 'e7d6', lit: 'd6'},
      {text: 'Then White can only try to push a pawn to c5. Keep your bishop aimed at that square, and nothing gets through.', fen: '8/8/3k4/3P4/2P1K3/4bB2/8/8 b - - 0 1', arrows: 'e3c5', lit: 'c5'}]},
    {id: 'bishopknight', name: 'Bishop and Knight Mate', short: 'Bishop and Knight', fen: '5k2/5N2/5K2/8/4B3/8/8/8 w - - 0 1', goal: 'win', end: 'mate', exact: true, hard: true, rule: 'Drive him along the edge to a corner that your bishop can reach.', steps: [
      {text: 'You can only force mate in a corner that your bishop can reach. This one walks on light squares, so it has to be a8 or h1.', lit: 'a8 h1', red: 'h8 a1'},
      {text: 'Drive him along the edge. The knight jumps from f7 to e5, d7, c5 and b7: that looks like a big W.', arrows: 'f7e5 e5d7 d7c5 c5b7'},
      {text: 'Your king walks beside him on the sixth rank, and the bishop closes the gaps.', line: 'Bh7 Ke8 Ne5 Kf8 Nd7+ Ke8 Ke6 Kd8 Kd6 Ke8 Bg6+ Kd8 Nc5 Kc8 Be8 Kd8 Bc6 Kc8 Bd7+ Kb8'},
      {text: 'In a corner of the bishop’s color, king, knight and bishop finish it together.', fen: '1k6/3B4/3K4/2N5/8/8/8/8 w - - 0 1', line: 'Kc6 Ka7 Kc7 Ka8 Kb6 Kb8 Na6+ Ka8 Bc6#'}]},
  ]],
];
const list = GROUPS.flatMap(([, l]) => l); globalThis.Endings = {groups: GROUPS, list, find: id => list.find(x => x.id === id)};
})();
// ---- Endgames, free practice, coordinates and the Learn tab ----
(() => {
const R = globalThis.Rules, {h, art, icon, pic, mark, moveText, sentence, spoken, header, sheet, toast, choice, toggle, go, screens, page, section, entry, mini, meter, boardPage, count, levelText, FULL} = globalThis.UI, E = globalThis.Endings;
const later = ms => new Promise(ok => setTimeout(ok, ms)), within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('too slow')), ms))]), has = k => !!screens[k], SIDE = {w: 'White', b: 'Black'}, WORD = Coach.WORD, low = c => c.toLowerCase();
const BLUE = '#4aa8ff94', RED = '#ff4d3da6', ARROW = '#ffa200e0', learn = () => Store.part('learn'), ends = () => learn().ends || {}, bests = () => learn().max || {};
const solved = () => E.list.filter(x => ends()[x.id]).length, open = () => E.list.find(x => !ends()[x.id]), following = x => { const i = E.list.indexOf(x), rest = [...E.list.slice(i + 1), ...E.list.slice(0, i)]; return rest.find(y => !ends()[y.id]) || rest[0]; };
// ---- Exact answers ----
// Asks the worker with the tables: what are these positions worth for the side that tries to win? Its memory is given back a while after the last question.
const Exact = (() => {
  let w = null, n = 0, idle = 0; const wait = new Map(), end = e => { for (const [, no] of wait.values()) no(e); wait.clear(); w?.terminate(); w = null; };
  const ask = (strong, list) => new Promise((ok, no) => {
    clearTimeout(idle); try { if (!w) { w = new Worker('tables.js'); w.onmessage = ({data}) => { const x = wait.get(data.id); wait.delete(data.id); if (x) data.error ? x[1](new Error(data.error)) : x[0](data.values); }; w.onerror = w.onmessageerror = e => { e.preventDefault?.(); end(new Error('no tables')); }; } } catch (e) { return no(e); }
    const id = ++n; wait.set(id, [ok, no]); w.postMessage({id, strong, list: list.map(({board, turn}) => ({board, turn}))});
  });
  return {ask, rest() { clearTimeout(idle); idle = setTimeout(() => end(new Error('no longer needed')), 40000); }};
})();
// A new knight or bishop is only looked at when it is really played: it would need one more big table
const small = r => 'nb'.includes(r.m.promo || '-');
const answers = p => { const all = R.legal(p); return all.map(m => ({m, san: R.san(p, m, all), q: R.play(p, m)})); };
// What a position is worth. won: true, false or null (not sure); replies: all moves of the side to move with v: half moves to checkmate + 1 (0: not won, null: unknown); exact: from the tables
// The limits for the engine were measured with this engine and net, against exact tables of rook and pawn against rook and long looks of a second engine. In between nothing is claimed. With another engine or net: measure again.
async function judge(x, p, strong, group) {
  const over = R.ending(p); if (over) return {over, won: over === 'checkmate' && p.turn !== strong, replies: [], exact: true, v: 1};
  if (x.exact) try { const replies = answers(p), asked = replies.filter(r => !small(r)), v = await within(Exact.ask(strong, [p, ...asked.map(r => r.q)]), 30000); if (v[0] !== null) { asked.forEach((r, i) => { r.v = v[i + 1]; }); return {won: v[0] > 0, v: v[0], replies, exact: true}; } } catch (e) { if (e.message === 'no longer needed') throw e; }
  const fen = R.toFen(p), look = async nodes => { const l = (await Engine.search({fen, lines: 1, nodes}, 1, group)).lines[0], s = p.turn === strong ? 1 : -1; return {c: s * (l.mate !== undefined ? (l.mate > 0 ? 9999 : -9999) : l.cp), mate: l.mate, m: R.fromUci(p, l.pv[0])}; };
  let l = await look(60000), won = x.goal === 'win' ? (l.c >= 240 ? true : null) : l.c <= 25 ? false : null; if (won === null) { l = await look(300000); won = x.goal === 'win' ? (l.c >= 220 ? true : l.c <= 110 ? false : null) : l.c >= 200 ? true : l.c <= 40 ? false : null; }
  return {won, best: l.m && {m: l.m, san: R.san(p, l.m)}, mate: l.mate, replies: []};
}
// How hard the side to move makes it for the other one: for every move the part of the answers that keep the result. keeps: value → is that fine for the other side?
async function traps(list, strong, keeps) {
  const next = list.map(r => answers(r.q).filter(a => !small(a))), v = await Exact.ask(strong, next.flat().map(a => a.q)); let i = 0;
  return list.map((r, k) => { const part = next[k].map((a, j) => ({a, fine: keeps(v[i + j])})); i += part.length; const good = part.filter(y => y.fine); return {r, share: part.length ? good.length / part.length : 1, gives: good.some(y => y.a.m.captured || y.a.m.promo)}; });
}
// What the other side plays. A lost position is defended as long and as trickily as possible; in a drawn one it asks new questions with every move.
async function answer(x, p, strong, v, seen, n, group) {
  const times = q => seen.get(R.keyOf(q)) || 0, value = c => R.VALUE[low(c)] || 0, dice = () => Math.random(), army = p.board.filter(c => c && R.colourOf(c) === strong).map(low).join('');
  // A new queen beside another piece: the tables know that this wins, but not how. Then the engine finishes it.
  if (v.exact && !(p.turn === strong && army.length > 2 && /[qr]/.test(army)) && v.replies.some(r => typeof r.v === 'number')) {
    const l = v.replies.filter(r => typeof r.v === 'number'), won = l.filter(r => r.v), level = l.filter(r => !r.v);
    if (p.turn === strong) {
      if (won.length) return won.reduce((a, b) => b.v < a.v ? b : a).m;
      const rate = t => 10 * (1 - t.share) - (t.gives ? 8 : 0) - (t.share === 1 && !answers(t.r.q).length ? 50 : 0) - 4 * times(t.r.q) - (low(t.r.m.piece) === 'p' ? 0.5 : 0) + dice() * 0.8; return (await traps(level, strong, w => !w)).map(t => [rate(t), t.r.m]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
    }
    if (level.length) return level.map(r => [(r.m.captured ? 10 + value(r.m.captured) : 0) + (r.m.promo ? 5 : 0) - 2 * times(r.q) + dice(), r.m]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
    const free = l.filter(r => 'qr'.includes(low(r.m.captured || '-'))); if (free.length) return free.reduce((a, b) => b.v > a.v ? b : a).m;  // a queen or a rook that hangs is always taken
    const top = Math.max(...l.map(r => r.v)), near = l.filter(r => r.v >= top - (top > 14 ? 4 : 0)); if (near.length < 2) return near[0].m;
    return (await traps(near, strong, w => !!w)).map(t => [t.share + 0.3 * times(t.r.q) + dice() * 0.15, t.r.m]).reduce((a, b) => b[0] < a[0] ? b : a)[1];
  }
  const fen = R.toFen(p), attack = p.turn === strong, {lines} = await Engine.search({fen, lines: attack ? 4 : x.chase >= 0 ? 8 : 1, nodes: attack ? 160000 : 120000}, 0, group), c = l => l.mate !== undefined ? (l.mate > 0 ? 9999 : -9999) : l.cp, first = R.fromUci(p, lines[0].pv[0]);
  // chase: the file of the far pawn. A lost king goes after it, as the lesson says, and gives no pawn away
  if (!attack && x.chase >= 0 && c(lines[0]) <= -300) { const s = p.board.findIndex((y, i) => y && low(y) === 'p' && R.colourOf(y) === strong && (i & 7) === x.chase), eat = answers(p).find(a => a.m.to === s), way = m => s < 0 || low(m.piece) !== 'k' ? 9 : Math.max(Math.abs((m.to & 7) - (s & 7)), Math.abs((m.to >> 3) - (s >> 3))), l = lines.filter(l => c(l) >= c(lines[0]) - 250).map(l => R.fromUci(p, l.pv[0])).filter(m => low(m.piece) === 'k' || m.captured); return eat ? eat.m : l.length ? l.reduce((a, b) => way(b) < way(a) ? b : a) : first; }
  if (!attack || c(lines[0]) >= 300) return first;
  if (x.push && n >= x.push) { const step = answers(p).find(a => low(a.m.piece) === 'p' && !a.m.captured); if (step) { const l = (await Engine.search({fen: R.toFen(step.q), lines: 1, nodes: 40000}, 0, group)).lines[0]; if (c(l) <= 60) return step.m; } }
  return lines.filter(l => c(l) >= c(lines[0]) - 40).map(l => { const m = R.fromUci(p, l.pv[0]); return [c(l) - 60 * times(R.play(p, m)) + dice() * 12, m]; }).reduce((a, b) => b[0] > a[0] ? b : a)[1];
}
// All squares that the king of the side to move can still reach while the other side stands still
function reach(p) {
  const k = R.kingOf(p.board, p.turn), foe = R.other(p.turn), bare = p.board.slice(); bare[k] = ''; const out = new Set([k]), todo = [k];
  while (todo.length) { const s = todo.pop(); for (const t of R.KING[s]) if (!out.has(t) && (!bare[t] || R.colourOf(bare[t]) === foe) && !R.attackers(bare, t, foe).length) { out.add(t); todo.push(t); } } return [...out];
}
const aim = x => x.goal === 'win' ? 'Win' : 'Hold the Draw', sideOf = x => R.fromFen(x.fen).turn;
// ---- One endgame exercise: the idea in a few steps, then it is played against the best defence ----
// args: {id}, and what the screen writes down itself: ex (the id; "id" is only for saved games when a new version of the page restores its place), step, on, moves, help (hints, moves taken back), lost (the move after which it could no longer be reached), done
screens.endgame = (root, args) => {
  const x = E.find(args.id || args.ex) || open() || E.list[0]; args.ex = x.id; delete args.id;
  const start = R.fromFen(x.fen), me = start.turn, foe = R.other(me), win = x.goal === 'win', strong = win ? me : foe, group = 'end-' + x.id, white = me === 'w', names = {me: SIDE[me], foe: SIDE[foe]};
  let mode = '', gone = false, round = 0, hint = null, slip = null, known = null, asked = false, waits = false, shown = 0, told = false; const moves = [], sans = [], poses = [start], keys = [R.keyOf(start)], seen = new Map([[keys[0], 1]]), now = () => poses[poses.length - 1], turns = () => Math.ceil(moves.length / 2), later1 = (ms, turn) => later(ms).then(() => !gone && turn === round);
  const s = boardPage(root, {title: x.short || x.name, right: [['gear', 'Options', options]], onMove: m => attempt(m)}), {board} = s; board.flip = !white; board.coords(Store.get('coords'));
  const words = (t, side) => h('p', {}, sentence(t, side));
  const say = (text, mood = 'smile', side = white) => s.say([text].flat().filter(Boolean).map(t => typeof t === 'string' ? words(t, side) : t), mood), head = (cls, text) => Study.headline(cls, sans[sans.length - 1], white, text), foeSays = t => words(t, !white);
  const facts = (...more) => s.info(h('span', {class: 'aim ' + x.goal}, `${aim(x)} as ${names.me}`), more.filter(Boolean).map(t => h('span', {}, t)));
  const squares = l => (l || '').split(' ').filter(Boolean).map(R.squareOf), arrows = l => (l || '').split(' ').filter(Boolean).map(a => ({from: R.squareOf(a.slice(0, 2)), to: R.squareOf(a.slice(2)), colour: ARROW})), check = p => R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1, far = (s, t) => Math.max(Math.abs((s & 7) - (t & 7)), Math.abs((s >> 3) - (t >> 3)));
  // ---- The idea ----
  function idea(i) {
    mode = 'idea'; args.on = 0; const turn = ++round, k = args.step = Math.min(x.steps.length - 1, Math.max(0, i)), t = x.steps[k], q = t.fen ? R.fromFen(t.fen) : start, last = k === x.steps.length - 1, glow = {}; hint = slip = null; Engine.drop(group);
    if (t.box) for (const n of reach(q.turn === strong ? {...q, turn: R.other(strong)} : q)) glow[n] = BLUE; for (const n of squares(t.lit)) glow[n] = BLUE; for (const n of squares(t.red)) glow[n] = RED;
    board.mine = ''; board.pre = null; board.set(q).show({glow, arrows: arrows(t.arrows), check: check(q)}); say(t.text); facts(`${k + 1} of ${x.steps.length}`);
    const back = s.tool('left', 'Back', () => idea(k - 1), k > 0); back.setAttribute('aria-label', 'Back one step');
    s.tools(back, t.line && s.tool('retry', 'Replay', () => idea(k)), s.tool(moves.length ? 'run' : 'fast', moves.length ? 'My Game' : 'Skip', () => moves.length ? resume() : begin()), s.go(last ? 'Play' : 'Next', () => last ? moves.length ? resume() : begin() : idea(k + 1)));
    if (t.line) demo(q, t.line.split(' '), turn);
  }
  async function demo(q, line, turn) { if (!await later1(1300, turn)) return; for (const san of line) { const m = R.fromSan(q, san), n = R.play(q, m); Sound.forMove(q, m, n); board.set(n).show({last: [m.from, m.to], check: check(n)}); q = n; if (!await later1(950, turn)) return; } }
  // ---- Playing it ----
  const save = () => { args.on = 1; args.moves = moves.slice(); };
  function push(m) { const p = now(); sans.push(R.san(p, m)); moves.push(R.uci(m)); const q = R.play(p, m), k = R.keyOf(q); poses.push(q); keys.push(k); seen.set(k, (seen.get(k) || 0) + 1); return q; }
  function pop() { const k = keys.pop(); seen.set(k, seen.get(k) - 1); poses.pop(); moves.pop(); sans.pop(); }
  function begin() { while (moves.length) pop(); round++; hint = slip = null; Engine.drop(group); Object.assign(args, {help: 0, lost: 0, done: ''}); mode = 'play'; save(); board.set(start); say([`Your turn! ${win ? {mate: 'Give checkmate.', queen: 'Bring a pawn to the last rank.', rook: 'Win the rook, or give checkmate.', pawn: 'Win the pawn, or give checkmate.'}[x.end] : `Hold the draw for ${x.hold} moves.`}`, x.rule]); ready(); }
  function resume() { mode = 'play'; round++; hint = slip = null; save(); board.set(now()); if (args.done) return finish(args.done, true); const over = R.ending(now(), keys); if (now().turn === foe) { say(['Let’s go on.', x.rule]); draw(); return check1(); } if (over) return slipped({over, won: !win, replies: []}, true); say(['It’s your turn.', x.rule]); ready(); }
  function draw() {
    const p = now(), last = moves.length ? R.fromUci(poses[poses.length - 2], moves[moves.length - 1]) : null, live = mode === 'play' && p.turn === me, look = {last: last && [last.from, last.to], check: check(p)}; board.mine = mode === 'play' ? me : ''; board.premoves = mode === 'play' && Store.get('premoves');
    if (slip?.mine) Object.assign(look, {tint: Icons.COLOUR.blunder + '80', badge: [last.to, Icons.badge('blunder')], arrows: slip.m ? [{from: slip.m.from, to: slip.m.to, colour: '#ff5340e0'}] : []}); if (hint && live) { look.glow = {[hint.m.from]: '#6fb7ff99'}; if (hint.full) look.arrows = [{from: hint.m.from, to: hint.m.to, colour: '#4a9df0d9'}]; }
    if (mode === 'done') Object.assign(look, {tint: Icons.COLOUR.best + '80', badge: last && [last.to, Icons.badge('best')]}); board.show(look);
    const n = turns() + (live ? 1 : 0), mate = win && x.end === 'mate' && known?.exact && live && known.v > 0 && known.v < 39 ? `Mate in ${Math.ceil(known.v / 2)}` : ''; const left = Math.ceil((100 - p.half) / 2); facts(!win ? `${Math.min(x.hold, turns())} of ${x.hold} moves` : left <= 15 && mode === 'play' ? `${count(left, 'move')} left` : `Move ${Math.max(1, n)}`, mate);
    if (mode === 'play') s.tools(s.tool('cap', 'Idea', () => idea(0)), s.tool('hint', 'Hint', giveHint, live), s.tool('undo', 'Undo', undo, moves.length > 0), s.tool('retry', 'Restart', begin, moves.length > 0), s.tool('lens', 'Analysis', analyse));
  }
  // My turn: what every move is worth is found out while the player thinks
  async function ready() { known = null; asked = false; const turn = round; draw(); if (!x.exact) return; try { const v = await judge(x, now(), strong, group); if (gone || turn !== round) return; known = v; draw(); } catch { /* the remark is shorter, that is all */ } }
  function attempt(m) { if (mode !== 'play' || now().turn !== me) return; const p = now(), had = known; hint = null; round++; const q = push(m); save(); Sound.forMove(p, m, q); board.set(q, {animate: !board.dropped}); board.dropped = false; known = null; draw(); check1(had, m); }
  // After my move: is the goal still there? Then the other side answers.
  async function check1(had, m) {
    let slow = 0; const turn = round, p = now(), wait = () => { slow = setTimeout(() => { if (!gone && turn === round) { waits = true; busy(); } }, 700); }, done = () => { clearTimeout(slow); waits = false; }; wait();
    try {
      const end = R.ending(p, keys), v = end ? {over: end, won: end === 'checkmate', replies: [], exact: true} : await judge(x, p, strong, group); done(); if (gone || turn !== round) return;
      const kind = reached(v, end); if (kind) return finish(kind); if (end || (!args.lost && v.won === (win ? false : true))) return slipped(v);
      if (had !== undefined) remark(had, m, v); wait(); const t0 = performance.now(), u = await answer(x, p, strong, v, seen, turns(), group); done(); if (gone || turn !== round) return; if (!await later1(Math.max(0, 480 + Math.random() * 520 - (performance.now() - t0)), turn)) return;
      const q = push(u); round++; save(); Sound.forMove(p, u, q); board.set(q, {keep: true}); board.voice.textContent = `${names.foe}: ${spoken(sans[sans.length - 1])}`; const over = R.ending(q, keys), kind2 = over && reached({over, won: over === 'checkmate'}, over); if (kind2) return finish(kind2); if (over) return slipped({over, won: !win, replies: []}, true); ready(); const pre = board.takePremove(), t = round; if (pre) setTimeout(() => { if (!gone && t === round) attempt(pre); }, 60);
    } catch (e) { done(); if (gone || turn !== round || e?.dropped) return; console.warn(e); say('Claudefish could not load. ' + UI.LOST, 'flat'); s.tools(s.go('Try Again', () => { round++; say(['Let’s go on.', x.rule]); check1(); })); }
  }
  function busy() { if (gone || !waits) return; facts(Engine.ready || !Engine.share ? `${names.foe} is thinking…` : `Loading Claudefish… ${Math.round(100 * Engine.share)}%`); setTimeout(busy, 300); }
  // Is the goal reached? Returns how, or ''.
  function reached(v, end) {
    const p = now(), men = (c, q = p) => q.board.filter(y => y && R.colourOf(y) === c).map(low).join(''), mineNow = men(me), theirs = men(foe), before = men(foe, start); if (end === 'checkmate') return p.turn === foe ? 'mate' : ''; if (end) return win ? '' : end;
    if (win) {
      if (v.won !== true || x.end === 'mate') return ''; const m = R.fromUci(poses[poses.length - 2], moves[moves.length - 1]); if (x.end === 'queen' && 'qr'.includes(m.promo || '-') && !theirs.includes('q') && !R.legal(p).some(y => y.to === m.to)) return 'queen';
      if ((x.end === 'rook' || (x.end === 'queen' && before.includes('r'))) && !/[rq]/.test(theirs) && /[rq]/.test(mineNow)) return 'rook'; return x.end === 'pawn' && !/[pq]/.test(theirs) && mineNow.includes('q') ? 'pawn' : '';
    }
    if (v.won !== false) return ''; return mineNow.includes('q') ? 'queened' : before.includes('p') && !/[pq]/.test(theirs) ? 'bare' : turns() >= x.hold ? 'held' : '';
  }
  // The win or the draw is gone: what the other side does now, the rule once more, and the way back
  function slipped(v, theirs = false) {
    mode = 'slip'; args.help = (args.help || 0) + 1; const r = theirs || v.over ? null : culprit(v), n = v.exact ? Math.ceil(v.v / 2) : v.mate > 0 ? v.mate : 99, end = v.over; slip = {m: r?.m, mine: !theirs}; board.pre = null;
    const text = end ? {stalemate: `${names.foe} isn’t in check and has no legal move. That’s stalemate, only a draw.`, repetition: 'The same position for the third time.', fifty: 'Fifty moves without a capture or a pawn move.', material: 'There isn’t enough left to give checkmate.', checkmate: `Checkmate. ${names.foe} wins.`}[end] + (theirs && end !== 'checkmate' && end !== 'stalemate' ? ' That’s a draw.' : '') : !r ? '' : win ? r.m.captured ? `${names.foe} answers ${r.san} and takes your ${WORD[low(r.m.captured)]}.` : r.m.promo ? `${names.foe} answers ${r.san} and has a new ${WORD[r.m.promo]}.` : `${names.foe} answers ${r.san}, and the win is gone.`
      : n < 6 ? `Now ${names.foe} has checkmate in ${n}, starting with ${r.san}.` : r.m.captured ? `${names.foe} answers ${r.san} and takes your ${WORD[low(r.m.captured)]}.` : `${names.foe} answers ${r.san}, and you can’t hold it anymore.`;
    say([theirs ? null : head('blunder', end && end !== 'stalemate' ? 'ends in a draw' : win ? 'lets the win slip' : 'loses the draw'), text && foeSays(text), end === 'stalemate' || theirs ? null : x.rule], 'flat'); Sound.play('bad'); draw();
    s.tools(s.tool('cap', 'Idea', () => idea(0)), end === 'fifty' ? s.tool('undo', 'Undo', undo) : s.tool('retry', 'Restart', begin), end ? s.tool('lens', 'Analysis', analyse) : s.tool('run', 'Play On', () => { slip = null; args.lost = moves.length; mode = 'play'; round++; draw(); say('All right. Let’s see how it goes on.'); check1(); }), end === 'fifty' ? s.go('Try Again', begin) : s.go('Take Back', undo));
  }
  // The answer that shows best what went wrong: a capture, a new queen, the kings face to face, the king next to the pawn, the quickest win
  function culprit(v) {
    if (!v.replies.length) return v.best; if (!win) { const l = v.replies.filter(r => r.v); return l.length ? l.reduce((a, b) => b.v < a.v ? b : a) : null; }
    const face1 = r => { const a = R.kingOf(r.q.board, 'w'), b = R.kingOf(r.q.board, 'b'); return low(r.m.piece) === 'k' && ((a & 7) === (b & 7) ? Math.abs(a - b) === 16 : a >> 3 === b >> 3 && Math.abs(a - b) === 2); }, l = v.replies.filter(r => r.v === 0), rate = r => (r.m.captured ? 10 + R.VALUE[low(r.m.captured)] : 0) + (r.m.promo === 'q' ? 8 : r.m.promo ? -5 : 0) + (face1(r) ? 3 : 0) - (low(r.m.piece) === 'k' ? near(r) / 10 : 0), near = r => Math.min(9, ...r.q.board.flatMap((y, i) => y === (white ? 'P' : 'p') ? [far(i, r.m.to)] : [])); return l.length ? l.reduce((a, b) => rate(b) > rate(a) ? b : a) : null;
  }
  // A few true words about a good move. had: what all moves were worth
  const TRUE = ['promotion', 'free', 'fork', 'pin', 'skewer', 'discovered', 'threat', 'check', 'passed'], BOX = ['queen', 'rook', 'rooks', 'bishops'];
  // The squares from which the king brings his only pawn through (not for the pawns at the edge)
  const keysOf = pawn => { const f = pawn & 7, r = pawn >> 3; return f % 7 === 0 ? [] : (r < 4 ? [r + 2] : [r + 1, r + 2]).filter(k => k < 8).flatMap(k => [-1, 0, 1].map(d => 8 * k + f + d)); };
  function remark(had, m, v) {
    const p = now(), was = poses[poses.length - 2], fine = had?.exact ? had.replies.filter(r => win ? r.v : r.v === 0) : null, king = low(m.piece) === 'k', sure = v.won === win, a = R.kingOf(p.board, me), b = R.kingOf(p.board, foe), men = p.board.map((y, i) => [y, i]).filter(y => y[0]), only = men.every(y => 'kp'.includes(low(y[0]))), alone = men.filter(y => R.colourOf(y[0]) === (win ? foe : me)).length === 1;
    const best = fine?.length && win ? Math.min(...fine.map(r => r.v)) : 0, praise = ['Good.', 'That works.', 'Well done.', 'Right.', 'Very good.'][shown++ % 5], check = R.inCheck(p), pawn = win && white && only && alone && men.length === 3 ? men.find(y => y[0] === 'P') : null;
    if (m.promo && R.legal(p).some(y => y.to === m.to)) return say(`${names.foe} can take your new ${WORD[m.promo]}${sure && win ? ', but you are still winning' : ''}.`, best && v.v === best ? 'smile' : 'flat');
    if (sure && fine && had.replies.length > 2 && fine.length === 1 && had.replies.every(r => typeof r.v === 'number')) return say([head('great', 'is the only move'), win ? 'Every other move lets the win slip.' : 'Every other move loses.'], 'open');
    if (sure && king && pawn && keysOf(pawn[1]).includes(m.to) && !keysOf(pawn[1]).includes(m.from) && !told) { told = true; return say('Your king stands on a key square. Now the pawn gets through!', 'open'); }
    if (sure && king && alone && only && !p.board[(a + b) / 2] && ((a & 7) === (b & 7) ? Math.abs(a - b) === 16 : a >> 3 === b >> 3 && Math.abs(a - b) === 2)) return say(win ? `Face to face! ${names.foe} has to move and give way: you have the opposition.` : `Face to face! ${names.foe} can’t get past you.`, 'open');
    if (best && (x.end === 'mate' || x.end === 'rook') && v.v - best >= 6) return say(`Still winning, but ${fine.find(r => r.v === best).san} was faster.`, 'flat');
    if (BOX.includes(x.id) && fine) {
      const small = reach(p).length, big = reach({...was, turn: foe}).length, apart = far(a, b) > 3 && x.id !== 'rooks', jump = [Math.abs((m.to & 7) - (b & 7)), Math.abs((m.to >> 3) - (b >> 3))].sort().join() === '1,2';
      if (small < 4 && small > 1 && !check) return say(`He has only ${small} squares left.${apart ? ' Now bring your king!' : ''}`); if (low(m.piece) === 'q' && jump && small <= big) return say(`A knight’s move away, that’s it! His box has ${small} squares.`);
      if (small < big && small < 25) return say(`Good! His box is smaller now: ${small} squares.`); if (small > big + 5 && v.v > best) return say(`His box got bigger: ${small} squares. Try to keep it small.`, 'flat');
    }
    const d = Coach.deeds(was, m, {prev: null, ply: 99}).find(y => (TRUE.includes(y.theme) && (y.theme !== 'passed' || men.some(z => z[0] === (white ? 'p' : 'P')))) || (y.theme === 'defence' && !/check/.test(y.text))); if (!sure) return say(d ? `It ${d.text}.` : 'Go on!'); if (d) return say(`${praise} It ${d.text}.`);
    if (king && (x.end === 'mate' || x.end === 'pawn') && far(m.to, b) < far(m.from, b)) return say(`${praise} Your king comes closer.`); if (win && low(m.piece) === 'p') return say(`${praise} One step closer to the last rank.`); say(win ? best && v.v === best && x.end === 'mate' ? `${praise} That’s the fastest way.` : `${praise} You are still winning.` : `${praise} The draw is safe.`);
  }
  async function giveHint() {
    if (mode !== 'play' || now().turn !== me) return; if (hint) { hint.full = true; say(`Play ${hint.san}!`); return draw(); } if (asked) return; asked = true; const turn = round;
    try { const b = await best(); if (gone || turn !== round || !b) return; args.help = (args.help || 0) + 1; hint = {...b, full: false}; say([x.rule, `Look at your ${WORD[low(b.m.piece)]} on ${R.nameOf(b.m.from)}.`]); draw(); } catch (e) { if (!e?.dropped && !gone) toast('No hint right now.'); } finally { asked = false; }
  }
  // The quickest way to win. But a hint never leads into the third repetition, and it doesn’t give away the new queen when there is a calm way.
  function quickest(l) {
    const quick = a => a.reduce((a, b) => b.v < a.v ? b : a), times = r => seen.get(R.keyOf(r.q)) || 0, loose = r => r.m.promo && R.legal(r.q).some(y => y.to === r.m.to), fresh = l.filter(r => times(r) < 2), fast = quick(fresh.length ? fresh : l), calm = loose(fast) ? fresh.filter(r => !loose(r) && !times(r)) : []; return calm.length ? quick(calm) : fast;
  }
  async function best() {
    const p = now(), v = known || (x.exact ? await judge(x, p, strong, group) : null), l = v?.exact ? v.replies.filter(r => win ? r.v : r.v === 0) : []; if (l.length && win) return quickest(l);
    if (l.length === 1) return l[0]; if (l.length) { const rated = await Promise.all(l.map(async r => { const f = answers(r.q); if (!f.length) return [1, r]; return [Math.min(...(await traps(f, strong, w => !w)).map(t => t.share)), r]; })); return rated.reduce((a, b) => b[0] > a[0] ? b : a)[1]; }
    if (!Engine.ready) toast('Loading Claudefish…'); const r = (await Engine.search({fen: x.fen, moves: moves.slice(), lines: 1, nodes: 250000}, 1, group)).lines[0], m = R.fromUci(p, r.pv[0]); return {m, san: R.san(p, m)};
  }
  function undo() { if (!moves.length) return; if (mode !== 'slip') args.help = (args.help || 0) + 1; round++; Engine.drop(group); hint = slip = null; board.pre = null; do pop(); while (now().turn !== me); if (moves.length < args.lost) args.lost = 0; mode = 'play'; save(); board.set(now()); say(['Try another way.', x.rule]); ready(); }
  // ---- Solved ----
  function finish(kind, again = false) {
    mode = 'done'; round++; Engine.drop(group); hint = slip = null; args.done = kind; board.pre = null; const n = turns(), quick = x.exact && x.end === 'mate' ? Math.ceil(first / 2) : 0, clean = !args.help;
    if (!again) { const l = learn(), all = l.ends ||= {}, old = all[x.id]; all[x.id] = {at: Date.now(), moves: Math.min(n, old?.moves || 999), n: (old?.n || 0) + 1, star: clean || old?.star ? 1 : 0}; Store.savePart('learn'); Sound.play('good'); Store.active('endgame'); }
    const title = {mate: 'Checkmate!', queen: `A new ${WORD[moves.at(-1)?.[4]] || 'queen'}!`, rook: 'The rook is gone!', pawn: 'The pawn is gone!', held: 'Well defended!', stalemate: 'Stalemate!', repetition: 'A draw!', fifty: 'A draw!', material: 'A draw!', bare: 'The last pawn is gone!', queened: 'You have a queen, too!'}[kind], text = {mate: `You did it in ${count(n, 'move')}.${quick && n > quick ? ` With best play it takes ${quick}.` : quick ? ' That was very fast!' : ''}`, queen: 'Nobody can take it, and the rest is easy.', rook: 'Now it’s easy to win.', pawn: 'Now it’s only a queen mate.', held: `You held it for ${n} moves. That’s a draw.`, stalemate: 'You have no move and aren’t in check. That’s the draw!', repetition: 'The same position for the third time.', fifty: 'Fifty moves without a capture or a pawn move.', material: 'Nobody can win anymore.', bare: 'Nobody can win this anymore.', queened: 'White can’t win anymore.'}[kind];
    say([h('div', {class: 'line'}, mark('best'), h('b', {}, title)), text, clean ? 'All without help. You get a star!' : null], 'open'); draw(); const next = following(x), all = solved() === E.list.length;
    s.tools(s.tool('retry', 'Again', begin), kind === 'queen' || kind === 'rook' || kind === 'pawn' ? s.tool('run', 'Play On', () => go('spar', {fen: R.toFen(now()), me, goal: 'win', title: x.short || x.name})) : s.tool('cap', 'Idea', () => idea(0)), s.tool('lens', 'Analysis', analyse), s.go(all ? 'Done' : 'Next', () => { if (all) return UI.goBack(); for (const k of Object.keys(args)) delete args[k]; args.ex = next.id; go('endgame', args, {back: true}); }));
  }
  const analyse = () => go('analysis', {start: x.fen, moves: moves.slice(), flip: board.flip});
  function options() { sheet('Options', shut => h('div', {class: 'stack'}, h('button', {class: 'plain', onclick: () => { shut(); board.turn(!board.flip); }}, icon('flip'), 'Flip Board'), h('button', {class: 'plain', onclick: () => { shut(); analyse(); }}, icon('lens'), 'Analysis'), h('button', {class: 'plain', onclick: () => { shut(); go('endgames'); }}, icon('cap'), 'All Endgames'), h('button', {class: 'plain', onclick: () => { shut(); UI.settings(); }}, icon('gear'), 'Settings'))); }
  // The shortest way from the start, for the comparison at the end; asking for it also gets the tables ready while the idea is read
  let first = 0; if (x.exact) Exact.ask(strong, [start]).then(v => { first = v[0]; }).catch(() => {}); else Engine.load().catch(() => {});
  const keysOn = e => { if (mode !== 'idea' || e.defaultPrevented || e.target.closest('input, textarea, dialog')) return; if (e.key === 'ArrowLeft') idea(args.step - 1); if (e.key === 'ArrowRight' && args.step < x.steps.length - 1) idea(args.step + 1); }; addEventListener('keydown', keysOn);
  for (const u of args.moves || []) { const m = R.fromUci(now(), u); if (!m) break; push(m); } if (args.on) { if (moves.length) resume(); else begin(); } else idea(args.step || 0);
  return () => { gone = true; round++; Engine.drop(group); Exact.rest(); s.end(); removeEventListener('keydown', keysOn); };
};
// ---- All exercises ----
screens.endgames = root => {
  const body = page(root, {tab: 'learn', title: 'Endgames', back: true, wide: true}), draw = () => {
    const n = solved(), next = open(), at = body.view.scrollTop, stars = E.list.filter(x => ends()[x.id]?.star).length;
    const card = x => { const e = ends()[x.id], side = sideOf(x); return h('button', {class: 'ex' + (e ? ' done' : ''), 'aria-label': `${x.name}. ${aim(x)} as ${SIDE[side]}.${e ? ' Solved.' : ''}`, onclick: () => go('endgame', {id: x.id})}, h('div', {class: 'ex-board'}, mini(x.fen, {flip: side === 'b', label: x.name})), h('span', {class: 'mid'}, h('b', {}, x.name), h('span', {class: 'line'}, h('i', {class: 'dot-side ' + side}), `${SIDE[side]} to move`), h('span', {class: 'tags'}, h('span', {class: 'aim ' + x.goal}, aim(x)), x.hard && h('span', {class: 'aim hard'}, 'Hard'))), h('span', {class: 'seal' + (e?.star ? ' gold' : '')}, e ? icon(e.star ? 'star' : 'check') : icon('right'))); };
    body.replaceChildren(h('div', {class: 'ends-top'}, h('div', {class: 'deed-pic'}, pic('tower')), h('div', {class: 'mid'}, h('b', {}, n === E.list.length ? 'All solved!' : `${n} of ${E.list.length} solved`), meter(n / E.list.length), h('small', {}, stars ? `${count(stars, 'star')}. A star means: solved without help.` : 'Solve one without help to get a star.')), next && h('button', {class: 'go small', onclick: () => go('endgame', {id: next.id})}, n ? 'Continue' : 'Start')),
      ...E.groups.flatMap(([title, l]) => [section(title, {right: h('span', {class: 'all still'}, `${l.filter(x => ends()[x.id]).length} of ${l.length}`)}), h('div', {class: 'exs'}, l.map(card))])); body.view.scrollTop = at;
  };
  draw(); Store.watchers.add(draw); return () => Store.watchers.delete(draw);
};
// ---- Playing on from any position ----
// args: {fen, me: 'w'|'b', level (3200: full power), title, goal: 'win'|'draw'|'', note}; the screen adds moves, flip and seed, so that it can be opened again where it was.
const LEVELS = [[400, '400'], [800, '800'], [1200, '1200'], [1600, '1600'], [2000, '2000'], [2400, '2400'], [FULL, 'Full']];
screens.spar = (root, args) => {
  const fen = args.fen || R.START, start = R.fromFen(fen); if (!start) { setTimeout(() => { toast('This position doesn’t work.'); UI.goBack(); }); return; }
  args.me ||= start.turn; args.level ||= FULL; args.seed ||= crypto.getRandomValues(new Uint32Array(1))[0]; args.first ||= args.me; const {me, level, title = 'Practice'} = args, own = me === args.first, goal = own && args.goal || '', note = own && args.note || '', foe = R.other(me), bot = UI.HERO, group = 'spar', moves = [], poses = [start], keys = [R.keyOf(start)], sans = [];
  let gone = false, round = 0, view = 0, over = '', hint = null, asked = false; const now = () => poses[poses.length - 1], again = () => go('spar', args, {back: true}), add = u => { const p = now(), m = R.fromUci(p, u); if (!m) return null; sans.push(R.san(p, m)); moves.push(u); poses.push(R.play(p, m)); keys.push(R.keyOf(now())); return m; };
  for (const u of args.moves || []) if (!add(u)) break; view = moves.length;
  const board = new Board(h('div'), {coords: Store.get('coords'), onMove: m => mine(m)}), foeRow = UI.playerRow({name: bot.name, rating: level, bot: bot.id}, foe, start.board), myRow = UI.playerRow({name: Store.profile.name, rating: Store.level(), me: true}, me, start.board), line = UI.strip({cls: 'start', onPick: i => show(i + 1), onBack: () => show(view - 1), onNext: () => show(view + 1)}), hello = h('p', {class: 'spar-note'}, goal && h('span', {class: 'aim ' + goal}, `${goal === 'win' ? 'Win' : 'Hold the Draw'} as ${SIDE[me]}`), h('span', {}, note || (goal ? '' : `You play ${SIDE[me]}.`)));
  const tool = (k, text, f) => h('button', {class: 'tool', onclick: f}, icon(k), text), tHint = tool('hint', 'Hint', giveHint), tUndo = tool('undo', 'Undo', undo), tools = h('div', {class: 'tools o8'}); board.flip = args.flip ?? me === 'b'; board.coords(Store.get('coords'));
  line.el.classList.add('o1'); foeRow.el.classList.add('o4'); board.root.classList.add('o5'); myRow.el.classList.add('o6'); root.append(header(title, {right: [['gear', 'Strength and options', options]]}), h('div', {class: 'two', style: 'flex:1;min-height:0'}, h('div', {class: 'left'}, foeRow.el, board.root, myRow.el), h('div', {class: 'right'}, h('div', {class: 'spar-line o1'}, line.el, hello), h('div', {class: 'gap o3'}), h('div', {class: 'gap o7'}), tools)));
  const swap = () => { const [a, b] = board.flip === (me === 'b') ? [foeRow.el, myRow.el] : [myRow.el, foeRow.el]; board.root.before(a); board.root.after(b); a.classList.replace('o6', 'o4'); b.classList.replace('o4', 'o6'); }; swap();
  function show(i) { view = Math.min(moves.length, Math.max(0, i)); hint = null; if (view !== moves.length) board.pre = null; board.set(poses[view]); draw(); }
  function draw() {
    const p = poses[view], live = view === moves.length && !over, last = view ? R.fromUci(poses[view - 1], moves[view - 1]) : null, look = {last: last && [last.from, last.to], check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1}; board.mine = live ? me : ''; board.premoves = live && Store.get('premoves');
    if (hint && live) { look.glow = {[hint.from]: '#6fb7ff99'}; if (hint.full) look.arrows = [{from: hint.from, to: hint.to, colour: '#4a9df0d9'}]; } board.show(look); foeRow.board(p.board); myRow.board(p.board); foeRow.note.textContent = live && p.turn === foe ? 'thinking…' : '';
    hello.hidden = moves.length > 0; line.el.style.visibility = moves.length ? '' : 'hidden'; line.set({sans, first: (start.full - 1) * 2 + (start.turn === 'b' ? 1 : 0), now: view - 1, canBack: view > 0, canNext: view < moves.length}); tHint.disabled = !live || p.turn !== me; tUndo.disabled = !moves.some((_, i) => poses[i].turn === me);
    tools.replaceChildren(...(over ? [tool('undo', 'Undo', undo), tool('left', 'Back', () => show(view - 1)), tool('lens', 'Analysis', analyse), h('button', {class: 'go', style: 'font-size:17px', onclick: restart}, 'Try Again')] : [tool('retry', 'Restart', restart), tHint, tUndo, tool('left', 'Back', () => show(view - 1)), tool('right', 'Forward', () => show(view + 1))]));
  }
  function make(u) {
    const p = now(), m = add(u), c = p.turn; if (!m) return; args.moves = moves.slice(); round++; asked = false; const follow = view === moves.length - 1; if (follow || c === me) { hint = null; view = moves.length; board.set(now(), {animate: !board.dropped, keep: c === foe}); } board.dropped = false; Sound.forMove(p, m, now()); if (c === foe) board.voice.textContent = `${bot.name}: ${spoken(sans[sans.length - 1])}`;
    const end = R.ending(now(), keys); if (end) return finish(end, 1100); draw(); if (now().turn === foe) return reply(); const pre = board.takePremove(); if (pre) setTimeout(() => { if (!gone && !over && now().turn === me) mine(pre); }, 60);
  }
  function mine(m) { if (over || now().turn !== me || view !== moves.length) return; make(R.uci(m)); }
  async function reply() {
    const turn = round, p = now(), t0 = performance.now(); let u = '';
    try { u = await UI.botMove(bot, {p, start: fen, moves: moves.slice(), level, seed: args.seed, ms: 1300, wait: x => { if (!gone && turn === round && !over) foeRow.note.textContent = x === null ? 'thinking…' : `Loading Claudefish… ${Math.round(100 * x)}%`; }}); } catch (e) { if (gone || turn !== round) return; console.warn(e); foeRow.note.textContent = ''; return sheet('Claudefish could not load', shut => h('div', {class: 'stack'}, h('p', {}, UI.LOST), h('button', {class: 'go', onclick: shut}, 'Try Again')), {onClose: () => { if (!gone && turn === round) { draw(); reply(); } }}); }
    if (gone || turn !== round || over) return; const quick = R.legal(p).length === 1; await later(Math.max(0, (quick ? 350 : 600) + Math.random() * (quick ? 250 : 700) - (performance.now() - t0))); if (gone || turn !== round || over) return; make(u);
  }
  async function giveHint() {
    if (hint && !hint.full) { hint.full = true; return draw(); } if (asked || over || now().turn !== me) return; asked = true; const turn = round; if (!Engine.ready) toast('Loading Claudefish…');
    try { const r = await Engine.search({fen, moves: moves.slice(), lines: 1, nodes: 200000}, 1, group); if (gone || turn !== round || over) return; const m = R.fromUci(now(), r.lines[0].pv[0]); view = moves.length; hint = {from: m.from, to: m.to, full: false}; draw(); } catch (e) { if (!e?.dropped && !gone) toast('No hint right now.'); } finally { asked = false; }
  }
  function undo() { if (tUndo.disabled) return; round++; asked = false; over = ''; hint = null; Engine.drop(group); delete args.over; do { moves.pop(); sans.pop(); poses.pop(); keys.pop(); } while (moves.length && now().turn !== me); args.moves = moves.slice(); view = moves.length; board.pre = null; board.set(now()); draw(); if (now().turn === foe) reply(); }
  function restart() { args.moves = []; delete args.over; again(); }
  const analyse = () => go('analysis', {start: fen, moves: moves.slice(0, view || moves.length), flip: board.flip});
  function options() {
    sheet('Options', shut => h('div', {class: 'stack'}, h('div', {}, h('div', {class: 'label-line'}, 'Strength of Claudefish'), choice('Strength', LEVELS, LEVELS.reduce((a, b) => Math.abs(b[0] - level) < Math.abs(a[0] - level) ? b : a)[0], v => { args.level = +v; shut(); again(); }, 'levels')), h('button', {class: 'plain', onclick: () => { shut(); args.me = foe; delete args.flip; again(); }}, icon('pawn'), `Play ${SIDE[foe]}`), h('button', {class: 'plain', onclick: () => { shut(); board.turn(!board.flip); args.flip = board.flip; swap(); }}, icon('flip'), 'Flip Board'), h('button', {class: 'plain', onclick: () => { shut(); restart(); }}, icon('retry'), 'Restart'), h('button', {class: 'plain', onclick: () => { shut(); analyse(); }}, icon('lens'), 'Analysis')));
  }
  function finish(end, wait) {
    over = end; round++; board.pre = null; hint = null; board.closePicker(); draw(); const lost = end === 'checkmate' && now().turn === me, won = end === 'checkmate' && !lost, reached = goal === 'win' ? won : goal === 'draw' ? !lost : won; if (args.over === moves.join()) return; args.over = moves.join(); Sound.play(reached ? 'good' : 'end');
    setTimeout(() => { if (gone || over !== end) return; sheet(won ? 'You Won!' : lost ? `${SIDE[foe]} Wins` : 'Draw', shut => h('div', {class: 'stack result spar-end'}, h('p', {class: 'how'}, UI.REASON[end] || ''), h('img', {src: won ? UI.myFace() : bot.face, alt: '', class: 'big-face'}), h('p', {class: 'note'}, reached && goal ? 'Goal reached. Well done!' : goal === 'win' && !won ? 'This one can be won. Try it again!' : goal === 'draw' && lost ? 'This one can be held. Try it again!' : won ? 'Well played!' : lost ? 'Try it again, or look at it on the analysis board.' : 'An equal fight.'),
      h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: () => { shut(); restart(); }}, 'Try Again'), h('button', {class: 'plain', onclick: () => { shut(); analyse(); }}, 'Analysis')), h('button', {class: 'go', onclick: () => { shut(); UI.goBack(); }}, 'Done'))); }, wait);
  }
  const keysOn = e => { if (e.defaultPrevented || e.target.closest('input, textarea, dialog')) return; if (e.key === 'ArrowLeft') show(view - 1); if (e.key === 'ArrowRight') show(view + 1); }, onSet = () => { board.coords(Store.get('coords')); draw(); }; addEventListener('keydown', keysOn); addEventListener('settings', onSet);
  board.set(now(), {animate: false}); const end = R.ending(now(), keys); if (end) finish(end, 300); else { draw(); if (now().turn === foe) reply(); }
  return () => { gone = true; round++; Engine.drop(group); removeEventListener('keydown', keysOn); removeEventListener('settings', onSet); };
};
// ---- Coordinates: 30 seconds, find the named square or name the square that lights up ----
const RUN = 30000, SIDES = {w: 'White', b: 'Black', wb: 'both sides'}, bestKey = o => (o.way === 'name' ? 'name' : 'coords') + o.side.toUpperCase();
screens.coords = (root, args) => {
  const o = args.pick ||= {side: 'w', way: 'find', names: false, men: false, ...learn().pick}, bare = {board: Array(64).fill(''), turn: 'w', castle: '', ep: -1, half: 0, full: 1}, place = () => o.men ? R.fromFen(R.START) : bare;
  let gone = false, run = null, timer = 0, flash = 0; const s = boardPage(root, {title: 'Coordinates', right: [['gear', 'Options', options]], onTap: q => tapped(q)}), {board} = s; board.mine = '';
  const clock = h('div', {class: 'clock on'}), points = h('div', {class: 'points-now', 'aria-label': 'Score'}), target = h('div', {class: 'target', 'aria-live': 'polite'}), after = h('div', {class: 'after', 'aria-hidden': 'true'}), left = h('i'), quiz = h('div', {class: 'quiz'}, clock, h('div', {class: 'center'}, target, after), points, h('div', {class: 'meter'}, left)); s.coach.parentElement.append(quiz);
  const keys = [...'abcdefgh', ...'12345678'].map(c => h('button', {class: 'key', onclick: e => named(c, e.currentTarget)}, c)), pad = h('div', {class: 'pad'}, h('div', {class: 'pad-row', role: 'group', 'aria-label': 'File'}, keys.slice(0, 8)), h('div', {class: 'pad-row', role: 'group', 'aria-label': 'Rank'}, keys.slice(8))), chips = h('div', {class: 'chips-row', 'aria-hidden': 'true'});
  const king = c => h('img', {src: Pieces.url[c + 'k'], alt: c === 'w' ? 'White' : 'Black'}), pickSide = choice('Side', [['w', king('w')], ['b', king('b')], ['wb', h('span', {class: 'both'}, king('w'), king('b'))]], o.side, v => { o.side = v; idle(); }), pickWay = choice('What to do', [['find', 'Find'], ['name', 'Name']], o.way, v => { o.way = v; idle(); }), picks = h('div', {class: 'coords-pick'}, pickSide, pickWay);
  const best = () => bests()[bestKey(o)] || 0, flipOf = c => c === 'b', names = on => board.coords(on);
  function idle(result) {
    run = null; clearInterval(timer); root.classList.remove('running'); root.classList.toggle('naming', o.way === 'name'); board.closePicker(); board.set(place(), {animate: false}); board.turn(flipOf(o.side)); names(true); s.below.replaceChildren(picks); if (result) { picks.style.pointerEvents = 'none'; setTimeout(() => { picks.style.pointerEvents = ''; }, 900); } s.info(h('span', {}, best() ? `Best ${o.side === 'wb' ? 'with both sides' : `as ${SIDES[o.side]}`}: ${best()}` : 'No best score yet')); pad.remove();
    if (!result) { board.show({}); s.say(o.way === 'find' ? 'I name a square, and you tap it. How many can you find in 30 seconds?' : 'A square lights up, and you name it with the buttons. How many in 30 seconds?'); }
    s.tools(h('button', {class: 'go wide-go', onclick: start}, result ? 'Try Again' : 'Start'));
  }
  const told = () => s.info(h('span', {class: 'as'}, king(run.side), `As ${SIDES[run.side]}`), best() > 0 && h('span', {}, `Best: ${best()}`));
  const random = not => { let q; do q = Math.floor(Math.random() * 64); while (not.includes(q)); return q; };
  function start() {
    const first = o.side === 'b' ? 'b' : 'w'; run = {t0: performance.now(), score: 0, wrong: 0, missed: new Map(), log: [], now: random([]), side: first, file: '', rank: '', beep: 0}; run.next = random([run.now]); root.classList.add('running'); board.set(place(), {animate: false}); board.turn(flipOf(first)); names(o.names); told();
    chips.replaceChildren(); if (o.way === 'name') { s.below.replaceChildren(pad); s.tools(s.tool('retry', 'Restart', start), s.tool('close', 'Stop', () => idle())); } else { s.below.replaceChildren(chips); s.tools(s.tool('retry', 'Restart', start), s.tool('close', 'Stop', () => idle())); } Sound.play('start'); clearInterval(timer); timer = setInterval(tick, 100); draw(); tick();
  }
  function draw() {
    const r = run; if (!r) return; if (o.way === 'find') { target.textContent = R.nameOf(r.now); after.textContent = R.nameOf(r.next); } else { target.replaceChildren(h('span', {class: r.file ? '' : 'open'}, r.file || '?'), h('span', {class: r.rank ? '' : 'open'}, r.rank || '?')); after.textContent = ''; }
    points.replaceChildren(icon('check'), String(r.score)); pad.classList.toggle('rank-next', !!r.file); board.show(o.way === 'name' ? {glow: {[r.now]: '#ffd23ff2'}} : {}); target.classList.remove('pop'); void target.offsetWidth; target.classList.add('pop');
  }
  function tick() {
    if (!run) return; const rest = RUN - (performance.now() - run.t0), sec = Math.max(0, Math.ceil(rest / 1000)); clock.textContent = `0:${String(sec).padStart(2, '0')}`; clock.classList.toggle('low', sec <= 5); left.style.width = Math.max(0, 100 * rest / RUN) + '%'; if (sec <= 5 && sec > 0 && run.beep !== sec) { run.beep = sec; Sound.play('tick'); }
    if (o.side === 'wb' && run.side === 'w' && rest < RUN / 2) { run.side = 'b'; board.turn(true); told(); toast('Now as Black!', 1200); } if (rest <= 0) over();
  }
  const light = (q, colour, ms) => { clearTimeout(flash); const base = run && o.way === 'name' ? {[run.now]: '#ffd23ff2'} : {}; board.show({glow: {...base, [q]: colour}}); flash = setTimeout(() => { if (!gone && run) board.show({glow: run && o.way === 'name' ? {[run.now]: '#ffd23ff2'} : {}}); }, ms); };
  const note = (text, good) => { run.log.push(text); chips.prepend(h('span', {class: good ? 'yes' : 'no-chip'}, text)); while (chips.children.length > 12) chips.lastChild.remove(); };
  function right() { const q = run.now; run.score++; note(R.nameOf(q), true); Sound.play('move'); run.now = run.next; run.next = random([run.now, q]); run.file = run.rank = ''; draw(); light(q, '#7ac74fd9', 260); }
  function wrong() { run.wrong++; run.missed.set(run.now, (run.missed.get(run.now) || 0) + 1); Sound.play('bad'); target.classList.remove('shake'); void target.offsetWidth; target.classList.add('shake'); }
  function tapped(q) { if (!run || o.way !== 'find') return; if (q === run.now) return right(); wrong(); note(R.nameOf(q), false); light(q, '#ff4d3dd9', 420); }
  function named(c, key) {
    if (!run) return; const file = c >= 'a', want = R.nameOf(run.now)[file ? 0 : 1]; if (run[file ? 'file' : 'rank']) return; if (c !== want) { wrong(); key.classList.remove('bad-key'); void key.offsetWidth; key.classList.add('bad-key'); setTimeout(() => key.classList.remove('bad-key'), 420); return; }
    run[file ? 'file' : 'rank'] = c; if (run.file && run.rank) right(); else draw();
  }
  function over() {
    const r = run, had = best(), fresh = r.score > had && !o.names, missed = [...r.missed].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([q]) => q), l = learn(); if (r.score > 0) { l.pick = {...o}; if (!o.names) (l.max ||= {})[bestKey(o)] = Math.max(had, r.score); Store.savePart('learn'); Store.active('coords'); } idle(true); clearTimeout(flash); board.show({glow: Object.fromEntries(missed.map(q => [q, RED]))}); Sound.play('end');
    s.say([h('div', {class: 'line'}, mark(fresh ? 'best' : 'good'), h('b', {}, `${count(r.score, 'square')}!`)), h('p', {}, !r.score ? 'No square yet. Take your time and try again.' : fresh && had ? `That’s a new best! It was ${had}.` : fresh ? 'That’s your first best score.' : o.names ? 'Now try it without the letters on the board.' : r.score === had ? 'As good as your best!' : `Your best is ${had}.`), missed.length ? h('p', {}, `Not so easy: ${missed.map(R.nameOf).join(', ')}.`) : r.score > 4 && h('p', {}, 'And not a single mistake!')], fresh ? 'open' : 'smile');
  }
  function options() { if (run) idle(); sheet('Options', h('div', {}, toggle('Letters and Numbers', 'They stay on the board. Runs with them don’t count as a best.', o.names, v => { o.names = v; }), toggle('Pieces', 'The pieces stand on their first squares.', o.men, v => { o.men = v; board.set(place(), {animate: false}); }))); }
  const typed = e => { const k = keys.find(b => b.textContent === e.key.toLowerCase()); if (run && o.way === 'name' && k && !e.ctrlKey && !e.metaKey && !e.altKey) named(k.textContent, k); }, away = () => { if (document.hidden && run) idle(); }, onSet = () => names(run ? o.names : true); document.addEventListener('visibilitychange', away); addEventListener('settings', onSet); addEventListener('keydown', typed); idle();
  return () => { gone = true; run = null; clearInterval(timer); clearTimeout(flash); s.end(); removeEventListener('keydown', typed); document.removeEventListener('visibilitychange', away); removeEventListener('settings', onSet); };
};
// ---- The Learn tab ----
// The position of a mistake that is due, for the picture on the card
function duePosition() { const x = Study.due()[0]; if (!x) return null; let p = R.fromFen(x.g.start || R.START); for (const u of x.g.moves.split(' ').slice(0, x.d.ply)) { const m = R.fromUci(p, u); if (!m) return null; p = R.play(p, m); } return {p, flip: x.g.me === 'b'}; }
const mistakes = () => { const d = globalThis.Drills?.summary?.(); if (d) return {...d, go: () => go('drills'), start: () => go(has('drill') ? 'drill' : 'drills')}; const n = Study.due().length, all = Store.sorted().reduce((k, g) => k + (g.me ? (g.drills || []).length : 0), 0); return {due: n, total: all, learned: all - n, go: () => go('practice'), start: () => go('practice')}; };
// What helps most now: old mistakes that are due, an opening line, the next endgame, coordinates. What was done today already waits.
function nextLesson(d, op) {
  const t = Store.today(), e = open(), out = [];
  if (d.due) out.push({kind: 'drill', done: (t.drill || 0) >= 5, over: 'Your Mistakes', title: d.due === 1 ? 'One Position Waits' : `${d.due} Positions Wait`, note: 'Find the better move!', button: 'Practice', f: d.start, board: duePosition(), pic: 'target'});
  if (op && has('line') && (op.due || op.next && (op.started || op.learned))) out.push({kind: 'opening', done: !!t.opening, over: 'Openings', title: op.due ? 'Repeat Your Openings' : op.next.name, note: op.due ? `${count(op.due, 'line')} to repeat, so that the moves stick.` : 'Learn it move by move.', button: op.due ? 'Repeat' : 'Learn', f: () => go('line', op.due ? {set: 'due'} : {key: op.next.key}), pic: 'book'});
  if (e) out.push({kind: 'endgame', done: !!t.endgame, over: 'Endgames', title: e.name, note: `${aim(e)} as ${SIDE[sideOf(e)]}. ${solved()} of ${E.list.length} solved.`, button: ends()[e.id] ? 'Again' : 'Start', f: () => go('endgame', {id: e.id}), board: {p: R.fromFen(e.fen), flip: sideOf(e) === 'b'}});
  if (op?.next && has('line') && !out.some(x => x.kind === 'opening')) out.push({kind: 'opening', done: !!t.opening, over: 'Openings', title: op.next.name, note: 'Learn your first line, move by move.', button: 'Learn', f: () => go('line', {key: op.next.key}), pic: 'book'});
  out.push({kind: 'coords', done: !!t.coords, over: 'Coordinates', title: 'Know Every Square', note: 'Thirty seconds a day is enough.', button: 'Start', f: () => go('coords'), pic: 'coords'}); return out.find(x => !x.done) || out[0];
}
// The most frequent mistakes of the last games
function themes() { const games = Store.sorted().filter(g => g.me && g.data && g.drills).slice(0, 30), n = new Map(); for (const g of games) for (const d of g.drills) if (Coach.THEME[d.theme]) n.set(d.theme, (n.get(d.theme) || 0) + 1); return {games: games.length, list: [...n].sort((a, b) => b[1] - a[1]).slice(0, 4)}; }
screens.learn = root => {
  const body = page(root, {tab: 'learn', title: 'Learn'}), draw = () => {
    const at = body.view.scrollTop, d = mistakes(), op = globalThis.Openings?.summary?.(), t = Store.today(), next = nextLesson(d, op), key = themes(), streak = Store.streak(), most = Math.max(...['W', 'B', 'WB'].flatMap(k => [bests()['coords' + k] || 0, bests()['name' + k] || 0])), fix = Math.min(5, (t.drill || 0) + d.due);
    const plan = [['game', 'Play a game', 1, () => go('start')], ['puzzle', 'Solve 5 puzzles', 5, () => go('puzzles')], fix ? ['drill', fix === 1 ? 'Fix a mistake' : `Fix ${fix} mistakes`, fix, d.start] : ['endgame', 'Solve an endgame', 1, () => go('endgame', {id: (open() || E.list[Math.floor(Math.random() * E.list.length)]).id})]].map(([k, text, need, f]) => ({text, need, f, n: Math.min(need, t[k] || 0)})), all = plan.every(x => x.n >= x.need);
    const step = x => h('button', {class: 'step' + (x.n >= x.need ? ' done' : ''), onclick: x.f, 'aria-label': `${x.text}: ${x.n >= x.need ? 'done' : `${x.n} of ${x.need}`}`}, h('i', {class: 'tick', style: `--part:${Math.round(100 * x.n / x.need)}%`}, x.n >= x.need && icon('check')), h('b', {}, x.text), h('span', {}, x.n >= x.need ? 'Done' : `${x.n} / ${x.need}`), icon('right'));
    const field = (picture, title, note, f, part, badge) => h('button', {class: 'field-card', onclick: f}, h('span', {class: 'field-pic'}, pic(picture), badge > 0 && h('em', {}, badge > 99 ? '99+' : badge)), h('b', {}, title), h('small', {}, note), part === undefined ? null : meter(part));
    body.replaceChildren(h('div', {class: 'next-lesson ' + next.kind}, h('div', {class: 'next-text'}, h('small', {}, 'Next Lesson'), h('h2', {}, next.title), h('p', {}, next.note), h('button', {class: 'go small', onclick: next.f}, next.button)), h('div', {class: 'next-pic', 'aria-hidden': 'true'}, next.board ? mini(next.board.p, {flip: next.board.flip, label: next.title}) : pic(next.pic))),
      ...(c => c ? [section('Training Plan', {link: ['Open', () => go('plan')]}), c] : [])(globalThis.Plan?.card()), section('Today', {right: h('span', {class: 'all still'}, all ? 'All done!' : streak > 0 ? [pic('flame'), count(streak, 'day')] : '')}), h('div', {class: 'plan'}, plan.map(step)),
      section('Training'), h('div', {class: 'fields'}, field('target', 'Your Mistakes', d.due ? `${d.due} to practice` : d.total ? `${d.learned} of ${d.total} positions learned` : 'From your own games', d.go, d.total ? d.learned / d.total : 0, d.due),
        op && has('openings') ? field('book', 'Openings', op.due ? `${op.due} to repeat` : `${op.learned} of ${op.total} learned`, () => go('openings'), op.learned / (op.total || 1), op.due) : null, field('tower', 'Endgames', `${solved()} of ${E.list.length} solved`, () => go('endgames'), solved() / E.list.length), field('coords', 'Coordinates', most ? `Best: ${count(most, 'square')}` : '30 seconds', () => go('coords'), Math.min(1, most / 30)),
        has('explorer') && field('compass', 'Explorer', 'Book moves, and your own results', () => go('explorer')), globalThis.Random && field('dice', 'Random Position', (r => r.open ? `${r.open} still open` : r.won ? `${r.won} won` : 'Win without a mistake')(Random.summary()), () => go('random'), undefined, Random.summary().open), field('lens', 'Analysis', 'Look at any position with the engine', () => go('analysis', {}))),
      section('Key Lessons from Your Games', {count: key.list.length || undefined}), ...(key.list.length ? key.list.map(([k, n]) => h('div', {class: 'key-lesson'}, h('div', {class: 'key-head'}, h('h3', {}, Coach.THEME[k][0].replace(/ [a-z]/g, c => c.toUpperCase())), h('span', {}, `${count(n, 'time')} in ${count(key.games, 'game')}`)), h('p', {}, Coach.THEME[k][1]), h('div', {class: 'key-acts'}, h('button', {class: 'plain small', 'aria-label': `Your Mistakes: ${Coach.THEME[k][0]}`, onclick: () => has('drill') ? go('drill', {theme: k}) : d.go()}, 'Your Mistakes'), globalThis.Puzzles?.train(k, true)))) : [h('div', {class: 'key-lesson empty'}, h('p', {}, 'Play a game and look at the review. The mistakes that come back most often will show up here, with advice.'), h('button', {class: 'plain small', onclick: () => go('start')}, 'Play a Game'))])); body.view.scrollTop = at;
  };
  draw(); Store.watchers.add(draw); return () => Store.watchers.delete(draw);
};
globalThis.Learn = {solved, total: E.list.length, next: () => open(), judge, reach, Exact};
})();
