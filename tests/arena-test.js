/* Checks the arena without a browser: node tests/arena-test.js */
const A = require('../js/arena.js'), Q = require('../js/arena-questions.js'), M = require('../js/math.js');
let bad = 0, n = 0; const ok = (c, what) => { n++; if (!c) { bad++; if (bad < 25) console.log('WRONG: ' + what); } }, near = (a, b, what) => ok(Math.abs(a - b) < 1e-6, `${what}: ${a}, expected ${b}`);
const match = (...cls) => A.newMatch(cls.map((c, i) => ({ id: 'p' + i, name: c, cls: c })));
const play = (m, ...k) => { const log = []; A.resolve(m, k.map((x) => (Array.isArray(x) ? { move: x[0], to: x[1] ?? -1, right: x[2] !== false, quick: !!x[3] } : x)), log); return log; };

/* ---- questions: thousands of each, multiplied out again ---- */
const strip = (h) => h.replace(/<br>/g, ' ').replace(/<sup>2<\/sup>/g, '^2').replace(/<[^>]+>/g, '');
for (let lv = 1; lv <= 6; lv++) for (let i = 0; i < 3000; i++) {
  const big = Q.make(lv); for (const q of [big, big.small]) {
    const a = q.answers, text = q.parts.map((p) => (typeof p === 'number' ? String(a[p]) : strip(p))).join('');
    if (q.kind === 'pair') ok(a[0] * a[1] === +text.match(/= (\d+)/)[1] && a[0] + a[1] === +text.match(/\+ \? = (\d+)/)[1], 'pair ' + text);
    else { const [l, r] = text.split('=').map((s) => M.parse(s.trim())); ok(!l.error && !r.error && M.same(l.poly, r.poly), `${q.kind}: ${text}`); }
    ok(Q.check(q, { values: a }), 'own answer counts'); ok(!Q.check(q, { values: a.map((x) => x + 1) }), 'other answer does not');
    ok(q.lens.length === 4 && q.lens.filter((c) => Q.check(q, { values: c })).length === 1, `lens has one true answer: ${text} ${JSON.stringify(q.lens)}`);
    ok(q.stone.length >= 1 && q.stone.length <= 3 && q.stone.every((e) => e.choices.length >= 2 && e.choices.filter((c) => c === e.right).length === 1 && new Set(e.choices).size === e.choices.length), `stone: ${text} ${JSON.stringify(q.stone)}`);
    ok(a.every((x) => x > 0 && x <= 99), 'whole numbers above 0: ' + text); ok(Q.weigh(q, a) !== '' && !/NaN|undefined/.test(Q.weigh(q, a) + q.plain + q.why.join()), 'scale: ' + Q.weigh(q, a));
    if (['share', 'squares', 'brackets', 'big'].includes(q.kind)) ok(M.same(M.parse(strip(Q.weigh(q, a))).poly, M.parse(text.split('=')[0].trim()).poly), `scale agrees: ${text} ${Q.weigh(q, a)}`);
  }
}
{ const s = { level: 3 }; Q.move(s, true); ok(s.level === 3, 'one right stays'); Q.move(s, true); ok(s.level === 4, 'two right up'); Q.move(s, false); ok(s.level === 3, 'wrong down'); s.level = 1; Q.move(s, false); ok(s.level === 1, 'not below 1'); }

