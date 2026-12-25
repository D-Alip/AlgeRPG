/* Run with:  node tests\test.js
   One part only: node tests\test.js math | rage | plain | help | rules | saving | players
   Checks the math on thousands of made problems, then lets pretend players fight through the forest. */
'use strict';
const JS = '../js/';
const M = require(JS + 'math.js');
const D = require(JS + 'data.js');
const R = require(JS + 'rules.js');
const G = require('../js/rage.js');
const P = require('../js/plain.js');
const H = require('../js/help.js');
const O = require('../js/online.js');

const only = process.argv[2], part = (name) => !only || only === name;
let checks = 0, failed = 0;
const ok = (cond, what) => { checks++; if (!cond) { failed++; if (failed <= 25) console.log('  FAILED: ' + what); } };
const plain = (html) => html.replace(/<sup>(\d)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '');
const rng = M.rngFrom(20261224);

/* ---------- 1. made problems ---------- */
if (part('math')) for (const type of M.types) {
  for (let n = 0; n < 3000; n++) {
    const p = M.make(type, rng, n % 2 === 0);
    if (p.numbers) {
      const [a, b] = p.numbers;
      ok(M.checkPair(p, `${a}, ${b}`).status === 'right', `${type} right pair ${a},${b}`);
      ok(M.checkPair(p, `${b} and ${a}`).status === 'right', `${type} swapped pair ${b},${a}`);
      ok(M.checkPair(p, `${a + 1}, ${b}`).status === 'wrong', `${type} wrong pair`);
      continue;
    }
    const label = type + ' ' + plain(M.polyHTML(p.poly));
    ok(p.poly.every((c) => Number.isInteger(c)), label + ' whole numbers');
    ok(Math.abs(p.poly[p.poly.length - 1]) > 0, label + ' leading term');
    p.stages.forEach((st, i) => {
      const more = i < p.stages.length - 1;
      const text = plain(st.answer);
      ok(['right', 'full'].includes(M.checkStage(st, text, more).status), `${label}: own answer ${text}`);
      ok(M.checkStage(st, plain(M.polyHTML(p.poly)), more).status === 'nudge', `${label}: typing the question back costs nothing`);
      ok(M.checkStage(st, text + '+1', more).status === 'wrong', `${label}: wrong answer is caught`);
      if (more) ok(M.checkStage(st, plain(p.answer), true).status === 'full', `${label}: jumping to the end counts as full`);
      ok(M.spellFits(st.spell, st).fit === 'best', `${label}: own spell fits`);
      ok(st.hints.length === 2 && st.hints.every((h) => h && !/undefined|NaN/.test(h)), `${label}: hints`);
      if (st.parts.length > 1) { // brackets the other way round
        const flipped = plain(M.productHTML(st.parts.slice().reverse()));
        if (!/^\(.*\)\d*x?$/.test(flipped) || /\)$/.test(flipped)) ok(M.checkStage(st, flipped, more).status !== 'wrong', `${label}: other order ${flipped}`);
      }
    });
    ok(p.roots.length >= 1, label + ' has roots');
    for (const k of p.roots) {
      ok(Math.abs(M.evalAt(p.poly, k.value)) < 1e-6, `${label}: root ${k.value}`);
      ok(M.checkRoots(p, p.roots, 'x = ' + M.num(k.value)).status === 'right', `${label}: typing ${M.num(k.value)}`);
    }
    if (p.roots.length > 1) {
      const both = M.checkRoots(p, p.roots, p.roots.map((k) => M.num(k.value)).join(', '));
      ok(both.status === 'right' && both.hit.length === p.roots.length, label + ': all roots at once');
    }
    ok(M.checkRoots(p, p.roots, '77').status === 'wrong', label + ': wrong root');
    ok(!/undefined|NaN/.test(M.rootHints(p.roots).join()), label + ': root hints');
  }
}

/* ---------- 2. how people type ---------- */
const tri = { spell: 'cleave', poly: [6, -5, 1], parts: [{ p: [-2, 1] }, { p: [-3, 1] }], hints: [] };
const typed = [
  ['(x-2)(x-3)', 'right'], ['(x−3)(x−2)', 'right'], ['( X - 2 ) * ( x - 3 )', 'right'], ['(x-2)(x-3)=0', 'right'], ['[x-2][x-3]', 'right'],
  ['(2-x)(3-x)', 'right'], ['-(x-2)(3-x)', 'right'], ['(x+2)(x+3)', 'wrong'], ['(x-1)(x-6)', 'wrong'], ['x^2-5x+6', 'nudge'], ['x(x-5)+6', 'nudge'],
  ['(x-2)(x-3', 'nudge'], ['', 'nudge'], ['banana', 'nudge'], ['(x-2)(x-', 'nudge'], ['()', 'nudge'], ['x^', 'nudge'],
];
for (const [text, want] of typed) ok(M.checkStage(tri, text, false).status === want, `"${text}" should be ${want}, is ${M.checkStage(tri, text, false).status}`);
const cub = { spell: 'uproot', poly: [0, 6, -5, 1], parts: [{ p: [0, 1] }, { p: [6, -5, 1] }], hints: [] };
for (const [text, want] of [['x(x²-5x+6)', 'right'], ['x(x-2)(x-3)', 'full'], ['(x²-2x)(x-3)', 'nudge'], ['x(x²-5x-6)', 'wrong']]) {
  ok(M.checkStage(cub, text, true).status === want, `"${text}" should be ${want}, is ${M.checkStage(cub, text, true).status}`);
}
const cub2 = { spell: 'cleave', poly: [0, 6, -5, 1], parts: [{ p: [0, 1] }, { p: [-2, 1] }, { p: [-3, 1] }], hints: [] };
ok(M.checkStage(cub2, '(x-2)(x-3)', false).status === 'right', 'the bracket alone is fine in the second stage');
ok(M.checkStage(cub2, 'x(x²-5x+6)', false).status === 'nudge', 'the first stage again costs nothing');
const g = { spell: 'uproot', poly: [0, 9, 6], parts: [{ p: [0, 3] }, { p: [3, 2] }], hints: [] };
for (const [text, want] of [['3x(2x+3)', 'full'], ['3(2x²+3x)', 'nudge'], ['x(6x+9)', 'nudge'], ['6x(x+1.5)', 'nudge'], ['(2x+3)(3x)', 'full'], ['(2x+3)*3x', 'full']]) {
  ok(M.checkStage(g, text, true).status === want, `"${text}" should be ${want}, is ${M.checkStage(g, text, true).status}`);
}
const half = { poly: [-3, 5, 2], roots: [{ value: 0.5, factor: [-1, 2] }, { value: -3, factor: [3, 1] }] };
for (const [text, want] of [['1/2', 'right'], ['0.5', 'right'], ['x=.5', 'right'], ['-3 and 1/2', 'right'], ['3', 'wrong'], ['x', 'nudge'], ['', 'nudge']]) {
  ok(M.checkRoots(half, half.roots, text).status === want, `root "${text}" should be ${want}`);
}

