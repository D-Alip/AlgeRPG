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
m = match('magician', 'thief'); play(m, ['hit', 1], ['protect']); near(m.players[1].hp, 50, 'Protect stops magic too'); near(m.players[0].hp, 50, 'and nothing comes back'); m = match('magician', 'thief'); play(m, ['hit', 1], ['protect', -1, false]); near(m.players[1].hp, 45, 'a wrong Protect lets half of the magic through');
m = match('barbarian', 'magician'); play(m, ['outsmart', 1], ['protect']); ok(m.players[1].broken && m.players[0].pumped, 'War Cry breaks the shield and pumps up'); play(m, ['hit', 1], ['protect']); near(m.players[1].hp, 50 - 7.5 - 18 * 0.75, 'broken shield blocks a quarter');
m = match('thief', 'ranger'); play(m, ['outsmart', 1], ['protect']); ok(!m.players[1].broken, 'Pickpocket leaves the shield whole'); ok(m.players[0].focus === 3, 'and fills the bar');
m = match('thief', 'ranger'); m.players[0].focus = 3; play(m, ['special'], ['hit', 0]); near(m.players[0].hp, 50, 'hidden'); play(m, ['hit', 1], ['outsmart', 0]); near(m.players[1].hp, 20, 'backstab'); ok(!m.players[0].hidden, 'a Hit ends the hiding');
m = match('ranger', 'barbarian'); m.players[0].focus = 5; play(m, ['special', 1], ['hit', 0]); near(m.players[1].hp, 50, 'arrow stopped'); near(m.players[0].hp, 50, 'that Hit does nothing else');
m = match('ranger', 'barbarian'); play(m, ['outsmart', 1], ['observe', -1, false]); ok(!m.players[1].hunted, 'no mark on someone who observes'); for (let i = 0; i < 4; i++) { m.players[1].hp = 50; play(m, ['outsmart', 1], ['hit', -1, false]); } ok(m.players[1].hunted.p0 === 3, 'Hunted 3 is the most'); m.players[1].hp = 50; play(m, ['hit', 1], ['observe', -1, false]); near(m.players[1].hp, 50 - 8 * 1.25 * 3, 'Hunted 3'); ok(!m.players[1].hunted, 'gone without a new mark');
m = match('tinkerer', 'barbarian'); play(m, ['hit', 1], ['hit', 0]); play(m, ['observe'], ['hit', 0]); m.players.forEach((p) => { p.hp = 50; }); play(m, ['outsmart', 1], ['protect']); ok(m.players[1].traps[0].move === 'hit' && m.players[1].broken, 'the move from two rounds back is trapped'); m.players[1].hp = 50; play(m, ['protect'], ['hit', 0]); ok(m.players[1].hp < 50 - 8 + 0.1, 'the trap costs 8');
m = match('magician', 'thief'); play(m, ['protect'], ['protect']); play(m, ['outsmart', 1], ['hit', 0]); ok(m.players[1].staggered && m.players[1].sculpted.p0, 'Sculpt Earth'); play(m, ['hit', 1], ['protect', -1, false]); near(m.players[1].hp, 50 - 7 * (1.5 - 1 / 3) - 7.5, 'sculpted: half as much again'); ok(m.players[1].focus === 2, 'staggered: no focus'); play(m, ['outsmart', 1], ['hit', 0, false]); near(m.players[1].hp, 50 - 7 * (1.5 - 1 / 3) - 7.5 - 11, 'Phantasmal Strike');

