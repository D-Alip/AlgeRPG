/* AlgeRPG: the rules of the RPG. Stats, damage, levels, loot and which problem comes next.
   No page code in here, so the tests can play whole fights. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./data.js'), require('./math.js'));
  else root.TU_Rules = make(root.TU_Data, root.TU_Math);
})(typeof self !== 'undefined' ? self : this, function (D, M) {
  'use strict';
  const R = D.rules;

  /* A journey that comes from outside this browser. Everything is checked and rebuilt, so only what the game knows gets in.
     Returns null when it isn't a journey this game can play. */
  function revive(d) {
    const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), obj = (v) => (v && typeof v === 'object' ? v : {});
    const num = (v, most, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : or);
    if (!d || typeof d !== 'object' || !has(D.classes, d.cls) || !Number.isInteger(d.level) || d.level < 1 || d.level > 999 || !Number.isInteger(d.step) || d.step < 0 || d.step > 12) return null;
    const h = newHero(d.cls, d.look === 'her' ? 'her' : 'him', Array.from(typeof d.name === 'string' ? d.name.replace(/[\u0000-\u001f\u007f]/g, '') : '').slice(0, 14).join('').trim());
    const pick = (from, to, most) => { for (const k of Object.keys(to)) to[k] = num(obj(from)[k], most, 0); };
    Object.assign(h, { level: d.level, step: d.step, xp: num(d.xp, 1e9), gold: num(d.gold, 1e9), atCamp: !!d.atCamp, won: !!d.won, fury: num(d.fury, R.furyMax), pace: has(D.paces, d.pace) ? d.pace : d.relaxed ? 'relaxed' : 'standard' });
    pick(d.trained, h.trained, 999); pick(d.potions, h.potions, 9999); pick(d.tally, h.tally, 1e9);
    for (const slot of Object.keys(h.gear)) { const id = obj(d.gear)[slot]; h.gear[slot] = has(D.items, id) && D.items[id].slot === slot ? id : slot === 'weapon' ? 'club' : null; }
    h.owned = Array.from(new Set((Array.isArray(d.owned) ? d.owned : []).concat(Object.values(h.gear)).filter((id) => has(D.items, id))));
    for (const t of M.types) if (num(obj(d.missed)[t], 3) || obj(d.missed)[t] === 0) h.missed[t] = num(obj(d.missed)[t], 3);
    for (const k of Object.keys(obj(d.seen)).slice(0, 60)) if (/^\w{1,24}$/.test(k) && d.seen[k]) h.seen[k] = true;
    h.extra = D.sections.map((_, i) => { const e = obj(obj(d.extra)[i]); return { used: num(e.used, 1), best: num(e.best, 1e6) }; });
    if (d.worn) { h.worn = {}; for (const k of Object.keys(D.enemies)) if (num(obj(d.worn)[k], 999)) h.worn[k] = num(d.worn[k], 999); }
    if (num(d.savedAt, 1e14)) h.savedAt = num(d.savedAt, 1e14);
    if (/^[a-z0-9]{6,20}$/.test(d.id)) h.id = d.id;
    h.hp = Math.max(1, num(d.hp, stats(h).hp, stats(h).hp));
    return h;
  }

  function newHero(cls = 'barbarian', look = 'him', name = '') {
    const hero = {
      cls, look, name, level: 1, xp: 0, gold: 20, step: 0, atCamp: true, pace: 'standard',
      trained: { might: 0, mind: 0, grace: 0, vigor: 0 },
      gear: { weapon: 'club', armor: null, boots: null, charm: null },
      owned: ['club'], potions: { draught: 2, sand: 1, fire: 0, stone: 0, feather: 1 },
      fury: R.furyStart, missed: {}, seen: {}, won: false,
      extra: D.sections.map(() => ({ used: 0, best: 0 })), // endless mode, per place: part of the extra XP and gold taken, longest run
      tally: { right: 0, wrong: 0, swift: 0, dodged: 0, blows: 0, falls: 0, rages: 0, seconds: 0, bestStreak: 0 },
    };
    hero.hp = stats(hero).hp;
    return hero;
  }

  // Everything that class, level, training and gear add up to
  function stats(hero, gear = hero.gear) {
    const c = D.classes[hero.cls];
    const s = {
      hp: c.hp + (hero.level - 1) * R.levelHP, attack: c.attack + (hero.level - 1) * R.levelAttack, armor: 0,
      time: 1, dodge: 0, swift: R.swiftHit, window: R.swiftWindow,
      root: 1, gold: 1, streak: R.streakStep, reflect: 0, forgive: 0, thrift: 0,
    };
    const addAll = (add, times = 1) => {
      for (const [k, v] of Object.entries(add)) {
        if (k === 'streak') s.streak += R.streakStep * v * times;
        else s[k] += v * times;
      }
    };
    addAll(c.add);
    for (const [k, n] of Object.entries(hero.trained)) addAll(D.training[k].add, n);
    for (const id of Object.values(gear)) if (id) addAll(D.items[id].add);
    return s;
  }

  const pace = (hero) => D.paces[hero.pace] || D.paces.standard;
  const timed = (hero) => !pace(hero).free;
  const timeFor = (hero, base) => Math.round(base * stats(hero).time * pace(hero).time);
  const dodgeTime = (hero, foe) => (foe.quick + stats(hero).dodge) * pace(hero).dodge;
  // Without a timer, things that only help against the clock are left out
  const useful = (hero, thing) => timed(hero) || !thing.timed;
  const trainingFor = (hero) => Object.keys(D.training).filter((id) => useful(hero, D.training[id]));
  const potionsFor = (hero) => Object.keys(D.potions).filter((id) => useful(hero, D.potions[id]));
  const xpNeeded = (level) => 30 + level * 20;
  const sectionOf = (step) => Math.min(3, Math.floor(step / 3));
  const spellsKnown = (hero) => Object.keys(D.spells).filter((id) => D.spells[id].section <= sectionOf(hero.step));

  const attacksKnown = (hero) => Object.keys(D.attacks).filter((id) => D.attacks[id].cls === hero.cls && D.attacks[id].level <= hero.level);

  const addFury = (hero, n) => { hero.fury = Math.max(0, Math.min(R.furyMax, hero.fury + n)); };
  /* Fills the power of the hero's class, whatever it is called. what: right, slip, hurt, dodge or attacked */
  function gain(hero, what, { swift = false, streak = 0 } = {}) {
    const g = D.classes[hero.cls].power;
    addFury(hero, (g[what] || 0) + (what === 'right' ? (swift ? g.swift || 0 : 0) + (streak > 0 ? g.streak || 0 : 0) : 0));
  }
  // What an attack adds to a hit. n: which of its hits this is, from 0
  function hitBonus(a, { n = 0, streak = 0, clean = false, low = false } = {}) {
    return (Array.isArray(a.bonus) ? a.bonus[n] : a.bonus) + (a.streak || 0) * Math.min(R.streakMax, streak) + (clean ? a.clean || 0 : 0) + (low ? a.low || 0 : 0);
  }
  // Whatever fights beside you: a part of your attack, without streaks and bonuses
  const palDamage = (hero, part) => Math.max(1, Math.round(stats(hero).attack * part));
  // The same thing has another name in other hands
  const itemFor = (hero, id) => { const it = D.items[id]; return Object.assign({}, it, { name: (it.as || {})[hero.cls] || it.name, line: (it.lines || {})[hero.cls] || it.line }); };
  const price = (hero, thing) => Math.round(thing.price * (1 - stats(hero).thrift));
  const rest = (hero) => { hero.hp = stats(hero).hp; hero.fury = Math.max(hero.fury, R.furyStart); };

  // Returns how many levels were gained
  function gainXP(hero, amount) {
    let ups = 0;
    hero.xp += amount;
    while (hero.xp >= xpNeeded(hero.level)) {
      hero.xp -= xpNeeded(hero.level);
      hero.level++;
      hero.hp = Math.min(stats(hero).hp, hero.hp + R.levelHP);
      ups++;
    }
    return ups;
  }

  function train(hero, what) {
    const before = stats(hero).hp;
    hero.trained[what]++;
    hero.hp += stats(hero).hp - before;
  }

  function equip(hero, id) {
    hero.gear[D.items[id].slot] = id;
    hero.hp = Math.min(hero.hp, stats(hero).hp);
  }

  /* hit: {power, swift, streak, root, double, weak, fire, counter, fury}
     Fire Root, a counter and a Fury attack add up before they multiply, so no combination ends a fight in one hit */
  function damage(hero, hit) {
    const s = stats(hero);
    let d = s.attack * hit.power;
    if (hit.root) d *= s.root;
    if (hit.double) d *= R.doubleRoot;
    if (hit.weak) d *= R.weakSpell;
    if (hit.swift) d *= s.swift;
    d *= 1 + (hit.counter ? R.counter : 0) + (hit.fire ? 1 : 0) + (hit.fury || 0);
    d *= 1 + s.streak * Math.min(R.streakMax, hit.streak || 0);
    return Math.max(1, Math.round(d));
  }
  const blowDamage = (hero, enemy, half) => Math.max(1, Math.round((enemy.damage - stats(hero).armor) * (half ? 0.5 : 1)));
  // A wrong answer costs about half a blow
  const slipDamage = (hero, enemy) => Math.max(1, Math.round(enemy.damage / 2) - Math.floor(stats(hero).armor / 2));

  function enemyFor(id, hero) {
    const e = Object.assign({ id }, D.enemies[id]);
    if (id === 'wisp') {
      const s = sectionOf(hero.step);
      e.hp += s * 30; e.damage += s * 2; e.level = s + 1;
      e.blows = s > 1 ? 2 : 1;
    }
    e.max = e.hp;
    return e;
  }

  // A guardian on the road. Each time it beat you it is a little more worn out
  function guardian(id, hero) {
    const e = enemyFor(id, hero), worn = Math.min(R.wornMost, (hero.worn || {})[id] || 0);
    e.worn = Math.round(worn * R.worn * 100); // in percent
    e.hp = e.max = Math.round(e.hp * (1 - worn * R.worn));
    return e;
  }

  // Creature number n (from 0) of an endless run: small ones, and every few the big one. Each is a bit tougher.
  function endlessFoe(section, n, hero) {
    const N = D.endless, place = D.sections[section], big = n % N.every === N.every - 1;
    const e = enemyFor(big ? place.big : place.small, hero);
    e.big = big;
    e.hp = e.max = Math.round(e.hp * (big ? N.bigHP : 1) * (1 + N.hp * n));
    e.damage = Math.round(e.damage * (1 + N.damage * n));
    return e;
  }

  /* What a place's own road can give at most: every step done Swift. Wisps and endless mode pay from
     a quarter of that on top, and once it is gone there is nothing left to earn. */
  function offer(section) {
    const sum = { xp: 0, gold: 0 };
    D.steps.forEach((st, i) => {
      if (sectionOf(i) !== section) return;
      const e = D.enemies[st.enemy];
      sum.xp += e ? e.xp : R.roadXP * 1.5; sum.gold += e ? e.gold : R.roadGold * 1.5;
    });
    return sum;
  }
  const extraOf = (section) => { const o = offer(section); return { xp: Math.round(o.xp * D.endless.extra), gold: Math.round(o.gold * D.endless.extra) }; };
  function extraLeft(hero, section) {
    const all = extraOf(section), used = hero.extra[section].used;
    return { xp: all.xp - Math.round(all.xp * used), gold: goldFor(hero, all.gold) - goldFor(hero, Math.round(all.gold * used)), none: used >= 1 };
  }
  // Pays a part of the extra. last: this was the end of it
  function payExtra(hero, section, part) {
    const book = hero.extra[section], was = book.used, all = extraOf(section);
    const now = was + part > 0.999 ? 1 : was + part;
    book.used = now;
    const pay = (n, f = (x) => x) => f(Math.round(n * now)) - f(Math.round(n * was)); // so that all the parts add up to the whole
    return { xp: pay(all.xp), gold: pay(all.gold, (x) => goldFor(hero, x)), last: was < 1 && now === 1 };
  }

  // Types of problems the hero can meet in a wisp hunt: everything already seen in fights
  const practice = [['gcf2'], ['tri', 'gtri', 'gcf2'], ['sq', 'sq2', 'gsq', 'tri'], ['atri', 'gtri', 'gsq', 'tri', 'cub']];

  // The kinds you missed come back more often, with new numbers
  function nextType(hero, enemy, rng = Math.random) {
    let table = enemy.types;
    if (enemy.phases) table = enemy.phases[Math.min(enemy.phases.length - 1, Math.floor((1 - enemy.hp / enemy.max) * enemy.phases.length))];
    if (enemy.id === 'wisp') table = Object.fromEntries(practice[sectionOf(hero.step)].map((t) => [t, 1]));
    const extra = enemy.id === 'wisp' ? 4 : 1.5;
    const list = Object.entries(table).map(([t, w]) => [t, w * (1 + extra * Math.min(3, hero.missed[t] || 0))]);
    let roll = rng() * list.reduce((sum, [, w]) => sum + w, 0);
    for (const [t, w] of list) if ((roll -= w) < 0) return t;
    return list[list.length - 1][0];
  }
  const noteMiss = (hero, type) => { hero.missed[type] = Math.min(3, (hero.missed[type] || 0) + 1); };
  const noteClean = (hero, type) => { if (hero.missed[type]) hero.missed[type]--; };

  const goldFor = (hero, base) => Math.round(base * stats(hero).gold);

  // Three things to choose from after a fight: gear you don't own yet, then potions
  function loot(hero, enemy, rng = Math.random) {
    const top = enemy.boss ? 3 : sectionOf(hero.step);
    const pool = Object.keys(D.items).filter((id) => D.items[id].tier <= top && !hero.owned.includes(id) && useful(hero, D.items[id]));
    const picks = [];
    while (pool.length && picks.length < 2) {
      // later gear is a little more likely than early gear
      const weights = pool.map((id) => 1 + D.items[id].tier * 1.5);
      let roll = rng() * weights.reduce((a, b) => a + b, 0), i = 0;
      while ((roll -= weights[i]) >= 0 && i < pool.length - 1) i++;
      picks.push({ item: pool.splice(i, 1)[0] });
    }
    const names = potionsFor(hero);
    while (picks.length < 3) picks.push({ potion: names[Math.floor(rng() * names.length)], count: 2 });
    return picks;
  }

  const shop = (hero) => Object.keys(D.items).filter((id) => D.items[id].tier <= sectionOf(hero.step) && !hero.owned.includes(id) && useful(hero, D.items[id]));

  return {
    newHero, revive, stats, timeFor, xpNeeded, sectionOf, spellsKnown, attacksKnown, addFury, rest, gainXP, train, equip, damage, blowDamage, slipDamage,
    enemyFor, nextType, noteMiss, noteClean, goldFor, loot, shop,
    guardian, gain, hitBonus, palDamage, itemFor, price, pace, timed, dodgeTime, useful, trainingFor, potionsFor, endlessFoe, offer, extraOf, extraLeft, payExtra,
  };
});