/* ---------- 3. quick solves: one digit, four different choices with the answer among them ---------- */
for (let level = 1; level <= 4; level++) {
  for (let n = 0; n < 5000; n++) {
    const q = M.quick(level, rng);
    const [l, r] = q.text.includes('?') ? q.text.replace('?', q.answer).split('=') : [q.text, String(q.answer)];
    const value = Function('return ' + l.replace(/−/g, '-').replace(/×/g, '*'))();
    ok(value === Number(r) && q.answer >= 0 && q.answer <= 9, 'quick ' + q.text + ' -> ' + q.answer);
    ok(new Set(q.choices).size === 4 && q.choices.includes(q.answer), 'quick choices ' + q.choices);
  }
}

/* ---------- 3a. plain words: the right numbers, whole sentences, and never the answer itself ---------- */
const clean = (html) => { const t = plain(html); return !/undefined|NaN|Infinity|null|\+ −|− −|\b1 (coins|purses|beads|ribbons|cloths|tiles|people)\b|\s\s|[^.?:!]$/.test(t) && !/\b(?!1\b)\d+ (coin|purse|bead|ribbon|cloth|tile|person)\b/.test(t); };
let longestText = '';
const told = (e, at) => {
  ok(e.story && clean(e.story) && e.goal && clean(e.goal), at + ' words: ' + plain(e.story + ' ' + e.goal));
  const all = plain(e.story + ' ' + e.goal + ' ' + (e.like || '')); if (all.length > longestText.length) longestText = all;
  return all;
};
if (part('plain')) {
  const spells = Object.values(D.spells);
  for (const type of M.types) for (let n = 0; n < 3000; n++) {
    const p = M.make(type, rng, n % 2 === 0);
    if (p.numbers) {
      const [a, b] = p.numbers, e = P.numbers(p), all = told(e, type + ' ' + p.answer);
      ok(all.includes(String(Math.abs(a * b))) && all.includes(String(Math.abs(a + b))), type + ' names both numbers: ' + all);
      ok(M.checkPair(p, plain(e.like)).status === 'wrong', type + ' the example is not the answer: ' + e.like);
      continue;
    }
    const label = type + ' ' + plain(M.polyHTML(p.poly));
    p.stages.forEach((st, i) => {
      const e = P.stage(st, i), all = told(e, label), got = M.parse(plain(e.like));
      ok(!got.error && M.checkStage(st, plain(e.like), i < p.stages.length - 1).status === 'wrong', label + ': the example reads well and is not the answer: ' + plain(e.like));
      ok(!all.includes(plain(st.answer)), label + ': gives the answer away');
      if (st.spell === 'cleave') { // the two changes really make these numbers
        const two = st.parts.flatMap(({ p: f, n = 1 }) => (f.length === 2 && f[0] ? Array(n).fill(f[0]) : []));
        ok(all.includes(`make ${M.num(two[0] * two[1])} when you multiply them and ${M.num(two[0] + two[1])} when you add`), label + ': the right two numbers: ' + all);
      }
      if (st.spell === 'great') ok(all.includes(`make ${M.num(st.parts[0].p[0] * st.parts[1].p[0])} when`), label + ': the right product: ' + all);
      if (st.spell === 'mirror') { const f = st.parts[st.parts.length - 1].p; ok(all.includes(`square of ${f[0] * f[0]} out`), label + ': the right square: ' + all); }
      const c = P.choice(st, i, spells); told(c, label + ' choice');
      ok(c.steps.length === 4 && c.steps.every((s) => clean(s + '.')), label + ': the questions');
    });
    for (let left = p.roots.slice(); left.length; left = left.slice(1)) {
      const e = P.roots(left), v = M.num(left[0].value); told(e, label + ' root ' + v);
      ok(M.checkRoots(p, left, plain(e.like)).status === 'wrong', label + ': the example is not a root: ' + plain(e.like));
    }
  }
  console.log('Longest explanation: ' + longestText.length + ' letters: ' + longestText);
  for (const s of D.story.flatMap((page) => Object.values(D.classes).map((c) => ({ title: page.title, text: page.text.replace('{origin}', c.origin) })))) ok(s.title && s.text.length < 340 && !/\{(?!name\}|child\})/.test(s.title + s.text), 'story page ' + s.title);
}

