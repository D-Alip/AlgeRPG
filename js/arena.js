/* AlgeRPG Arena: the rules of a match for 2 to 6 players.
   No page code in here, so tests\arena-test.js can run it with Node, and the computer players can think ahead with it.

   A round: everyone solves a question, sees if they were right, and picks a move. resolve() then plays all moves:
     0 a very early Rampage          4 Dragon Arrow                     8 the Iron Suit bursts
     1 hiding, Iron Suit, Protect    5 Observe                          9 traps
     2 the Ranger's Hit              6 Outsmart, or a middle Rampage   10 the crowd gets in its own way
     3 every other Hit               7 Falling Star, or a late Rampage
   Whoever is knocked out in an earlier step does not get to make a later move. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TU_Arena = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HP = 50, ROUNDS = 10;
  const HIT = 'hit', PROTECT = 'protect', OUTSMART = 'outsmart', OBSERVE = 'observe', SPECIAL = 'special';
  const moves = [HIT, PROTECT, OUTSMART, OBSERVE, SPECIAL];

  /* bar: parts of the Zone bar a Special costs. aim: the Special needs a target. */
  const classes = {
    barbarian: { name: 'Barbarian', bar: 5, hit: 12, melee: true, special: { name: 'Rampage', aim: true, stops: OBSERVE } },
    magician: { name: 'Magician', bar: 4, hit: 10, magic: true, special: { name: 'Falling Star', all: true, stops: PROTECT } },
    ranger: { name: 'Ranger', bar: 5, hit: 8, ranged: true, special: { name: 'Dragon Arrow', aim: true, stops: HIT } },
    thief: { name: 'Thief', bar: 3, hit: 10, melee: true, special: { name: 'Hide in Shadows' } },
    tinkerer: { name: 'Tinkerer', bar: 4, hit: 10, magic: true, special: { name: 'Iron Suit' } },
  };
  const tricks = {
    cry: { name: 'War Cry', damage: 5 },
    frost: { name: 'Frost Chains', damage: 7 },
    strike: { name: 'Phantasmal Strike', damage: 11, fixed: true },
    earth: { name: 'Sculpt Earth', damage: 7 },
    seer: { name: 'Seer\'s Frost', damage: 7 },
    mark: { name: 'Hunter\'s Mark', damage: 6 },
    pocket: { name: 'Pickpocket', damage: 6 },
    wrench: { name: 'Wrench in the Works', damage: 7 },
  };
  const R = {
    wrong: 0.5,                       // what an attack still does after a wrong answer
    save: 0.5,                        // what still gets through a defence after a wrong answer
    unguarded: 1.25,                  // a Hit that is not magic against someone who observes
    brokenRight: 0.75, brokenWrong: 0.875, // what gets through a broken shield
    pumped: 1.5, chilled: 0.8, hunted: [0, 1.5, 2, 3], stray: 1.25, sculpted: 1.5,
    backstab: 30, hide: 2, calm: 5,   // calm: health for a right Protect while hidden or aware
    arrow: 20, star: 20, starGroup: 10,
    rampage: { early: 14, middle: 16, late: 20 },
    parry: 2, parryQuick: 4, suitParry: 4, suitParryQuick: 6,
    suit: 0.5, suitRounds: 2, burst: 6, burstUp: 4, burstGroup: 0.5,
    trap: 8, crowd: 3, crowdShare: 0.2,
    lostFocus: 2, mostFocus: 2,
    // For knocking someone out: whoever did the most damage, everyone else who hurt them, and on top for the first when only one player was in the lead
    starsMost: 2, starsHelp: 1, starsLead: 1,
  };

  const bar = (p) => classes[p.cls].bar;
  const timing = (p) => { let lean = 0; for (const m of p.moves) lean += m === PROTECT || m === OBSERVE ? -1 : 1; return lean < 0 ? 'early' : lean > 0 ? 'late' : 'middle'; };
  // Which Outsmart someone has right now. Only the Magician's depends on the move before
  function trick(p) {
    if (p.cls === 'barbarian') return 'cry';
    if (p.cls === 'ranger') return 'mark';
    if (p.cls === 'thief') return 'pocket';
    if (p.cls === 'tinkerer') return 'wrench';
    return p.last === HIT ? 'strike' : p.last === PROTECT ? 'earth' : p.last === OBSERVE ? 'seer' : 'frost';
  }

  const fresh = () => ({ chilled: false, staggered: false, broken: false, pumped: false, aware: false, hidden: 0, suit: null, hunted: null, stray: null, sculpted: null, traps: null });
  function newPlayer(d) {
    return Object.assign({ id: d.id, name: d.name, cls: d.cls, look: d.look, gear: d.gear, hp: HP, focus: 0, stars: 0, last: null, moves: [], streak: false, hurtBy: null, falls: 0 }, fresh());
  }
  const newMatch = (list, rounds = ROUNDS) => ({ round: 1, rounds, group: list.length > 2, players: list.map(newPlayer), over: false, winners: null, tie: null, by: '' }); // by: what decided it, stars, falls (knocked out least), last (question) or down
  function copy(m) {
    const out = Object.assign({}, m);
    out.players = m.players.map((p) => { const q = Object.assign({}, p); q.moves = p.moves.slice(); if (p.suit) q.suit = Object.assign({}, p.suit); return q; });
    return out;
  }

  // Can a's move reach b? Only someone who is aware can find a hidden Thief, and not with every move
  function canReach(a, b, move) {
    if (!b.hidden) return true;
    if (move === SPECIAL && a.cls === 'magician') return true;
    if (!a.aware) return false;
    if (move === HIT) return true;
    if (move === OUTSMART) return a.cls === 'magician';
    return move === SPECIAL && (a.cls === 'ranger' || (a.cls === 'barbarian' && timing(a) === 'early'));
  }
  const needsTarget = (p, move) => move === HIT || move === OUTSMART || (move === SPECIAL && !!classes[p.cls].special.aim);
  const canSpecial = (p) => p.focus >= bar(p) && !p.hidden && !p.suit;
  /* What a player can do: a list of { move, targets }. targets: places in the list of players, null when the move needs none.
     With nobody left to aim at, targets is empty: the move then goes into the dark, but War Cry still pumps you up. */
  function options(m, i) {
    const p = m.players[i], out = [];
    for (const move of moves) {
      if (move === SPECIAL && !canSpecial(p)) continue;
      out.push({ move, targets: needsTarget(p, move) ? m.players.map((q, j) => j).filter((j) => j !== i && canReach(p, m.players[j], move)) : null });
    }
    return out;
  }

  // How much stronger or weaker a's attacks on b are right now
  function power(a, b) {
    let x = 1;
    if (a.pumped) x *= R.pumped;
    if (a.chilled) x *= R.chilled;
    if (a.cls === 'ranger') { const l = b.hunted && b.hunted[a.id]; if (l) x *= R.hunted[l]; else if (b.stray && b.stray[a.id]) x *= R.stray; }
    if (a.cls === 'magician' && b.sculpted && b.sculpted[a.id]) x *= R.sculpted;
    return x;
  }
  const revenge = (a, b) => { const c = a.chilled, q = a.pumped; a.chilled = a.pumped = false; const x = power(a, b); a.chilled = c; a.pumped = q; return x; };

  /* Plays one round. picks: for every player { move, to, right, quick } (to: place in the list, or -1).
     log: a list that gets everything that happens, for the screen. Changes m. */
  function resolve(m, picks, log) {
    const P = m.players, n = P.length, group = m.group;
    const act = P.map((p, i) => { const k = picks[i] || { move: PROTECT, to: -1, right: false, quick: false }; return { move: k.move, to: needsTarget(p, k.move) && k.to >= 0 && k.to !== i ? k.to : -1, right: !!k.right, quick: !!k.quick }; });
    const when = act.map((k, i) => (k.move === SPECIAL && P[i].cls === 'barbarian' ? timing(P[i]) : ''));
    const was = P.map((p) => p.focus), top = Math.max(...P.map((p) => p.stars));
    const w = P.map(() => ({ down: false, used: false, stopped: false, held: false, attacked: false, hurt: false, landed: false, robbed: 0, stole: 0, by: null }));
    const next = P.map(() => ({ chilled: false, staggered: false, broken: false, pumped: false, aware: false, hunted: null, stray: null, sculpted: null, traps: null }));
    const names = P.map((p, i) => (act[i].move === OUTSMART ? trick(p) : ''));
    const say = (e) => { if (log) log.push(e); };
    let step = 0, landing = [];

    const hid = (i) => P[i].cls === 'thief' && (P[i].hidden > 0 || (step > 0 && act[i].move === SPECIAL));
    const suited = (i) => !!P[i].suit || (step > 0 && act[i].move === SPECIAL && P[i].cls === 'tinkerer');
    const unseen = (i, j) => hid(i) && !P[j].aware; // i attacks from the shadows and j does not know
    const reaches = (i, j) => {
      if (!hid(j)) return true;
      const a = P[i], move = act[i].move;
      if (move === SPECIAL && a.cls === 'magician') return true;
      return a.aware && (move === HIT || (move === OUTSMART && a.cls === 'magician') || (move === SPECIAL && (a.cls === 'ranger' || when[i] === 'early')));
    };
    const faster = (i, j) => { const k = act[j]; return P[j].cls === 'ranger' && k.move === HIT && k.right && k.to === i && !unseen(i, j) && P[i].cls !== 'ranger'; }; // j's arrow hits i first
    const guard = (j) => (act[j].move !== PROTECT ? '' : P[j].broken ? 'broken' : 'whole');
    const shield = (j) => (guard(j) === 'broken' ? (act[j].right ? R.brokenRight : R.brokenWrong) : guard(j) === 'whole' ? (act[j].right ? 0 : R.save) : 1);

    // Damage of one step is counted together, so two players can knock each other out
    const hurt = (from, to, amount, e) => {
      const d = Math.max(0, amount);
      if (d > 0) landing.push({ from, to, d });
      say(Object.assign({ step, from, to, damage: d }, e));
      return d;
    };
    // Who gets how many stars for knocking out i. What they did this round and the one before counts
    const alone = P.filter((p) => p.stars === top).length === 1, best = (i) => R.starsMost + (P[i].stars > 0 && P[i].stars === top && alone ? R.starsLead : 0);
    function credit(i) {
      const did = P.map((q, j) => (j === i ? 0 : ((w[i].by && w[i].by[j]) || 0) + (P[i].hurtBy ? P[i].hurtBy[q.id] || 0 : 0))), most = Math.max(...did);
      return P.map((q, j) => ({ j, stars: did[j] >= most - 1e-9 ? best(i) : R.starsHelp })).filter((x) => did[x.j] > 0).sort((a, b) => b.stars - a.stars);
    }
    function settle(starsTo) {
      for (const { from, to, d } of landing) { P[to].hp -= d; if (from >= 0 && from !== to) { const by = w[to].by = w[to].by || {}; by[from] = (by[from] || 0) + d; } }
      landing = [];
      const fallen = [];
      P.forEach((p, i) => { if (!w[i].down && p.hp <= 1e-9) { p.hp = 0; w[i].down = true; fallen.push(i); } });
      for (const i of fallen) {
        P[i].falls++;
        const won = starsTo ? starsTo(i) : credit(i);
        say({ step, kind: 'down', to: i, who: won.map((x) => x.j), stars: won.map((x) => (group ? x.stars : 0)) });
        if (group) for (const x of won) w[x.j].won = (w[x.j].won || 0) + x.stars;
      }
      return fallen.length > 0;
    }

    const launched = new Array(n).fill(0); // what an attack was worth before the target did anything about it
    const base = (i, j) => { // the attack of i on j, before j's own move counts
      const p = P[i], k = act[i], c = classes[p.cls];
      if (k.move === HIT) return (unseen(i, j) ? R.backstab : c.hit) * (k.right ? 1 : R.wrong);
      if (k.move === OUTSMART) { const t = tricks[names[i]]; return t.damage * (t.fixed ? 1 : 1.5 - was[j] / bar(P[j])) * (k.right ? 1 : R.wrong); }
      return p.cls === 'barbarian' ? R.rampage[when[i]] : p.cls === 'ranger' ? R.arrow : group ? R.starGroup : R.star;
    };

    function hit(i) {
      const k = act[i], j = k.to, a = P[i], magic = !!classes[a.cls].magic;
      if (j < 0) { say({ step, kind: 'miss', from: i, to: -1, why: 'dark' }); return; }
      const stab = unseen(i, j), x = power(a, P[j]);
      launched[i] = base(i, j) * x;
      if (w[j].down) { say({ step, kind: 'miss', from: i, to: j, why: 'down' }); return; }
      if (!reaches(i, j)) { say({ step, kind: 'miss', from: i, to: j, why: 'hidden' }); return; }
      w[j].attacked = true;
      // The target of Dragon Arrow hits the Ranger first: the arrow is spoiled, and that is all this Hit does
      if (act[j].move === SPECIAL && P[j].cls === 'ranger' && act[j].to === i && !stab) { if (k.right) w[i].held = true; say({ step, kind: 'hit', from: i, to: j, damage: 0, spoils: true, right: k.right }); return; }
      let d = launched[i];
      const g = guard(j), right = act[j].right;
      if (g === 'whole' && right) { w[i].stopped = true; w[j].held = true; d = 0; }
      else if (g) { d *= shield(j); if (right) w[j].held = true; }
      if (act[j].move === OBSERVE && !magic && !stab) d *= R.unguarded;
      if (faster(i, j)) d *= 0.5;
      if (suited(j)) d *= R.suit;
      if (hurt(i, j, d, { kind: 'hit', stab, right: k.right, guard: g, held: g === 'whole' && right, slowed: faster(i, j) }) > 0) w[j].hurt = true;
      parry(i, j, stab);
    }
    function parry(i, j, stab) {
      if (guard(j) !== 'whole' || !act[j].right || stab) return;
      const s = !!P[j].suit;
      if (!s && !(act[i].move === HIT && classes[P[i].cls].melee)) return;
      const q = act[j].quick, d = (s ? (q ? R.suitParryQuick : R.suitParry) : q ? R.parryQuick : R.parry) * revenge(P[j], P[i]);
      hurt(j, i, d, { kind: 'parry', quick: q });
    }
    function outsmart(i) {
      const k = act[i], j = k.to, a = P[i], t = names[i];
      if (t === 'cry' && k.right) { next[i].pumped = true; }
      if (t === 'seer' && k.right) next[i].seer = true;
      if (j < 0) { say({ step, kind: 'miss', from: i, to: -1, why: 'dark', trick: t, pumped: next[i].pumped }); return; }
      launched[i] = base(i, j) * power(a, P[j]);
      if (w[j].down) { say({ step, kind: 'miss', from: i, to: j, why: 'down', trick: t }); return; }
      if (!reaches(i, j)) { say({ step, kind: 'miss', from: i, to: j, why: 'hidden', trick: t }); return; }
      w[j].attacked = true;
      const seen = act[j].move === OBSERVE, slow = faster(i, j);
      let d = launched[i];
      if (seen) { if (act[j].right) { d = 0; w[i].stopped = true; } else d *= R.save; }
      if (slow) d *= 0.5;
      if (suited(j)) d *= R.suit;
      if (d > 0) { w[j].hurt = true; w[i].landed = true; }
      const f = next[j], effects = [], ok = k.right && !slow;
      if (ok && t === 'wrench') { const back = a.moves[a.moves.length - 2]; if (back) { f.traps = (f.traps || []).concat({ move: back, by: i }); effects.push('trapped'); } }
      if (ok && !seen) {
        if (t === 'frost' || t === 'seer') { f.chilled = true; effects.push('chilled'); }
        if (t === 'earth') { f.staggered = true; (f.sculpted = f.sculpted || {})[a.id] = true; effects.push('staggered'); }
        if (t === 'mark') { const l = Math.min(3, ((P[j].hunted && P[j].hunted[a.id]) || 0) + 1); (f.hunted = f.hunted || {})[a.id] = l; effects.push('hunted' + l); }
        if (t === 'pocket') { w[i].stole = 1; w[j].robbed = 1; effects.push('robbed'); }
        if (act[j].move === PROTECT && t !== 'pocket') { f.broken = true; effects.push('broken'); }
      }
      // The Iron Suit gets stronger with every Outsmart that works
      if (k.right && a.suit && !seen) a.suit.boost++;
      hurt(i, j, d, { kind: 'outsmart', trick: t, right: k.right, held: seen && act[j].right, slowed: slow, effects, pumped: t === 'cry' && k.right });
    }
    function rampage(i) {
      const j = act[i].to, a = P[i];
      w[i].used = true;
      if (j < 0) { say({ step, kind: 'miss', from: i, to: -1, why: 'dark', special: true }); return; }
      launched[i] = base(i, j) * power(a, P[j]);
      if (w[j].down) { say({ step, kind: 'miss', from: i, to: j, why: 'down', special: true }); return; }
      if (!reaches(i, j)) { say({ step, kind: 'miss', from: i, to: j, why: 'hidden', special: true }); return; }
      w[j].attacked = true;
      let d = launched[i], held = false;
      if (when[i] === 'early') { if (P[j].aware) { d = 0; held = true; } }
      else if (act[j].move === OBSERVE) { if (act[j].right) { d = 0; held = true; } else d *= R.save; }
      if (suited(j)) d *= R.suit;
      if (hurt(i, j, d, { kind: 'special', special: 'rampage', when: when[i], held }) > 0) w[j].hurt = true;
    }
    function arrow(i) {
      const j = act[i].to, a = P[i];
      w[i].used = true;
      if (j < 0) { say({ step, kind: 'miss', from: i, to: -1, why: 'dark', special: true }); return; }
      launched[i] = base(i, j) * power(a, P[j]);
      if (w[j].down) { say({ step, kind: 'miss', from: i, to: j, why: 'down', special: true }); return; }
      if (!reaches(i, j)) { say({ step, kind: 'miss', from: i, to: j, why: 'hidden', special: true }); return; }
      w[j].attacked = true;
      let d = launched[i], held = false;
      if (act[j].move === HIT && act[j].to === i) { if (act[j].right) { d = 0; held = true; } else d *= R.save; }
      if (suited(j)) d *= R.suit;
      if (hurt(i, j, d, { kind: 'special', special: 'arrow', held }) > 0) w[j].hurt = true;
    }
    function star(i) {
      w[i].used = true;
      for (let j = 0; j < n; j++) if (j !== i && !w[j].down) {
        w[j].attacked = true;
        let d = base(i, j) * power(P[i], P[j]);
        const g = guard(j), right = act[j].right;
        d *= shield(j);
        if (g && right) w[j].held = true;
        if (suited(j)) d *= R.suit;
        if (hurt(i, j, d, { kind: 'special', special: 'star', held: g === 'whole' && right, guard: g }) > 0) w[j].hurt = true;
        if (P[j].suit) parry(i, j, false);
      }
    }

    // Who makes a move in this step
    const turn = (i) => {
      const k = act[i], c = P[i].cls;
      if (k.move === HIT) return c === 'ranger' ? 2 : 3;
      if (k.move === OUTSMART) return 6;
      if (k.move === OBSERVE) return 5;
      if (k.move === PROTECT || c === 'thief' || c === 'tinkerer') return 1;
      return c === 'ranger' ? 4 : c === 'magician' ? 7 : when[i] === 'early' ? 0 : when[i] === 'middle' ? 6 : 7;
    };
    const turns = P.map((p, i) => turn(i));
    let done = false; // a duel stops as soon as someone is down
    for (step = 0; step <= 7 && !done; step++) {
      const now = []; for (let i = 0; i < n; i++) if (turns[i] === step && !w[i].down) now.push(i);
      if (!now.length) continue;
      for (const i of now) {
        const k = act[i], p = P[i];
        if (step === 1) {
          let heal = 0;
          if (k.move === PROTECT && k.right && !p.broken && (p.hidden || p.aware)) { heal = Math.min(R.calm, HP - p.hp); p.hp += heal; }
          if (k.move === SPECIAL) w[i].used = true;
          say({ step, kind: k.move === PROTECT ? 'protect' : p.cls === 'thief' ? 'hide' : 'suit', from: i, right: k.right, heal, broken: k.move === PROTECT && p.broken });
        } else if (step === 5) say({ step, kind: 'observe', from: i, right: k.right });
        else if (k.move === HIT) hit(i);
        else if (k.move === OUTSMART) outsmart(i);
        else if (p.cls === 'barbarian') rampage(i);
        else if (p.cls === 'ranger') arrow(i);
        else star(i);
      }
      if (settle() && !group) done = true;
    }

    // The Iron Suit runs out and bursts
    step = 8;
    const suits = P.map((p) => p.suit);
    if (!done) {
      for (let i = 0; i < n; i++) {
        const s = P[i].suit; if (!s || w[i].down) continue;
        if (act[i].move === OBSERVE && act[i].right) { s.boost++; if (!s.longer) { s.longer = true; s.left++; } }
        if (--s.left > 0) continue;
        P[i].suit = null;
        const d = (R.burst + R.burstUp * s.boost) * (group ? R.burstGroup : 1);
        for (let j = 0; j < n; j++) if (j !== i && !w[j].down) hurt(i, j, d * shield(j) * (suits[j] || (act[j].move === SPECIAL && P[j].cls === 'tinkerer') ? R.suit : 1), { kind: 'burst', held: guard(j) === 'whole' && act[j].right });
      }
      if (settle() && !group) done = true;
    }
    // A trapped move works, but it hurts
    step = 9;
    if (!done) {
      for (let j = 0; j < n; j++) { const t = !w[j].down && P[j].traps && P[j].traps.find((z) => z.move === act[j].move); if (t) hurt(t.by, j, R.trap, { kind: 'trap', move: t.move }); }
      if (settle() && !group) done = true;
    }
    // Three or more on one player: they get in each other's way
    step = 10;
    const crowded = P.map(() => -1);
    if (group) {
      for (let t = 0; t < n; t++) {
        const crowd = []; for (let i = 0; i < n; i++) if (act[i].to === t) crowd.push(i);
        if (crowd.length < R.crowd) continue;
        for (const i of crowd) {
          crowded[i] = t; if (w[i].down) continue;
          let d = 0; for (const o of crowd) if (o !== i) d += launched[o];
          if (d > 0) { landing.push({ from: -1, to: i, d: d * R.crowdShare * (suits[i] ? R.suit : 1) }); say({ step, kind: 'crowd', from: t, to: i, damage: d * R.crowdShare * (suits[i] ? R.suit : 1), crowd }); }
        }
      }
      settle((i) => (crowded[i] >= 0 ? [{ j: crowded[i], stars: best(i) }] : []));
    }

    // Focus: what everyone earned, lost and stole
    for (let i = 0; i < n; i++) {
      const p = P[i], k = act[i], c = was[i], z = w[i];
      let f = c;
      if (z.used) f = 0;
      else if (z.down) f = c;
      else if (z.stopped) f = Math.max(0, c - R.lostFocus);
      else if (!hid(i) && k.move !== OBSERVE) {
        let g = k.right ? (z.held ? 2 : 1) : 0;
        if ((p.cls === 'barbarian' && z.hurt) || (p.cls === 'magician' && !k.right) || (p.cls === 'ranger' && k.right && p.streak) || (p.cls === 'thief' && k.move === OUTSMART && z.landed) || (p.cls === 'tinkerer' && z.attacked)) g++;
        f = Math.min(bar(p), c + Math.min(R.mostFocus, g));
        if (p.chilled || (p.staggered && k.move !== OUTSMART)) f = Math.min(f, c);
      }
      z.focus = f;
    }
    for (let i = 0; i < n; i++) if (w[i].robbed) { if (w[i].focus > 0) w[i].focus--; else w[i].robbed = 0; }
    for (let i = 0; i < n; i++) if (w[i].stole && !w[i].down && w[act[i].to].robbed && !P[i].chilled) w[i].focus = Math.min(bar(P[i]), w[i].focus + 1);

    // What everyone takes into the next round
    for (let i = 0; i < n; i++) {
      const p = P[i], k = act[i], z = w[i], f = next[i];
      if (f.seer && !z.down) { z.focus = Math.max(0, z.focus - 1); f.aware = true; }
      if (k.move === OBSERVE && k.right) f.aware = true;
      // Whoever goes after someone hunted is a stray for that Ranger next round
      if (group && k.to >= 0 && P[k.to].hunted) for (const id in P[k.to].hunted) if (id !== String(p.id)) (f.stray = f.stray || {})[id] = true;
      if (z.focus !== was[i]) say({ step: 11, kind: 'focus', to: i, focus: z.focus, change: z.focus - was[i] });
      let hidden = 0;
      if (p.cls === 'thief' && !z.down) hidden = k.move === SPECIAL ? R.hide : k.move === HIT ? 0 : Math.max(0, p.hidden - 1);
      const suit = z.down ? null : k.move === SPECIAL && p.cls === 'tinkerer' && z.used ? { left: R.suitRounds, longer: false, boost: 0 } : p.suit;
      z.after = { hidden, suit };
    }
    for (let i = 0; i < n; i++) {
      const p = P[i], z = w[i], f = next[i];
      p.focus = z.focus; p.streak = act[i].right; p.last = act[i].move;
      p.moves.push(act[i].move); if (p.moves.length > 6) p.moves.shift();
      if (z.won) p.stars += z.won;
      if (z.down) { Object.assign(p, fresh()); p.hurtBy = null; if (group) p.hp = HP; } // back next round, with full health
      else {
        p.chilled = f.chilled; p.staggered = f.staggered; p.broken = f.broken; p.pumped = f.pumped; p.aware = f.aware; p.hunted = f.hunted; p.stray = f.stray; p.sculpted = f.sculpted; p.traps = f.traps;
        p.hidden = z.after.hidden; p.suit = z.after.suit;
        p.hurtBy = null; if (z.by) { p.hurtBy = {}; for (const j in z.by) p.hurtBy[P[j].id] = z.by[j]; }
      }
    }
    // Is it over?
    if (group) {
      if (m.round >= m.rounds) { const most = Math.max(...P.map((p) => p.stars)), top = P.map((p, i) => i).filter((i) => P[i].stars === most), least = Math.min(...top.map((i) => P[i].falls)), first = top.filter((i) => P[i].falls === least); // equal stars: whoever was knocked out least. Equal too: a last question
        m.over = true; if (first.length > 1) m.tie = first; else { m.winners = first; m.by = top.length > 1 ? 'falls' : 'stars'; } }
    } else {
      const up = P.map((p, i) => i).filter((i) => !w[i].down);
      if (up.length < n) { m.over = true; if (up.length) { m.winners = up; m.by = 'down'; } else m.tie = [0, 1]; }
    }
    if (!m.over) m.round++;
    return m;
  }

  return { HP, ROUNDS, HIT, PROTECT, OUTSMART, OBSERVE, SPECIAL, moves, classes, tricks, R, bar, timing, trick, newMatch, copy, canReach, needsTarget, canSpecial, options, resolve };
});
