/* Run with:  node tests\test.js
   One part only: node tests\test.js math | rage | plain | help | rules | dodge | fights | saving
   Checks the math on thousands of made problems, then the gear, the shop and the saves, and lets random moves fight to find faults.
   It says nothing about how hard the game is. */
'use strict';
const JS = '../js/';
const M = require(JS + 'math.js');
const D = require(JS + 'data.js');
const R = require(JS + 'rules.js');
const G = require('../js/rage.js');
const P = require('../js/plain.js');
const H = require('../js/help.js');
const O = require('../js/online.js');
const I = require('../js/items.js');
const S = require('../js/shop.js');
const F = require('../js/fight.js');
const Q = require('../js/dodge.js');

const only = process.argv[2], part = (name) => !only || only === name;
// The parts math, rage, plain and help can be split by kind of problem: node tests\test.js help 1/3, help 2/3 and help 3/3 together check everything
const share = /^(\d+)\/(\d+)$/.exec(process.argv[3] || ''), types = share ? M.types.filter((_, i) => i % share[2] === share[1] - 1) : M.types;
if (share && !(share[1] >= 1 && +share[1] <= +share[2])) throw new Error('there is no share ' + share[0]);
let checks = 0, failed = 0;
const ok = (cond, what) => { checks++; if (!cond) { failed++; if (failed <= 25) console.log('  FAILED: ' + what); } };
const plain = (html) => html.replace(/<sup>(\d)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '');
const rng = M.rngFrom(20261224);