/* ---------- 3b. Rage: every easy question has one right answer, and it can be checked ---------- */
const poly = (html) => M.parse(plain(html)).poly, longest = {};
const value = (html) => M.parseNumbers(plain(html)).values[0];
if (part('rage')) for (const type of M.types) {
  for (let n = 0; n < 3000; n++) {
    const p = M.make(type, rng, n % 2 === 0), list = G.pieces(p, 0, p.roots || [], rng), label = 'rage ' + (p.numbers ? p.answer : plain(M.polyHTML(p.poly)));
    const asks = list.flatMap((x) => x.asks);
    longest[type] = Math.max(longest[type] || 0, asks.length);
    ok(list.length === (p.numbers ? 1 : p.stages.length + p.roots.length), label + ': one piece per step');
    for (const a of asks) {
      const text = plain(a.text), at = label + ': ' + text + ' -> ' + a.choices.map(plain).join(' | ');
      ok(a.choices.length >= 2 && new Set(a.choices).size === a.choices.length && a.choices.includes(a.right), at + ' choices');
      ok(!/undefined|NaN|Infinity|\+ −|− −/.test(text + a.choices.join() + a.note), at + ' text ' + a.note);
      ok(a.plain && clean(a.plain), at + ' plain words: ' + a.plain);
      let good = null, m;
      const two = (c) => plain(c).split(' and ').map(value);
      if ((m = text.match(/^(.+) ÷ (.+) = \?$/))) good = (c) => M.same(M.mul(poly(c), poly(m[2])), poly(m[1]));
      else if ((m = text.match(/^(\d+) × \? = (\d+)$/))) good = (c) => m[1] * value(c) === +m[2];
      else if ((m = text.match(/makes (\d+) and adds up to (\d+)/))) good = (c) => two(c)[0] * two(c)[1] === +m[1] && two(c)[0] + two(c)[1] === +m[2];
      else if ((m = text.match(/makes (\d+) and is (\d+) apart/))) good = (c) => two(c)[0] * two(c)[1] === +m[1] && Math.abs(two(c)[0] - two(c)[1]) === +m[2];
      else if ((m = text.match(/Which two add up to (.+)\?/))) good = (c) => two(c)[0] + two(c)[1] === value(m[1]);
      else if ((m = text.match(/times itself makes (\d+)/))) good = (c) => value(c) ** 2 === +m[1];
      else if ((m = text.match(/^\? ([+−] \d+) = 0$/))) good = (c) => value(c) + value(m[1].replace(' ', '')) === 0;
      else if ((m = text.match(/^Second half: (.+) = \? × (.+)$/))) good = (c) => M.same(M.mul([value(c)], poly(m[2])), poly(m[1]));
      else if (/^So which brackets/.test(text)) good = (c) => M.same(poly(c), p.stages.length > 1 ? p.poly.map((v) => v / p.poly[2]) : p.poly);
      else if ((m = text.match(/^(.+) go into the brackets/))) good = (c) => { const [u, v] = two(m[1]); return M.same(poly(c), M.mul([u, 1], [v, 1])); };
      else if ((m = text.match(/^Multiply the ends: (\d+) × (.+) = \?$/))) good = (c) => m[1] * value(m[2].replace(/[()]/g, '')) === value(c);
      else if ((m = text.match(/^(.+) = 0, so (\d+)x = \?$/))) good = (c) => poly(m[1])[0] + value(c) === 0;
      else if ((m = text.match(/^(\d+)x = (.+), so x = \?$/))) good = (c) => Math.abs(m[1] * value(c) - value(m[2])) < 1e-9;
      if (good) ok(a.choices.filter(good).length === 1 && good(a.right), at + ' should have one right answer');
      else ok(/biggest number that divides|every term have an x|5 × \? = 0|−.*x \+ .*x = \?|most that comes out/.test(text), at + ' is not checked');
    }
  }
}
if (part('rage')) console.log('Most questions in one Rage: ' + Object.entries(longest).map(([t, n]) => t + ' ' + n).join(', '));

