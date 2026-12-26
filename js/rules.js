/* AlgeRPG: the rules around the fights. Stats, gear, levels, shops, what waits on the road, and which problem comes next.
   The fights themselves are in fight.js. No page code in here, so the tests can play whole journeys. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./data.js'), require('./math.js'), require('./items.js'), require('./shop.js'));
  else root.TU_Rules = make(root.TU_Data, root.TU_Math, root.TU_Items, root.TU_Shop);
})(typeof self !== 'undefined' ? self : this, function (D, M, I, S) {
  'use strict';
  const R = D.rules, STEPS = D.steps.length, PLACE = STEPS / 4, SLOTS = ['main', 'off', 'chest', 'head', 'feet', 'charm'];
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), obj = (v) => (v && typeof v === 'object' ? v : {});
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];
  // One of several, by weight: [[thing, weight], ...]
  function weigh(list, rng) { let roll = rng() * list.reduce((n, [, w]) => n + w, 0); for (const [x, w] of list) if ((roll -= w) < 0) return x; return list[list.length - 1][0]; }

  /* ---------- a hero ----------
     way: how many of the 32 steps are done. points: what the levels added to the class's own points. free: points not given away yet.
     wear: what is worn, by slot. bag: everything owned, packed (see pack). miss: the shop's count of items that weren't rare.
     shelf: what the camp sells, beaten: creatures since it was filled. next: the creature that waits on the road.
     step and gear are only there for others: the arena and the maker's sheet know the road of 12 steps and the old gear. */
  function newHero(cls = 'barbarian', look = 'him', name = '') {
    const first = I.byName[D.classes[cls].first].id;
    const hero = {
      v: 2, cls, look, name, level: 1, xp: 0, gold: 20, way: 0, step: 0, atCamp: true, pace: 'standard',
      points: { might: 0, fort: 0, nimble: 0, wits: 0, luck: 0 }, free: 0,
      wear: { main: first, off: null, chest: null, head: null, feet: null, charm: null }, gear: {},
      bag: pack([first]), miss: S.fresh(), shelf: null, beaten: 0, next: null,
      potions: { draught: 2, sand: 1, fire: 0, stone: 0, feather: 1 },
      fury: R.furyStart, missed: {}, seen: {}, won: false,
      extra: D.sections.map(() => ({ used: 0, best: 0 })), // endless mode, per place: part of the extra XP taken, longest run
      tally: { right: 0, wrong: 0, swift: 0, dodged: 0, blows: 0, falls: 0, rages: 0, seconds: 0, bestStreak: 0 },
    };
    hero.hp = stats(hero).hp;
    return settle(hero);
  }

  /* The bag as short text, because the sheet takes no long lists: every thing is its number in two letters, 20 of them in a line */
  const two = (n) => n.toString(36).padStart(2, '0');
  function pack(ids) { const s = Array.from(new Set(ids)).filter((id) => I.byId[id]).map((id) => two(I.byId[id].n)).join(''); return s.match(/.{1,40}/g) || []; }
  function unpack(lines) { const out = []; for (const l of Array.isArray(lines) ? lines : []) for (const c of String(l).match(/[0-9a-z]{2}/g) || []) { const it = I.items[parseInt(c, 36)]; if (it && !out.includes(it.id)) out.push(it.id); } return out; }
  const owned = (hero) => unpack(hero.bag);
  function own(hero, id) { const all = owned(hero); if (!all.includes(id)) hero.bag = pack(all.concat(id)); }

  /* ---------- the road ---------- */
  const sectionOf = (way) => Math.min(3, Math.floor(way / PLACE));
  const spellsKnown = (hero) => Object.keys(D.spells).filter((id) => D.spells[id].section <= sectionOf(hero.way));
  // Halfway through each place there is a campfire: rest, but no shop
  const atFire = (way) => way % PLACE === PLACE / 2 && way < STEPS;
  // The same place on the road of 12. Half a step more, so that a game from before the longer road knows it can't play this one
  const oldStep = (way) => { if (way >= STEPS) return 12; const r = way % PLACE; return Math.floor(way / PLACE) * 3 + (r < 4 ? 0 : r < 7 ? 1 : 2) + 0.5; };
  const newWay = (step) => (step >= 12 ? STEPS : Math.floor(step / 3) * PLACE + [0, 4, 7][Math.floor(step) % 3]);

  /* ---------- how this hero would look in the arena ---------- */
  function oldGear(hero) {
    const at = (slot) => I.byId[hero.wear[slot]], rank = (it) => it.place + (it.rarity > 1 ? 1 : 0), main = at('main'), chest = at('chest'), feet = at('feet');
    return { weapon: !main || main.name === D.classes[hero.cls].first ? 'club' : main.type === 'two' && rank(main) < 3 ? 'axe' : ['sword', 'rapier', 'sickle', 'moonsteel', 'moonsteel'][rank(main)],
      armor: chest ? ['bark', 'ringmail', 'briar', 'briar', 'briar'][rank(chest)] : null, boots: feet ? ['soft', 'fox', 'wind', 'wind', 'wind'][rank(feet)] : null, charm: null };
  }
  // Before every save
  function settle(hero) { hero.v = 2; hero.step = oldStep(hero.way); hero.gear = oldGear(hero); return hero; }

  /* ---------- journeys from before the longer road ----------
     Everything they had becomes its nearest match: the place on the road, the gear, and every training one point in a stat. */
  const became = {
    barbarian: { sword: 'Iron Sword', rapier: 'Thorn Blade', axe: 'Oakheart Axe', sickle: 'Root Sickle', moonsteel: 'Moonsteel Blade' },
    magician: { sword: 'Crooked Staff', rapier: 'Toadstool Wand', axe: 'Humming Staff', sickle: 'Starlit Wand', moonsteel: 'Ember Wand' },
    ranger: { sword: 'Ash Bow', rapier: 'Poacher\'s Hand Crossbow', axe: 'Thornwood Bow', sickle: 'Moth Needles', moonsteel: 'Dragonbreath Crossbow' },
    thief: { sword: 'Hunter\'s Knife', rapier: 'Fernwrapped Dagger', axe: 'Boar Hunter\'s Crossbow', sickle: 'Duelist\'s Rapier', moonsteel: 'Twin Moon Blade' },
    tinkerer: { sword: 'Crooked Staff', rapier: 'Toadstool Wand', axe: 'Humming Staff', sickle: 'Starlit Wand', moonsteel: 'Ember Wand' },
  };
  const same = { bark: 'Bark Vest', ringmail: 'Ringmail', briar: 'Briar Mail', soft: 'Soft Boots', fox: 'Fox Boots', wind: 'Wind Boots', sandcharm: 'Sand Charm', acorn: 'Lucky Acorn', candle: 'Long Candle', ember: 'Ember Ring', hourglass: 'Great Hourglass' };
  const nowIs = (cls, id) => { const name = id === 'club' ? D.classes[cls].first : became[cls][id] || same[id]; return name ? I.byName[name].id : null; };
  const isOld = (d) => !!d && !(d.v >= 2);
  function renew(d) {
    const h = Object.assign({}, d), c = D.classes[d.cls], t = obj(d.trained), n = (v) => (Number.isInteger(v) && v > 0 ? v : 0), best = c.magic ? 'wits' : d.cls === 'barbarian' ? 'might' : 'nimble';
    h.v = 2; h.way = newWay(d.step); h.points = { might: 0, fort: n(t.vigor), nimble: n(t.grace), wits: n(t.mind), luck: 0 }; h.points[best] += n(t.might); h.free = 0;
    const ids = (Array.isArray(d.owned) ? d.owned : []).concat(Object.values(obj(d.gear)), 'club').filter((id) => has(D.items, id)).map((id) => nowIs(d.cls, id)), g = obj(d.gear), worn = (id) => (has(D.items, id) ? nowIs(d.cls, id) : null);
    h.wear = { main: worn(g.weapon) || nowIs(d.cls, 'club'), off: null, chest: worn(g.armor), head: null, feet: worn(g.boots), charm: worn(g.charm) };
    h.bag = pack(ids); h.miss = S.fresh(); h.shelf = null; h.beaten = 0; h.next = null;
    delete h.trained; delete h.owned;
    return settle(h);
  }

  /* A journey that comes from outside this browser. Everything is checked and rebuilt, so only what the game knows gets in.
     Returns null when it isn't a journey this game can play. */
  function revive(d) {
    const num = (v, most, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : or), int = (v, most) => Math.floor(num(v, most));
    if (!d || typeof d !== 'object' || !has(D.classes, d.cls) || !Number.isInteger(d.level) || d.level < 1 || d.level > 999 || !(d.step >= 0 && d.step <= 12)) return null;
    if (isOld(d)) { if (!Number.isInteger(d.step)) return null; d = renew(d); }
    if (d.v !== 2 || !Number.isInteger(d.way) || d.way < 0 || d.way > STEPS) return null;
    const h = newHero(d.cls, d.look === 'her' ? 'her' : 'him', Array.from(typeof d.name === 'string' ? d.name.replace(/[\u0000-\u001f\u007f]/g, '') : '').slice(0, 14).join('').trim());
    const copy = (from, to, most) => { for (const k of Object.keys(to)) to[k] = num(obj(from)[k], most, 0); };
    Object.assign(h, { level: d.level, way: d.way, xp: num(d.xp, 1e9), gold: num(d.gold, 1e9), atCamp: !!d.atCamp, won: !!d.won, fury: num(d.fury, 8), pace: has(D.paces, d.pace) ? d.pace : d.relaxed ? 'relaxed' : 'standard' });
    copy(d.points, h.points, 999); copy(d.potions, h.potions, 9999); copy(d.tally, h.tally, 1e9); copy(d.miss, h.miss, 1e6);
    // no more points than the levels gave
    for (const k of Object.keys(h.points)) h.points[k] = Math.floor(h.points[k]);
    let spent = Object.values(h.points).reduce((a, b) => a + b, 0);
    if (spent > h.level - 1) { h.points = { might: 0, fort: 0, nimble: 0, wits: 0, luck: 0 }; spent = 0; }
    h.free = h.level - 1 - spent;
    const bag = unpack(d.bag), wear = obj(d.wear);
    for (const slot of SLOTS) { const it = has(I.byId, wear[slot]) ? I.byId[wear[slot]] : null; h.wear[slot] = it && it.slot === slot ? it.id : null; }
    if (h.wear.main && I.byId[h.wear.main].type === 'two') h.wear.off = null;
    h.bag = pack(bag.concat(owned(h), Object.values(h.wear).filter(Boolean)));
    for (const t of M.types) if (num(obj(d.missed)[t], 3) || obj(d.missed)[t] === 0) h.missed[t] = num(obj(d.missed)[t], 3);
    for (const k of Object.keys(obj(d.seen)).slice(0, 60)) if (/^\w{1,24}$/.test(k) && d.seen[k]) h.seen[k] = true;
    h.extra = D.sections.map((_, i) => { const e = obj(obj(d.extra)[i]); return { used: num(e.used, 1), best: num(e.best, 1e6) }; });
    if (d.worn) { h.worn = {}; for (const k of Object.keys(D.enemies)) if (num(obj(d.worn)[k], 999)) h.worn[k] = num(d.worn[k], 999); }
    h.beaten = int(d.beaten, 99);
    if (d.shelf) { const s = obj(d.shelf); h.shelf = { place: int(s.place, 3), things: pack(unpack(s.things)) }; }
    if (d.next) { const f = obj(d.next), e = has(D.enemies, f.id) ? D.enemies[f.id] : null; if (e && !e.guardian && !e.wisp && e.place === sectionOf(h.way)) h.next = { id: f.id, fx: (Array.isArray(f.fx) ? f.fx : []).filter((x) => has(D.effects, x)).slice(0, 2) }; }
    if (num(d.savedAt, 1e14)) h.savedAt = num(d.savedAt, 1e14);
    if (/^[a-z0-9]{6,20}$/.test(d.id)) h.id = d.id;
    h.hp = Math.max(1, num(d.hp, stats(h).hp, stats(h).hp));
    return settle(h);
  }

  /* ---------- what class, level, points and gear add up to ---------- */
  const caster = (hero) => !!D.classes[hero.cls].magic;
  const hitOnly = ['burn', 'fire', 'pierce', 'seeing', 'leech', 'hitGold', 'noheal', 'chill', 'lastWord', 'quickSecond', 'halfAnyway']; // on a second weapon these belong to its own hit
  function merge(into, code) {
    for (const [k, v] of Object.entries(code || {})) {
      if (k === 'against') into.against = (into.against || []).concat(v);
      else if (k === 'per' || k === 'hpPer' || k === 'stat') { into[k] = Object.assign({}, into[k]); for (const [s, n] of Object.entries(v)) into[k][s] = (into[k][s] || 0) + n; }
      else into[k] = (into[k] || 0) + v;
    }
    return into;
  }
  // tied: the off-hand can't be used right now
  function stats(hero, { wear = hero.wear, tied = false } = {}) {
    const c = D.classes[hero.cls], worn = Object.fromEntries(SLOTS.map((s) => [s, I.byId[wear[s]] || null])), up = hero.level - 1;
    if (tied || (worn.main && worn.main.type === 'two')) worn.off = null;
    const main = worn.main, off = worn.off, does = {};
    for (const it of Object.values(worn)) if (it && it.code) merge(does, it === off && it.type === 'off' ? Object.fromEntries(Object.entries(it.code).filter(([k]) => !hitOnly.includes(k))) : it.code);
    // the stats themselves
    const s = {}; for (const k of Object.keys(D.stats)) s[k] = c.points[k] + hero.points[k] + ((does.stat || {})[k] || 0);
    for (const it of Object.values(worn)) if (it) { if (it.fort) { s.fort += it.fort; if (it.stat && it.stat !== 'fort') s[it.stat] += it.bonus; } else if (it.stat) s[it.stat] += it.bonus; }
    if (does.luckTwice) s.luck *= 2;
    if (does.allEqual) { const best = Math.max(...Object.values(s)); for (const k of Object.keys(s)) s[k] = best; }
    // attack: what every right answer hits for
    const magic = caster(hero), kind = main ? main.kind : magic ? 'arcane' : 'melee', per = (map) => Object.entries(map || {}).reduce((n, [k, v]) => n + s[k] * v, 0);
    const from = magic ? (kind === 'arcane' ? 'wits' : null) : kind === 'melee' ? (main && main.light && s.nimble > s.might ? 'nimble' : 'might') : kind === 'ranged' ? 'nimble' : null;
    const base = from ? s[from] * R.perPoint + up * R.levelAttack + (kind === 'ranged' ? c.trait.ranged || 0 : 0) : 0;
    const alone = Math.max(1, base + (main && main.value ? main.value : 0) + per(does.per)), pair = !!off && off.type === 'off';
    const spell = kind === 'arcane', hpOf = (it) => (it && !it.fort && (it.type === 'chest' || it.type === 'head') ? it.value || 0 : 0);
    return Object.assign(s, {
      does, kind, from, base, alone, spell, pair, attack: pair ? Math.max(1, alone - R.pairLess) : alone, main, worn,
      off: pair ? { attack: off.value, kind: off.kind, does: off.code || {}, item: off } : null,
      hp: R.baseHP + s.fort * R.perFort + up * R.levelHP + hpOf(worn.chest) + hpOf(worn.head) + (does.hp || 0) + per(does.hpPer),
      shield: off && off.type === 'shield' ? off.value : 0,
      time: 1 + s.wits * R.wit + (does.time || 0), dodge: (worn.feet ? worn.feet.value || 0 : 0) + (does.dodge || 0), window: R.swiftWindow + (does.window || 0),
      streak: R.streakStep * (1 + (does.streak || 0)), lucky: s.luck * R.luckyChance, smaller: s.might * R.smaller,
      gold: 1 + s.luck * R.luckyGold + (does.gold || 0) + (c.trait.gold || 0), thrift: (c.trait.thrift || 0) + (does.thrift || 0),
      most: does.mantle ? 8 : R.furyMax, start: does.mantle ? 8 : Math.min(R.furyMax, R.furyStart + (does.start || 0)),
    });
  }

  /* ---------- time and pace ---------- */
  const pace = (hero) => D.paces[hero.pace] || D.paces.standard;
  const timed = (hero) => !pace(hero).free;
  const timeFor = (hero, base) => Math.round(base * stats(hero).time * pace(hero).time);
  // Without a timer, things that only help against the clock are left out
  const useful = (hero, thing) => timed(hero) || !thing.timed;
  const potionsFor = (hero) => Object.keys(D.potions).filter((id) => useful(hero, D.potions[id]));
  /* How hard a dodge question is, from 1 to 7: the place makes it harder, every 3 points of Nimbleness make it a step easier */
  const start = [2, 3, 5, 6], column = (n) => (n < 3 ? 0 : n < 6 ? 1 : n < 9 ? 2 : n < 12 ? 3 : 4);
  const dodgeStep = (nimble, place) => Math.max(1, start[place] - column(nimble));

  /* ---------- levels ---------- */
  const xpNeeded = (level) => R.xpBase + level * R.xpStep;
  const attacksKnown = (hero) => Object.keys(D.attacks).filter((id) => D.attacks[id].cls === hero.cls && D.attacks[id].level <= hero.level);
  // Returns how many levels were gained. Every one brings a point to give away
  function gainXP(hero, amount) {
    let ups = 0;
    hero.xp += amount;
    while (hero.xp >= xpNeeded(hero.level)) {
      hero.xp -= xpNeeded(hero.level); hero.level++; hero.free++; ups++;
      hero.hp = Math.min(stats(hero).hp, hero.hp + R.levelHP);
    }
    return ups;
  }
  function givePoint(hero, stat) {
    if (hero.free < 1 || !has(D.stats, stat)) return false;
    const before = stats(hero).hp;
    hero.free--; hero.points[stat]++; hero.hp += stats(hero).hp - before;
    return true;
  }
  const addFury = (hero, n) => { hero.fury = Math.max(0, Math.min(stats(hero).most, hero.fury + n)); };
  const rest = (hero) => { hero.hp = stats(hero).hp; };

  /* ---------- gear ---------- */
  const item = (id) => I.byId[id] || null;
  // Why it can't be put on right now, or ''
  const cantWear = (hero, id) => { const it = I.byId[id], main = I.byId[hero.wear.main]; return it.slot === 'off' && main && main.type === 'two' ? `${main.name} needs both hands` : ''; };
  function equip(hero, id) {
    const it = I.byId[id]; if (cantWear(hero, id)) return false;
    const hurt = stats(hero).hp - hero.hp;
    hero.wear[it.slot] = id;
    if (it.type === 'two') hero.wear.off = null;
    hero.hp = Math.max(1, stats(hero).hp - hurt); // the same wounds under another coat
    return true;
  }
  function takeOff(hero, slot) { const hurt = stats(hero).hp - hero.hp; hero.wear[slot] = null; hero.hp = Math.max(1, stats(hero).hp - hurt); }
  const price = (hero, thing) => Math.max(1, Math.round(thing.price * (1 - Math.min(0.5, stats(hero).thrift))));
  const goldFor = (hero, base) => Math.round(base * stats(hero).gold);

  /* ---------- what a camp sells ---------- */
  const kindsOnShelf = [['main', 26], ['off', 16], ['chest', 15], ['head', 14], ['feet', 13], ['charm', 16]];
  // One thing of this rarity from this place, not one of those. Most weapons suit the hero
  function find(hero, rarity, place, not, rng) {
    for (const p of [place, place - 1, place - 2]) {
      const all = p < 0 ? [] : I.items.filter((it) => it.rarity === rarity && it.place === p && !not.includes(it.id) && useful(hero, it));
      if (!all.length) continue;
      const suit = rng() < 0.85, fits = (it) => !suit || I.suits(it, hero.cls);
      const slot = weigh(kindsOnShelf.map(([s, w]) => [s, all.some((it) => it.slot === s && fits(it)) ? w : 0]).concat([['any', 0.001]]), rng), some = all.filter((it) => it.slot === slot && fits(it));
      return pick(some.length ? some : all, rng);
    }
    return null;
  }
  function stock(hero, rng = Math.random) {
    const place = sectionOf(hero.way), s = stats(hero), mine = owned(hero), out = [], many = S.SHELF + (D.classes[hero.cls].trait.shelf || 0) + (s.does.shelf || 0), not = () => mine.concat(out);
    for (const name of D.places[place].fixed) { const it = I.byName[name]; if (!mine.includes(it.id) && useful(hero, it)) out.push(it.id); }
    const fixed = out.length;
    for (let n = 0; n < many; n++) {
      let r = I.rarities.indexOf(S.draw(hero.miss, place, rng, s.does.rareOften || 0));
      if (s.does.rareSure && n === many - 1 && !out.slice(fixed).some((id) => I.byId[id].rarity > 1)) r = Math.max(2, r);
      const from = place && rng() < 0.2 ? place - 1 : place; // now and then something from the place before
      let it = null; for (; !it && r >= 0; r--) it = find(hero, r, from, not(), rng) || find(hero, r, place, not(), rng);
      if (it) out.push(it.id);
    }
    hero.shelf = { place, things: pack(out) }; hero.beaten = 0;
    return out;
  }
  // What the camp sells now. It is filled again in a new place and after every 4 creatures
  function shop(hero, rng = Math.random) {
    if (!hero.shelf || hero.shelf.place !== sectionOf(hero.way) || hero.beaten >= R.fresh) stock(hero, rng);
    const mine = owned(hero); return unpack(hero.shelf.things).filter((id) => !mine.includes(id));
  }

  // Three things to choose from after a guardian: two pieces of gear, better than from a shelf, and potions
  function loot(hero, foe, rng = Math.random) {
    const picks = [], mine = owned(hero), place = foe.place;
    for (let n = 0; n < 2; n++) {
      let r = I.rarities.indexOf(S.guard(place, rng)), it = null;
      for (; !it && r >= 0; r--) it = find(hero, r, place, mine.concat(picks.map((p) => p.item)), rng);
      if (it) picks.push({ item: it.id });
    }
    const names = potionsFor(hero);
    while (picks.length < 3) picks.push({ potion: pick(names, rng), count: 2 });
    return picks;
  }

  /* ---------- who waits on the road ---------- */
  const beasts = (place) => Object.keys(D.enemies).filter((id) => D.enemies[id].place === place && !D.enemies[id].guardian && !D.enemies[id].wisp);
  // An ordinary creature of a place, sometimes with an effect or two
  function meet(place, hero, rng = Math.random) {
    const id = pick(beasts(place), rng), fx = [], P = D.places[place];
    if (!D.enemies[id].fx && rng() < P.odds) {
      const can = () => Object.keys(D.effects).filter((k) => { const e = D.effects[k]; return e.from <= place && (timed(hero) || !e.clock) && !fx.includes(k) && !(e.not || []).some((x) => fx.includes(x)) && !fx.some((x) => (D.effects[x].not || []).includes(k)); });
      fx.push(pick(can(), rng)); if (rng() < P.two) fx.push(pick(can(), rng));
    }
    return { id, fx };
  }
  // The same one stays until it is beaten, also after a break
  function waiting(hero, rng = Math.random) {
    const step = D.steps[hero.way]; if (!step || step.kind !== 'beast') return null;
    if (!hero.next || D.enemies[hero.next.id].place !== sectionOf(hero.way)) hero.next = meet(sectionOf(hero.way), hero, rng);
    return hero.next;
  }

  /* An enemy as it stands in front of you. more: effects from the pool. */
  function foe(id, hero, more = [], harder = 1, hurts = 1) {
    const d = D.enemies[id], place = d.wisp ? sectionOf(hero.way) : d.place, P = D.places[place], clock = timed(hero);
    const fx = (d.fx || []).concat(more).filter((k) => clock || !D.effects[k].clock), on = (k) => fx.includes(k);
    const e = {
      id, place, name: [...more.map((k) => D.effects[k].name), d.name].join(' '), plain: d.name, intro: d.intro, trait: d.trait || '', wrong: d.wrong || '', fx, guardian: !!d.guardian, boss: !!d.boss, wisp: !!d.wisp,
      hp: d.guardian ? d.hp : P.hp * (d.size || 1), blows: d.blows, damage: d.damage, quick: P.quick - (on('dusty') ? R.dust : 0), flies: !!d.flies, types: d.wisp ? {} : d.types || P.types, phases: d.phases || null,
      xp: d.guardian ? d.xp : P.xp, gold: d.guardian ? d.gold : P.gold, carry: d.guardian ? d.carry : P.carry, twist: d.twist || null, heals: d.heals || 0, heads: d.heads || 0,
      sure: d.sure || (on('frosty') ? { el: 'frost', name: 'Frost', damage: P.sure, every: 3, from: 1 } : on('burning') ? { el: 'fire', name: 'Fire', damage: P.sure, every: 3, from: 1 } : null),
      shell: on('shelled') ? P.shell : 0, spikes: on('spiky') ? R.spikes : 0, image: on('mirrored') ? 1 : 0,
    };
    if (d.wisp) { e.hp = P.hp * 0.7; e.damage += place * 2; e.blows = place > 1 ? 2 : 1; }
    e.gold *= 1 + R.fxGold * more.length; if (on('lucky')) { e.hp *= 1.25; e.gold *= 2; }
    e.damage *= hurts; if (on('quick')) e.blows++;
    if (on('heavy')) { e.damage *= e.blows * R.heavy; e.blows = 1; }
    e.hp = e.max = Math.round(e.hp * harder); e.damage = Math.round(e.damage); e.gold = Math.round(e.gold);
    if (on('healing')) e.heals = Math.round(e.max * R.healing);
    e.slip = d.slip ? Math.round(d.slip * hurts) : 0;
    return e;
  }
  // A guardian on the road. Each time it beat you it is a little more worn out
  function guardian(id, hero) {
    const worn = Math.min(R.wornMost, (hero.worn || {})[id] || 0), e = foe(id, hero, [], 1 - worn * R.worn);
    e.worn = Math.round(worn * R.worn * 100); // in percent
    return e;
  }
  // Creature number n (from 0) of an endless run: the ones that live there, and every few the guardian. Each is a bit tougher
  function endlessFoe(place, n, hero, next = null, rng = Math.random) {
    const N = D.endless, big = n % N.every === N.every - 1, who = next || meet(place, hero, rng);
    const e = big ? foe(D.sections[place].big, hero, [], N.bigHP * (1 + N.hp * n), 1 + N.damage * n) : foe(who.id, hero, who.fx, 1 + N.hp * n, 1 + N.damage * n);
    e.big = big; if (big) e.gold = D.places[place].gold * 2;
    return e;
  }

  /* What a place's own road gives in XP at most: every step done Swift. Wisps and endless mode pay from a quarter of that on top,
     and once it is gone there is no more. Gold never runs out. */
  function offer(section) {
    let xp = 0;
    D.steps.forEach((st, i) => { if (sectionOf(i) === section) xp += st.kind === 'fight' ? D.enemies[st.enemy].xp : st.kind === 'beast' ? D.places[section].xp : R.roadXP * 1.5; });
    return { xp };
  }
  const extraOf = (section) => ({ xp: Math.round(offer(section).xp * D.endless.extra) });
  function extraLeft(hero, section) { const all = extraOf(section).xp, used = hero.extra[section].used; return { xp: all - Math.round(all * used), none: used >= 1 }; }
  // Pays a part of the extra. last: this was the end of it
  function payExtra(hero, section, part) {
    const book = hero.extra[section], was = book.used, all = extraOf(section).xp, now = was + part > 0.999 ? 1 : was + part;
    book.used = now;
    return { xp: Math.round(all * now) - Math.round(all * was), last: was < 1 && now === 1 }; // so that all the parts add up to the whole
  }

  /* ---------- which problem comes next ---------- */
  // Types of problems the hero can meet in a wisp hunt: everything already seen in fights
  const practice = [['gcf2'], ['tri', 'gtri', 'gcf2'], ['sq', 'sq2', 'gsq', 'tri'], ['atri', 'gtri', 'gsq', 'tri', 'cub']];
  // The kinds you missed come back more often, with new numbers
  function nextType(hero, e, rng = Math.random) {
    let table = e.types;
    if (e.phases) table = e.phases[Math.min(e.phases.length - 1, Math.floor((1 - e.hp / e.max) * e.phases.length))];
    if (e.wisp) table = Object.fromEntries(practice[sectionOf(hero.way)].map((t) => [t, 1]));
    const extra = e.wisp ? 4 : 1.5;
    return weigh(Object.entries(table).map(([t, w]) => [t, w * (1 + extra * Math.min(3, hero.missed[t] || 0))]), rng);
  }
  const noteMiss = (hero, type) => { hero.missed[type] = Math.min(3, (hero.missed[type] || 0) + 1); };
  const noteClean = (hero, type) => { if (hero.missed[type]) hero.missed[type]--; };

  return {
    STEPS, SLOTS, newHero, settle, isOld, renew, revive, pack, unpack, owned, own, item, stats, caster, pace, timed, timeFor, useful, potionsFor, dodgeStep, oldStep, newWay, atFire,
    sectionOf, spellsKnown, xpNeeded, attacksKnown, gainXP, givePoint, addFury, rest, cantWear, equip, takeOff, price, goldFor, stock, shop, loot, beasts, meet, waiting,
    foe, guardian, endlessFoe, offer, extraOf, extraLeft, payExtra, nextType, noteMiss, noteClean, pick, suits: I.suits,
  };
});