/* ---- duels ---- */
let m = match('barbarian', 'thief'); play(m, ['hit', 1], ['observe']); near(m.players[1].hp, 35, 'Barbarian against Observe');
m = match('barbarian', 'thief'); play(m, ['hit', 1], ['protect']); near(m.players[1].hp, 50, 'blocked'); near(m.players[0].hp, 48, 'parry'); ok(m.players[1].focus === 2, 'a block gives 2 focus');
m = match('barbarian', 'thief'); play(m, ['hit', 1], ['protect', -1, true, true]); near(m.players[0].hp, 46, 'quick parry');
m = match('magician', 'thief'); play(m, ['hit', 1], ['protect']); near(m.players[1].hp, 45, 'magic goes through');
m = match('barbarian', 'magician'); play(m, ['outsmart', 1], ['protect']); ok(m.players[1].broken && m.players[0].pumped, 'War Cry breaks the shield and pumps up'); play(m, ['hit', 1], ['protect']); near(m.players[1].hp, 50 - 7.5 - 18 * 0.75, 'broken shield blocks a quarter');
m = match('thief', 'ranger'); m.players[1].focus = 2; play(m, ['outsmart', 1], ['protect']); ok(!m.players[1].broken, 'Pickpocket leaves the shield whole'); ok(m.players[0].focus === 3, 'and fills the bar');
m = match('thief', 'ranger'); m.players[0].focus = 3; play(m, ['special'], ['hit', 0]); near(m.players[0].hp, 50, 'hidden'); play(m, ['hit', 1], ['outsmart', 0]); near(m.players[1].hp, 20, 'backstab'); ok(!m.players[0].hidden, 'a Hit ends the hiding');
m = match('ranger', 'barbarian'); m.players[0].focus = 5; play(m, ['special', 1], ['hit', 0]); near(m.players[1].hp, 50, 'arrow stopped'); near(m.players[0].hp, 50, 'that Hit does nothing else');
m = match('ranger', 'barbarian'); play(m, ['outsmart', 1], ['observe', -1, false]); ok(!m.players[1].hunted, 'no mark on someone who observes'); for (let i = 0; i < 4; i++) { m.players[1].hp = 50; play(m, ['outsmart', 1], ['hit', -1, false]); } ok(m.players[1].hunted.p0 === 3, 'Hunted 3 is the most'); m.players[1].hp = 50; play(m, ['hit', 1], ['observe', -1, false]); near(m.players[1].hp, 50 - 8 * 1.25 * 3, 'Hunted 3'); ok(!m.players[1].hunted, 'gone without a new mark');
m = match('tinkerer', 'barbarian'); play(m, ['hit', 1], ['hit', 0]); play(m, ['observe'], ['hit', 0]); m.players.forEach((p) => { p.hp = 50; }); play(m, ['outsmart', 1], ['protect']); ok(m.players[1].traps[0].move === 'hit' && m.players[1].broken, 'the move from two rounds back is trapped'); m.players[1].hp = 50; play(m, ['protect'], ['hit', 0]); ok(m.players[1].hp < 50 - 8 + 0.1, 'the trap costs 8');
m = match('magician', 'thief'); play(m, ['protect'], ['protect']); play(m, ['outsmart', 1], ['hit', 0]); ok(m.players[1].staggered && m.players[1].sculpted.p0, 'Sculpt Earth'); play(m, ['hit', 1], ['protect']); near(m.players[1].hp, 50 - 7 * (1.5 - 1 / 3) - 7.5, 'sculpted: half as much again'); ok(m.players[1].focus === 2, 'staggered: no focus'); play(m, ['outsmart', 1], ['hit', 0, false]); near(m.players[1].hp, 50 - 7 * (1.5 - 1 / 3) - 7.5 - 11, 'Phantasmal Strike');

