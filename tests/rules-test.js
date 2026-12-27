/* Run with:  node tests\rules-test.js      One part only: node tests\rules-test.js rules | fights | saving
   Checks the rules around the fights: gear and its wear, beds, walking back, selling, travelers, what is known, the log and the saves, and lets
   random moves fight to find faults. It says nothing about how hard the game is. */
'use strict';
const A = '../js/', M = require('../js/math.js'), D = require(A + 'data.js'), I = require(A + 'items.js'), S = require(A + 'shop.js'), R = require(A + 'rules.js'), F = require(A + 'fight.js'), O = require(A + 'online.js'), Q = require('../js/dodge.js');
const only = process.argv[2], part = (n) => !only || only === n, rng = M.rngFrom(20261227), K = D.rules, J = JSON.stringify, STATS = Object.keys(D.stats), CLS = Object.keys(D.classes);
let checks = 0, failed = 0;
const ok = (cond, what) => { checks++; if (!cond) { failed++; if (failed <= 25) console.log('  FAILED: ' + what); } };
const near = (a, b, what) => ok(Math.abs(a - b) < 1e-9, `${what}: ${a} instead of ${b}`), r = (n) => Math.floor(rng() * n), byName = (n) => I.byName[n].id;
const wearing = (cls, ...names) => { const h = R.newHero(cls); for (const n of names) { R.own(h, byName(n), { rng }); R.equip(h, byName(n)); ok(Object.values(h.wear).includes(byName(n)), cls + ' wears ' + n); } h.gold = 5000; R.sleep(h); return h; };
const always = (v) => () => v;
// A journey as it could be: any class, level, place, gear, and everything half used up
function anyHero(i = r(1000)) {
  const h = R.newHero(CLS[i % 5], i % 2 ? 'her' : 'him', 'N' + i); h.id = 'id' + (100000 + i); h.savedAt = 1.7e12 + i; h.level = 1 + r(9); h.free = h.level - 1; while (h.free > (i % 3 ? 0 : 1)) R.givePoint(h, R.pick(STATS, rng));
  h.way = r(33); h.pace = R.pick(Object.keys(D.paces), rng); h.gold = r(900) - 60; h.camp = r(R.sectionOf(h.way) + 1); h.atCamp = !!r(2);
  for (const s of R.SLOTS) if (rng() < 0.8) { const it = R.pick(I.items.filter((x) => x.slot === s), rng); R.own(h, it.id, { share: 0.2 + 0.8 * rng(), rng }); if (!R.cantWear(h, it.id)) R.equip(h, it.id); }
  for (let k = r(12); k--;) R.own(h, R.pick(I.items, rng).id, { rng }); R.settle(h); h.hp = R.stats(h).hp; return h;
}

