/* AlgeRPG: the quick questions when something attacks. Seven steps from easy to hard, and wrong answers that are real mistakes,
   not just the number next door. About every third question trains the math of the place. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.TU_Dodge = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const int = (rng, a, b) => a + Math.floor(rng() * (b - a + 1)), coin = (rng) => rng() < 0.5;
  // What people say instead of a × b: the row before or after, a neighbour's square, adding instead
  const nearTimes = (a, b) => [a * (b - 1), a * (b + 1), (a + 1) * b, (a - 1) * b, a === b ? a * a + a + 1 : Math.max(a, b) ** 2, a * b + 2, a * b - 2, a + b];
  const steps = {
    1(r) {
      if (coin(r)) { const a = int(r, 2, 7), b = int(r, 2, 9 - a); return { text: `${a} + ${b}`, answer: a + b, near: [a + b - 1, a + b + 1, Math.abs(a - b), a + b + 2, a + b - 2] }; }
      const a = int(r, 4, 9), b = int(r, 2, a - 1); return { text: `${a} − ${b}`, answer: a - b, near: [a - b + 1, a - b - 1, b, a - b + 2, a - b + 3] };
    },
    2(r) {
      if (coin(r)) { const a = int(r, 4, 9), b = int(r, 11 - a, 9), s = a + b; return { text: `${a} + ${b}`, answer: s, near: [s - 1, s + 1, s - 2, s + 2, s - 10, s + 10] }; }
      const b = int(r, 4, 9), d = int(r, 11 - b, 9), a = b + d; return { text: `${a} − ${b}`, answer: d, near: [d + 1, d - 1, Math.abs(b - (a - 10)), d + 2, d + 10, b] };
    },
    3(r) { const [a, b] = coin(r) ? [int(r, 3, 6), int(r, 2, 5)] : [int(r, 2, 5), int(r, 3, 6)]; return { text: `${a} × ${b}`, answer: a * b, near: nearTimes(a, b) }; },
    4(r) { const [a, b] = coin(r) ? [int(r, 6, 9), int(r, 4, 9)] : [int(r, 4, 9), int(r, 6, 9)]; return { text: `${a} × ${b}`, answer: a * b, near: nearTimes(a, b) }; },
    5(r) {
      if (coin(r)) { const a = int(r, 3, 6), b = int(r, 3, 7), c = int(r, 2, 8), s = a * b + c; return { text: `${a} × ${b} + ${c}`, answer: s, near: [a * (b + c), a * (b - 1) + c, a * (b + 1) + c, s - 1, s + 1, s + 10, a * b - c] }; }
      const x = int(r, 3, 9), b = int(r, 4, 8); return { text: `? × ${b} = ${x * b}`, answer: x, near: [x + 1, x - 1, x + 2, x - 2, b] };
    },
    6(r) {
      if (coin(r)) { const a = int(r, 3, 7), b = int(r, 5, 8), c = int(r, 4, 9), s = a * b - c; return { text: `${a} × ${b} − ${c}`, answer: s, near: [s + 1, s - 1, a * (b + 1) - c, a * (b - 1) - c, a * b + c, s + 10, s - 10] }; }
      const x = int(r, 3, 9), b = int(r, 4, 7), c = int(r, 2, 9), s = x * b; return { text: `? × ${b} = ${s + c} − ${c}`, answer: x, near: [x + 1, x - 1, x + 2, x - 2, b] };
    },
    7(r) { const x = int(r, 3, 9), b = int(r, 4, 8), c = int(r, 2, 9); return { text: `? × ${b} + ${c} = ${x * b + c}`, answer: x, near: [x + 1, x - 1, x + 2, x - 2, b, x + 3] }; },
  };
  // The math of the four places: a common factor, two numbers with a sum, a square, one factor of a product
  const ours = [
    (r) => { const g = int(r, 2, 6), [a, b] = [[1, 2], [2, 3], [1, 3], [3, 4], [2, 5]][int(r, 0, 4)], m = g * a, n = g * b; return { text: `What goes into both ${m} and ${n}?`, words: true, answer: g, near: [m, n, g + 1, g - 1, g + 2, g * 2, g + 3, g + 5, 7, 8, 9].filter((v) => v > 1 && (m % v || n % v)) }; },
    (r) => { const s = int(r, 8, 15), a = int(r, 2, s - 2), x = s - a; return { text: `${a} and what make ${s}?`, words: true, answer: x, near: [x + 1, x - 1, a, s + a, x + 2, x - 2] }; },
    (r) => { const x = int(r, 3, 10); return { text: `What times itself is ${x * x}?`, words: true, answer: x, near: [x + 1, x - 1, x + 2, x - 2, x * 2] }; },
    (r) => { const a = int(r, 3, 9), x = int(r, 3, 9); return { text: `${a} times what is ${a * x}?`, words: true, answer: x, near: [x + 1, x - 1, x + 2, a, x - 2, a * x - a] }; },
  ];
  /* step: 1 to 7. place: 0 to 3, or null for a plain question. gone: how many wrong answers are already crossed out.
     Always one right answer, and the choices from small to large. */
  function question(step, place = null, gone = 0, rng = Math.random) {
    const own = place !== null && rng() < 1 / 3, q = own ? ours[place](rng) : steps[Math.max(1, Math.min(7, step))](rng), wrong = [];
    for (const v of q.near) if (v !== q.answer && v >= 0 && !wrong.includes(v)) wrong.push(v);
    for (let d = 3; wrong.length < 3; d++) if (!wrong.includes(q.answer + d) && !(own && place === 0)) wrong.push(q.answer + d);
    // three of the likeliest four, so the right one isn't always in the same spot
    const few = wrong.slice(0, 4); while (few.length > 3) few.splice(int(rng, 0, few.length - 1), 1);
    for (let i = 0; i < gone && few.length; i++) few.splice(int(rng, 0, few.length - 1), 1);
    return { text: q.text, words: !!q.words, answer: q.answer, choices: few.concat(q.answer).sort((a, b) => a - b) };
  }
  return { question };
});