/* ---------- 3c. what the other classes do with a problem that is too hard ---------- */
if (part('help')) {
  const few = {}, status = (p, i, left, text) => (p.numbers ? M.checkPair(p, text) : p.stages[i] ? M.checkStage(p.stages[i], text, i < p.stages.length - 1) : M.checkRoots(p, left, text)).status;
  const good = (s) => s === 'right' || s === 'full';
  for (const type of M.types) for (let n = 0; n < 2500; n++) {
    const p = M.make(type, rng, n % 2 === 0), name = type + ' ' + (p.numbers ? p.answer : plain(M.polyHTML(p.poly)));
    const spots = p.numbers ? [[0, []]] : p.stages.map((_, i) => [i, p.roots]).concat(p.roots.map((_, k) => [p.stages.length, p.roots.slice(k)]));
    for (const [i, left] of spots) {
      const at = `${name} step ${i}`;
      const see = H.visions(p, i, left, rng), all = see.map((v) => v.text).join(' | '); // four answers, exactly one true
      few[type] = Math.min(few[type] || 9, see.length);
      ok(see.length === 4 && new Set(see.map((v) => v.html)).size === 4, at + ': four visions: ' + all);
      ok(see.filter((v) => v.right).length === 1 && see.every((v) => (v.right ? good(status(p, i, left, v.text)) : status(p, i, left, v.text) === 'wrong')), at + ': one is true: ' + all);
      ok(!/undefined|NaN|Infinity|\+ −|− −|\(\)|\(0/.test(all), at + ': readable: ' + all);
      const t = H.trail(p, i, left), st = p.stages && p.stages[i]; // half of it is given: typing the rest is enough
      ok(!/undefined|NaN/.test(t.given), at + ' trail ' + t.given);
      if (p.numbers) { ok(good(status(p, i, left, t.join(M.num(p.numbers[1])))) && good(status(p, i, left, t.join(p.numbers.join(', ')))) && status(p, i, left, t.join('77')) === 'wrong', at + ' trail pair'); }
      else if (!st) ok(good(status(p, i, left, t.join(M.num(left[0].value)))), at + ' trail root');
      else {
        const given = plain(t.given), rest = st.spell === 'uproot' ? [M.polyHTML(st.parts[1].p)] : st.parts.filter((f) => f.p.length === 2 && f.p[0]).map((f) => M.polyHTML(f.p));
        ok(rest.some((r) => good(status(p, i, left, t.join(plain(r))))) && rest.some((r) => good(status(p, i, left, t.join('(' + plain(r) + ')')))), at + ': the rest completes ' + given);
        ok(good(status(p, i, left, t.join(plain(st.answer)))), at + ': all of it is fine too');
        ok(status(p, i, left, t.join('x+77')) === 'wrong' && status(p, i, left, t.join('')) === 'nudge' && status(p, i, left, t.join('banana')) === 'nudge', at + ': the wrong rest is wrong');
        ok(given !== plain(st.answer), at + ': the trail is not the whole answer');
      }
      const b = H.bench(p, i, left, see.find((v) => v.right).text), w = H.bench(p, i, left, see.find((v) => !v.right).text), e = H.bench(p, i, left, ' ');
      ok(b.good && !w.good && w.note && !e.good && e.note, at + ': the bench tells right from wrong');
      const s = H.swap(p, p.numbers ? null : left, rng); // smaller, the same kind, just as far along
      if (s) ok(s.p.type === type && H.heft(s.p) < H.heft(p) && (p.numbers || (s.left.length === left.length && s.left.length + s.found.length === p.roots.length && s.p.stages.length === p.stages.length)), at + ': swapped for ' + s.p.answer);
      few['swap ' + type] = (few['swap ' + type] || 0) + (s ? 0 : 1);
    }
  }
  console.log('Could not be swapped (small already), of about 2500 to 10000: ' + Object.entries(few).filter(([k]) => k.startsWith('swap')).map(([k, v]) => k.slice(5) + ' ' + v).join(', '));
}

/* ---------- 4. every item, class and enemy points at things that exist ---------- */
for (const [cls, c] of Object.entries(D.classes)) {
  const hero = R.newHero(cls), mine = Object.values(D.attacks).filter((a) => a.cls === cls);
  ok(mine.map((a) => a.level).sort().join() === '1,2,3,4,5', cls + ' learns one attack per level');
  ok(R.attacksKnown(hero).length === 1, cls + ' starts with one attack');
  ok(c.line && c.gets && c.origin.includes('{child}') && c.origin.length < 340 && c.help.how && c.help.cost <= D.rules.furyMax && c.colors.length === 3, cls + ' has its texts');
  const v = R.stats(hero); ok(Object.values(v).every(Number.isFinite), cls + ' stats');
  for (const id of Object.keys(D.items)) { const it = R.itemFor(hero, id); ok(it.name && it.line && (D.items[id].slot !== 'weapon' || cls === 'barbarian' || it.name !== D.items[id].name), `${cls} has a name for ${id}`); }
}
for (const [id, it] of Object.entries(D.items)) {
  const hero = R.newHero(), before = R.stats(hero);
  R.equip(hero, id);
  const after = R.stats(hero);
  ok(Object.values(after).every(Number.isFinite), id + ' stats are numbers');
  if (id !== 'club') ok(JSON.stringify(before) !== JSON.stringify(after), id + ' changes something');
  ok(it.line && it.name, id + ' has texts');
}
for (const e of Object.values(D.enemies)) for (const table of [e.types].concat(e.phases || [])) for (const t of Object.keys(table)) ok(M.types.includes(t), 'enemy type ' + t);
ok(D.steps.length === 12 && D.steps.filter((s) => s.kind === 'road').length === 8, '12 steps, 8 on the road');

for (const [id, a] of Object.entries(D.attacks)) ok(a.cost <= D.rules.furyMax && a.name && a.line && D.classes[a.cls] && (a.bonus || a.pal || a.later || a.miss || a.shield), id + ' can be paid for and does something');

/* ---------- 4b. pace, and endless mode with its cap ---------- */
if (part('rules')) {
  const hero = R.newHero();
  ok(R.timed(hero) && R.timeFor(hero, 60) === 60, 'standard pace');
  hero.pace = 'relaxed'; ok(R.timed(hero) && R.timeFor(hero, 60) === 120 && R.dodgeTime(hero, D.enemies.boar) === 3.2 * 1.5, 'relaxed pace');
  hero.pace = 'leisure'; hero.step = 11; ok(!R.timed(hero), 'a leisure run has no timer');
  ok(R.trainingFor(hero).join() === 'might,vigor' && !R.potionsFor(hero).includes('sand'), 'a leisure run trains and sells nothing for the clock');
  ok(R.shop(hero).length > 5 && !R.shop(hero).some((id) => D.items[id].timed), 'nor does the shop');
  for (let i = 0; i < 2000; i++) for (const f of R.loot(hero, R.enemyFor(['boar', 'stag', 'hydra'][i % 3], hero), rng)) ok(f.item ? !D.items[f.item].timed : f.potion !== 'sand', 'nor what a monster guards');
  for (const [id, it] of Object.entries(D.items)) { // marked timed: helps only against the clock (the rapier's attack is a small extra)
    const only = Object.keys(it.add).length && Object.keys(it.add).every((k) => ['time', 'dodge', 'window'].includes(k));
    ok(!!it.timed === (only || id === 'rapier'), id + ' marked right');
  }
  D.sections.forEach((s, i) => {
    const o = R.offer(i), all = R.extraOf(i);
    ok(all.xp === Math.round(o.xp * 0.25) && all.gold === Math.round(o.gold * 0.25), s.name + ': 25% on top');
    for (let n = 0; n < 400; n++) { // any mix of wisps and creatures pays exactly that, and says once that it is over
      const h = R.newHero(Object.keys(D.classes)[n % 5]); if (n % 3 === 0) h.gear.charm = 'acorn'; // some find more gold in everything
      let xp = 0, gold = 0, ends = 0, after = 0, count = 0;
      for (let k = 0; k < 40; k++) {
        const before = R.extraLeft(h, i), p = R.payExtra(h, i, D.endless[['small', 'big', 'wisp'][Math.floor(rng() * 3)]]), left = R.extraLeft(h, i);
        ok(p.xp >= 0 && p.gold >= 0 && before.xp - left.xp === p.xp && before.gold - left.gold === p.gold, s.name + ': what is left adds up');
        if (ends) after += p.xp + p.gold; else count++;
        if (p.last) { ends++; ok(left.none && !left.xp && !left.gold, s.name + ': nothing left at the end'); }
        xp += p.xp; gold += p.gold;
      }
      ok(xp === all.xp && gold === R.goldFor(h, all.gold) && ends === 1 && after === 0 && count >= 3, `${s.name}: ${xp} XP and ${gold} gold of ${all.xp} and ${all.gold}, told ${ends} times`);
    }
    let was = null; // the run gets tougher, and every fourth creature is the big one
    for (let n = 0; n < 12; n++) {
      const e = R.endlessFoe(i, n, R.newHero());
      ok(e.name === D.enemies[n % 4 === 3 ? s.big : s.small].name && e.hp === e.max && e.hp > 0 && Number.isInteger(e.damage), s.name + ' creature ' + n);
      for (const t of Object.keys(e.phases ? Object.assign({}, ...e.phases) : e.types)) { ok(M.types.includes(t), 'type ' + t); ok(M.make(t, rng).stages.every((st) => D.spells[st.spell].section <= i), s.name + ': only attacks you can know there: ' + t); }
      if (!e.big) { if (was) ok(e.hp > was.hp && e.damage >= was.damage, s.name + ' gets tougher'); was = e; }
    }
    console.log(`${s.name}: road ${o.xp} XP, ${o.gold} gold; extra ${all.xp} XP, ${all.gold} gold`);
  });
}

/* ---------- 5. pretend players ---------- */
// How much better a player does on a problem with the class's help
const helped = { rage: () => 1, sight: (r) => 0.7 + 0.3 * r, track: (r) => 0.6 + 0.4 * r, swap: (r) => 0.45 + 0.55 * r, bench: (r) => 0.8 + 0.2 * r };
function fight(hero, id, skill, foe) {
  const e = foe || R.enemyFor(id, hero), s = R.stats(hero), c = D.rules, help = D.classes[hero.cls].help;
  let best = 0, rages = 0, streak = 0, moves = e.moves, counter = false, seconds = 0, forgive = s.forgive, turns = 0, armed = null, guard = null, pals = [], potion = false;
  const knows = R.attacksKnown(hero), pay = (a) => R.addFury(hero, -a.cost);
  // Uses its power when it has it: holds the enemy back when that matters, otherwise hits harder. It forgets now and then.
  const usePower = (power) => {
    if (rng() > skill.fury) return;
    const can = knows.map((id) => D.attacks[id]).filter((a) => hero.fury >= a.cost);
    const shield = can.find((a) => !a.bonus && !a.pal);
    if (shield && !guard && moves === 1 && hero.hp < s.hp * 0.6 && !(shield.shield && forgive > 1)) { pay(shield); if (shield.shield) forgive += shield.shield; else { guard = shield; moves += shield.later || 0; } return; }
    const pal = can.find((a) => a.pal && pals.filter((p) => p.a === a).length < a.pal.most && (a.pal.wait || e.hp > e.max * 0.3));
    if (pal && rng() < 0.6) { pay(pal); pals.push({ a: pal, ...pal.pal }); return; }
    if (armed) return;
    const heal = can.find((a) => a.heal); if (heal && hero.hp < s.hp * 0.7) { pay(heal); armed = { a: heal, n: 0 }; return; }
    const hits = knows.map((id) => D.attacks[id]).filter((a) => a.bonus && !a.heal && !a.steal && !a.still), top = hits[hits.length - 1];
    if (can.includes(top) && (top.cost < 6 || power >= 1)) { pay(top); armed = { a: top, n: 0 }; }
  };
  const hurt = (n) => {
    hero.hp -= n;
    if (hero.hp > 0 && hero.hp < s.hp * 0.35 && hero.potions.draught > 0) { hero.potions.draught--; hero.hp = Math.min(s.hp, hero.hp + 30); }
  };
  const attack = (heads) => {
    const blows = e.id === 'hydra' ? Math.max(1, heads) : e.blows;
    let clean = true;
    R.gain(hero, 'attacked');
    for (let b = 0; b < blows; b++) {
      if (guard && b < (guard.miss || 0)) continue;
      seconds += 2;
      const p = Math.min(0.98, skill.dodge + s.dodge * 0.18 - (3.2 - e.quick) * 0.12);
      if (rng() < p) continue;
      clean = false;
      if (forgive > 0) { forgive--; continue; }
      hurt(R.blowDamage(hero, e, !!(guard && guard.soften))); R.gain(hero, 'hurt');
      if (e.regrow) e.hp = Math.min(e.max, e.hp + e.regrow);
    }
    if (clean) { counter = true; e.hp -= s.reflect; R.gain(hero, 'dodge'); }
    moves = e.moves; guard = null;
  };
  const palsAct = () => { for (const p of pals.slice()) { if (p.fresh) { p.fresh = false; continue; } p.moves--; if (!p.wait || p.moves <= 0) { const d = R.palDamage(hero, p.part); e.hp -= d; best = Math.max(best, d / e.max); } if (p.moves <= 0) pals.splice(pals.indexOf(p), 1); } };
  while (e.hp > 0 && hero.hp > 0 && turns < 400) {
    const p = M.make(R.nextType(hero, e, rng), rng);
    let heads = p.roots.length, on = false, late = 0, slips = 0;
    const tasks = p.stages.map((st) => ({ power: D.spells[st.spell].power, time: st.time }))
      .concat(p.roots.map((k) => ({ power: c.rootPower, time: c.rootTime, root: true, double: k.double })));
    for (const t of tasks) {
      for (;;) {
        turns++;
        const raging = on && help.id === 'rage';
        if (rng() < (on ? helped[help.id](skill.right) : skill.right)) {
          let swift = !on && rng() < Math.min(0.95, skill.swift + (s.time - 1) * 0.35 + (s.window - 1 / 3));
          seconds += raging ? 14 : t.time * (swift ? 0.25 : 0.55);
          usePower(t.power);
          const a = armed && armed.a; if (a && a.swift) swift = true;
          const extra = a ? R.hitBonus(a, { n: armed.n, streak, clean: !slips, low: e.hp < e.max / 2 }) : 0;
          const dmg = R.damage(hero, { power: t.power, swift, streak, root: t.root, double: t.double, counter, fury: extra + (raging ? 0.3 : 0) });
          e.hp -= dmg; best = Math.max(best, dmg / e.max);
          if (a) {
            if (a.heal) hero.hp = Math.min(s.hp, hero.hp + Math.round(dmg * a.heal));
            if (a.burn) pals.push({ a, ...a.burn, fresh: true });
            if (a.later) moves += a.later;
            if (++armed.n >= a.hits) armed = null;
          }
          palsAct();
          if (!raging) R.gain(hero, 'right', { swift, streak });
          counter = false; streak++;
          if (t.root) heads--;
          break;
        }
        seconds += t.time * 0.4; streak = 0; slips++;
        hurt(R.slipDamage(hero, e)); R.gain(hero, 'slip');
        if (!on && hero.fury >= help.cost && rng() < skill.rage) { R.addFury(hero, -help.cost); on = true; rages++; }
        if (hero.hp <= 0) break;
      }
      if (e.hp <= 0 || hero.hp <= 0) break;
      if (on && help.id === 'rage') late++; else if (--moves <= 0) attack(heads);
      if (e.hp <= 0 || hero.hp <= 0) break;
    }
    // the enemy waits for a rage to end, and a Hydra without heads can't strike
    if (late && e.hp > 0 && hero.hp > 0) { moves -= late; if (moves <= 0) { if (e.id === 'hydra') moves = e.moves; else attack(heads); } }
  }
  return { won: hero.hp > 0 && e.hp <= 0, seconds, hp: Math.max(0, hero.hp) / s.hp, turns, best, rages };
}
function shopping(hero) {
  for (;;) { // buys the dearest thing it can pay for, and wears the newest of each kind
    const can = R.shop(hero).filter((id) => R.price(hero, D.items[id]) <= hero.gold).sort((a, b) => D.items[b].price - D.items[a].price)[0];
    if (!can) break;
    hero.gold -= R.price(hero, D.items[can]); hero.owned.push(can);
    const now = hero.gear[D.items[can].slot];
    if (!now || D.items[can].price > D.items[now].price) R.equip(hero, can);
  }
  while (hero.gold >= 15 && hero.potions.draught < 3) { hero.gold -= 15; hero.potions.draught++; }
}
function journey(cls, skill) {
  const hero = R.newHero(cls), falls = {}, times = {}, turns = {}, left = {}, best = {}, rages = {};
  const up = (n) => { while (n-- > 0) R.train(hero, ['might', 'mind', 'grace', 'vigor'][Math.floor(rng() * 4)]); };
  while (hero.step < 12) {
    const st = D.steps[hero.step];
    if (hero.step % 3 === 0) { R.rest(hero); shopping(hero); }
    if (st.kind === 'road') {
      const swift = rng() < skill.swift;
      up(R.gainXP(hero, Math.round(D.rules.roadXP * (swift ? 1.5 : 1))));
      hero.gold += R.goldFor(hero, D.rules.roadGold * (swift ? 1.5 : 1));
      hero.hp = Math.max(1, hero.hp - (rng() < skill.right ? 0 : D.rules.roadHurt));
      hero.step++;
      continue;
    }
    const e = D.enemies[st.enemy], f = fight(hero, st.enemy, skill, R.guardian(st.enemy, hero));
    if (f.won) {
      up(R.gainXP(hero, e.xp)); hero.gold += R.goldFor(hero, e.gold);
      const got = R.loot(hero, R.enemyFor(st.enemy, hero), rng).find((l) => l.item);
      if (got) { hero.owned.push(got.item); const now = hero.gear[D.items[got.item].slot]; if (!now || D.items[got.item].price > D.items[now].price) R.equip(hero, got.item); }
      times[st.enemy] = f.seconds; turns[st.enemy] = f.turns; left[st.enemy] = f.hp; best[st.enemy] = f.best; rages[st.enemy] = f.rages;
      hero.step++;
    } else {
      falls[st.enemy] = (falls[st.enemy] || 0) + 1; hero.worn = Object.assign({}, falls);
      if (falls[st.enemy] > 30) return null;
      R.rest(hero);
      // hunts at the camp after a fall
      if (fight(hero, 'wisp', skill).won) { const p = R.payExtra(hero, R.sectionOf(hero.step), D.endless.wisp); up(R.gainXP(hero, p.xp)); hero.gold += p.gold; }
      R.rest(hero); shopping(hero);
    }
  }
  return { falls, times, turns, left, best, rages, level: hero.level };
}
const players = {
  'learning (75% right, dodges 65%)': { right: 0.75, swift: 0.15, dodge: 0.65, fury: 0.5, rage: 0.5 },
  'steady   (88% right, dodges 80%)': { right: 0.88, swift: 0.35, dodge: 0.8, fury: 0.7, rage: 0.3 },
  'strong   (96% right, dodges 92%)': { right: 0.96, swift: 0.7, dodge: 0.92, fury: 0.9, rage: 0.1 },
};
/* ---------- journeys between browsers: what to take, send, ask, and nothing foreign gets in ---------- */
if (part('saving')) {
const J = JSON.stringify;
const H = (id, at, more) => Object.assign(R.newHero('thief', 'her', id), { id, savedAt: at }, more), on = (h, rev, more) => Object.assign({ id: h.id, n: 1, rev, by: 'other', gone: false, data: JSON.parse(J(h)) }, more), st = (known = {}, gone = {}) => ({ by: 'me', known, gone });
const a5 = H('aaaaaa', 5), a7 = H('aaaaaa', 7), a9 = H('aaaaaa', 9), b = H('bbbbbb', 5);
let p = O.plan([], [on(a5, 1, { n: 3 })], st()); ok(p.take.length === 1 && p.take[0].n === 3 && p.take[0].rev === 1, 'new browser gets it in the same place');
p = O.plan([{ n: 3, h: b }], [on(a5, 1, { n: 3 })], st()); ok(p.take[0].n === 1 && p.send[0].id === 'bbbbbb', 'place taken: next one, and mine is sent');
p = O.plan([{ n: 1, h: a5 }], [on(a5, 1)], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(!p.take.length && !p.send.length && !p.clash.length, 'same on both sides');
p = O.plan([{ n: 1, h: a7 }], [on(a5, 1)], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(p.send.length === 1 && p.send[0].base === 1, 'played here: send');
p = O.plan([{ n: 1, h: a5 }], [on(a7, 2)], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(p.take.length === 1 && p.take[0].h.savedAt === 7, 'played there: take');
p = O.plan([{ n: 1, h: a7 }], [on(a9, 2)], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(p.clash.length === 1 && !p.take.length && !p.send.length, 'played in both: ask');
p = O.plan([{ n: 1, h: a9 }], [on(a7, 2, { by: 'me' })], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(p.send.length === 1 && p.send[0].base === 2, 'my own save whose answer got lost');
p = O.plan([{ n: 1, h: a7 }], [on(a7, 2)], st()); ok(p.adopt.length === 1 && !p.clash.length, 'same copy, only not known yet'); p = O.plan([{ n: 1, h: a7 }], [on(a9, 2)], st()); ok(p.clash.length === 1, 'different and not known: ask');
p = O.plan([{ n: 1, h: a5 }], [on(a5, 2, { gone: true, data: null })], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(p.drop[0] === 1, 'deleted there: gone here'); p = O.plan([{ n: 1, h: a7 }], [on(a5, 2, { gone: true, data: null })], st({ aaaaaa: { rev: 1, sent: 5 } })); ok(!p.drop.length && p.send[0].base === 2, 'deleted there, but played here: stays'); p = O.plan([{ n: 1, h: a7 }], [on(a5, 2, { gone: true, data: null })], st()); ok(!p.drop.length && p.send.length === 1, 'deleted there, never seen here: stays');
p = O.plan([], [on(a5, 1)], st({}, { aaaaaa: 1 })); ok(p.tell.length === 1 && !p.take.length, 'deleted here: tell'); p = O.plan([], [on(a9, 2)], st({}, { aaaaaa: 1 })); ok(!p.tell.length && p.take.length === 1, 'deleted here, but played there since: comes back');
p = O.plan([{ n: 1, h: a5 }], [], st({ aaaaaa: { rev: 4, sent: 5 } })); ok(!p.drop.length && p.send.length === 1, 'the sheet was emptied: nothing is lost here'); p = O.plan([], [on(a5, 1, { data: { cls: 'wizard', level: 1, step: 0 } })], st()); ok(!p.take.length, 'from a newer game: left alone');
const many = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, h: H('local' + i, 5) })); p = O.plan(many, [on(a5, 1)], st()); ok(p.full.length === 1 && !p.take.length, 'no room: not lost, but said'); ok(O.tidy(' 7k2p qx4d-mw9a ') === '7K2P-QX4D-MW9A' && O.tidy('7K2P') === '', 'codes as people type them');
// revive: a real journey comes through unchanged, letter by letter; anything odd does not
let same = 0; for (let i = 0; i < 4000; i++) { const cls = Object.keys(D.classes)[i % 5], h = R.newHero(cls, i % 2 ? 'her' : 'him', 'N' + i); h.id = 'id' + (100000 + i); h.savedAt = 1.7e12 + i; const r = (m) => Math.floor(Math.random() * m); for (let k = r(9); k--;) R.gainXP(h, R.xpNeeded(h.level)); h.step = r(13); h.gold = r(900); h.atCamp = !!r(2); h.pace = Object.keys(D.paces)[r(3)]; for (let k = r(6); k--;) h.trained[['might', 'mind', 'grace', 'vigor'][r(4)]]++; for (let k = r(6); k--;) { const id = Object.keys(D.items)[r(17)]; if (!h.owned.includes(id)) h.owned.push(id); R.equip(h, id); } for (const q in h.potions) h.potions[q] = r(5); for (let k = r(5); k--;) R.noteMiss(h, ['tri', 'sq', 'gcf1', 'cub'][r(4)]); h.seen = { story: true, fight: !!r(2) || undefined }; if (!h.seen.fight) delete h.seen.fight; h.tally.right = r(99); h.tally.seconds = Math.random() * 999; h.extra[r(4)] = { used: Math.random(), best: r(9) }; if (r(2)) h.worn = { troll: 1 + r(3) }; h.fury = r(7); h.hp = 1 + r(R.stats(h).hp); const back = R.revive(JSON.parse(J(h))), sort = (o) => J(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)); if (sort(back) === sort(h)) same++; else if (failed < 3) ok(false, 'changed: ' + sort(h).slice(0, 700) + '\n   ' + sort(back).slice(0, 700)); } ok(same === 4000, 'unchanged ' + same + ' of 4000');
const x = '<img src=x onerror=alert(1)>', e = R.revive({ cls: 'thief', level: 2, step: 1, name: x, gold: x, xp: x, hp: x, look: x, pace: x, gear: { weapon: x, armor: 'sword' }, owned: [x, '__proto__', 'constructor'], potions: { draught: x }, tally: { right: x }, seen: { [x]: true }, extra: [{ used: x, best: x }], worn: { [x]: 1 }, id: x, savedAt: x, trained: { might: x }, missed: { tri: x } }); ok(!J(Object.assign({}, e, { name: '' })).includes('<') && e.name.length === 14 && e.gear.weapon === 'club' && e.gear.armor === null, 'nothing foreign gets in ' + J(e).slice(0, 300)); for (const d of [null, 3, 'x', [], {}, { cls: 'constructor', level: 1, step: 0 }, { cls: 'thief', level: '1', step: 0 }, { cls: 'thief', level: 1, step: 1.5 }]) ok(R.revive(d) === null, 'not a journey ' + J(d));
}

if (part('players')) console.log('\nPretend players, 400 journeys each. Per fight: falls before winning / minutes / answers / health left / biggest hit / times the help was used');
if (part('players')) for (const [name, skill] of Object.entries(players)) {
  if (process.argv[3] && !name.startsWith(process.argv[3])) continue;
  console.log(name);
  for (const cls of Object.keys(D.classes)) {
    const runs = []; let stuck = 0;
    for (let i = 0; i < 400; i++) { const j = journey(cls, skill); if (j) runs.push(j); else stuck++; }
    const mean = (f) => runs.reduce((a, r) => a + f(r), 0) / runs.length;
    const row = ['boar', 'troll', 'stag', 'hydra'].map((e) => `${e} ${mean((r) => r.falls[e] || 0).toFixed(2)}/${(mean((r) => r.times[e]) / 60).toFixed(1)}m/${mean((r) => r.turns[e]).toFixed(0)}a/${Math.round(mean((r) => r.left[e]) * 100)}%/${Math.round(mean((r) => r.best[e]) * 100)}%/${mean((r) => r.rages[e]).toFixed(1)}`);
    console.log(`  ${cls.padEnd(9)} ${row.join('  ')}  level ${mean((r) => r.level).toFixed(1)}${stuck ? '  STUCK ' + stuck : ''}`);
    ok(stuck === 0, `${cls} ${name} got stuck ${stuck} times`);
    const far = [0, 1, 2, 3].map((s) => { // how long an endless run lasts for someone who just got there
      let sum = 0;
      for (let i = 0; i < 100; i++) {
        const hero = R.newHero(cls); hero.step = s * 3; for (let l = 0; l < s * 2; l++) { R.gainXP(hero, R.xpNeeded(hero.level)); R.train(hero, 'might'); } hero.gold = s * 90; shopping(hero); R.rest(hero);
        let n = 0; while (n < 60 && fight(hero, null, skill, R.endlessFoe(s, n, hero)).won) { n++; hero.hp = Math.min(R.stats(hero).hp, hero.hp + R.stats(hero).hp * D.endless.heal); }
        sum += n;
      }
      return (sum / 100).toFixed(1);
    });
    console.log('            endless runs: ' + far.join(' / '));
  }
}
console.log(`\n${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
