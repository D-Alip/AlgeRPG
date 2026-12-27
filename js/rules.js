/* AlgeRPG: the rules around the fights. Stats, gear and how it wears out, levels, beds, shops, what waits on the road,
   who you meet there, what the hero knows about creatures, and which problem comes next.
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
     wear: what is worn, by slot. bag: everything owned, packed (see pack), life: how much of each is left. fix: what is being repaired.
     miss: the shop's count of items that weren't rare. shelf: what the camp sells, beaten: creatures since it was filled.
     next: the creature that waits on the road. back: beaten ones that returned, near: where the hero stands on the way back from a camp.
     camp: the camp the hero is in. tired: fights since the last bed, left: energy after the last one. deep: wounds deeper than the health
     that is left, after taking gear off. walked: steps since somebody was met on the road, guest: who stands there now.
     book: what is known of each creature (see KNOW), known: of each effect, 1 its name, 2 what it does, 3 what helps. log: the last 40 fights.
     step and gear are only there for others: the arena and the maker's sheet know the road of 12 steps and the old gear. */
  function newHero(cls = 'barbarian', look = 'him', name = '') {
    const first = I.byName[D.classes[cls].first].id;
    const hero = {
      v: 3, cls, look, name, level: 1, xp: 0, gold: 20, way: 0, step: 0, atCamp: true, pace: 'standard',
      points: { might: 0, fort: 0, nimble: 0, wits: 0, luck: 0 }, free: 0,
      wear: { main: first, off: null, chest: null, head: null, feet: null, charm: null }, gear: {},
      bag: [], life: [], fix: [], miss: S.fresh(), shelf: null, beaten: 0, next: null, back: [], near: null, camp: 0, tired: 0, left: 0, deep: 0, walked: 0, guest: null,
      potions: { draught: 2, sand: 1, fire: 0, stone: 0, feather: 1 },
      fury: R.furyStart, missed: {}, seen: {}, won: false, book: {}, known: {}, log: [], pend: [],
      extra: D.sections.map(() => ({ used: 0, best: 0 })), // endless mode, per place: part of the extra XP taken, longest run
      tally: { right: 0, wrong: 0, swift: 0, dodged: 0, blows: 0, falls: 0, rages: 0, seconds: 0, bestStreak: 0, perfect: 0, parried: 0, beds: 0, broken: 0 },
    };
    own(hero, first);
    hero.hp = stats(hero).hp;
    return settle(hero);
  }

  /* The bag as short text, because the sheet takes no long lists: every thing is its number in two letters, 20 of them in a line */
  const two = (n) => n.toString(36).padStart(2, '0');
  function pack(ids) { const s = Array.from(new Set(ids)).filter((id) => I.byId[id]).map((id) => two(I.byId[id].n)).join(''); return s.match(/.{1,40}/g) || []; }
  function unpack(lines) { const out = []; for (const l of Array.isArray(lines) ? lines : []) for (const c of String(l).match(/[0-9a-z]{2}/g) || []) { const it = I.items[parseInt(c, 36)]; if (it && !out.includes(it.id)) out.push(it.id); } return out; }

  /* ---------- gear wears out ----------
     Every thing has a life of its own: the most it can have is rolled when it is made, now is what is left. In the save both stand in
     three letters, in the order of the bag: how far the most is above the least for its kind, and now. At 0 it is broken. */
  const LETTERS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lifeOf = (it) => R.life[it.type === 'feet' ? 'feet' : it.type === 'charm' ? 'charm' : 'gear'][it.rarity];
  const roll = (it, rng) => { const [lo, hi] = lifeOf(it); return lo + Math.floor(rng() * (hi - lo + 1)); };
  let kept = { key: null, map: null };
  function things(hero) {
    const key = hero.bag.join('') + ':' + hero.life.join(''); if (kept.key === key) return kept.map;
    const map = new Map(), life = hero.life.join('');
    unpack(hero.bag).forEach((id, i) => { const c = life.slice(i * 3, i * 3 + 3), [lo, hi] = lifeOf(I.byId[id]), most = c.length < 3 ? hi : Math.min(hi, lo + Math.max(0, LETTERS.indexOf(c[0]))), now = parseInt(c.slice(1), 36); map.set(id, { now: Number.isFinite(now) && c.length === 3 ? Math.min(most, now) : most, most }); });
    kept = { key, map }; return map;
  }
  function putThings(hero, map) {
    const ids = I.items.filter((it) => map.has(it.id)).map((it) => it.id); // one order, so that packing twice gives the same
    hero.bag = pack(ids); hero.life = ids.map((id) => { const t = map.get(id); return LETTERS[t.most - lifeOf(I.byId[id])[0]] + two(t.now); }).join('').match(/.{1,39}/g) || [];
  }
  const owned = (hero) => Array.from(things(hero).keys());
  const lifeLeft = (hero, id) => things(hero).get(id) || null;
  // share: how much of its life is left, from 0 to 1
  function own(hero, id, { share = 1, most = 0, rng = Math.random } = {}) {
    if (things(hero).has(id)) return;
    const map = new Map(things(hero)), it = I.byId[id], [lo, hi] = lifeOf(it), m = most ? Math.max(lo, Math.min(hi, most)) : roll(it, rng);
    map.set(id, { most: m, now: Math.max(share > 0 ? 1 : 0, Math.min(m, Math.round(m * share))) }); putThings(hero, map);
  }
  function lose(hero, id) { const map = new Map(things(hero)); map.delete(id); putThings(hero, map); }
  const part = (hero, id) => { const t = lifeLeft(hero, id); return t ? t.now / t.most : 1; };
  const broken = (hero, id) => { const t = lifeLeft(hero, id); return !!t && t.now <= 0; };
  // Below half of its life, its numbers are only three quarters
  const strength = (hero, id) => (part(hero, id) < 0.5 ? R.weak : 1);
  /* After a fight: worn is { id: how much }. What reaches 0 breaks and comes off. Returns what broke, and what just got weak */
  function wearDown(hero, worn) {
    const out = { broke: [], weak: [] }, map = new Map(things(hero));
    out.gear = ['main', 'off', 'chest', 'head', 'feet', 'charm'].map((slot) => hero.wear[slot]).filter((id) => id && map.has(id)).map((id) => ({ id, was: map.get(id).now, now: map.get(id).now, most: map.get(id).most })); // for the report: what was worn
    for (const [id, n] of Object.entries(worn)) {
      const t = map.get(id); if (!t || !(n > 0) || t.now <= 0) continue;
      const now = Math.max(0, t.now - n); if (!now) out.broke.push(id); else if (now / t.most < 0.5 && t.now / t.most >= 0.5) out.weak.push(id);
      map.set(id, { most: t.most, now });
    }
    putThings(hero, map); for (const g of out.gear) g.now = map.get(g.id).now;
    for (const id of out.broke) { hero.tally.broken++; const slot = I.byId[id].slot; if (hero.wear[slot] === id) hero.wear[slot] = null; }
    hero.hp = Math.min(hero.hp, stats(hero).hp);
    return out;
  }
  // Repairs. A broken thing costs twice as much and stays with the smith for one fight or one rest; then it waits at that camp
  function repairPrice(hero, id) { const t = lifeLeft(hero, id); if (!t || t.now >= t.most) return 0; const full = price(hero, I.byId[id]) * R.repair; return Math.max(1, Math.round(t.now ? full * (1 - t.now / t.most) : full * 2)); }
  function repair(hero, id) {
    const cost = repairPrice(hero, id), t = lifeLeft(hero, id); if (!cost) return false;
    if (!t.now) { if (hero.fix.length >= 40) return false; lose(hero, id); hero.fix.push(two(I.byId[id].n) + two(t.most) + hero.camp + '0'); } else { const map = new Map(things(hero)); const fine = hero.hp >= stats(hero).hp; map.set(id, { most: t.most, now: t.most }); putThings(hero, map); const most = stats(hero).hp; hero.hp = fine ? most : Math.min(hero.hp, most); }
    hero.gold -= cost; return true;
  }
  const fixes = (hero) => hero.fix.map((c, i) => ({ i, id: I.items[parseInt(c.slice(0, 2), 36)].id, most: parseInt(c.slice(2, 4), 36), camp: +c[4], ready: c[5] === '1' }));
  const fixed = (hero) => { hero.fix = hero.fix.map((c) => c.slice(0, 5) + '1'); };
  function claim(hero, i) { const f = fixes(hero)[i]; if (!f || !f.ready || f.camp !== hero.camp || !hero.atCamp) return null; hero.fix.splice(i, 1); own(hero, f.id, { most: f.most }); return f.id; }
  // Selling always brings less than the price, and less for worn things
  const sellPrice = (hero, id) => Math.max(1, Math.round(I.byId[id].price * R.sell * part(hero, id)));
  function sell(hero, id) { if (!lifeLeft(hero, id) || Object.values(hero.wear).includes(id)) return 0; const g = sellPrice(hero, id); lose(hero, id); hero.gold += g; return g; }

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
  function settle(hero) { hero.v = 3; hero.step = oldStep(hero.way); hero.gear = oldGear(hero); return hero; }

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
    return h;
  }

  /* ---------- journeys from before wounds stayed and gear wore out ----------
     They keep level, points, gold, potions, their place on the road and everything they own, as good as new, and they start rested.
     The guardians they have beaten are known. What works differently now is explained again. */
  const isEarlier = (d) => !!d && !(d.v >= 3);
  function refresh(d) {
    const place = sectionOf(d.way), wear = Object.values(obj(d.wear)).filter((id) => has(I.byId, id)), first = I.byName[D.classes[d.cls].first].id, seen = {}, book = {};
    for (const k of Object.keys(obj(d.seen))) if (k === 'story' || /^spell_/.test(k)) seen[k] = d.seen[k];
    D.sections.forEach((s, i) => { if (d.way >= (i + 1) * PLACE) book[s.big] = KNOW.met | KNOW.attack | KNOW.beaten; });
    const on = Object.assign({}, obj(d.wear)); if (on.main === I.byName['Slingshot'].id && d.cls === 'ranger' && !on.off) on.main = first; // Rangers start with a real bow now
    const h = Object.assign({}, d, { v: 3, wear: on, bag: pack(unpack(d.bag).concat(wear, first)), life: [], fix: [], pend: [], back: [], near: null, guest: null, shelf: null, camp: place, tired: 0, left: 0, deep: 0, walked: 0, seen, book, known: {}, log: [] });
    delete h.hp; return h;
  }

  /* A journey that comes from outside this browser. Everything is checked and rebuilt, so only what the game knows gets in.
     Returns null when it isn't a journey this game can play. */
  function revive(d) {
    const num = (v, most, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : or), int = (v, most) => Math.floor(num(v, most));
    if (!d || typeof d !== 'object' || !has(D.classes, d.cls) || !Number.isInteger(d.level) || d.level < 1 || d.level > 999 || !(d.step >= 0 && d.step <= 12)) return null;
    if (isOld(d)) { if (!Number.isInteger(d.step)) return null; d = renew(d); }
    if (!Number.isInteger(d.way) || d.way < 0 || d.way > STEPS) return null;
    if (d.v === 2) d = refresh(d);
    if (d.v !== 3) return null; // from a newer game
    const h = newHero(d.cls, d.look === 'her' ? 'her' : 'him', Array.from(typeof d.name === 'string' ? d.name.replace(/[\u0000-\u001f\u007f]/g, '') : '').slice(0, 14).join('').trim());
    const copy = (from, to, most) => { for (const k of Object.keys(to)) to[k] = num(obj(from)[k], most, 0); };
    Object.assign(h, { level: d.level, way: d.way, xp: num(d.xp, 1e9), gold: typeof d.gold === 'number' && Number.isFinite(d.gold) ? Math.max(-1e6, Math.min(1e9, Math.floor(d.gold))) : 0, atCamp: !!d.atCamp, won: !!d.won, fury: num(d.fury, 8), pace: has(D.paces, d.pace) ? d.pace : d.relaxed ? 'relaxed' : 'standard' });
    copy(d.points, h.points, 999); copy(d.potions, h.potions, 9999); copy(d.tally, h.tally, 1e9); copy(d.miss, h.miss, 1e6);
    // no more points than the levels gave
    for (const k of Object.keys(h.points)) h.points[k] = Math.floor(h.points[k]);
    let spent = Object.values(h.points).reduce((a, b) => a + b, 0);
    if (spent > h.level - 1) { h.points = { might: 0, fort: 0, nimble: 0, wits: 0, luck: 0 }; spent = 0; }
    h.free = h.level - 1 - spent;
    const lines = (v, ok, most = 40) => (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x.length <= 40 && ok.test(x)).slice(0, most), wear = obj(d.wear);
    h.bag = lines(d.bag, /^([0-9a-z]{2})+$/); h.life = lines(d.life, /^[0-9A-Za-z]+$/); putThings(h, new Map(things(h)));
    for (const slot of SLOTS) { const it = has(I.byId, wear[slot]) ? I.byId[wear[slot]] : null; h.wear[slot] = it && it.slot === slot && things(h).has(it.id) && !broken(h, it.id) ? it.id : null; }
    if (h.wear.main && I.byId[h.wear.main].type === 'two') h.wear.off = null;
    h.fix = lines(d.fix, /^[0-9a-z]{4}[0-3][01]$/).filter((c) => I.items[parseInt(c.slice(0, 2), 36)] && !things(h).has(I.items[parseInt(c.slice(0, 2), 36)].id));
    h.pend = lines(d.pend, /^[0-9a-z]{4}$/, 12);
    const place = sectionOf(h.way);
    h.camp = Math.min(place, int(d.camp, 3)); h.tired = int(d.tired, 999); h.left = num(d.left, 8); h.deep = num(d.deep, 1e6); h.walked = int(d.walked, 999);
    h.back = lines(d.back, /^\d{1,2} [a-z]+( [a-z]+){0,2}$/).filter((c) => { const b = comeBack(c); return b.at < h.way && D.steps[b.at].kind === 'beast' && has(D.enemies, b.id) && D.enemies[b.id].place === sectionOf(b.at) && !D.enemies[b.id].guardian && !D.enemies[b.id].wisp && b.fx.every((x) => has(D.effects, x)); });
    h.near = !h.atCamp && Number.isInteger(d.near) && d.near >= -1 && d.near < h.way ? d.near : null; if (h.near !== null && !ahead(h).length) h.near = null;
    if (d.guest && ['quitter', 'trader'].includes(d.guest.who)) { const g = obj(d.guest); h.guest = { who: g.who, line: int(g.line, 9), things: lines(g.things, /^[0-9a-z]{4}\d{1,4}$/, 6).filter((c) => I.items[parseInt(c.slice(0, 2), 36)]), page: has(D.enemies, g.page) ? g.page : null }; }
    for (const k of Object.keys(D.enemies)) { const v = int(obj(d.book)[k], 63); if (v) h.book[k] = v; } for (const k of Object.keys(D.effects)) { const v = int(obj(d.known)[k], 3); if (v) h.known[k] = v; }
    h.log = lines(d.log, /^[0-9a-zA-Z]+$/);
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
  // What an effect is worth counts less once the thing is worn. Whether it works at all does not: those aren't in this list
  const amounts = ['hunt', 'swiftAttack', 'counter', 'sureLess', 'regen', 'spikes', 'echo', 'inRow', 'after', 'spell', 'swiftSpell', 'skill', 'firstSpell', 'leech', 'dodgeHeal', 'hp', 'time', 'gold', 'firstLess', 'dodge', 'perfect', 'draught', 'streakAttack', 'fireLess', 'carry', 'thrift', 'window', 'luckyGold', 'low', 'goldEach', 'moreTime', 'phoenix', 'per', 'hpPer', 'stat'];
  const less = (v, k) => (k === 1 ? v : Number.isInteger(v) ? Math.round(v * k) : Math.round(v * k * 100) / 100);
  const scaled = (code, k) => (k === 1 || !code ? code : Object.fromEntries(Object.entries(code).map(([c, v]) => [c, !amounts.includes(c) ? v : typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, n]) => [a, less(n, k)])) : less(v, k)])));
  const hitOnly = ['burn', 'fire', 'pierce', 'seeing', 'leech', 'hitGold', 'noheal', 'chill', 'lastWord', 'quickSecond', 'halfAnyway']; // on a second weapon these belong to its own hit
  function merge(into, code) {
    for (const [k, v] of Object.entries(code || {})) {
      if (k === 'against') into.against = (into.against || []).concat(v);
      else if (k === 'per' || k === 'hpPer' || k === 'stat') { into[k] = Object.assign({}, into[k]); for (const [s, n] of Object.entries(v)) into[k][s] = (into[k][s] || 0) + n; }
      else into[k] = (into[k] || 0) + v;
    }
    return into;
  }
  /* Energy for the next fight: all of it after a bed, then less from fight to fight, and never more than what was left */
  const energyAt = (hero) => { const cap = R.startBy[Math.min(R.startBy.length - 1, hero.tired || 0)]; return hero.tired ? Math.min(cap, hero.left || 0) : cap; };
  // The light thing to parry with: the one with the smallest number to multiply by
  const parryWith = (s) => [s.worn.main, s.worn.off].filter((it) => it && it.light).sort((a, b) => a.rarity - b.rarity).pop() || null;
  // tied: the off-hand can't be used right now
  function stats(hero, { wear = hero.wear, tied = false } = {}) {
    const c = D.classes[hero.cls], worn = Object.fromEntries(SLOTS.map((s) => [s, I.byId[wear[s]] || null])), up = hero.level - 1;
    if (tied || (worn.main && worn.main.type === 'two')) worn.off = null;
    const main = worn.main, off = worn.off, does = {}, k = Object.fromEntries(SLOTS.map((s) => [s, worn[s] ? strength(hero, worn[s].id) : 1])), val = (it) => less(it.value || 0, k[it.slot]);
    for (const it of Object.values(worn)) if (it && it.code) { const code = scaled(it.code, k[it.slot]); merge(does, it === off && it.type === 'off' ? Object.fromEntries(Object.entries(code).filter(([c]) => !hitOnly.includes(c))) : code); }
    // the stats themselves
    const s = {}; for (const k of Object.keys(D.stats)) s[k] = c.points[k] + hero.points[k] + ((does.stat || {})[k] || 0);
    for (const it of Object.values(worn)) if (it) { const w = k[it.slot]; if (it.fort) { s.fort += less(it.fort, w); if (it.stat && it.stat !== 'fort') s[it.stat] += less(it.bonus, w); } else if (it.stat) s[it.stat] += less(it.bonus, w); }
    if (does.luckTwice) s.luck *= 2;
    if (does.allEqual) { const best = Math.max(...Object.values(s)); for (const k of Object.keys(s)) s[k] = best; }
    // attack: what every right answer hits for
    const magic = caster(hero), kind = main ? main.kind : magic ? 'arcane' : 'melee', per = (map) => Object.entries(map || {}).reduce((n, [k, v]) => n + s[k] * v, 0);
    // Bare hands use the better of Might and Nimbleness, but only half as much of it. Light weapons use Nimbleness only in the hands of a Thief
    const from = magic ? (kind === 'arcane' ? 'wits' : null) : kind === 'melee' ? (s.nimble > s.might && (!main || (main.light && c.trait.finesse)) ? 'nimble' : 'might') : kind === 'ranged' ? 'nimble' : null;
    const base = from ? s[from] * (main ? R.perPoint : R.perBare) + up * R.levelAttack + (kind === 'ranged' ? c.trait.ranged || 0 : 0) : 0;
    const alone = Math.max(1, base + (main ? val(main) : 0) + per(does.per)), pair = !!off && off.type === 'off';
    const spell = kind === 'arcane', hpOf = (it) => (it && !it.fort && (it.type === 'chest' || it.type === 'head') ? val(it) : 0);
    return Object.assign(s, {
      does, kind, from, base, alone, spell, pair, attack: pair ? Math.max(1, alone - R.pairLess) : alone, main, worn,
      off: pair ? { attack: Math.max(1, val(off)), kind: off.kind, does: scaled(off.code, k.off) || {}, item: off } : null,
      hp: R.baseHP + s.fort * R.perFort + up * R.levelHP + hpOf(worn.chest) + hpOf(worn.head) + (does.hp || 0) + per(does.hpPer),
      shield: off && off.type === 'shield' ? val(off) / 100 : 0, armor: worn.chest ? less(worn.chest.armor, k.chest) : 0,
      time: 1 + s.wits * R.wit + (does.time || 0), window: Math.min(R.swiftMost, R.swiftWindow + s.wits * R.perWits + (does.window || 0)),
      dodge: (worn.feet ? val(worn.feet) : 0) + (does.dodge || 0), perfect: R.perfect + s.nimble * R.perNimble + (worn.feet ? less(worn.feet.wide, k.feet) : 0) + (does.perfect || 0),
      streak: R.streakStep * (1 + (does.streak || 0)), lucky: s.luck * (spell ? R.luckyMagic : R.luckyChance), smaller: s.might * R.smaller,
      gold: 1 + s.luck * R.luckyGold + (does.gold || 0) + (c.trait.gold || 0), thrift: (c.trait.thrift || 0) + (does.thrift || 0),
      most: does.mantle ? 8 : R.furyMax, start: does.mantle ? 8 : Math.min(R.furyMax, energyAt(hero) + (does.start || 0)),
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
  /* ---------- beds ----------
     Nobody gets health for free. A bed can go on the tab: gold may fall below zero, and then only beds and repairs can still be had. */
  function rest(hero) { hero.tired = 0; hero.left = 0; hero.deep = 0; hero.hp = stats(hero).hp; fixed(hero); }
  const bedPrice = (hero) => (hero.atCamp ? D.places[hero.camp].bed : atFire(hero.way) && hero.near === null ? D.places[sectionOf(hero.way)].fire : 0);
  function sleep(hero) { const cost = bedPrice(hero); if (!cost) return 0; hero.gold -= cost; hero.tally.beds++; rest(hero); return cost; }
  // Knocked out: somebody carries the hero to a camp, and the bed has to be paid
  function carried(hero, camp = hero.atCamp ? hero.camp : sectionOf(spot(hero))) { hero.atCamp = true; hero.camp = camp; hero.near = null; return sleep(hero); }

  /* ---------- walking back to a camp ----------
     Every beaten creature on the way may have returned. After each one that did, the next is only half as likely. Guardians never return. */
  const comeBack = (c) => { const [at, id, ...fx] = String(c).split(' '); return { at: +at, id, fx }; };
  const returned = (hero) => hero.back.map(comeBack).sort((a, b) => a.at - b.at);
  // How many steps are behind the hero, where they stand now. ahead: the returned creatures that are in the way from there
  const spot = (hero) => (hero.atCamp ? hero.camp * PLACE : hero.near !== null ? hero.near + 1 : hero.way);
  const ahead = (hero) => returned(hero).filter((b) => b.at >= spot(hero));
  // Out of the camp, to the first one that is in the way, or straight to where the road goes on
  function setOut(hero) { const first = ahead(hero)[0] || null; if (hero.atCamp) { hero.near = first ? hero.camp * PLACE - 1 : null; hero.atCamp = false; } return first; }
  // The camps that can be reached without a fight: all of them behind the hero, and those before the first creature that is in the way
  function camps(hero) { const first = ahead(hero)[0]; return D.sections.map((_, c) => c).filter((c) => c <= sectionOf(hero.way) && (!first || c * PLACE <= first.at)); }
  // Returns how many creatures came back meanwhile
  function walkTo(hero, camp, rng = Math.random) { if (!camps(hero).includes(camp)) return 0; if (camp * PLACE < spot(hero)) return walkBack(hero, camp, rng); hero.atCamp = true; hero.camp = camp; hero.near = null; return 0; }
  function walkBack(hero, camp = sectionOf(spot(hero)), rng = Math.random) {
    const from = spot(hero), there = new Set(returned(hero).map((b) => b.at)), came = [];
    for (let p = sectionOf(Math.max(0, from - 1)); p >= camp; p--) {
      let odds = R.returns;
      for (let i = Math.min(from, (p + 1) * PLACE) - 1; i >= p * PLACE; i--) if (D.steps[i].kind === 'beast' && !there.has(i) && rng() < odds) { odds /= 2; const m = meet(p, hero, rng); came.push(i); hero.back.push([i, m.id, ...m.fx].join(' ')); }
    }
    hero.atCamp = true; hero.camp = camp; hero.near = null;
    return came.length;
  }
  function beatenAgain(hero, at) { hero.back = hero.back.filter((c) => comeBack(c).at !== at); hero.near = at; if (!ahead(hero).length) hero.near = null; }

  /* ---------- gear ---------- */
  const item = (id) => I.byId[id] || null;
  // Why it can't be put on right now, or ''
  const cantWear = (hero, id) => { const it = I.byId[id], main = I.byId[hero.wear.main]; return broken(hero, id) ? 'It is broken' : it.slot === 'off' && main && main.type === 'two' ? `${main.name} needs both hands` : ''; };
  function equip(hero, id) {
    const it = I.byId[id]; if (cantWear(hero, id)) return false;
    change(hero, () => { hero.wear[it.slot] = id; if (it.type === 'two') hero.wear.off = null; });
    return true;
  }
  const takeOff = (hero, slot) => change(hero, () => { hero.wear[slot] = null; });
  // The same wounds under another coat. What doesn't fit into the health that is left is remembered, so that changing gear never heals
  function change(hero, work) { const hurt = stats(hero).hp - hero.hp + hero.deep; work(); const now = stats(hero).hp - hurt; hero.hp = Math.max(1, now); hero.deep = Math.max(0, 1 - now); }
  const price = (hero, thing, part = 1) => Math.max(1, Math.round(thing.price * part * (1 - Math.min(0.5, stats(hero).thrift))));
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
  const had = (hero) => owned(hero).concat(fixes(hero).map((f) => f.id)); // also what the smith has
  function stock(hero, rng = Math.random) {
    const place = sectionOf(hero.way), s = stats(hero), mine = had(hero), out = [], many = S.SHELF + (D.classes[hero.cls].trait.shelf || 0) + (s.does.shelf || 0), not = () => mine.concat(out);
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
    const mine = had(hero); return unpack(hero.shelf.things).filter((id) => !mine.includes(id));
  }

  // Three things to choose from after a guardian: two pieces of gear, better than from a shelf, and potions
  function loot(hero, foe, rng = Math.random) {
    const picks = [], mine = had(hero), place = foe.place;
    for (let n = 0; n < 2; n++) {
      let r = I.rarities.indexOf(S.guard(place, rng)), it = null;
      for (; !it && r >= 0; r--) it = find(hero, r, place, mine.concat(picks.map((p) => p.item)), rng);
      if (it) picks.push({ item: it.id, share: 0.8 + rng() * 0.2 });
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

  /* What a place's own road gives in XP at most: every step done Swift. Wisps, endless mode and creatures that returned pay from a quarter
     of that on top. Once it is gone, hunts and endless mode pay nothing any more, not even gold. */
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

  /* ---------- who else is on the road ----------
     After every step but a guardian somebody may stand there. The chance grows with each step nobody did, and is a tenth on average.
     quitter: an adventurer who has had enough and sells what they wore: used, for half the price. Now and then also a spare weapon that was
     never used, and for a potion they tell what they know about a creature. trader: new things, better than any camp has. */
  function lookAround(hero, rng = Math.random) {
    hero.walked++;
    if (rng() >= S.step(R.meet) * hero.walked) return null;
    hero.walked = 0; hero.guest = guest(hero, sectionOf(Math.max(0, hero.way - 1)), rng);
    return hero.guest;
  }
  function guest(hero, place, rng = Math.random, who = place > 1 && rng() < 0.5 ? 'trader' : 'quitter') {
    const mine = had(hero), list = [], slots = [];
    const add = (r, p, share, cost, only = null) => {
      for (let q = p; q >= 0; q--) {
        const all = I.items.filter((it) => it.rarity === r && it.place === q && !mine.includes(it.id) && !slots.includes(it.slot) && useful(hero, it) && (!only || only.includes(it.type))), fit = all.filter((it) => I.suits(it, hero.cls)), it = all.length ? pick(fit.length && rng() < 0.85 ? fit : all, rng) : null;
        if (it) { slots.push(it.slot); list.push(two(it.n) + two(Math.round(share * 100)) + Math.round(cost * 100)); return; }
      }
      if (r > 1) add(r - 1, p, share, cost, only); // you have all of those already
    };
    if (who === 'quitter') {
      const used = () => 0.3 + rng() * 0.2;
      add(place && rng() < 0.2 ? 3 : 2, place, used(), 0.5); add(2, place, used(), 0.5); add(2, place, used(), 0.5);
      if (rng() < 0.25) { slots.length = 0; for (const c of list) mine.push(I.items[parseInt(c.slice(0, 2), 36)].id); add(2, place, 1, 1, ['one', 'two', 'off']); }
    } else { add(place > 2 && rng() < 0.2 ? 4 : 3, place, 1, 1); add(2, place, 1, 1); add(2, place, 1, 1); }
    return { who, line: Math.floor(rng() * 10), things: list, page: who === 'quitter' ? unknown(hero, place)[0] || null : null };
  }
  const offers = (hero) => (hero.guest ? hero.guest.things.map((c, i) => { const it = I.items[parseInt(c.slice(0, 2), 36)]; return { i, id: it.id, share: Math.min(1, parseInt(c.slice(2, 4), 36) / 100), cost: price(hero, it, +c.slice(4) / 100) }; }) : []);
  function buyFrom(hero, i, rng = Math.random) { const o = offers(hero)[i]; if (!o || hero.gold < o.cost) return null; hero.gold -= o.cost; hero.guest.things.splice(i, 1); own(hero, o.id, { share: o.share, rng }); return o.id; }

  /* ---------- what the hero knows ----------
     KNOW: bits of a creature's page. met: seen it. attack: how it hits. beaten: its health and its problems. special: what else it does.
     twist: what a wrong math move does. helps: what works against it. */
  const KNOW = { met: 1, attack: 2, beaten: 4, special: 8, twist: 16, helps: 32, all: 63 };
  const learn = (hero, id, bit) => { hero.book[id] = (hero.book[id] || 0) | bit; };
  const grasp = (hero, fx, level) => { hero.known[fx] = Math.max(hero.known[fx] || 0, level); };
  // A page is full when there is nothing left to find out about it
  function full(hero, id) { const d = D.enemies[id], b = hero.book[id] || 0, need = KNOW.attack | KNOW.beaten | (d.guardian && (d.sure || d.heals) ? KNOW.special : 0) | (d.twist ? KNOW.twist : 0) | (d.helps ? KNOW.helps : 0); return (b & need) === need && (d.fx || []).every((k) => (hero.known[k] || 0) > 2); }
  function complete(hero, id) { learn(hero, id, KNOW.all); for (const k of D.enemies[id].fx || []) grasp(hero, k, 3); }
  // The pages that aren't full yet, in this place: its guardian first
  const unknown = (hero, place) => Object.keys(D.enemies).filter((id) => D.enemies[id].place === place && !D.enemies[id].wisp && !full(hero, id)).sort((a, b) => !!D.enemies[b].guardian - !!D.enemies[a].guardian);

  /* ---------- the log ----------
     One short line for every fight, for whoever looks at how hard the game is. No names. Fixed places, numbers in letters:
     step, kind, enemy, effects, rounds, health before, after and at most, dodges perfect, right, wrong, late, parried, parried perfectly,
     missed parries, solved, Swift, mistakes, energy at the start, more enemies that came, health that came back, gold, how it ended. */
  const FOES = Object.keys(D.enemies), FXS = Object.keys(D.effects), LINE = [['way', 1], ['kind', 1], ['foe', 1], ['fx1', 1], ['fx2', 1], ['rounds', 2], ['before', 2], ['after', 2], ['most', 2], ['perfect', 2], ['right', 2], ['wrong', 2], ['late', 1], ['parry', 1], ['sharp', 1], ['missed', 1], ['solved', 2], ['swift', 1], ['slips', 1], ['energy', 1], ['joined', 1], ['back', 1], ['gold', 2], ['end', 1], ['level', 1]];
  const KINDS = ['', 'hunt', 'endless', 'back', 'free'], ENDS = ['won', 'fled', 'lost', 'left'];
  function note(hero, x) {
    const v = Object.assign({}, x, { kind: KINDS.indexOf(x.kind), foe: FOES.indexOf(x.foe), fx1: FXS.indexOf((x.fx || [])[0]) + 1, fx2: FXS.indexOf((x.fx || [])[1]) + 1, end: ENDS.indexOf(x.end), level: hero.level });
    hero.log = hero.log.concat(LINE.map(([k, w]) => { const most = (w > 1 ? 36 * 36 : 62) - 1, n = Math.max(0, Math.min(most, Math.round(v[k] || 0))); return w > 1 ? two(n) : LETTERS[n]; }).join('')).slice(-40);
  }
  const readLog = (hero) => hero.log.map((c) => { const o = {}; let at = 0; for (const [k, w] of LINE) { o[k] = w > 1 ? parseInt(c.slice(at, at + w), 36) : LETTERS.indexOf(c[at]); at += w; } return Object.assign(o, { kind: KINDS[o.kind], foe: FOES[o.foe], fx: [FXS[o.fx1 - 1], FXS[o.fx2 - 1]].filter(Boolean), end: ENDS[o.end] }); });
  // Wear of a fight that is still going on, for the save: closing the page doesn't undo it
  const packWear = (worn) => Object.entries(worn).filter(([, n]) => n > 0).map(([id, n]) => two(I.byId[id].n) + two(Math.min(1295, n))).slice(0, 12);
  function settlePending(hero) { if (!hero.pend.length) return null; const worn = {}; for (const c of hero.pend) { const it = I.items[parseInt(c.slice(0, 2), 36)]; if (it) worn[it.id] = parseInt(c.slice(2), 36); } hero.pend = []; fixed(hero); return wearDown(hero, worn); }
  // The copy for the sheet, which takes 6000 letters: when it gets too long, the oldest fights leave the log
  function forSheet(hero) { const h = Object.assign({}, hero); if (Array.isArray(hero.log)) h.log = hero.log.slice(); else return h; while (h.log.length && JSON.stringify(h).length > 5900) h.log.shift(); return h; }

  return {
    STEPS, PLACE, SLOTS, newHero, settle, isOld, isEarlier, revive, pack, unpack, owned, own, lose, item, stats, caster, pace, timed, timeFor, useful, potionsFor, dodgeStep, oldStep, newWay, atFire,
    lifeOf, lifeLeft, part, broken, strength, wearDown, repairPrice, repair, fixes, fixed, claim, sellPrice, sell, energyAt, parryWith, bedPrice, sleep, carried, returned, spot, ahead, setOut, camps, walkTo, walkBack, beatenAgain,
    lookAround, guest, offers, buyFrom, KNOW, learn, grasp, full, complete, unknown, note, readLog, packWear, settlePending, forSheet,
    sectionOf, spellsKnown, xpNeeded, attacksKnown, gainXP, givePoint, addFury, rest, cantWear, equip, takeOff, price, goldFor, stock, shop, loot, beasts, meet, waiting,
    foe, guardian, endlessFoe, offer, extraOf, extraLeft, payExtra, nextType, noteMiss, noteClean, pick, suits: I.suits,
  };
});