/* ---- groups ---- */
m = match('barbarian', 'magician', 'ranger', 'thief'); let log = play(m, ['protect'], ['hit', 0], ['hit', 0], ['hit', 0]); const crowd = log.filter((e) => e.kind === 'crowd'); ok(crowd.length === 3, 'three on one are crowded'); near(crowd.find((e) => e.to === 1).damage, 3.6, 'Magician in the crowd'); near(crowd.find((e) => e.to === 2).damage, 4, 'Ranger in the crowd'); near(crowd.find((e) => e.to === 3).damage, 3.6, 'Thief in the crowd');
m = match('barbarian', 'magician', 'ranger'); log = play(m, ['hit', 1], ['protect'], ['hit', 1]); ok(!log.some((e) => e.kind === 'crowd'), 'two are not a crowd');
m = match('barbarian', 'magician', 'ranger', 'thief'); m.players[1].focus = 4; log = play(m, ['hit', 1], ['special'], ['hit', 1], ['protect']); near(m.players[0].hp, 40, 'Falling Star in a group'); near(m.players[3].hp, 50, 'Protect stops it');
m = match('ranger', 'barbarian', 'thief'); m.players[0].focus = 5; play(m, ['special', 2], ['hit', 0], ['observe']); near(m.players[2].hp, 30, 'only the target stops the arrow'); near(m.players[0].hp, 38, 'others hit as usual');
m = match('barbarian', 'magician', 'ranger'); m.players[1].hp = 5; m.players[1].stars = 1; m.players[1].focus = 3; play(m, ['hit', 1], ['outsmart', 0], ['hit', 1]); ok(m.players[1].hp === 50 && m.players[1].focus === 3 && m.players[1].falls === 1, 'back with full health and the same focus'); ok(m.players[2].stars === 2 && m.players[0].stars === 0, 'the Ranger was faster, two stars for the leader');
m = match('barbarian', 'magician', 'ranger', 'thief'); m.players[1].hp = 3; log = play(m, ['protect'], ['hit', 0], ['hit', 0], ['hit', 0]); ok(m.players[0].stars === 1 && m.players[1].falls === 1, 'knocked out by the crowd: the star goes to the one they were after');
m = match('barbarian', 'magician', 'ranger'); m.round = 10; play(m, ['protect'], ['protect'], ['protect']); ok(m.over && m.tie.length === 3, 'ten rounds, then a last question');
const last = (stars, falls) => { const z = match('barbarian', 'magician', 'ranger', 'thief'); z.round = 10; z.players.forEach((p, i) => { p.stars = stars[i]; p.falls = falls[i]; }); play(z, ['protect'], ['protect'], ['protect'], ['protect']); return z; };
m = last([3, 3, 1, 0], [2, 1, 0, 0]); ok(m.over && !m.tie && m.winners.join() === '1' && m.by === 'falls', 'equal stars: knocked out least wins, and only the leaders count');
m = last([3, 3, 3, 0], [1, 2, 1, 0]); ok(m.tie.join() === '0,2' && !m.winners, 'equal there too: only those two get the last question');
m = last([4, 3, 3, 0], [5, 0, 0, 0]); ok(m.winners.join() === '0' && m.by === 'stars', 'more stars still win, however often knocked out');
/* thousands of random matches: nothing breaks, nobody leaves the scale */
for (let g = 0; g < 3000; g++) { const k = 2 + g % 5, cs = Object.keys(A.classes); m = match(...Array.from({ length: k }, () => cs[Math.floor(Math.random() * 5)])); let r = 0; while (!m.over && r++ < 80) { const picks = m.players.map((p, i) => { const o = A.options(m, i), z = o[Math.floor(Math.random() * o.length)], t = z.targets && z.targets.length ? z.targets[Math.floor(Math.random() * z.targets.length)] : -1; return { move: z.move, to: t, right: Math.random() < 0.7, quick: Math.random() < 0.3 }; }); const l = []; A.resolve(m, picks, l); ok(m.players.every((p) => p.hp >= 0 && p.hp <= 50 + 1e-9 && Number.isInteger(p.focus) && p.focus >= 0 && p.focus <= A.bar(p) && p.stars >= 0) && l.every((e) => e.damage === undefined || Number.isFinite(e.damage)), 'in range: ' + JSON.stringify(m.players.map((p) => [p.cls, p.hp, p.focus]))); } ok(m.over || k === 2, 'a match ends'); }
/* ---- whole matches with the host: one person who answers, and computer players ---- */
const H = require('../js/arena-host.js');
for (let g = 0; g < 60; g++) {
  const todo = []; let views = {}, lines = [], clock = 0; const run = (until) => { let k = 0; while (todo.length && k++ < 20000 && !until()) { todo.sort((a, b) => a.at - b.at); const t = todo.shift(); clock = Math.max(clock, t.at); t.f(); } };
  const host = H.Host({ phone: (id, v) => { views[id] = JSON.parse(JSON.stringify(v)); }, screen: () => {}, show: (b, l, a, ls) => { lines.push(...ls); todo.push({ at: clock + 5000, f: () => host.shown() }); } }, { later: (fn, ms) => todo.push({ at: clock + ms, f: fn }), now: () => clock, tries: 3 });
  const me = host.join({ name: 'Ann <b>', cls: Object.keys(A.classes)[g % 5], trinket: Object.keys(Q.trinkets)[g % 5], level: 1 + g % 6 }); const k = 1 + g % 5; for (let i = 0; i < k; i++) host.addBot(); ok(host.start(), 'starts');
  let guard = 0; while (host.phase !== 'end' && guard++ < 700) {
    run(() => { const v = views[me]; return v && (v.phase === 'end' || (v.phase === 'wait' && v.players.find((p) => p.id === me).state !== 'ready') || v.q || v.options); });
    const v = views[me]; if (!v || v.phase === 'end') break;
    if (v.phase === 'wait') { host.from(me, { do: 'ready' }); continue; }
    if (v.q) { if (Math.random() < 0.2) host.from(me, { do: 'trinket', on: !v.trinketOn }); const w = views[me].q; clock += 3000; const z = w.stone ? { picks: w.stone.map((e) => e.choices[0]) } : { values: w.lens ? w.lens[0] : Array(w.gaps).fill(3) }; host.from(me, Object.assign({ do: 'answer', turn: v.turn }, z)); continue; }
    if (v.options) { ok(v.result && v.result.why.length === 2, 'an explanation'); const o = v.options[Math.floor(Math.random() * v.options.length)]; host.from(me, { do: 'pick', turn: v.turn, move: o.move, to: o.targets && o.targets.length ? o.targets[0] : -1 }); }
  }
  ok(host.phase === 'end' && host.screen().winners.length === 1, 'the match has a winner, ' + host.phase + ' ' + guard); ok(lines.length > 5 && !lines.some((l) => /undefined|NaN|null|<|the crowd is/.test(l)), 'lines read well: ' + lines.find((l) => /undefined|NaN|null|</.test(l)));
  if (g < 2) console.log(lines.slice(0, 9).join('\n') + '\n');
}
/* ---- a phone that sends nonsense ---- */
{
  const views = {}, host = H.Host({ phone: (id, v) => { views[id] = v; }, screen: () => {}, show: () => {} }, { later: () => {}, tries: 3 }), junk = [undefined, null, 5, 'x', [], {}, { weapon: 'zzz' }, { weapon: '__proto__' }, { weapon: 'bark' }, { weapon: '"><img src=x>', armor: {}, boots: 7 }];
  ok(host.join(null) === null, 'nobody is not a player');
  const ids = junk.slice(4, 10).map((g, i) => host.join({ name: { a: 1 }, cls: ['__proto__', 'constructor', 7, 'thief', null, 'ranger'][i], look: g, gear: g, trinket: '__proto__', level: ['a lot', 2.5, -3, 99, null, {}][i] })); ok(host.join({ name: 'Seven' }) === null, 'six at most');
  ok(host.screen().players.every((p) => A.classes[p.cls] && p.gear.weapon === 'club' && !p.gear.armor && !p.gear.boots && Object.keys(Q.trinkets).includes(p.trinket) && !/[<>]/.test(p.name)), 'only what the game knows gets in'); host.start();
  const t = host.screen().turn; for (const id of ids.concat('nobody')) for (const act of ['answer', 'pick', 'ready', 'change', 'trinket', 'back', '__proto__']) for (const j of junk) { host.from(id, j); host.from(id, { do: act, turn: t, values: j, picks: j, move: j, to: j, on: j, trinket: j }); }
  ok(host.phase === 'solve' && host.screen().players.every((p) => p.hp === 50), 'nonsense changes nothing');
}