/* ---- groups ---- */
m = match('barbarian', 'magician', 'ranger', 'thief'); let log = play(m, ['protect'], ['hit', 0], ['hit', 0], ['hit', 0]); const crowd = log.filter((e) => e.kind === 'crowd'); ok(crowd.length === 3, 'three on one are crowded'); near(crowd.find((e) => e.to === 1).damage, 3.6, 'Magician in the crowd'); near(crowd.find((e) => e.to === 2).damage, 4, 'Ranger in the crowd'); near(crowd.find((e) => e.to === 3).damage, 3.6, 'Thief in the crowd');
m = match('barbarian', 'magician', 'ranger'); log = play(m, ['hit', 1], ['protect'], ['hit', 1]); ok(!log.some((e) => e.kind === 'crowd'), 'two are not a crowd');
m = match('barbarian', 'magician', 'ranger', 'thief'); m.players[1].focus = 4; log = play(m, ['hit', 1], ['special'], ['hit', 1], ['protect']); near(m.players[0].hp, 40, 'Falling Star in a group'); near(m.players[3].hp, 50, 'Protect stops it');
m = match('ranger', 'barbarian', 'thief'); m.players[0].focus = 5; play(m, ['special', 2], ['hit', 0], ['observe']); near(m.players[2].hp, 30, 'only the target stops the arrow'); near(m.players[0].hp, 38, 'others hit as usual');
m = match('barbarian', 'magician', 'ranger'); m.players[1].hp = 5; m.players[1].stars = 1; m.players[1].focus = 3; play(m, ['hit', 1], ['outsmart', 0], ['hit', 1]); ok(m.players[1].hp === 50 && m.players[1].focus === 3 && m.players[1].falls === 1, 'back with full health and the same focus'); ok(m.players[2].stars === 3 && m.players[0].stars === 0, 'the Ranger was faster: 2 stars, and 1 more for the only leader');
m = match('barbarian', 'magician', 'ranger', 'thief'); m.players[1].hp = 3; log = play(m, ['protect'], ['hit', 0], ['hit', 0], ['hit', 0]); ok(m.players[0].stars === 2 && m.players[1].falls === 1 && !m.players[2].stars && !m.players[3].stars, 'knocked out by the crowd: the stars go to the one they were after');
// Stars: 2 for the most damage, 1 for helping, 1 more for the first when only one player was in the lead
const fall = (hp, before, stars, ...k) => { const z = match('ranger', 'barbarian', 'magician', 'thief'); z.players.forEach((p, i) => { p.stars = stars[i]; }); z.players[3].hp = hp; if (before) z.players[3].hurtBy = before; const l = play(z, ...k); return { got: z.players.map((p, i) => p.stars - stars[i]).join(), down: l.find((e) => e.kind === 'down') }; };
ok(fall(16, null, [0, 0, 0, 0], ['hit', 3], ['hit', 3], ['protect'], ['outsmart', 2]).got === '1,2,0,0', 'most damage 2, helper 1');
ok(fall(16, null, [0, 0, 0, 3], ['hit', 3], ['hit', 3], ['protect'], ['outsmart', 2]).got === '1,3,0,0', 'alone in the lead: 1 more, only for the most damage');
ok(fall(16, null, [0, 0, 3, 3], ['hit', 3], ['hit', 3], ['protect'], ['outsmart', 2]).got === '1,2,0,0', 'two in the lead: nothing extra');
ok(fall(8, { p2: 10 }, [0, 0, 0, 0], ['hit', 3], ['protect'], ['protect'], ['outsmart', 2]).got === '1,0,2,0', 'the round before counts: most damage does not need the last hit');
ok(fall(8, { p2: 8 }, [0, 0, 0, 0], ['hit', 3], ['protect'], ['protect'], ['outsmart', 2]).got === '2,0,2,0', 'the same damage: both get 2');
{ const z = fall(16, null, [0, 0, 0, 0], ['hit', 3], ['hit', 3], ['protect'], ['outsmart', 2]); ok(z.down.who.join() === '1,0' && z.down.stars.join() === '2,1', 'the most damage is named first'); const T = require('../js/arena-host.js').tell, four = match('ranger', 'barbarian', 'magician', 'thief'); four.players.forEach((p, i) => { p.name = 'ABCD'[i]; }); ok(T(four, { kind: 'down', from: -1, to: 3, who: [1, 0, 2], stars: [2, 1, 1] }) === 'D is knocked out. 2 stars for B, 1 each for A and C.', 'and told like that'); }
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