if (part('rules')) {
  /* ---- things ---- */
  ok(I.items.length === 346 && new Set(I.items.map((x) => x.id)).size === 346 && new Set(I.items.map((x) => x.name)).size === 346, '346 things, each with its own name');
  const code = ['rules', 'fight', 'game'].map((f) => require('fs').readFileSync(__dirname + '/' + A + f + '.js', 'utf8')).join('\n');
  for (const it of I.items) {
    const [lo, hi] = R.lifeOf(it); ok(it.words.length > 0 && it.price > 0 && lo > 0 && hi >= lo && !/undefined|NaN/.test(it.words.join()), it.name + ' has all it needs');
    for (const k of Object.keys(it.code || {})) ok(new RegExp('(does|own|d)\\.' + k + '\\b').test(code), it.name + ': its effect "' + k + '" has rules');
    const h = R.newHero('thief'); R.own(h, it.id, { rng }); const t = R.lifeLeft(h, it.id); ok(t.now === t.most && t.most >= lo && t.most <= hi, it.name + ' lasts as long as it should: ' + J(t));
    const had = R.lifeLeft(h, it.id).most; R.wearDown(h, { [it.id]: Math.ceil(had * 0.6) }); near(R.strength(h, it.id), 0.75, it.name + ' below half');
    const price = R.repairPrice(h, it.id); ok(price > 0 && price <= Math.ceil(it.price * 0.3), it.name + ' repair ' + price); ok(R.sellPrice(h, it.id) <= Math.max(1, Math.round(it.price * 0.3 * 0.41)), it.name + ' sells for less when it is worn');
  }
  /* ---- the numbers that were decided ---- */
  for (const [cls, n] of Object.entries({ barbarian: 19, magician: 21, tinkerer: 19, thief: 19, ranger: 24 })) ok(R.stats(R.newHero(cls)).attack === n, `${cls} starts with ${R.stats(R.newHero(cls)).attack}, not ${n}`);
  const bare = R.newHero('barbarian'); near(R.stats(bare).perfect, 0.5 + 0.08 * R.stats(bare).nimble, 'perfect window'); R.takeOff(bare, 'main'); ok(R.stats(bare).attack < 8, 'bare hands are weak');
  const hp = (p, big) => { const h = R.newHero('thief'); h.way = p * 8; const f = R.guardian(D.sections[p].big, h); return big ? f.max : 0; }; ok([350, 700, 1000, 1300].every((n, p) => hp(p, true) === n), 'health of the guardians ' + [0, 1, 2, 3].map((p) => hp(p, true)));
  const light = I.items.filter((x) => x.light); ok(light.length === 37 && light.every((x) => ['one', 'off', 'shield'].includes(x.type)), '37 light things: ' + light.length);
  const pick = (rar) => light.find((x) => x.rarity === rar && x.type === 'one'); [6, 4, 3, 2].forEach((n, rar) => { const it = pick(rar); if (!it) return; const h = R.newHero('ranger'); R.own(h, it.id, { rng }); R.equip(h, it.id); const B = F.begin(h, R.foe('toad', h)); ok(F.attack(B).parry.times === n, `${it.name} parries with × ${n}`); });
  /* ---- energy and tiredness ---- */
  const e = R.newHero('barbarian'); ok(R.stats(e).start === 3, 'rested: 3'); e.tired = 1; e.left = 5; ok(R.stats(e).start === 2, 'second fight: up to 2'); e.left = 1; ok(R.stats(e).start === 1, 'never more than was left'); e.left = 5; ok([2, 3, 4].every((n) => { e.tired = n; return R.stats(e).start === 1; }), 'third to fifth: up to 1'); e.tired = 5; ok(R.stats(e).start === 0, 'then none');
  /* ---- beds, debt, falling ---- */
  D.places.forEach((p, i) => { const h = R.newHero('thief'); h.way = i * 8; h.camp = i; h.atCamp = true; h.gold = 100; h.hp = 1; ok(R.sleep(h) === [12, 18, 24, 30][i] && h.gold === 100 - p.bed && h.hp === R.stats(h).hp, 'bed in camp ' + i);
    h.atCamp = false; h.way = i * 8 + 4; h.near = null; h.hp = 1; h.gold = 5; ok(R.sleep(h) === [18, 27, 36, 45][i] && h.gold === 5 - p.fire && h.hp === R.stats(h).hp, 'campfire ' + i + ', and gold may go below zero'); h.way++; ok(R.bedPrice(h) === 0 && R.sleep(h) === 0, 'no bed on the road'); });
  const f = R.newHero('ranger'); f.way = 21; f.gold = 0; f.hp = 0; f.atCamp = false; const c = R.carried(f); ok(c === 24 && f.gold === -24 && f.atCamp && f.camp === 2 && f.hp === R.stats(f).hp && !f.back.length, 'a fall: rested, in debt, and nothing comes back');
  /* ---- creatures that come back ---- */
  let came = 0, rolls = 0; for (let n = 0; n < 4000; n++) { const h = R.newHero('thief'); h.way = 7; h.atCamp = false; came += R.walkTo(h, 0, rng); rolls++; ok(h.back.every((x) => D.steps[+x.split(' ')[0]].kind === 'beast'), 'only creatures come back'); }
  ok(came / rolls > 0.35 && came / rolls < 0.65, 'on average about half a creature from 4: ' + (came / rolls).toFixed(2));
  const w = R.newHero('thief'); w.way = 20; w.atCamp = false; const all = R.walkTo(w, 0, always(0)); ok(all > 3 && R.ahead(w).length === all && R.returned(w).every((b) => !D.enemies[b.id].guardian), 'walking back far: ' + all); ok(R.camps(w).join() === '0', 'the first one blocks the way to later camps');
  for (let n = 0; n < all; n++) { const b = R.setOut(w); ok(b && !w.atCamp, 'one stands in the way'); R.beatenAgain(w, b.at); ok(J(R.revive(JSON.parse(J(w))).back) === J(w.back), 'kept in the save'); } ok(!R.setOut(w) && R.spot(w) === 20 && R.camps(w).join() === '0,1,2', 'and then the road is free again');
  /* ---- the smith ---- */
  const s = wearing('barbarian', 'Iron Sword'), sword = byName('Iron Sword'); s.gold = 0; ok(R.repairPrice(s, sword) === 0 && !R.repair(s, sword), 'nothing to repair'); R.wearDown(s, { [sword]: 5 }); s.atCamp = true; ok(R.repair(s, sword) > 0 && s.gold < 0 && R.part(s, sword) === 1, 'repairs go on the tab');
  const got = R.wearDown(s, { [sword]: 999 }); ok(got.broke[0] === sword && R.broken(s, sword) && R.cantWear(s, sword) && s.wear.main !== sword, 'broken: off, and not to be worn'); s.gold = 500; s.camp = 0;
  const twice = R.repairPrice(s, sword); ok(twice > 0 && R.repair(s, sword) && !R.owned(s).includes(sword) && !R.claim(s, 0), 'the smith has it, and it isn\'t ready'); R.fixed(s); s.camp = 1; ok(!R.claim(s, 0), 'only in that camp'); s.camp = 0; ok(R.claim(s, 0) === sword && R.part(s, sword) === 1 && !s.fix.length, 'claimed, as good as new');
  R.takeOff(s, 'main'); const g0 = s.gold, p0 = R.sellPrice(s, sword); ok(R.sell(s, sword) === p0 && s.gold === g0 + p0 && !R.owned(s).includes(sword), 'sold'); ok(p0 === Math.round(I.byId[sword].price * 0.3), 'for 30% when it is new');
  /* ---- shops and travelers ---- */
  for (let n = 0; n < 1500; n++) {
    const h = anyHero(n), p = R.sectionOf(h.way); h.shelf = null; const list = R.shop(h, rng); ok(list.length > 0 && list.length <= 12 && list.every((id) => I.byId[id].rarity < 3 && !R.owned(h).includes(id)), 'a camp sells nothing legendary: ' + list.map((id) => I.byId[id].rarity)); ok(list.every((id) => !(h.pace === 'leisure' && I.byId[id].timed)), 'nothing for the clock without a timer');
    h.guest = null; const guest = R.guest(h, p, rng), it = R.offers(h); h.guest = guest || h.guest; const o = R.offers(h); ok(o.length >= 3 && o.length <= 4 && o.every((x) => I.byId[x.id].rarity >= (p ? 2 : 1) && x.cost > 0 && x.share > 0.25 && x.share <= 1), 'what a traveler has: ' + J(o)); ok(!(p < 2 && h.guest.who === 'trader'), 'no trader before Glass Glade');
    h.gold = 99999; const bought = R.buyFrom(h, 0, rng); ok(bought && R.owned(h).includes(bought) && R.offers(h).length === o.length - 1 && Math.abs(R.part(h, bought) - o[0].share) < 0.08, 'bought, and as worn as they said');
    const back = R.revive(JSON.parse(J(R.settle(h)))); ok(J(back.guest) === J(h.guest), 'they are still there after a break');
    if (n < 400) for (const x of R.loot(h, R.guardian(D.sections[p].big, h), rng)) ok(x.item ? I.byId[x.item] && x.share >= 0.8 && x.share <= 1 : D.potions[x.potion], 'what a guardian leaves');
  }
  let met = 0; const walker = R.newHero('thief'); walker.way = 12; for (let n = 0; n < 20000; n++) if (R.lookAround(walker, rng)) met++; ok(met / 20000 > 0.05 && met / 20000 < 0.2, 'somebody on about one step in ten: ' + met / 20000);
  /* ---- what is known ---- */
  const k = R.newHero('magician'), toad = Object.keys(D.enemies).find((id) => D.enemies[id].place === 0 && !D.enemies[id].guardian); ok(!R.full(k, toad) && R.unknown(k, 0).length === 7, 'nothing is known at the start'); R.learn(k, toad, R.KNOW.met); ok(!R.full(k, toad), 'meeting it is not enough'); R.complete(k, toad); ok(R.full(k, toad) && R.unknown(k, 0).length === 6, 'a page can be completed');
  /* ---- pages: every file they ask for is there and in the right order ---- */
  ok(!require('../tools/stamp.js').old().length, 'the versions in the pages are up to date: node tools/stamp.js');
}

