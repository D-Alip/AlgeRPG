/* AlgeRPG: how rare the things on a camp's shelf are. The chance of a rarity grows with every item that didn't have it,
   and starts over when it comes (as Warcraft III does with lucky hits). Every hero keeps count, from camp to camp. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.TU_Shop = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // On average, per place
  const chance = [{ uncommon: 0.20, rare: 0.03, legendary: 0.0002, ancient: 0 }, { uncommon: 0.28, rare: 0.07, legendary: 0.001, ancient: 0 }, { uncommon: 0.33, rare: 0.12, legendary: 0.004, ancient: 0.0002 }, { uncommon: 0.36, rare: 0.18, legendary: 0.01, ancient: 0.001 }];
  // What a guardian has with it is better than any shelf
  const guarded = [{ uncommon: 0.6, rare: 0.1 }, { uncommon: 0.5, rare: 0.35 }, { uncommon: 0.4, rare: 0.4, legendary: 0.15 }, { rare: 0.45, legendary: 0.35, ancient: 0.15 }];
  const order = ['ancient', 'legendary', 'rare', 'uncommon'], SHELF = 6, known = {};
  // The step c for which a chance of c, 2c, 3c, ... comes out at p on average
  const average = (c) => { let left = 1, wait = 0; for (let n = 1; left > 1e-12 && n <= 1e6; n++) { const p = Math.min(1, c * n); wait += n * left * p; left *= 1 - p; } return 1 / wait; };
  function step(p) { if (!p) return 0; if (known[p]) return known[p]; let lo = 0, hi = p; for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (average(c) < p) lo = c; else hi = c; } return known[p] = (lo + hi) / 2; }
  // A new hero starts halfway to the first uncommon and rare item, or the rising chance would make the first camps poorer, not richer
  const fresh = () => ({ uncommon: 2, rare: 17, legendary: 0, ancient: 0 });
  // more: how much more often rare things turn up (0.5 = half as often again)
  function draw(misses, place, rnd, more = 0) { for (const r of order) { const c = step(chance[place][r] * (r === 'rare' ? 1 + more : 1)); if (!c) continue; misses[r]++; if (rnd() < c * misses[r]) { misses[r] = 0; return r; } } return 'common'; }
  function guard(place, rnd) { let roll = rnd(); for (const r of order) { const c = guarded[place][r] || 0; if (roll < c) return r; roll -= c; } return place > 2 ? 'rare' : 'common'; }
  return { chance, guarded, order, SHELF, step, average, fresh, draw, guard };
});
