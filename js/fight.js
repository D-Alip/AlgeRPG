/* AlgeRPG: how a fight goes. Only the rules: no page code, no clocks, no pictures. The page asks what happens and shows it.

   One turn: choose (a skill or a normal attack), solve, strike, then whatever fights beside you, then the enemy attacks, then the end of the turn.
   begin() looks at the gear, enter() starts for real, close() is called once when it is over, however it ended.
   Everything that happens comes back as a list of events, in order:
     { on: 'me' or 'foe', what, text, cls, me, it, ... }   me and it: the health of both right after it. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./data.js'), require('./rules.js'), require('./math.js'));
  else root.TU_Fight = make(root.TU_Data, root.TU_Rules, root.TU_Math);
})(typeof self !== 'undefined' ? self : this, function (D, R, M) {
  'use strict';
  const K = D.rules, NORMAL = 3; // so many right answers are in a problem, more or less: what "a normal hit" means

  function begin(hero, foe, { kind = '', used = false, rng = Math.random } = {}) {
    const B = {
      hero, foe, kind, used, rng, turn: 1, streak: 0, row: 0, choice: null, over: '', took: { gold: 0 },
      counter: false, fire: false, stone: false, reflect: false, crack: false, dome: 0, pals: [], doom: null, burn: 0, spores: 0, noheal: 0,
      guard: fresh(), heads: foe.heads, headCap: foe.heads, growAt: 2, image: foe.image, imageAt: 0, poison: 0, burning: 0,
      normals: 0, inRow: 0, skills: 0, spells: 0, unlucky: 0, rights: 0, once: {}, swiftSkipAt: 0, lastSpell: null, extra: false, stolen: false,
      // frozen: Tireless trainer, where nothing is left to earn: no health comes or goes, and nothing wears out
      frozen: used && (kind === 'hunt' || kind === 'endless'), wear: {}, castInArmor: 0, hpAt: hero.hp, stagger: false, staggerNext: false, poisonBy: 0, burnBy: 0,
      round: 1, stall: 0, itAt: foe.hp, queue: [], joined: 0, count: { perfect: 0, right: 0, wrong: 0, late: 0, parry: 0, sharp: 0, missed: 0, solved: 0, swift: 0, slips: 0 },
    };
    B.carry = foe.carry + (st(B).does.carry || 0); // for Pickpocket
    hero.fury = st(B).start; B.energy = hero.fury;
    return B;
  }
  // Meeting it tells the words before its name, but not what it could do without one
  function meet(hero, foe) { R.learn(hero, foe.id, R.KNOW.met); for (const k of foe.fx) if (!(D.enemies[foe.id].fx || []).includes(k)) R.grasp(hero, k, 1); }
  function enter(B) {
    const hero = B.hero; B.hpAt = hero.hp; B.pure = Object.assign({}, B.foe);
    if (!B.frozen) { hero.tired++; hero.left = hero.fury; }
    meet(hero, B.foe);
    return B;
  }
  /* Once, when a fight is over. how: won, fled, lost or left. A part of what it cost comes back, the gear wears, and the smith is done.
     Returns { back, broke, weak } */
  function close(B, how) {
    if (B.closed) return B.closed;
    const hero = B.hero, s = st(B), out = B.closed = { back: 0, broke: [], weak: [] }, was = hero.hp;
    if (!B.frozen) {
      const lost = Math.max(0, B.hpAt - hero.hp);
      if (how === 'won' || how === 'fled') { hero.hp = Math.min(s.hp, hero.hp + Math.round(lost * (s.does.half ? K.backMore : K.back)) + (s.does.after || 0)); out.back = Math.max(0, hero.hp - was); }
      const c = s.worn.charm; if (c && !wearsByUse(c)) rub(B, c.id);
      hero.left = hero.fury; R.fixed(hero); Object.assign(out, R.wearDown(hero, B.wear));
    }
    hero.pend = []; if (B.foe.hp <= 0) beaten(B);
    R.note(hero, { way: B.at === undefined ? hero.way : B.at, kind: B.frozen ? 'free' : B.kind, foe: B.pure ? B.pure.id : B.foe.id, fx: B.pure ? B.pure.fx : B.foe.fx, rounds: B.round, before: B.hpAt, after: was, most: s.hp, perfect: B.count.perfect, right: B.count.right, wrong: B.count.wrong, late: B.count.late, parry: B.count.parry, sharp: B.count.sharp, missed: B.count.missed, solved: B.count.solved, swift: B.count.swift, slips: B.count.slips, energy: B.energy, joined: B.joined, back: out.back, gold: hero.gold, end: how });
    return out;
  }
  // For the save while it goes on
  function keep(B) { if (!B.frozen) { B.hero.pend = R.packWear(B.wear); B.hero.left = B.hero.fury; } }
  // What you know once it is down
  function beaten(B) {
    const hero = B.hero, foe = B.foe; R.learn(hero, foe.id, R.KNOW.beaten); if (foe.id === 'boar' || foe.id === 'stag') R.learn(hero, foe.id, R.KNOW.helps);
    for (const k of foe.fx) { if (['lucky', 'undying', 'watchful', 'chilling', 'stubborn', 'raging', 'fleeing', 'calling'].includes(k) || (k === 'cursed' && !B.count.slips) || (hero.known[k] || 0) > 1) R.grasp(hero, k, 3); else R.grasp(hero, k, ['cursed', 'quick', 'dusty'].includes(k) ? 2 : 1); }
  }
  function fresh() { return { by: '', skip: false, half: false, miss: 0, soften: 1, slow: 0, less: 0 }; }
  const on = (B, k) => B.foe.fx.includes(k);
  // The web ties up the off-hand in the first turns
  const tied = (B) => on(B, 'webbed') && B.turn <= K.webTurns && !R.stats(B.hero).does.noWeb;
  // (health stays as it is, also when the shield that gives some of it is tied up)
  const st = (B) => { const s = R.stats(B.hero), t = tied(B); return t ? Object.assign(R.stats(B.hero, { tied: true }), { hp: s.hp }) : s; };
  const event = (B, on, what, text = '', more = {}) => Object.assign({ on, what, text, me: B.hero.hp, it: B.foe.hp, heads: B.heads }, more);
  const below = (B) => B.foe.hp < B.foe.max / 2;

  /* ---------- step 1: what you can choose ---------- */
  const skill = (B, id) => { const a = D.attacks[id]; return a.free && !R.timed(B.hero) ? Object.assign({}, a, a.free) : a; };
  function cost(B, id) {
    const s = st(B), t = D.classes[B.hero.cls].trait;
    if (s.does.thirdFree && B.skills % 3 === 2) return 0;
    return Math.max(1, D.attacks[id].cost - (s.does.cheaper || 0) - (!B.skills && t.firstCheaper ? t.firstCheaper : 0) + (B.stagger ? 1 : 0));
  }
  const costOf = (B, ids) => ids.reduce((n, id) => Math.max(n, cost(B, id)), 0);
  // Why it can't be used right now, or ''
  function cant(B, id) {
    const a = D.attacks[id];
    if (cost(B, id) > B.hero.fury) return `Costs ${cost(B, id)} ${D.classes[B.hero.cls].power.name}`;
    if (a.pal && B.pals.filter((p) => p.id === id).length >= a.pal.most) return a.pal.most > 1 ? `You have built ${a.pal.most} already` : `Your ${a.pal.word} is still here`;
    if (a.wait && B.doom) return 'It is ticking already';
    if (a.dome && B.dome > 0) return 'It still holds';
    return '';
  }
  // What each right answer would hit for, as far as you can know before the problem
  function each(B, ids = []) {
    const s = st(B), a = ids.length ? skill(B, ids[0]) : null, base = power(B, s, { ids, first: true });
    if (a && a.wait) return Math.round(base * a.wait);
    return Math.round(base * (mult(B, a, { clean: true, plain: true }) + boost(B, s, s.kind)));
  }
  function choose(B, ids = []) {
    if (ids.length) { B.hero.fury -= costOf(B, ids); B.skills++; if (ids.some((id) => D.attacks[id].cls !== B.hero.cls)) B.once.blank = true; }
    B.choice = ids;
    return ids;
  }
  const still = (B) => !!B.choice && B.choice.some((id) => skill(B, id).still);
  // Two weapons, or a wand and an orb: a normal attack brings a second, easier problem
  const double = (B) => !!st(B).off && !!B.choice && !B.choice.length;

  /* ---------- step 2: the problem ---------- */
  function problem(B, rng = B.rng) {
    const s = st(B), type = R.nextType(B.hero, B.foe, rng);
    return shrink(M.make(type, rng), rng() < s.smaller, rng);
  }
  // Might: now and then the numbers are small
  function shrink(p, small, rng) {
    if (!small) return p;
    const heft = (q) => q.poly.reduce((n, c) => n + Math.abs(c), 0);
    let best = p; for (let i = 0; i < 24; i++) { const q = M.make(p.type, rng); if (heft(q) < heft(best)) best = q; }
    return Object.assign(best, { small: true });
  }
  // For the second weapon: an easier kind, small numbers, and the math move is given
  const second = (B, rng = B.rng) => shrink(M.make(R.pick(D.places[B.foe.place].easier, rng), rng), true, rng);
  // One clock for the whole problem: its steps added up, as long as they were before
  function seconds(B, p, two = false) {
    const sum = p.stages.reduce((n, x) => n + x.time, 0) + p.roots.length * K.rootTime;
    return Math.max(K.leastTime, Math.round(R.timeFor(B.hero, sum) * (two ? K.secondTime : 1) * (on(B, 'chilling') ? 1 - K.chilling : 1)));
  }
  const canSwift = (B) => R.timed(B.hero) && !on(B, 'watchful') && !B.stagger;

  // A mistake costs half a blow. Returns what it does
  function slip(B, { move = false } = {}) {
    const s = st(B), hero = B.hero, foe = B.foe, out = [];
    B.count.slips++; if (on(B, 'cursed')) R.grasp(hero, 'cursed', 2);
    if (move && s.does.freeMove && !B.once.freeMove) { B.once.freeMove = true; charm(B, 'freeMove'); return [event(B, 'me', 'saved', 'No harm done')]; }
    if (s.does.keepStreak && !B.once.keepStreak) { B.once.keepStreak = true; charm(B, 'keepStreak'); } else { B.streak = 0; B.rights = 0; }
    trouble(B);
    if (s.does.freeSlip && !B.once.freeSlip) { B.once.freeSlip = true; out.push(event(B, 'me', 'saved', 'Held')); } else hurt(B, slipDamage(B), out);
    if (move && foe.twist && hero.hp > 0) {
      R.learn(hero, foe.id, R.KNOW.twist);
      if (foe.twist === 'heal') heals(B, foe.heals, out);
      if (foe.twist === 'reflect') { B.reflect = true; out.push(event(B, 'foe', 'note', 'Your next hit bounces')); }
      if (foe.twist === 'head' && B.heads < B.headCap) { B.heads++; out.push(event(B, 'foe', 'heads', 'A head grows back')); }
    }
    return out;
  }
  function slipDamage(B) { const s = st(B), n = less(B, s, B.foe.damage); return Math.max(1, Math.round(B.foe.slip ? less(B, s, B.foe.slip) : on(B, 'cursed') ? n : n / 2)); }
  // A mistake or a blow: broken things teach the Tinkerer something. Once a turn
  function trouble(B) { if (D.classes[B.hero.cls].power.when === 'trouble' && B.once.trouble !== B.turn) { B.once.trouble = B.turn; R.addFury(B.hero, 1); } }

  /* ---------- your hit ----------
     power: what one right answer hits for. mult: the skill. boost: what adds up on top. */
  function power(B, s, { ids = [], two = false, swift = false, left = 0, first = false }) {
    const d = s.does, w = two ? s.off : null, kind = w ? w.kind : s.kind, own = w ? w.does : d;
    let a = w ? w.attack : ids.length ? s.alone : s.attack;
    if (B.foe.guardian) a += own.hunt || 0;
    if (swift) a += own.swiftAttack || 0;
    if (d.low && B.hero.hp < s.hp / 2) a += d.low;
    if (d.streakAttack) a += Math.floor(Math.min(K.streakMax, B.streak));
    if (d.leftOver && !two) a += Math.floor(left / d.leftOver);
    if (d.skill && ids.length) a += d.skill;
    if (d.inRow && !two && !ids.length) a += d.inRow * B.inRow;
    if (kind === 'arcane') a += (d.spell || 0) + (swift ? d.swiftSpell || 0 : 0) + (!B.spells ? d.firstSpell || 0 : 0);
    if (kind === 'melee' && B.foe.flies) a -= K.flying;
    return Math.max(1, a);
  }
  function mult(B, a, { clean = false, plain = false } = {}) {
    if (!a) return 1;
    if (on(B, 'stubborn') && B.turn <= K.stubborn) return 1;
    return a.mult + (a.clean && clean && !plain ? a.clean : 0) + (a.row ? Math.min(a.most, a.row * B.row) : 0) + (a.low && below(B) ? a.low : 0);
  }
  const boost = (B, s, kind, two = false) => s.streak * Math.min(K.streakMax, B.streak) * (two ? K.secondStreak : 1) + (B.counter && kind === 'melee' ? K.counter : 0) + (B.fire ? 1 : 0);

  /* got: how the problem went. n: right answers, a double root counts as two, a math move that only half fits as 0.75. all: how many it has.
     roots: different numbers found. clean, swift, left: seconds on the clock. rage: what the Barbarian's Rage adds. missed: not solved.
     two: this was the second weapon's problem. All bonuses are added up: sum is 1 and what they bring. */
  function strike(B, got) {
    const s = st(B), out = [], two = !!got.two, w = two ? s.off : null, kind = w ? w.kind : s.kind, own = w ? w.does : s.does, ids = two ? [] : B.choice || [], hero = B.hero;
    if (on(B, 'chilling')) R.grasp(hero, 'chilling', 2); if (tied(B)) R.grasp(hero, 'webbed', 2); else if (on(B, 'webbed') && B.turn <= K.webTurns && s.main && (s.main.type === 'two' || s.does.noWeb)) R.grasp(hero, 'webbed', 3);
    if (got.missed) {
      B.row = 0; if (!two) B.once.missed = B.turn;
      if (own.halfAnyway) { weapons(kind); blow(B, s, out, { n: got.all / 2, kind, own, two, a: power(B, s, { two }), m: 1, sum: 1, words: ['Grazed'] }); }
      else out.push(event(B, 'foe', 'miss', two ? 'The second hit misses' : 'Missed'));
      return out;
    }
    if (got.swift && on(B, 'watchful')) R.grasp(hero, 'watchful', 2); if (ids.length && on(B, 'stubborn') && B.turn <= K.stubborn) R.grasp(hero, 'stubborn', 2);
    const swift = !B.stagger && (got.swift && canSwift(B) || ids.some((id) => skill(B, id).swift && R.timed(hero))), a = power(B, s, { ids, two, swift, left: got.left || 0 });
    const last = own.lastWord && B.once.missed === B.turn, sum = 1 + boost(B, s, kind, two) + (got.rage || 0) + (swift ? K.swiftHit : 0) + (last ? 2 : 0), words = [swift && 'Swift', B.fire && 'Fire Root', B.counter && kind === 'melee' && 'Counter', got.rage && 'Rage', last && 'Last word'].filter(Boolean);
    const spell = kind === 'arcane', base = { n: got.n, sum, plain: got.n, roots: got.roots, kind, own, two, a, fire: B.fire };
    B.fire = false; if (kind === 'melee') B.counter = false; B.count.solved++; if (swift) B.count.swift++;
    const list = ids.length ? ids.map((id) => skill(B, id)) : [null], doom = B.doom; if (!list.every((k) => k && k.wait)) weapons(kind);
    for (const [i, k] of list.entries()) {
      if (B.over) break;
      if (k && k.wait) { B.doom = { name: k.name, times: k.wait }; out.push(event(B, 'foe', 'note', 'It is ticking', { skill: ids[i] })); continue; }
      blow(B, s, out, Object.assign({}, base, { k, id: ids[i], m: mult(B, k, got), words: (k ? [k.name] : []).concat(words), first: i === 0 }));
    }
    // what comes on top of the hit
    const again = (word, more = {}) => { if (!B.over) blow(B, s, out, Object.assign({}, base, { m: 1, words: [word], roots: 0 }, more)); };
    if (!two) {
      if (!ids.length) { B.normals++; B.inRow++; if (s.does.thirdTwice && B.normals % 3 === 0) again('Once more'); } else B.inRow = 0;
      if (spell) { B.spells++; if (s.does.thirdSpell && B.spells % 3 === 0) again('Third spell'); B.lastSpell = Object.assign({}, base, { m: mult(B, list[0], got) || 1 }); }
      if (s.does.turnThree && B.turn === 3 && B.lastSpell) again('By itself', B.lastSpell);
      if (doom && !B.over) { B.doom = null; again(doom.name, { m: doom.times, id: 'doom' }); }
    } else if (spell) B.spells++;
    if (own.echo && got.clean) again('Once more', { n: got.n, sum: 1, a: own.echo });
    if (B.extra) { B.extra = false; again('Lucky shot'); B.extra = false; }
    for (let i = 0; i < got.all; i++) if (++B.rights % 7 === 0 && s.does.seven) { charm(B, 'seven'); again('Seven in a row', { n: 1, sum: 1, a: s.alone }); }
    // streak, energy and what you earn. The hit that ends a fight brings no energy: there is nothing left to spend it on
    B.streak += got.all * (two ? K.secondStreak : 1); hero.tally.bestStreak = Math.max(hero.tally.bestStreak, Math.floor(B.streak));
    if (!two) {
      B.row = got.clean ? B.row + 1 : 0;
      const p = D.classes[hero.cls].power, timed = R.timed(hero);
      let e = ids.length ? K.earnSkill : K.earnNormal;
      if ((p.when === 'clean' && got.clean) || (p.when === 'swift' && (timed ? swift : got.clean))) e++;
      if (swift && s.does.swiftEnergy) { charm(B, 'swiftEnergy'); e += s.does.swiftEnergy; }
      if (s.does.secondTurn && B.turn % 2 === 0) e++;
      if (!B.over) R.addFury(hero, e);
      if (swift && s.does.swiftSkip && B.turn >= B.swiftSkipAt) { B.guard.skip = true; B.guard.by = 'Too fast for it'; B.swiftSkipAt = B.turn + 3; }
      B.choice = null;
    }
    return out;

    // What this hit costs the gear: the weapon that hits, a component with every spell, a robe when it swings along, and armor with every second spell
    function weapons(kind) {
      rub(B, two ? hero.wear.off : hero.wear.main);
      if (!two && kind === 'arcane' && s.worn.off && s.worn.off.type === 'comp') rub(B, hero.wear.off);
      const c = s.worn.chest; if (!c) return;
      if (kind !== 'arcane') { if (c.robe) rub(B, c.id); } else if (c.armor && !c.robe && ++B.castInArmor % 2 === 0) rub(B, c.id);
    }
  }

  // One hit, from the weapon to the wound
  function blow(B, s, out, h) {
    const foe = B.foe, hero = B.hero, k = h.k, d = s.does, arcane = h.kind === 'arcane', shut = !!(h.own.pierce || (k && k.pierce) || B.crack);
    let lucky = B.rng() < s.lucky || !!(d.luckySure && B.unlucky >= d.luckySure);
    B.unlucky = lucky ? 0 : B.unlucky + 1;
    if (lucky) charm(B, 'luckyDouble');
    let n = h.a * h.n * Math.max(0.1, h.sum + h.m - 1 + (lucky ? (d.luckyDouble ? 1 : K.luckyHit) : 0));
    if (B.reflect) { n /= 2; B.reflect = false; }
    if (foe.shell && !arcane && !shut) { n -= foe.shell; R.grasp(hero, 'shelled', 2); } else if (foe.shell) R.grasp(hero, 'shelled', 3);
    n = Math.max(1, Math.round(n));
    const area = !!((k && k.area) || h.own.area), through = area || h.own.seeing || (k && k.pierce) || (arcane && d.spellSeeing);
    const words = h.words.concat(lucky ? ['Lucky'] : []);
    const look = { kind: h.kind, two: h.two, skill: h.id, words, lucky };
    if (B.image && (area || !through)) { // the mirror image is in the way, or gets hit as well
      B.image = 0; B.imageAt = h.own.forGood ? Infinity : B.turn + K.mirrorBack;
      R.grasp(hero, 'mirrored', through ? 3 : 2); out.push(event(B, 'foe', 'image', 'Only its reflection', through ? {} : look));
      if (!through) { sideEffects(); return; }
    }
    foe.hp = Math.max(0, foe.hp - n);
    if (foe.heads && B.heads) { const cut = Math.min(B.heads, (h.roots || 0) + (k && k.heads ? k.heads : 0)); B.heads -= cut; if (h.own.forGood) B.headCap -= cut; }
    out.push(event(B, 'foe', 'hit', String(n), Object.assign({ n }, look)));
    // what the hit brings you
    const heal = (h.own.leech || 0) + (k && k.heal ? Math.round(n * k.heal) : 0); if (heal) mend(B, heal, out);
    if (lucky && d.luckyGold) charm(B, 'luckyGold');
    const gold = B.frozen ? 0 : (h.own.hitGold || 0) + (lucky ? d.luckyGold || 0 : 0); if (gold) { hero.gold += gold; out.push(event(B, 'me', 'gold', `+${gold} gold`)); }
    if (k && k.steal && !B.stolen) { B.stolen = true; const g = R.goldFor(hero, B.carry); hero.gold += g; out.push(event(B, 'me', 'gold', g ? `+${g} gold` : 'Empty pockets')); }
    if (lucky && d.luckyAgain && !h.two && !B.once['again' + B.turn]) { B.once['again' + B.turn] = true; B.extra = true; }
    // what it leaves behind
    const burn = Math.max(h.own.burn || 0, k && k.burn ? k.burn : 0, arcane ? d.spellBurn || 0 : 0), hot = burn || h.own.fire || (k && k.fire) || h.fire;
    if (burn) B.burn = Math.max(B.burn, burn);
    if (hot && foe.heads) { B.growAt = Math.max(B.growAt, B.turn + 4); R.learn(hero, foe.id, R.KNOW.helps); }
    if (arcane && d.spores) B.spores = d.spores;
    if (h.own.noheal) B.noheal = Math.max(B.noheal, B.turn); if (k && k.noheal) B.noheal = Math.max(B.noheal, B.turn + k.noheal - 1);
    if (k && k.crack) B.crack = true;
    if (foe.spikes) { if (h.kind === 'melee' && !shut && !s.shield) { if (hero.hp > 0) hurt(B, foe.spikes, out, 'Spikes'); R.grasp(hero, 'spiky', 2); } else R.grasp(hero, 'spiky', 3); }
    sideEffects();
    if (foe.hp <= 0) down(B, out);

    // these work even when the hit went into a mirror image
    function sideEffects() {
      const g = B.guard, by = k ? k.name : '';
      if (h.own.chill) g.less = Math.max(g.less, h.own.chill); if (arcane && d.spellChill) g.less = Math.max(g.less, d.spellChill);
      if (h.own.loseBlow && !g.lost) { g.miss++; g.lost = true; g.by = g.by || 'It stumbles'; }
      if (!k) return;
      if (k.skip) { g.skip = true; g.by = by; } if (k.half) { g.half = true; g.by = by; } if (k.miss) { g.miss += k.miss; g.by = by; }
      if (k.soften) { g.soften = k.soften; g.by = by; } if (k.slow) g.slow = k.slow; if (k.dome) B.dome = k.dome;
      if (k.pal) B.pals.push({ id: h.id, word: k.pal.word, part: k.pal.part, turns: k.pal.turns });
    }
  }
  // It falls, unless it gets up once more, or goes off with a bang
  function down(B, out) {
    if (B.over || B.foe.hp > 0) return;
    if (on(B, 'undying') && !B.once.undying) { B.once.undying = true; R.grasp(B.hero, 'undying', 2); B.foe.hp = Math.round(B.foe.max / 3); out.push(event(B, 'foe', 'heal', 'It gets up again')); return; }
    if (on(B, 'bursting') && !B.once.burst) { B.once.burst = true; R.grasp(B.hero, 'bursting', 2); B.over = 'burst'; return; }
    B.over = 'won';
  }

  /* ---------- whatever fights beside you, and what burns on ---------- */
  function beside(B) {
    const out = [], s = st(B), groups = {};
    if (B.over) return out;
    for (const p of B.pals) { const g = groups[p.id] = groups[p.id] || { id: p.id, word: p.word, n: 0, damage: 0 }; g.n++; g.damage += Math.round(p.part * NORMAL * s.alone); p.turns--; }
    B.pals = B.pals.filter((p) => p.turns > 0);
    const wound = (n, what, word, more = {}) => { if (B.over) return; B.foe.hp = Math.max(0, B.foe.hp - n); out.push(event(B, 'foe', what, String(n), Object.assign({ n, words: [word] }, more))); down(B, out); };
    for (const g of Object.values(groups)) wound(g.damage, 'pal', `${g.word}${g.n > 1 ? ` ×${g.n}` : ''}`, { pal: g.id });
    if (B.burn > 0) { B.burnt = B.turn; B.burn--; wound(s.alone, 'burn', 'Fire'); }
    if (B.spores > 0) { B.spores--; wound(4, 'burn', 'Poison'); }
    return out;
  }

  /* ---------- the enemy's attack ---------- */
  const reach = (B) => { const s = st(B); return (s.kind === 'ranged' ? 1 : 0) + (s.does.far || 0); };
  // What it does in this turn, or some turns ahead. shown: what you see when you choose
  function intent(B, ahead = 0) {
    const foe = B.foe, turn = B.turn + ahead, s = st(B);
    if (turn <= reach(B)) return { kind: 'none', why: 'It has to reach you first' };
    if (on(B, 'sleepy') && turn % 2) return { kind: 'none', why: 'It is asleep' };
    const sure = foe.sure;
    if (sure && turn >= sure.from && (turn - sure.from) % sure.every === 0) return { kind: 'sure', el: sure.el, name: sure.name, list: [sureDamage(B, s, sure.damage)] };
    let list;
    if (foe.heads) { let h = B.heads; if (ahead && turn >= B.growAt) h = Math.min(B.headCap, h + 2); list = []; for (; h > 0; h -= 3) list.push(Math.min(3, h) * foe.damage); }
    else list = Array(foe.blows + (on(B, 'calling') && turn >= 3 ? 1 : 0)).fill(foe.damage);
    const times = (on(B, 'sleepy') ? 2 : 1) * (on(B, 'raging') && below(B) ? 1.5 : 1) * (ahead ? 1 : B.guard.soften);
    const raw = list.map((n) => Math.round(n * times)); list = raw.map((n) => less(B, s, n, ahead));
    return list.length ? { kind: 'blows', list, raw } : { kind: 'none', why: 'No head left to bite' };
  }
  // One ordinary blow of an enemy, after what protects the hero: with a wrong and with a right answer. Asked before a fight as well
  function oneBlow(hero, foe) { const B = begin(Object.assign({}, hero), foe), s = st(B), wrong = less(B, s, foe.damage, 1); return { wrong, right: held(s, wrong) }; }
  // A blow after skin and armor: what a wrong answer costs
  const toughness = (B, s) => { const t = D.classes[B.hero.cls].trait; return t.tough && s.kind === 'melee' ? t.tough : 0; };
  const less = (B, s, n, ahead = 0) => Math.max(1, Math.round(n - s.armor - toughness(B, s) - (ahead ? 0 : B.guard.less)));
  // And what is left of that after a right answer: half, and less with a shield
  const held = (s, n) => Math.round(n * Math.max(0, 1 - K.right - s.shield));
  const sureDamage = (B, s, n) => Math.max(1, Math.round(n - (s.does.sureLess || 0) - toughness(B, s)));
  const element = (s, el, n) => { let m = n; if (el === 'fire') m -= s.does.fireLess || 0; if (s.does.halfElement && el !== 'frost') m /= 2; return Math.max(0, Math.round(m)); };

  /* The attack of this turn. blows: { damage: with a wrong answer, right: with a right one, raw: before any protection, misses: why it
     doesn't come near you, or '' }. seconds: for each question, 0 without a timer. perfect: so many of them for a perfect dodge.
     parry: { times, id } when something light is worn: the answer times this number. step: how hard the questions are, gone: wrong answers crossed out */
  function attack(B) {
    const it = intent(B), s = st(B), g = B.guard, foe = B.foe, out = { kind: it.kind, why: it.why || '', el: it.el, name: it.name, blows: [], asked: 0, hits: 0, lost: 0, bad: 0, top: 0, half: 0, rubbed: {} };
    if (it.kind === 'none') { if (on(B, 'sleepy')) R.grasp(B.hero, 'sleepy', 2); return out; }
    if (on(B, 'sleepy') && (g.skip || g.half || g.miss || B.stone)) R.grasp(B.hero, 'sleepy', 3);
    if (g.skip) { if (on(B, 'heavy')) R.grasp(B.hero, 'heavy', 3); return Object.assign(out, { kind: 'none', why: g.by }); }
    if (B.stone) { B.stone = false; return Object.assign(out, { kind: 'none', why: 'Stone Skin holds' }); }
    const n = it.list.length, sure = it.kind === 'sure';
    out.sure = sure; out.plain = !sure || !!s.does.sureAsBlow; // plain: it can be dodged
    out.blows = it.list.map((damage, i) => ({ damage, right: held(s, damage), raw: sure ? damage : it.raw[i], misses: '' }));
    if (!sure) {
      const gone = Math.min(n, (g.half ? Math.ceil(n / 2) : 0) + g.miss);
      for (let i = 0; i < gone; i++) out.blows[i].misses = g.by || 'It misses';
      const free = out.blows.find((b) => !b.misses);
      if (free && s.does.firstOfEach) free.misses = 'The first one misses'; else if (free && s.does.firstBlow && !B.once.firstBlow) { B.once.firstBlow = true; free.misses = 'The first one misses'; }
      if (s.does.lastMisses && !out.blows[n - 1].misses) out.blows[n - 1].misses = 'The last one misses';
    }
    const shut = sure && (s.does.masked || (s.does.against || []).includes(it.el));
    return questions(B, s, out, shut, s.dodge + g.slow + (s.does.noDust && on(B, 'dusty') ? K.dust : 0));
  }
  // The clock and the questions of an attack
  function questions(B, s, out, shut, more) {
    const slower = R.pace(B.hero).dodge, light = R.parryWith(s);
    out.shut = !!shut; out.step = Math.min(7, R.dodgeStep(s.nimble, B.foe.place) + (shut && !s.does.masked ? 1 : 0)); out.gone = s.does.wrong || 0;
    out.seconds = R.timed(B.hero) ? (B.foe.quick + more) * slower : 0;
    out.perfect = out.seconds && out.plain ? Math.min(out.seconds, s.perfect * slower + out.seconds * K.perfectPart) : 0;
    out.words = out.seconds ? K.wordTime * slower : 0; out.wordsPerfect = out.perfect ? K.wordPerfect * slower : 0; // questions in words take longer to read
    out.parry = light && !out.sure ? { times: K.parry[light.rarity], id: light.id } : null;
    return out;
  }
  /* One blow, or the one hit that always lands. how: perfect, right, wrong, late, parry, or sharp for a perfect parry.
     Without a timer every right answer is a perfect one */
  function take(B, att, i, how) {
    const b = att.blows[i], out = [], s = st(B), hero = B.hero, p = D.classes[hero.cls].power, foe = B.foe;
    if (!R.timed(hero) && att.plain) how = { right: 'perfect', parry: 'sharp' }[how] || how;
    if (how === 'perfect' && !att.plain) how = 'right';
    const good = how !== 'wrong' && how !== 'late' && how !== 'missed', parried = how === 'parry' || how === 'sharp', top = how === 'perfect' || parried;
    att.asked++; B.count[how]++; hero.tally.blows++; if (good) hero.tally.dodged++; if (top) hero.tally.perfect++; if (parried) hero.tally.parried++;
    if (top) att.top++; else if (good) att.half++; else att.bad++;
    if (!good) { // a mistake ends the streak, and only that wears out boots
      if (s.does.keepStreak && !B.once.keepStreak) { B.once.keepStreak = true; charm(B, 'keepStreak'); } else { B.streak = 0; B.rights = 0; }
      if (att.plain && hero.wear.feet) rub(B, hero.wear.feet);
      trouble(B); if (!att.angry && p.when === 'hit') { att.angry = true; R.addFury(hero, 1); } if (s.does.angry) R.addFury(hero, 1);
    }
    if (parried) {
      const back = Math.max(1, Math.round(b.raw * (how === 'sharp' ? K.sharpBack : K.parryBack)));
      if (att.parry) rub(B, att.parry.id);
      out.push(event(B, 'me', 'dodge', how === 'sharp' ? 'Perfect parry' : 'Parried')); thrown(B, back, how === 'sharp' ? 'Perfect parry' : 'Parried', out); return out;
    }
    let n = good ? b.right : b.damage;
    if (att.sure && !att.plain) {
      n = Math.round(element(s, att.el, b.damage) * (att.shut ? (good ? 0 : 0.5) : good ? 0.5 : 1));
      if (att.shut) for (const k of ['frosty', 'burning', 'bursting']) if (on(B, k) && (k !== 'bursting') !== !!att.last) R.grasp(hero, k, 3);
    } else { if (att.sure) n = Math.round(element(s, att.el, b.damage) * (good ? Math.max(0, 1 - K.right - s.shield) : 1)); if (how === 'perfect') { out.push(event(B, 'me', 'dodge', 'Perfect')); return out; } }
    if (!n) { out.push(event(B, 'me', 'dodge', good ? 'Held off' : 'It does nothing')); return out; }
    if (att.sure && hero.hp >= s.hp) n = Math.min(n, s.hp - 1); // from full health it never knocks you out
    if (B.dome > 0) { B.dome--; out.push(event(B, 'me', 'saved', 'Tin Dome holds')); return out; }
    if (s.does.firstLess && !B.once.firstLess) { B.once.firstLess = true; charm(B, 'firstLess'); n = Math.max(0, n - s.does.firstLess); if (!n) { out.push(event(B, 'me', 'saved', 'Held')); return out; } }
    if (!B.frozen) { att.hits++; att.lost += n; }
    hurt(B, n, out, good ? 'Half blocked' : ''); worn(B, att);
    const small = good ? 0.5 : 1; // after a right answer, whatever comes with a blow is only half as bad
    if (att.sure && att.el === 'fire') { B.burning = K.burnTurns; B.burnBy = K.burn * small; }
    if (!att.sure && !B.frozen) {
      if (on(B, 'greedy') && hero.gold > 0) { const g = Math.min(good ? 1 : 3, hero.gold); hero.gold -= g; B.took.gold += g; out.push(event(B, 'me', 'note', `−${g} gold`)); R.grasp(hero, 'greedy', 2); }
      if (on(B, 'draining') && hero.fury > 0) { const e = Math.min(small, hero.fury); R.addFury(hero, -e); out.push(event(B, 'me', 'note', `−${half(e)} ${p.name}`)); R.grasp(hero, 'draining', 2); }
      if (on(B, 'poisonous')) { if (s.does.masked || (s.does.against || []).includes('poison')) R.grasp(hero, 'poisonous', 3); else { const by = K.poison * small; B.poisonBy = B.poison > 0 ? Math.max(B.poisonBy, by) : by; B.poison = Math.max(1, K.poisonTurns - (s.does.poisonLess || 0)); out.push(event(B, 'me', 'note', 'Poisoned')); R.grasp(hero, 'poisonous', 2); } }
      thrown(B, (s.does.spikes || 0) + (s.does.mirrorBlow ? Math.round(b.damage * small) : 0), 'Thrown back', out);
    }
    return out;
  }
  // Damage that goes back to the enemy
  function thrown(B, n, word, out) { if (!n || B.over || B.foe.hp <= 0) return; B.foe.hp = Math.max(0, B.foe.hp - n); out.push(event(B, 'foe', 'pal', String(n), { n, words: [word] })); down(B, out); }
  const half = (n) => (n % 1 ? `${Math.floor(n) || ''}½` : String(n));
  // After the last blow
  function done(B, att) {
    const out = [], s = st(B), hero = B.hero, foe = B.foe, p = D.classes[hero.cls].power, first = B.guard;
    B.guard = fresh();
    // what the hero has seen of it now
    if (att.kind === 'blows') { R.learn(hero, foe.id, R.KNOW.attack); for (const k of ['quick', 'heavy', 'dusty']) if (on(B, k)) R.grasp(hero, k, 2); if (on(B, 'raging') && below(B)) R.grasp(hero, 'raging', 2); if (on(B, 'calling') && B.turn >= 3) R.grasp(hero, 'calling', 2); if (on(B, 'sleepy')) R.grasp(hero, 'sleepy', 2); }
    if (att.sure) { if (foe.guardian) R.learn(hero, foe.id, R.KNOW.special); for (const k of ['frosty', 'burning']) if (on(B, k)) R.grasp(hero, k, 2); }
    if (att.kind === 'blows' && att.asked && !att.lost) { for (const k of ['greedy', 'draining', 'heavy', 'quick', 'dusty']) if (on(B, k)) R.grasp(hero, k, 3); if (foe.id === 'boar' || foe.id === 'stag') R.learn(hero, foe.id, R.KNOW.helps); } else if (on(B, 'heavy') && first.miss) R.grasp(hero, 'heavy', 3);
    if (hero.hp <= 0) return out;
    if (att.asked && att.bad > att.asked / 2) { B.staggerNext = true; if (!B.over) out.push(event(B, 'me', 'note', 'Staggered')); }
    if (p.when === 'dodge') R.addFury(hero, Math.min(1.5, att.top + att.half / 2));
    if (B.over) return out;
    if (att.top) { // rewards for a perfect dodge or a parry, once for every attack
      if (att.kind !== 'none' && !att.lost) out.push(event(B, 'me', 'perfect', 'Nothing hit you'));
      if (s.kind === 'melee') B.counter = true;
      if (s.does.dodgeHeal && hero.hp < s.hp) { charm(B, 'dodgeHeal'); mend(B, s.does.dodgeHeal, out); }
      thrown(B, s.does.counter || 0, 'Counter', out);
      if (s.does.freeHit) thrown(B, Math.round(s.alone * NORMAL), 'Free hit', out);
    }
    return out;
  }

  /* ---------- wear ----------
     Counted in B.wear while the fight goes on, and taken off the gear when it is over. */
  function rub(B, id, n = 1) { if (id && !B.frozen) B.wear[id] = (B.wear[id] || 0) + n; }
  // A charm wears when it does its one thing. The others wear a little in every fight
  const moments = ['firstLess', 'dodgeHeal', 'freeMove', 'keepStreak', 'swiftEnergy', 'moreTime', 'phoenix', 'seven', 'balance', 'luckyGold', 'luckyDouble', 'freeSlip'];
  const wearsByUse = (it) => Object.keys(it.code || {}).some((k) => moments.includes(k));
  function charm(B, code) { const id = B.hero.wear.charm, it = id && R.item(id); if (it && it.code && it.code[code]) rub(B, id); }
  // An attack that cost health wears what protects: once, or twice when it was a hard one for gear from that place
  function worn(B, att) {
    if (att.lost <= 0) return;
    for (const slot of ['chest', 'head', 'off']) {
      const it = B.hero.wear[slot] && R.item(B.hero.wear[slot]); if (!it || (slot === 'off' && (it.type !== 'shield' || tied(B)))) continue;
      const n = att.lost > D.places[it.place].hard ? 2 : 1; rub(B, it.id, n - (att.rubbed[it.id] || 0)); att.rubbed[it.id] = n;
    }
  }

  /* ---------- the end of a turn ---------- */
  function end(B) {
    const out = [], s = st(B), hero = B.hero, foe = B.foe;
    if (!B.over && hero.hp > 0) {
      if (B.poison > 0) { B.poison--; const n = element(s, 'poison', B.poisonBy); if (n) hurt(B, n, out, 'Poison'); }
      if (B.burning > 0) { B.burning--; const n = element(s, 'fire', B.burnBy); if (n) hurt(B, n, out, 'Fire'); }
      if (hero.hp > 0) {
        if (s.does.regen) mend(B, s.does.regen, out);
        if (foe.heals) heals(B, foe.heals, out);
        if (foe.heads && B.turn >= B.growAt) {
          const more = Math.min(2, B.headCap - B.heads); B.growAt = B.turn + 2;
          if (more > 0) { B.heads += more; out.push(event(B, 'foe', 'heads', more > 1 ? 'Two heads grow back' : 'A head grows back')); }
        }
        if (on(B, 'fleeing') && B.turn >= K.fleeAfter) { B.over = 'fled'; R.grasp(hero, 'fleeing', 2); out.push(event(B, 'foe', 'fled', 'It runs off')); }
      }
    }
    B.turn++; B.round++; B.itAt = foe.hp; B.stagger = B.staggerNext; B.staggerNext = false;
    if (foe.image && !B.image && B.turn >= B.imageAt) B.image = 1;
    return out;
  }

  /* ---------- waiting around ----------
     From the third round on, turns in which nobody even tried bring another enemy: three in a row, with a warning after the second. A wrong
     answer is a try. Asked after your part of a turn. The new one waits behind the first, and is worth nothing. */
  function idle(B, tried) {
    const out = [];
    if (B.over || B.frozen) return out;
    if (B.round < K.stallFrom || tried || B.foe.hp < B.itAt) { B.stall = 0; return out; }
    B.stall++;
    if (B.stall === K.stallMost - 1) out.push(event(B, 'foe', 'note', 'It looks around for help'));
    if (B.stall >= K.stallMost) {
      const own = B.pure || B.foe, m = own.guardian ? R.meet(own.place, B.hero, B.rng) : null, f = m ? R.foe(m.id, B.hero, m.fx) : Object.assign({}, own, { hp: own.max });
      B.queue.push(Object.assign(f, { xp: 0, gold: 0, carry: 0, big: false })); B.joined++; B.stall = 0; out.push(event(B, 'foe', 'heads', 'Another one joins'));
    }
    return out;
  }
  // The next one steps up. Nothing is healed or earned in between. ran: the first one, whose gold counts, got away
  function next(B) {
    if ((B.over !== 'won' && B.over !== 'fled') || !B.queue.length) return null;
    if (!B.second) { B.second = true; B.ran = B.over === 'fled'; }
    if (B.over === 'won') beaten(B); const foe = B.foe = B.queue.shift();
    Object.assign(B, { over: '', turn: 1, heads: foe.heads, headCap: foe.heads, growAt: 2, image: foe.image, imageAt: 0, burn: 0, burnt: 0, spores: 0, noheal: 0, crack: false, reflect: false, guard: fresh(), swiftSkipAt: 0, stall: 0, itAt: foe.hp, choice: null, stagger: B.staggerNext, staggerNext: false });
    for (const k of Object.keys(B.once)) if (['undying', 'burst', 'missed', 'trouble'].includes(k) || k.startsWith('again')) delete B.once[k];
    B.round++; meet(B.hero, foe);
    return foe;
  }

  /* ---------- small things ---------- */
  function mend(B, n, out) { if (B.frozen) return; const got = Math.min(n, st(B).hp - B.hero.hp); if (got > 0) { B.hero.hp += got; out.push(event(B, 'me', 'heal', `+${got}`)); } }
  // It can't heal while it burns, or when a blade keeps the wound open
  function heals(B, n, out) {
    const foe = B.foe; if (foe.hp >= foe.max || foe.hp <= 0) return;
    if (B.burn > 0 || B.burnt === B.turn || B.noheal >= B.turn) { out.push(event(B, 'foe', 'note', 'It can\'t heal')); if (on(B, 'healing')) R.grasp(B.hero, 'healing', 3); if (foe.id === 'troll') R.learn(B.hero, 'troll', R.KNOW.helps); return; }
    const got = Math.min(n, foe.max - foe.hp); foe.hp += got; out.push(event(B, 'foe', 'heal', `+${got}`)); if (on(B, 'healing')) R.grasp(B.hero, 'healing', 2); if (foe.guardian) R.learn(B.hero, foe.id, R.KNOW.special);
  }
  function hurt(B, n, out, word = '') {
    const hero = B.hero, s = st(B), was = hero.hp; if (n <= 0 || was <= 0) return;
    if (B.frozen) { out.push(event(B, 'me', 'saved', 'Tireless', { words: [`${n} less, on the road`] })); return; }
    hero.hp = Math.max(0, was - n);
    let saved = '';
    if (hero.hp <= 0 && s.does.phoenix && !B.once.phoenix) { B.once.phoenix = true; charm(B, 'phoenix'); hero.hp = s.does.phoenix; saved = 'You rise again'; }
    else if (hero.hp <= 0 && s.does.stay && !B.once.stay) { B.once.stay = true; hero.hp = 1; saved = 'Still standing'; }
    out.push(event(B, 'me', 'hurt', `−${n}`, { n, words: word ? [word] : [] }));
    if (saved) out.push(event(B, 'me', 'saved', saved));
    if (hero.hp <= 0) { B.over = 'lost'; return; }
    if (s.does.balance && !B.once.balance && hero.hp < s.hp / 2 && B.foe.hp > 0) { B.once.balance = true; charm(B, 'balance'); const k = s.hp - hero.hp; B.foe.hp = Math.max(0, B.foe.hp - k); out.push(event(B, 'foe', 'pal', String(k), { n: k, words: ['Balance'] })); down(B, out); }
  }
  // The last blast of something that bursts. A right answer halves it
  function burst(B) {
    const s = st(B), damage = sureDamage(B, s, K.burstFire);
    const att = { kind: 'sure', sure: true, last: true, plain: !!s.does.sureAsBlow, el: 'fire', name: 'Last blast', blows: [{ damage, right: held(s, damage), raw: damage, misses: '' }], asked: 0, hits: 0, lost: 0, bad: 0, top: 0, half: 0, rubbed: {} };
    return questions(B, s, att, s.does.masked || (s.does.against || []).includes('fire'), s.dodge);
  }
  // Once you got through it
  const survived = (B) => { if (B.over === 'burst') B.over = 'won'; };

  // The gold when it's over: its own, what it took from you, and with the right charm what it still carried
  function purse(B) {
    const s = st(B), fled = B.second ? B.ran : B.over === 'fled', foe = B.pure || B.foe;
    if (B.frozen) return { gold: 0, back: 0, carried: 0, each: 0 };
    return fled ? { gold: 0, back: 0, carried: 0, each: 0 } : { gold: R.goldFor(B.hero, foe.gold), back: B.took.gold, carried: s.does.purse && !B.stolen ? R.goldFor(B.hero, B.carry) : 0, each: s.does.goldEach || 0 };
  }

  return { begin, enter, close, keep, idle, next, held, half, charm, wearsByUse, oneBlow, tied, st, on, skill, cost, costOf, cant, each, choose, still, double, problem, second, seconds, canSwift, slip, slipDamage, strike, beside, intent, attack, take, done, end, burst, survived, purse, mend, NORMAL };
});