/* ---------- fights with random moves ---------- */
if (part('fights')) {
  const ended = {}, hows = {}; let turns = 0, joined = 0, broke = 0;
  for (let n = 0; n < 9000 && failed < 6; n++) {
    const h = anyHero(n), p = Math.min(3, R.sectionOf(h.way)), roll = rng(), m = R.meet(p, h, rng), kind = roll < 0.4 && roll >= 0.3 ? 'hunt' : roll < 0.5 && roll >= 0.4 ? 'endless' : '', used = rng() < 0.3; h.tired = r(7); h.left = r(16) / 2; h.gold = Math.max(0, h.gold);
    const foe = roll < 0.3 ? R.guardian(D.sections[p].big, h) : kind === 'hunt' ? R.foe('wisp', h) : kind ? R.endlessFoe(p, r(30), h, null, rng) : R.foe(m.id, h, m.fx), B = F.begin(h, foe, { rng, kind, used }), idler = rng() < 0.15, hp0 = h.hp;
    const at = (w) => `${h.cls} against ${B.foe.name}, turn ${B.turn}, ${w}`, half = (x) => Number.isInteger(x * 2);
    const see = (list, w) => { for (const x of list) ok(Number.isInteger(x.me) && Number.isInteger(x.it) && x.me >= 0 && x.it >= 0 && !/undefined|NaN/.test(x.text + (x.words || '')), at(w + ' ' + J(x)));
      ok(Number.isInteger(h.hp) && h.hp >= 0 && h.hp <= F.st(B).hp && half(h.fury) && h.fury >= 0 && h.fury <= 8 && Number.isInteger(B.foe.hp) && B.foe.hp >= 0 && B.foe.hp <= B.foe.max && Number.isInteger(h.gold) && h.gold >= 0 && half(B.streak) && B.streak >= 0, at(`${w}: numbers hp ${h.hp}, energy ${h.fury}, its hp ${B.foe.hp}, gold ${h.gold}, streak ${B.streak}`)); };
    F.enter(B); see([], 'start'); ok(half(B.energy) && B.energy === (B.frozen ? B.energy : h.left), at('starts with what is left'));
    for (let g = 0; g < 500; g++) {
      if (B.over && B.over !== 'burst') { if ((B.over === 'won' || B.over === 'fled') && B.queue.length) { ok(F.next(B), at('the next one')); continue; } break; }
      turns++; let tried = false; const lazy = idler && B.round < 14;
      if (!B.choice) { const can = R.attacksKnown(h).filter((id) => !F.cant(B, id)), ids = can.length && rng() < 0.6 ? [R.pick(can, rng)] : []; ok(F.each(B, ids) > 0, at('a hit does something')); for (const j of [0, 1, 2]) ok(F.intent(B, j).kind, at('its plan')); F.choose(B, ids); see([], 'paid'); }
      const two = F.double(B);
      for (const j of two ? [0, 1] : [0]) {
        if (B.over) break;
        const q = j ? F.second(B) : F.problem(B), sum = q.stages.length + q.roots.reduce((a, x) => a + (x.double ? 2 : 1), 0), sec = F.seconds(B, q, !!j); ok(sec >= 30, at('time to solve')); let clean = true;
        if (!lazy && rng() < 0.3) { clean = false; tried = true; see(F.slip(B, { move: rng() < 0.5 }), 'mistake'); }
        if (B.over) break;
        if (!lazy && rng() < 0.8) { tried = true; see(F.strike(B, { n: sum, all: sum, roots: q.roots.length, clean, swift: clean && F.canSwift(B) && rng() < 0.3, left: rng() * sec, two: !!j }), 'hit'); } else see(F.strike(B, { missed: true, all: sum, two: !!j }), 'miss');
      }
      if (two) B.choice = null;
      if (!B.over) see(F.beside(B), 'beside');
      if (!B.over) see(F.idle(B, tried), 'waiting');
      if (!B.over) { const a = F.attack(B); if (a.kind !== 'none') { a.blows.forEach((b, i) => { if (!b.misses && h.hp > 0 && !B.over) { ok(b.damage >= 1 && b.right <= b.damage, at('a blow')); const x = rng(), how = x < 0.3 ? 'perfect' : x < 0.55 ? 'right' : x < 0.75 ? 'wrong' : x < 0.85 || !a.parry ? 'late' : R.pick(['parry', 'sharp', 'missed'], rng), was = h.hp, itWas = B.foe.hp; see(F.take(B, a, i, how), how); if (how === 'perfect' && a.plain) ok(h.hp === was, at('perfect costs nothing')); if (how === 'parry' || how === 'sharp') ok(h.hp === was && (B.foe.hp < itWas || B.over), at('a parry hits back')); } }); see(F.done(B, a), 'after its attack'); } }
      if (B.over === 'burst') { const a = F.burst(B); see(F.take(B, a, 0, rng() < 0.7 ? 'right' : 'wrong'), 'burst'); F.survived(B); }
      if (!B.over) see(F.end(B), 'end of the turn');
      F.keep(B); if (n % 40 === 0 && h.hp > 0) { const back = R.revive(JSON.parse(J(R.settle(h)))); ok(back && back.hp === h.hp && J(back.pend) === J(h.pend) && J(Object.entries(back.known).sort()) === J(Object.entries(h.known).sort()), at('a break in the middle: ' + (back && J([back.hp, h.hp, back.pend, h.pend, back.known, h.known])))); }
    }
    ok(B.over, at('ends')); const gold = F.purse(B); ok(Object.values(gold).every(Number.isInteger) && (!B.frozen || Object.values(gold).every((x) => x === 0)), at('gold ' + J(gold))); joined += B.joined;
    const logs = h.log.length, end = F.close(B, B.over); ok(h.hp >= (B.over === 'lost' ? 0 : 1) && h.hp <= R.stats(h).hp && (!B.frozen || h.hp === hp0), at(`after it: ${h.hp} of ${R.stats(h).hp}`)); ok(F.close(B, B.over) === end && h.log.length <= Math.max(logs, Math.min(40, logs + 1)), at('only once')); broke += end.broke.length;
    ok(end.broke.every((id) => R.broken(h, id) && !Object.values(h.wear).includes(id)) && (!B.frozen || !end.broke.length), at('what broke is off')); const x = R.readLog(h).pop(); ok(x.rounds === B.round && D.enemies[x.foe] && x.before === (B.frozen ? hp0 : hp0) && ['won', 'fled', 'lost'].includes(x.end), at('the log ' + J(x)));
    ended[B.over + (B.frozen ? ', nothing at stake' : '')] = (ended[B.over + (B.frozen ? ', nothing at stake' : '')] || 0) + 1;
  }
  console.log(`9000 fights with random moves, ${turns} turns, ${joined} helpers, ${broke} things broken. Ended: ${J(ended)}`);
  /* ---- single rules ---- */
  const open = (h, id = 'toad', o) => F.enter(F.begin(h, R.foe(Object.keys(D.enemies).includes(id) ? id : R.beasts(0)[0], h), o));
  const h = wearing('barbarian', 'Iron Sword'), B = open(h), a = F.attack(B), full = h.hp; F.take(B, a, 0, 'perfect'); ok(h.hp === full, 'perfect: nothing'); const b = a.blows[1] || a.blows[0]; F.take(B, a, a.blows.indexOf(b), 'right'); ok(full - h.hp === b.right && b.right === Math.round(b.damage / 2), 'right: half, ' + b.right + ' of ' + b.damage);
  const v = wearing('barbarian'), V = open(v), va = F.attack(V); va.blows.forEach((_, i) => F.take(V, va, i, 'wrong')); F.done(V, va); const cost = F.cost(V, R.attacksKnown(v)[0]); F.end(V); ok(V.stagger && F.cost(V, R.attacksKnown(v)[0]) === cost + 1 && !F.canSwift(V), 'staggered: skills cost 1 more, no Swift'); F.end(V); ok(!V.stagger, 'for one turn');
  const z = wearing('ranger'), Z = open(z); const says = []; for (let t = 0; t < 6; t++) { says.push(F.idle(Z, false).map((x) => x.text).join()); Z.round++; Z.turn++; } ok(says.map((x) => (x ? 1 : 0)).join('') === '000110', 'waiting: warned after two, helped after three, from round 3: ' + J(says)); ok(Z.queue.length === 1 && Z.queue[0].xp === 0 && Z.queue[0].gold === 0 && Z.queue[0].hp === Z.queue[0].max, 'the helper is fresh and worth nothing');
  const y = wearing('ranger'), Y = open(y); Y.round = 5; for (let t = 0; t < 6; t++) F.idle(Y, true); ok(!Y.queue.length, 'whoever tries is never punished');
  const w = wearing('thief'), W = open(w); w.hp -= 21; W.foe.hp = 0; W.over = 'won'; const e = F.close(W, 'won'); ok(e.back === 7, 'a third comes back: ' + e.back);
  const u = wearing('thief'), U = F.enter(F.begin(u, R.foe('wisp', u), { kind: 'hunt', used: true })), ua = F.attack(U), uh = u.hp; ua.blows.forEach((_, i) => F.take(U, ua, i, 'wrong')); ok(U.frozen && u.hp === uh && !Object.keys(U.wear).length && u.tired === 0, 'Tireless trainer: nothing lost, nothing worn, not tired');
  const calm = R.newHero('thief'); calm.pace = 'leisure'; const C = open(calm), ca = F.attack(C); ok(ca.blows.length > 0, 'it attacks ' + J(ca)); if (ca.blows.length) F.take(C, ca, 0, 'right'); ok(calm.hp === R.stats(calm).hp && ca.seconds === 0 && ca.perfect === 0 && ca.top === 1, 'without a timer every right answer is a perfect one');
}