/* ---------- 1. made problems ---------- */
if (part('math')) for (const type of types) {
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
  for (const type of types) for (let n = 0; n < 3000; n++) {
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
if (part('rage')) for (const type of types) {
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
  for (const type of types) for (let n = 0; n < 2500; n++) {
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

/* ---------- 4. classes, gear, creatures and the road: everything points at things that exist ---------- */
const STATS = Object.keys(D.stats), byName = (n) => I.byName[n].id;
const wearing = (cls, ...names) => { const h = R.newHero(cls); for (const n of names) { R.own(h, byName(n)); ok(R.equip(h, byName(n)) !== false && Object.values(h.wear).includes(byName(n)), cls + ' wears ' + n); } R.rest(h); return h; };
if (part('rules')) {
  for (const [cls, c] of Object.entries(D.classes)) {
    const hero = R.newHero(cls), mine = Object.values(D.attacks).filter((a) => a.cls === cls), v = R.stats(hero);
    ok(mine.map((a) => a.level).sort().join() === '1,2,3,4,5', cls + ' learns one skill per level');
    ok(R.attacksKnown(hero).length === 1 && hero.wear.main && I.byId[hero.wear.main].rarity === 0, cls + ' starts with one skill and a plain weapon');
    ok(c.line && c.origin.includes('{child}') && c.origin.length < 340 && c.help.how && c.help.cost <= D.rules.furyMax && c.colors.length === 3 && c.trait.name && c.trait.line && c.power.name && c.power.more, cls + ' has its texts');
    ok(STATS.every((k) => c.points[k] >= 0) && [v.attack, v.hp, v.time, v.lucky, v.gold, v.dodge, v.shield].every(Number.isFinite), cls + ' stats');
    hero.level = 5; hero.free = 4; for (const k of STATS) { const b = R.stats(hero)[k]; if (hero.free) { R.givePoint(hero, k); ok(R.stats(hero)[k] === b + 1, 'a point in ' + k); } }
    ok(hero.free === 0 && (R.givePoint(hero, 'luck'), hero.free === 0), 'no more points than levels');
  }
  for (const [id, a] of Object.entries(D.attacks)) ok(a.cost <= D.rules.furyMax && a.name && a.line && !/undefined/.test(a.line) && D.classes[a.cls], id + ' can be paid for and says what it does');
  // gear
  ok(I.items.length === 339 && new Set(I.items.map((i) => i.id)).size === 339 && new Set(I.items.map((i) => i.name)).size === 339 && new Set(I.items.map((i) => i.n)).size === 339, '339 things, each with its own name and number');
  const code = ['rules', 'fight', 'game'].map((f) => require('fs').readFileSync(__dirname + '/../js/' + f + '.js', 'utf8')).join('\n');
  for (const it of I.items) {
    const h = R.newHero(I.casters && it.kind === 'arcane' ? 'magician' : 'thief'), before = JSON.stringify(R.stats(h)), first = h.wear.main; if (it.type === 'off' || it.type === 'shield' || it.type === 'comp') { if (!R.cantWear(h, it.id)) R.equip(h, it.id); } else R.equip(h, it.id);
    ok(it.words.length > 0 && it.price > 0 && it.rarity >= 0 && it.rarity <= 4 && it.place >= 0 && it.place <= 3 && R.SLOTS.includes(it.slot) && it.type && !/undefined|NaN/.test(it.words.join()), it.name + ' has all it needs');
    if (h.wear[it.slot] === it.id && it.id !== first) ok(JSON.stringify(R.stats(h)) !== before, it.name + ' changes something');
    for (const k of Object.keys(it.code || {})) ok(new RegExp('(does|own|d)\\.' + k + '\\b').test(code), it.name + ': its effect "' + k + '" has rules');
    ok(!it.effect || Object.keys(it.code || {}).length, it.name + ' promises something without rules');
  }
  const two = wearing('barbarian', 'Iron Sword', 'Wooden Shield'); R.own(two, byName('Siege Hammer')); R.equip(two, byName('Siege Hammer')); ok(two.wear.off === null && R.cantWear(two, byName('Wooden Shield')), 'a heavy weapon needs both hands');
  const packed = R.pack(I.items.map((i) => i.id)); ok(R.unpack(packed).length === 339 && packed.length <= 40 && packed.every((x) => x.length <= 40), 'all things at once fit into a saved bag');
  // the shop: better odds farther on, and the longer nothing rare came the better they get
  for (let p = 0; p < 4; p++) {
    let miss = S.fresh(); const seen = [0, 0, 0, 0, 0];
    for (let n = 0; n < 6000; n++) seen[I.rarities.indexOf(S.draw(miss, p, rng))]++;
    seen.total = seen.reduce((a, b) => a + b, 0); for (const r of ['uncommon', 'rare']) { const want = S.chance[p][r] * 6000; ok(Math.abs(seen[I.rarities.indexOf(r)] - want) < want * 0.25 + 12, `${r} in place ${p}: ${seen[I.rarities.indexOf(r)]} instead of ${want}`); }
    ok(seen.total === 6000 && seen[0] > seen[3], 'the shop draws in place ' + p + ': ' + seen.join('/'));
    console.log('Shop in ' + D.sections[p].name + ', of 6000: ' + I.rarities.map((r, i) => r + ' ' + seen[i]).join(', '));
  }
  for (let n = 0; n < 1500; n++) {
    const h = R.newHero(Object.keys(D.classes)[n % 5]); h.way = Math.floor(rng() * 33); const list = R.shop(h, rng);
    ok(list.length > 0 && list.length <= 12 && new Set(list).size === list.length && list.every((id) => I.byId[id] && !R.owned(h).includes(id)), 'a shop with different things you don\'t have');
    ok(list.join() === R.shop(h, rng).join(), 'it stays the same until something happens');
    if (n < 300) for (const f of R.loot(h, R.guardian(D.sections[R.sectionOf(h.way)].big, h), rng)) ok(f.item ? !!I.byId[f.item] : D.potions[f.potion] && f.count > 0, 'what a guardian leaves');
  }
  const calm = R.newHero('ranger'); calm.pace = 'leisure'; calm.way = 20; for (let n = 0; n < 400; n++) { calm.shelf = null; calm.miss = S.fresh(); ok(!R.shop(calm, rng).some((id) => I.byId[id].timed), 'a leisure run sells nothing for the clock'); } ok(!R.potionsFor(calm).includes('sand') && !R.timed(calm), 'and has no timer');
  // creatures and the road
  ok(D.steps.length === 32 && R.STEPS === 32 && [7, 15, 23, 31].every((i) => D.enemies[D.steps[i].enemy].guardian) && D.steps.filter((s) => s.kind === 'beast').length === 16, '32 steps: 16 creatures, 4 guardians, the rest road');
  for (const [i, s] of D.steps.entries()) if (s.kind === 'road') { ok(s.name && s.scene && M.types.includes(s.type) && s.time >= 30, 'road step ' + (i + 1)); const p = M.make(s.type, rng, s.easy); if (p.stages) ok(p.stages.every((st) => D.spells[st.spell].section <= R.sectionOf(i)), 'step ' + (i + 1) + ' asks only what is known there'); }
  for (let p = 0; p < 4; p++) ok(R.beasts(p).length === 6, 'six creatures in place ' + p);
  for (const [id, e] of Object.entries(D.enemies)) { ok(e.name && e.intro && (e.guardian || e.wisp || (e.place >= 0 && e.place <= 3)), id + ' has its texts'); }
  for (const [id, e] of Object.entries(D.effects)) ok(e.name && e.line && e.helps, id + ' says what it does and what helps');
  for (let n = 0; n < 6000; n++) { const h = R.newHero(Object.keys(D.classes)[n % 5]), p = n % 4; h.way = p * 8 + 3; const m = R.meet(p, h, rng), f = R.foe(m.id, h, m.fx); ok(D.enemies[m.id].place === p && f.fx.length <= (p < 2 ? 1 : 2) + 1 && new Set(f.fx).size === f.fx.length && f.hp === f.max && Number.isInteger(f.damage) && !/undefined/.test(f.name), 'a creature of the right place: ' + f.name); const t = R.nextType(h, f, rng); ok(M.make(t, rng).stages.every((st) => D.spells[st.spell].section <= p), f.name + ' asks only what is known there: ' + t); }
  // pace, and what hunts and endless mode pay: a fixed amount of XP, gold without end
  const hero = R.newHero('thief'); ok(R.timed(hero), 'standard pace'); const t60 = R.timeFor(hero, 60); hero.pace = 'relaxed'; ok(Math.abs(R.timeFor(hero, 60) - 2 * t60) <= 1, 'relaxed: twice the time');
  D.sections.forEach((s, i) => {
    const all = R.extraOf(i);
    for (let n = 0; n < 300; n++) {
      const h = R.newHero(Object.keys(D.classes)[n % 5]); let xp = 0, ends = 0, after = 0;
      for (let k = 0; k < 60; k++) { const p = R.payExtra(h, i, D.endless[['small', 'big', 'wisp'][Math.floor(rng() * 3)]]); if (ends) after += p.xp; if (p.last) { ends++; ok(R.extraLeft(h, i).none, s.name + ': nothing left at the end'); } xp += p.xp; }
      ok(xp === all.xp && ends === 1 && after === 0, `${s.name}: ${xp} XP of ${all.xp}, told ${ends} times`);
    }
    let was = null; for (let n = 0; n < 12; n++) { const e = R.endlessFoe(i, n, R.newHero('thief'), { id: R.beasts(i)[0], fx: [] }, rng); ok(e.big === (n % 4 === 3) || !!e.big === (n % 4 === 3), s.name + ' every fourth is the big one'); if (!e.big) { if (was) ok(e.max > was.max && e.damage >= was.damage, s.name + ' gets tougher'); was = e; } }
  });
}

/* ---------- 4a. pages: every file they ask for is there, and the arena server on your own Wi-Fi hands it out ---------- */
if (part('rules')) {
  const fs = require('fs'), root = __dirname + '/../', served = fs.readFileSync(root + 'tools/arena-server.js', 'utf8').match(/for \(const f of \[([^\]]+)\]/)[1].match(/[\w-]+/g);
  for (const page of ['index.html', 'arena.html', 'phone.html']) {
    const list = [...fs.readFileSync(root + page, 'utf8').matchAll(/<script src="js\/([\w-]+)\.js/g)].map((m) => m[1]), at = (f) => list.indexOf(f);
    for (const f of list) { ok(fs.existsSync(root + 'js/' + f + '.js'), page + ' asks for ' + f); if (page !== 'index.html') ok(served.includes(f), 'the arena server hands out ' + f); }
    ok(at('math') >= 0 && at('data') < at('items') && at('items') < at('shop') && at('shop') < at('rules'), page + ' loads its files in the right order');
  }
}

/* ---------- 4b. the questions for dodging: one right answer, and harder ones farther on ---------- */
if (part('dodge')) {
  const calc = (t) => Function('return ' + t.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/'))(); let words = 0;
  for (let step = 1; step <= 7; step++) for (let n = 0; n < 6000; n++) {
    const q = Q.question(step, n % 5 ? n % 4 : null, n % 3, rng), at = `dodge ${step}: ${q.text} -> ${q.answer} of ${q.choices}`;
    ok(q.choices.includes(q.answer) && new Set(q.choices).size === q.choices.length && q.choices.length >= 2 && q.choices.length <= 4 && q.choices.every((c) => Number.isInteger(c) && c >= 0), at);
    if (q.words) { words++; continue; }
    const [l, r] = q.text.includes('?') ? q.text.replace('?', q.answer).split('=') : [q.text, String(q.answer)]; ok(calc(l) === calc(r), at + ' is right');
    if (q.text.includes('?')) ok(q.choices.filter((c) => { const [a, b] = q.text.replace('?', c).split('='); return calc(a) === calc(b); }).length === 1, at + ' has one right answer');
  }
  for (let p = 0; p < 4; p++) for (let n = 0; n < 15; n++) ok(R.dodgeStep(n, p) >= R.dodgeStep(n + 1, p) && (p === 3 || R.dodgeStep(n, p) <= R.dodgeStep(n, p + 1)), 'Nimbleness makes it easier, the road makes it harder');
  console.log('Dodge questions in words: ' + words);
}

/* ---------- 5. fights with random moves and random gear: they end, and every number stays where it belongs ---------- */
if (part('fights')) {
  const ended = {}; let turns = 0;
  for (let n = 0; n < 9000 && failed < 5; n++) {
    const cls = R.pick(Object.keys(D.classes), rng), h = R.newHero(cls); h.level = 1 + Math.floor(rng() * 9); h.free = h.level - 1; while (h.free) R.givePoint(h, R.pick(STATS, rng));
    h.way = Math.floor(rng() * 32); h.pace = R.pick(Object.keys(D.paces), rng);
    for (const s of R.SLOTS) if (rng() < 0.8) { const it = R.pick(I.items.filter((i) => i.slot === s), rng); if (!R.cantWear(h, it.id)) R.equip(h, it.id); }
    R.rest(h); const p = R.sectionOf(h.way), roll = rng(), m = R.meet(p, h, rng);
    const foe = roll < 0.3 ? R.guardian(D.sections[p].big, h) : roll < 0.4 ? R.foe('wisp', h) : roll < 0.5 ? R.endlessFoe(p, Math.floor(rng() * 30), h, null, rng) : R.foe(m.id, h, m.fx), B = F.begin(h, foe, { rng });
    const at = (w) => `${cls} against ${foe.name}, turn ${B.turn}, ${w}`;
    const see = (list, w) => { for (const e of list) ok(Number.isInteger(e.me) && Number.isInteger(e.it) && e.me >= 0 && e.it >= 0 && !/undefined|NaN/.test(e.text + (e.words || '')), at(w + ' ' + JSON.stringify(e)));
      ok(Number.isInteger(h.hp) && h.hp >= 0 && h.hp <= F.st(B).hp && Number.isInteger(h.fury) && h.fury >= 0 && h.fury <= 8 && Number.isInteger(foe.hp) && foe.hp >= 0 && foe.hp <= foe.max && Number.isInteger(h.gold) && h.gold >= 0 && !(B.heads < 0 || B.heads > 9), at(w + ': numbers')); };
    while (!B.over && B.turn < 400) {
      turns++;
      if (!B.choice) { const can = R.attacksKnown(h).filter((id) => !F.cant(B, id)), ids = can.length && rng() < 0.6 ? [R.pick(can, rng)] : []; ok(F.each(B, ids) > 0, at('a hit does something')); for (const k of [0, 1, 2]) ok(F.intent(B, k).kind, at('its plan')); F.choose(B, ids); }
      const two = F.double(B);
      for (const k of two ? [0, 1] : [0]) {
        if (B.over) break;
        const q = k ? F.second(B) : F.problem(B), all = q.stages.length + q.roots.reduce((a, r) => a + (r.double ? 2 : 1), 0), sec = F.seconds(B, q, !!k); ok(sec >= 30, at('time to solve'));
        let clean = true; if (rng() < 0.3) { clean = false; see(F.slip(B, { move: rng() < 0.5 }), 'mistake'); }
        if (B.over) break;
        if (rng() < 0.8) see(F.strike(B, { n: all, all, roots: q.roots.length, clean, swift: clean && rng() < 0.3, left: rng() * sec, two: !!k }), 'hit'); else if (two) see(F.strike(B, { missed: true, all, two: !!k }), 'miss');
      }
      if (two) B.choice = null;
      if (!B.over) see(F.beside(B), 'beside');
      if (!B.over) { const a = F.attack(B); if (a.kind !== 'none') { a.blows.forEach((b, i) => { if (!b.misses && h.hp > 0 && !B.over) { ok(b.damage >= 1, at('a blow')); see(F.take(B, a, i, rng() < 0.75), 'blow'); } }); see(F.done(B, a), 'after its attack'); } }
      if (B.over === 'burst') { const a = F.burst(B); see(F.take(B, a, 0, rng() < 0.7), 'burst'); F.survived(B); break; }
      if (!B.over) see(F.end(B), 'end of the turn');
    }
    ok(B.over, at('ends')); ended[B.over] = (ended[B.over] || 0) + 1; ok(Object.values(F.purse(B)).every(Number.isFinite), at('gold'));
  }
  console.log(`9000 fights with random moves, ${turns} turns. Ended: ${JSON.stringify(ended)}`);
  // some rules by hand
  const foe = (h, id, fx = []) => R.foe(id, h, fx), h = wearing('barbarian', 'Iron Sword'), B = F.begin(h, foe(h, 'toad')), was = h.hp; F.slip(B, { move: true }); ok(h.hp < was, 'a wrong math move costs health');
  const s1 = wearing('thief', 'Iron Sword', 'Iron Knife'), s2 = F.begin(s1, foe(s1, 'toad')); F.choose(s2, []); ok(F.double(s2) && !!R.stats(s1).off && R.stats(s1).off.attack < R.stats(s1).attack + 30, 'a second weapon brings a second hit');
  const s3 = F.begin(s1, foe(s1, 'toad')), id = R.attacksKnown(s1)[0]; s1.fury = 6; const cost = F.costOf(s3, [id]); F.choose(s3, [id]); ok(cost > 0 && s1.fury === 6 - cost && !F.double(s3), 'a skill is paid for, and is one hit');
  const m = R.newHero('magician'); m.way = 31; const hy = R.guardian('hydra', m); ok(hy.heads === 9, 'the Hydra starts with nine heads');
}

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
const sort = (o) => J(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)), r = (m) => Math.floor(Math.random() * m);
// what the online sheet takes (online/Code.js): step 0 to 12, short texts, small lists, not too deep, up to 6000 letters
const fits = (o, deep = 0) => (o === null || typeof o === 'boolean' || (typeof o === 'number' && Number.isFinite(o)) || (typeof o === 'string' && o.length <= 40) || (typeof o === 'object' && deep <= 3 && (Array.isArray(o) ? o.length <= 40 && o.every((v) => fits(v, deep + 1)) : Object.keys(o).length <= 60 && Object.entries(o).every(([k, v]) => /^\w{1,24}$/.test(k) && fits(v, deep + 1)))));
let same = 0, longest = 0; for (let i = 0; i < 3000; i++) {
  const cls = Object.keys(D.classes)[i % 5], h = R.newHero(cls, i % 2 ? 'her' : 'him', 'N' + i); h.id = 'id' + (100000 + i); h.savedAt = 1.7e12 + i; for (let k = r(9); k--;) R.gainXP(h, R.xpNeeded(h.level)); while (h.free > r(3)) R.givePoint(h, STATS[r(5)]);
  h.way = r(33); h.gold = r(900); h.atCamp = !!r(2); h.pace = Object.keys(D.paces)[r(3)]; for (let k = i % 50 ? r(40) : 339; k--;) { const it = I.items[i % 50 ? r(339) : k]; R.own(h, it.id); if (r(2) && !R.cantWear(h, it.id)) R.equip(h, it.id); }
  for (const q in h.potions) h.potions[q] = r(5); for (let k = r(5); k--;) R.noteMiss(h, ['tri', 'sq', 'gcf1', 'cub'][r(4)]); h.seen = { story: true }; if (r(2)) h.seen.turn = true; h.tally.right = r(99); h.tally.seconds = Math.random() * 999; h.extra[r(4)] = { used: Math.random(), best: r(9) }; if (r(2)) h.worn = { troll: 1 + r(3) };
  if (r(2)) R.shop(h); if (D.steps[h.way] && D.steps[h.way].kind === 'beast') R.waiting(h); h.fury = r(7); h.hp = 1 + r(R.stats(h).hp); R.settle(h);
  const back = R.revive(JSON.parse(J(h))); longest = Math.max(longest, J(h).length); if (sort(back) === sort(h)) same++; else if (failed < 3) ok(false, 'changed: ' + sort(h).slice(0, 900) + '\n   ' + sort(back).slice(0, 900));
  ok(h.step >= 0 && h.step <= 12 && h.level >= 1 && fits(h) && J(h).length <= 6000, 'the online sheet takes it: ' + J(h).length);
} ok(same === 3000, 'unchanged ' + same + ' of 3000'); console.log('Longest journey: ' + longest + ' letters, room for 6000');
// journeys from before the longer road
for (let i = 0; i < 2600; i++) {
  const step = i % 13, level = 1 + r(9), trained = { might: 0, mind: 0, grace: 0, vigor: 0 }; for (let k = 1; k < level; k++) trained[Object.keys(trained)[r(4)]]++;
  const ids = Object.keys(D.items), have = ['club'].concat(ids.filter((id) => id !== 'club' && r(3) === 0)), of = (slot) => { const l = have.filter((id) => D.items[id].slot === slot); return l.length ? l[r(l.length)] : null; };
  const old = { cls: Object.keys(D.classes)[i % 5], look: 'her', name: 'Old', level, xp: r(50), gold: r(500), step, atCamp: step % 3 === 0, pace: 'standard', trained, gear: { weapon: of('weapon'), armor: of('armor'), boots: of('boots'), charm: of('charm') }, owned: have, potions: { draught: 2, sand: 1, fire: 0, stone: 0, feather: 1 }, fury: 3, missed: { tri: 2 }, seen: { story: true }, won: step === 12, extra: [0, 1, 2, 3].map(() => ({ used: 0.5, best: 3 })), tally: { right: 9 }, hp: 30, id: 'oldone' + (1000 + i), savedAt: 1.7e12 };
  const n = R.revive(JSON.parse(J(old))), at = 'old journey ' + J(old).slice(0, 200); ok(R.isOld(old) && n && n.v === 2, at);
  ok(n.level === level && n.gold === old.gold && n.id === old.id && STATS.reduce((a, k) => a + n.points[k], 0) + n.free === level - 1 && n.extra[2].best === 3 && n.tally.right === 9, at + ' keeps level, gold and points');
  ok(R.sectionOf(n.way) === Math.min(3, Math.floor(step / 3)) && (n.way === 32) === (step === 12) && (step % 3 !== 0 || step === 12 || n.way % 8 === 0) && (step % 3 !== 2 || n.way % 8 === 7), at + ' goes on at the same place: ' + n.way);
  ok(['weapon', 'armor', 'boots', 'charm'].every((s, k) => !old.gear[s] || n.wear[['main', 'chest', 'feet', 'charm'][k]]) && fits(n), at + ' keeps what it wore'); ok(sort(R.revive(JSON.parse(J(n)))) === sort(n), at + ' and stays as it is');
}
const x = '<img src=x onerror=alert(1)>', e = R.revive({ cls: 'thief', level: 2, step: 1, name: x, gold: x, xp: x, hp: x, look: x, pace: x, gear: { weapon: x, armor: 'sword' }, owned: [x, '__proto__', 'constructor'], potions: { draught: x }, tally: { right: x }, seen: { [x]: true }, extra: [{ used: x, best: x }], worn: { [x]: 1 }, id: x, savedAt: x, trained: { might: x }, missed: { tri: x } }); ok(!J(Object.assign({}, e, { name: '' })).includes('<') && e.name.length === 14 && e.wear.main && I.byId[e.wear.main] && e.wear.chest === null, 'nothing foreign gets in ' + J(e).slice(0, 300)); for (const d of [null, 3, 'x', [], {}, { cls: 'constructor', level: 1, step: 0 }, { cls: 'thief', level: '1', step: 0 }, { cls: 'thief', level: 1, step: 1.5 }]) ok(R.revive(d) === null, 'not a journey ' + J(d));
}
console.log(`\n${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