/* ---- two people: one has to leave, the computer steps in, and they come back ---- */
for (let g = 0; g < 30; g++) {
  const todo = [], views = {}; let clock = 0; const run = (n) => { while (todo.length && n-- > 0) { todo.sort((a, b) => a.at - b.at); const t = todo.shift(); clock = Math.max(clock, t.at); t.f(); } };
  const host = H.Host({ phone: (id, v) => { views[id] = JSON.parse(JSON.stringify(v)); }, screen: () => {}, show: (before) => { ok(views[a].players.every((p, i) => p.hp === before.players[i].hp), 'the phone keeps the news back while the round is shown'); todo.push({ at: clock + 5000, f: () => host.shown() }); } }, { later: (fn, ms) => todo.push({ at: clock + ms, f: fn }), now: () => clock, tries: 3 });
  const a = host.join({ name: 'Ann', cls: 'thief' }), b = host.join({ name: 'Ben', cls: 'ranger' }); host.start(); const turn = views[a].turn;
  ok(!host.view(b).away && host.screen().players.every((p) => !p.bot), 'both are here'); host.from(a, { do: 'answer', turn, values: [1, 1] }); host.from(a, { do: 'answer', turn, values: [1, 1] });
  host.leave(b); ok(views[b].away, 'Ben is away'); if (views[a].q) host.from(a, { do: 'answer', turn, values: [1, 1] }); ok(!views[a].q && views[a].options, 'Ann can choose'); host.from(a, { do: 'pick', turn: turn + 5, move: 'observe', to: -1 }); ok(views[a].options, 'an old tap does nothing'); host.from(a, { do: 'pick', turn, move: 'observe', to: -1 });
  for (let k = 0; k < 40 && host.phase !== 'wait'; k++) run(1); ok(host.phase === 'wait', 'the match goes on without Ben: ' + host.phase); host.from(a, { do: 'ready' }); ok(host.phase === 'solve', 'nobody waits for Ben'); host.from(b, { do: 'pick', turn: views[b].turn, move: 'hit', to: 0 }); ok(views[b].away, 'only coming back brings Ben back');
  host.from(b, { do: 'back' }); ok(!views[b].away && views[b].q, 'Ben is back and has a question'); if (g % 2) { host.leave(b); host.leave(a); for (let k = 0; k < 9000 && host.phase !== 'end'; k++) run(1); ok(host.phase === 'end', 'with everyone gone it still ends: ' + host.phase); }
}
console.log(bad ? `${bad} of ${n} checks went wrong` : `All ${n} checks fine`); process.exitCode = bad ? 1 : 0;
