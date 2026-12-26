/* AlgeRPG Arena: computer players. They try out what every move could lead to, for everyone at the table,
   and settle on a mix nobody could easily profit from. What a situation is worth comes from many matches they played
   against each other (worth, below). They know what a player knows: not which move is trapped, and not who was right.
   No page code in here. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./arena.js'));
  else root.TU_ArenaBots = make(root.TU_Arena);
})(typeof self !== 'undefined' ? self : this, function (A) {
  'use strict';

  const RIGHT = 0.75, QUICK = 0.33;
  const kinds = ['barbarian', 'magician', 'ranger', 'thief', 'tinkerer'];
  // What makes someone's place a good one. left: rounds still to play
  const SIZE = 28;
  function features(p, left, out) {
    const full = A.classes[p.cls].bar; let hunted = 0;
    if (p.hunted) for (const id in p.hunted) hunted = Math.max(hunted, [0, 0.5, 1, 2][p.hunted[id]]);
    if (p.sculpted) hunted = Math.max(hunted, 0.5);
    out[0] = p.stars; out[1] = p.stars / left; out[2] = p.hp / A.HP; out[3] = Math.max(0, 20 - p.hp) / 20;
    out[4] = p.focus / full; out[5] = p.focus >= full ? 1 : 0; out[6] = p.hidden > 0 ? 1 : 0; out[7] = p.hidden > 1 ? 1 : 0;
    out[8] = p.suit ? p.suit.left : 0; out[9] = p.suit ? p.suit.boost : 0; out[10] = p.pumped ? 1 : 0; out[11] = p.aware ? 1 : 0;
    out[12] = p.chilled ? 1 : 0; out[13] = p.staggered ? 1 : 0; out[14] = p.broken ? 1 : 0; out[15] = hunted;
    out[16] = p.traps ? 1 : 0; out[17] = p.stray ? 1 : 0;
    for (let c = 0; c < 5; c++) { const own = p.cls === kinds[c]; out[18 + c] = own ? 1 : 0; out[23 + c] = own ? p.focus / full : 0; }
    return out;
  }
  // Learned from thousands of matches they played against each other: one list per number of players
  const worth = {
    2: [0, 0, 5.915, -1, 0.651, 0.005, 0.161, 0.654, 0.775, 0.015, 0.428, 0.163, -0.351, -0.625, -0.093, -0.491, -0.451, 0, 0.067, -0.15, 0.301, -0.132, -0.144, 0.194, 0.374, 0.019, 0.134, 0.238],
    3: [0.423, 1.888, 1.279, -0.296, 0.219, -0.036, 0.086, 0.272, 0.177, 0.092, 0.005, 0.044, -0.139, -0.397, -0.244, 0.411, -0.289, -0.074, 0.033, -0.035, 0.032, 0.077, -0.065, -0.152, 0.153, 0.129, 0.147, -0.015],
    4: [0.316, 1.946, 1.056, -0.357, 0.136, 0.023, 0.109, 0.281, 0.125, 0.117, 0.179, -0.027, -0.284, 0.083, -0.418, 0.129, -0.128, -0.043, -0.164, 0.198, -0.147, 0, 0.158, 0.026, -0.05, 0.076, 0.076, 0.047],
    5: [0.546, 1.747, 1.244, 0.039, 0.21, 0.011, 0.142, -0.032, 0.222, -0.232, 0.058, 0.054, 0.484, 0.139, -0.62, 0.368, 0.017, -0.216, -0.147, 0.09, 0.024, 0.077, 0.005, 0.001, 0.28, 0.04, -0.226, 0.151],
    6: [0.451, 1.48, 0.97, -0.139, 0.345, -0.224, 0.209, 0.112, 0.004, 0.006, 0.35, -0.129, -0.163, -0.38, -0.418, 0.544, -0.437, 0.219, -0.152, 0.033, 0.074, -0.085, 0.171, -0.144, 0.113, 0.379, 0.048, -0.009],
  };

  const F = new Float64Array(SIZE);
  // Everyone's chance to win from here
  function chances(m, w = worth[m.players.length], out = new Float64Array(m.players.length)) {
    const n = m.players.length;
    if (m.over) { const l = m.tie || m.winners; for (let i = 0; i < n; i++) out[i] = l.includes(i) ? 1 / l.length : 0; return out; }
    const left = m.group ? m.rounds - m.round + 1 : 1; let sum = 0;
    for (let i = 0; i < n; i++) { features(m.players[i], left, F); let s = 0; for (let k = 0; k < SIZE; k++) s += w[k] * F[k]; out[i] = Math.exp(Math.min(30, s)); sum += out[i]; }
    for (let i = 0; i < n; i++) out[i] /= sum;
    return out;
  }

  // Every move with every target, in one list
  function choices(m, i) {
    const out = [];
    for (const o of A.options(m, i)) { if (!o.targets || !o.targets.length) out.push({ move: o.move, to: -1 }); else for (const to of o.targets) out.push({ move: o.move, to }); }
    return out;
  }
  const trapGuess = [['hit', 0.35], ['protect', 0.14], ['outsmart', 0.14], ['observe', 0.02], ['special', 0.35]];

  /* Works out a mix of moves for everyone at the table. Returns for each player { list, mix: [when right, when wrong] }.
     tries: how long to think. */
  function plan(m, tries, rnd = Math.random, w) {
    const n = m.players.length, list = m.players.map((p, i) => choices(m, i));
    const regret = list.map((l) => [new Float64Array(l.length), new Float64Array(l.length)]), sum = list.map((l) => [new Float64Array(l.length), new Float64Array(l.length)]);
    const now = list.map((l) => new Float64Array(l.length)), v = list.map((l) => new Float64Array(l.length)), out = new Float64Array(n);
    const base = A.copy(m), unknown = [];
    base.players.forEach((p, i) => { if (p.traps && !p.aware) unknown.push(i); });
    for (let k = 1; k <= tries; k++) {
      for (const i of unknown) { let x = rnd(), t = 0; while (t < 4 && (x -= trapGuess[t][1]) > 0) t++; base.players[i].traps = [{ move: trapGuess[t][0], by: m.players[i].traps[0].by }]; }
      const type = [], picks = [];
      for (let i = 0; i < n; i++) {
        const t = type[i] = rnd() < RIGHT ? 0 : 1, r = regret[i][t], q = now[i]; let s = 0;
        for (let a = 0; a < r.length; a++) s += r[a] > 0 ? r[a] : 0;
        for (let a = 0; a < r.length; a++) { q[a] = s > 0 ? (r[a] > 0 ? r[a] / s : 0) : 1 / r.length; sum[i][t][a] += k * q[a]; }
        let x = rnd(), a = 0; while (a < q.length - 1 && (x -= q[a]) > 0) a++;
        picks[i] = { move: list[i][a].move, to: list[i][a].to, right: !t, quick: !t && rnd() < QUICK };
      }
      for (let i = 0; i < n; i++) {
        const own = picks[i]; let avg = 0;
        for (let a = 0; a < list[i].length; a++) {
          picks[i] = { move: list[i][a].move, to: list[i][a].to, right: own.right, quick: own.quick };
          v[i][a] = chances(A.resolve(A.copy(base), picks, null), w, out)[i]; avg += now[i][a] * v[i][a];
        }
        picks[i] = own;
        const r = regret[i][type[i]]; for (let a = 0; a < r.length; a++) r[a] = Math.max(0, r[a] + v[i][a] - avg);
      }
    }
    return list.map((l, i) => ({ list: l, mix: sum[i].map((s) => { const z = s.reduce((a, b) => a + b, 0); return Array.from(s, (x) => (z > 0 ? x / z : 1 / s.length)); }) }));
  }
  function draw(p, right, rnd = Math.random) {
    const q = p.mix[right ? 0 : 1]; let x = rnd(), a = 0;
    while (a < q.length - 1 && (x -= q[a]) > 0) a++;
    return p.list[a];
  }
  // One computer player's move
  const pick = (m, i, right, tries = 40, rnd = Math.random) => draw(plan(m, tries, rnd)[i], right, rnd);

  return { features, SIZE, kinds, worth, chances, plan, draw, pick, choices, RIGHT, QUICK };
});