/* ---- How to play says what the rules do. If one of these goes wrong, change the text in js/arena-guide.js too ---- */
{
  const G = require('../js/arena-guide.js'), all = G.pages(), text = JSON.stringify(all), says = (s) => ok(text.includes(s), 'How to play says: ' + s), hp = (m, i) => m.players[i].hp, N = false;
  ok(all.length === 6 && all.every((p) => p.title && p.cards.length > 2 && p.cards.length < 6 && p.cards.every((c) => c.head && c.text)), 'six pages of cards'); ok(!/undefined|NaN|null/.test(text), 'nothing missing in the texts');
  says('Every hero has 50 health'); says('You have 30 seconds'); says('Most stars after 10 rounds'); says('If 3 or more attack');
  let m = match('ranger', 'thief'); play(m, ['hit', 1, N], ['outsmart', 0]); near(hp(m, 1), 46, 'wrong: half'); m = match('ranger', 'thief'); play(m, ['hit', 1], ['protect', -1, N]); near(hp(m, 1), 46, 'a wrong Protect stops half');
  m = match('ranger', 'thief'); m.players[0].focus = 5; play(m, ['special', 1, N], ['observe']); near(hp(m, 1), 30, 'a Special works fully after a wrong answer'); says('20 damage. Only a Hit from its target');
  m = match('ranger', 'thief'); play(m, ['hit', 1], ['protect']); near(hp(m, 1), 50, 'Protect beats Hit'); near(hp(m, 0), 50, 'no hitting back at a Ranger'); ok(m.players[1].focus === 2 && m.players[0].focus === 0, 'a block fills 2');
  for (const c of ['magician', 'tinkerer']) { m = match(c, 'ranger'); play(m, ['hit', 1], ['protect']); near(hp(m, 1), 50, 'magic is stopped as well'); near(hp(m, 0), 50, 'and nothing comes back'); m.players[0].focus = 3; play(m, ['hit', 1], ['protect']); ok(m.players[0].focus === 1, 'stopped: 2 focus less'); } says('the attacker loses 2 focus');
  for (const c of ['barbarian', 'thief']) { m = match(c, 'ranger'); play(m, ['hit', 1], ['protect']); near(hp(m, 0), 48, 'Protect hits back'); m = match(c, 'ranger'); play(m, ['hit', 1], ['protect', -1, true, true]); near(hp(m, 0), 46, 'harder when quick'); } says('2 damage, or 4 if');
  for (const [c, d] of [['barbarian', 12], ['ranger', 8], ['thief', 10]]) { m = match(c, 'magician'); play(m, ['hit', 1], ['observe']); near(hp(m, 1), 50 - d * 1.25, 'a quarter more against Observe'); ok(m.players[1].focus === 0, 'Observe fills nothing'); }
  m = match('ranger', 'magician'); m.players[0].focus = 3; play(m, ['outsmart', 1], ['observe']); near(hp(m, 1), 50, 'Observe beats Outsmart'); ok(m.players[0].focus === 1 && !m.players[1].hunted, 'stopped: 2 focus less, and no mark');
  let broke = 0; for (const c of Object.keys(A.classes)) { m = match(c, 'ranger'); play(m, ['outsmart', 1], ['protect']); ok(hp(m, 1) < 50, 'Outsmart beats Protect'); broke += m.players[1].broken ? 1 : 0; } ok(broke === 4, 'most tricks break the shield: ' + broke);
  m = match('ranger', 'magician'); play(m, ['hit', 1], ['outsmart', 0]); ok(m.players[0].focus === 1, 'a right answer fills 1');
  m = match('thief', 'ranger'); m.players[0].focus = 3; play(m, ['special'], ['hit', 0]); near(hp(m, 0), 50, 'hard to find'); says('Hard to find for 2 rounds. A Hit from there does 30');
  m = match('barbarian', 'ranger'); m.players[0].focus = 5; play(m, ['special', 1], ['observe']); near(hp(m, 1), 50, 'Observe stops Rampage'); m = match('magician', 'ranger'); m.players[0].focus = 4; play(m, ['special'], ['protect']); near(hp(m, 1), 50, 'Protect stops Falling Star');
  // Stars: everyone who hurt them this round or the one before, two for the leader, and back with full health
  m = match('ranger', 'ranger', 'ranger', 'thief'); m.players[3].hp = 14; play(m, ['hit', 3], ['protect'], ['protect'], ['outsmart', 1]); play(m, ['protect'], ['hit', 3], ['protect'], ['outsmart', 1]); ok(m.players[0].stars === 2 && m.players[1].stars === 2 && !m.players[2].stars, 'stars for this round and the one before'); says('2 stars for the most damage, 1 for everyone who helped'); near(hp(m, 3), 50, 'back with full health');
  m = match('ranger', 'ranger', 'ranger', 'thief'); m.players[3].hp = 5; m.players[3].stars = 1; play(m, ['hit', 3], ['protect'], ['protect'], ['outsmart', 1]); ok(m.players[0].stars === 3, 'one more for the one alone in the lead');
}
console.log(bad ? `${bad} of ${n} checks went wrong` : `All ${n} checks fine`); process.exitCode = bad ? 1 : 0;