/* ---------- saves ---------- */
if (part('saving')) {
  const sort = (o) => J(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
  // what the online sheet takes (online/Code.js)
  const fits = (o, deep = 0) => o === null || typeof o === 'boolean' || (typeof o === 'number' && Number.isFinite(o)) || (typeof o === 'string' && o.length <= 40) || (typeof o === 'object' && deep <= 3 && (Array.isArray(o) ? o.length <= 40 && o.every((x) => fits(x, deep + 1)) : Object.keys(o).length <= 60 && Object.entries(o).every(([k, x]) => /^\w{1,24}$/.test(k) && fits(x, deep + 1))));
  let same = 0, longest = 0, sent = 0;
  for (let i = 0; i < 2500; i++) {
    const h = anyHero(i); if (i % 50 === 0) for (const it of I.items) R.own(h, it.id, { share: 0.3 + 0.7 * rng(), rng });
    for (const q in h.potions) h.potions[q] = r(5); h.seen = { story: true, dodge: true }; h.tally.seconds = rng() * 999; h.extra[r(4)] = { used: rng(), best: r(9) }; if (r(2)) R.shop(h, rng);
    if (!h.atCamp && r(2)) R.walkTo(h, r(R.sectionOf(R.spot(h)) + 1), rng); if (D.steps[h.way] && D.steps[h.way].kind === 'beast') R.waiting(h, rng); if (r(3) === 0) h.guest = R.guest(h, R.sectionOf(h.way), rng) || h.guest;
    for (const id of R.owned(h).slice(0, 6)) if (r(3) === 0 && h.atCamp) { R.wearDown(h, { [id]: 9999 }); if (R.fixes(h).length < 5) R.repair(h, id); }
    for (const id of Object.keys(D.enemies)) if (r(2)) R.learn(h, id, 1 + r(63)); for (const k of Object.keys(D.effects)) if (r(2)) R.grasp(h, k, 1 + r(3));
    for (let k = i % 45; k--;) R.note(h, { way: r(32), kind: R.pick(['', 'hunt', 'endless', 'back', 'free'], rng), foe: R.pick(Object.keys(D.enemies), rng), fx: r(2) ? [R.pick(Object.keys(D.effects), rng)] : [], rounds: 1 + r(20), before: r(200), after: r(200), most: 200, perfect: r(20), right: r(20), wrong: r(9), late: r(9), parry: r(9), sharp: r(9), missed: r(9), solved: r(20), swift: r(9), slips: r(9), energy: r(6) / 2, joined: r(3), back: r(40), gold: r(900), end: R.pick(['won', 'fled', 'lost', 'left'], rng) });
    h.hp = 1 + r(R.stats(h).hp); h.fury = r(7); R.settle(h);
    const back = R.revive(JSON.parse(J(h))); longest = Math.max(longest, J(h).length); if (sort(back) === sort(h)) same++; else if (failed < 3) { const x = JSON.parse(sort(h)), y = JSON.parse(sort(back)); ok(false, 'changed: ' + Object.keys(x).filter((k) => J(x[k]) !== J(y[k])).map((k) => `${k}: ${J(x[k])} -> ${J(y[k])}`).join('\n    ')); }
    const m = R.forSheet(h); sent = Math.max(sent, J(m).length); ok(m.name === h.name && fits(m) && J(m).length <= 6000 && m.step >= 0 && m.step <= 12 && m.level >= 1 && /^[a-z]{3,12}$/.test(m.cls), 'the online sheet takes it: ' + J(m).length + ' ' + fits(m));
  }
  ok(same === 2500, 'unchanged ' + same + ' of 2500'); console.log(`Longest journey: ${longest} letters here, ${sent} letters online, room for 6000`);
  const x = '<img src=x onerror=alert(1)>', e = R.revive({ v: 3, cls: 'thief', level: 2, step: 1, way: 5, name: x, gold: x, hp: x, look: x, pace: x, bag: [x, '__proto__', 'zz'], life: [x], fix: [x, 'zzzz99'], back: [x, '3 toad ' + x], guest: { who: x, things: [x], page: x, line: x }, book: { [x]: 1, toad: x }, known: { [x]: 9 }, log: [x], pend: [x], near: x, camp: x, tired: x, left: x, deep: x, wear: { main: x }, potions: { draught: x }, seen: { [x]: true }, extra: [{ used: x, best: x }], tally: { right: x } });
  ok(!e || !J(Object.assign({}, e, { name: '' })).includes('<img'), 'nothing foreign gets in: ' + J(e).slice(0, 300)); ok(e && Number.isFinite(e.gold) && Number.isFinite(e.hp) && e.camp >= 0 && e.wear.main !== x, 'and the numbers are numbers');
}
console.log(`\n${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
