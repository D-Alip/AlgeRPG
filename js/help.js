/* AlgeRPG: what the Magician, Ranger, Thief and Tinkerer do when a problem is too hard.
   (The Barbarian's Rage is in rage.js.) No page code in here, so tests\test.js can run it with Node. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./math.js'));
  else root.TU_Help = make(root.TU_Math);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const { polyHTML, productHTML, num } = M;
  const X = '<i>x</i>';
  const plain = (html) => html.replace(/<sup>(\d)<\/sup>/g, '^$1').replace(/<[^>]+>/g, ''); // as you would type it
  const stageOf = (p, i) => (p.stages ? p.stages[i] : null);
  // What the checker says about a typed answer to the step you are on
  const check = (p, i, left, text) => { const st = stageOf(p, i); return p.numbers ? M.checkPair(p, text) : st ? M.checkStage(st, text, i < p.stages.length - 1) : M.checkRoots(p, left, text); };

  // The brackets with a number in them, one by one, and whatever stands in front
  function open(st) {
    const front = [], linear = [];
    st.parts.forEach(({ p, n = 1 }) => { if (p.length === 2 && p[0] !== 0 && st.spell !== 'uproot') for (let i = 0; i < n; i++) linear.push(p); else front.push({ p }); });
    return { front, linear };
  }
  const written = (front, a, b) => productHTML(front.concat(a.join() === b.join() ? [{ p: a, n: 2 }] : [{ p: a }, { p: b }]));

  /* ---------- Magician, Second Sight: four answers, one of them true ---------- */
  function mistakes(p, i, left) { // the slips people really make, most likely first
    const st = stageOf(p, i), out = [], pairs = (n) => { const all = []; n = Math.abs(n); for (let a = 1; a * a <= n; a++) if (n % a === 0) all.push([a, n / a], [n / a, a]); return all; };
    const signs = (a, b) => (a < 0 && b < 0 ? [-1, -1] : a < 0 ? [-1, 1] : b < 0 ? [1, -1] : [1, 1]);
    if (p.numbers) {
      const [a, b] = p.numbers, [s, t] = signs(a, b), both = (u, v) => `${num(u)} and ${num(v)}`;
      return [both(-a, -b), both(a, -b), both(-a, b)].concat(pairs(a * b).map(([u, v]) => both(u * s, v * t)), [both(a + 1, b - 1), both(a - 1, b + 1), both(a + 1, b), both(a, b + 2)]);
    }
    if (!st) {
      const { value: v, factor: [f0, f1] } = left[0];
      return (f0 === 0 ? [1, -1, f1 === 1 ? 2 : f1, f1 === 1 ? -2 : -f1, 10, 5] : f1 === 1 ? [-v, 2 * v, v + 1, v - 1, -v - 1, v + 3, v - 4] : [-v, f0 / f1 * 2, -f0, f0, -f1 / f0, -f0 - f1, f1]).map((n) => `${X} = ${num(n)}`);
    }
    if (st.spell === 'uproot') {
      const outer = st.parts[0].p, inner = st.parts[1].p, k = outer.length - 1, g = outer[k];
      const change = (d, f) => inner.map((c, e) => (e === d ? f(c) : c)), put = (o, q) => { if (q.every((c, e) => c || !inner[e])) out.push(productHTML([{ p: o }, { p: q }])); };
      put(outer, change(0, (c) => -c)); if (k) put([g], inner); else put([0, g], inner);
      put(outer, change(0, (c) => c + 1)); put(outer, change(0, (c) => c * g)); if (inner.length > 2) put(outer, change(1, (c) => -c));
      put(outer, change(inner.length - 1, (c) => c + 1)); put(outer.map((c) => c * 2), inner); put(outer, change(0, (c) => c - 1)); put(outer, change(0, (c) => c + 2));
      return out;
    }
    const { front, linear: [A, B] } = open(st), [a0, a1] = A, [b0, b1] = B, two = (u, v) => out.push(written(front, [u, a1], [v, b1]));
    if (st.spell === 'mirror') { const n = Math.abs(a0); two(-n, -n); two(n, n); two(-n - 1, n + 1); if (a1 === 1) two(-n * n, 1); two(-n, n + 1); if (n > 1) two(1 - n, n - 1); two(-n - 2, n + 2); return out; }
    two(-a0, -b0); if (st.spell === 'great') two(b0, a0); two(a0, -b0); two(-a0, b0);
    const [s, t] = signs(a0, b0); if (st.spell === 'cleave') pairs(a0 * b0).forEach(([u, v]) => two(u * s, v * t));
    two(a0 + 1, b0 - 1); two(a0 - 1, b0 + 1); two(a0 + 1, b0); two(a0, b0 - 1); two(a0 + 2, b0);
    return out.filter((h) => !/x<\/i>\)\(|\(<i>x<\/i>\)|[^>]\(\d*<i>x<\/i>\)/.test(h)); // no bracket without a number
  }
  function visions(p, i, left, rng = Math.random) {
    const st = stageOf(p, i), right = p.numbers ? `${num(p.numbers[0])} and ${num(p.numbers[1])}` : st ? st.answer : `${X} = ${num(left[0].value)}`;
    const wrong = [];
    for (const h of mistakes(p, i, left)) if (h !== right && !wrong.includes(h) && check(p, i, left, plain(h)).status === 'wrong') wrong.push(h);
    const few = wrong.slice(0, 5); while (few.length > 3) few.splice(Math.floor(rng() * few.length), 1);
    few.splice(Math.floor(rng() * (few.length + 1)), 0, right);
    return few.map((html) => ({ html, text: plain(html), right: html === right }));
  }

  /* ---------- Ranger, Follow the Trail: half of the answer is found already ---------- */
  function trail(p, i, left) {
    const st = stageOf(p, i);
    if (p.numbers) { const n = num(p.numbers[0]); return { given: `${n} and`, holder: '?', join: (t) => (/[,;&]|and|or/.test(t) ? t : `${n}, ${t}`) }; }
    if (!st) return { given: `${polyHTML(left[0].factor)} = 0, so`, holder: 'x = …', join: (t) => t };
    let given;
    if (st.spell === 'uproot') given = productHTML([st.parts[0]]);
    else { const { front, linear } = open(st), big = st.spell === 'cleave' && Math.abs(linear[1][0]) > Math.abs(linear[0][0]) ? linear[1] : linear[0]; given = productHTML(front.concat({ p: big })); }
    const first = plain(given);
    return {
      given, holder: '( … )',
      // you can type only what is missing, with or without brackets, or all of it
      join(t) {
        const tries = t.includes('(') ? [first + t, t] : [`${first}(${t})`, t];
        return tries.find((x) => ['right', 'full'].includes(check(p, i, left, x).status)) || (t.trim() ? tries[0] : t);
      },
    };
  }

  /* ---------- Thief, Sleight of Hand: the same kind of problem with small numbers, just as far along ---------- */
  const heft = (p) => (p.numbers ? Math.abs(p.numbers[0] * p.numbers[1]) + Math.abs(p.numbers[0]) + Math.abs(p.numbers[1]) : p.poly.reduce((sum, c) => sum + Math.abs(c), 0));
  function swap(p, left, rng = Math.random) {
    let best = null;
    for (let n = 0, seen = 0; n < 400 && seen < 14; n++) {
      const q = M.make(p.type, rng, true);
      if (q.answer === p.answer || (p.roots && q.roots.length !== p.roots.length) || heft(q) >= heft(p)) continue;
      seen++; if (!best || heft(q) < heft(best)) best = q;
    }
    if (!best) return null; // it can't get any smaller
    const n = left ? left.length : 0;
    return { p: best, left: (best.roots || []).slice(0, n), found: (best.roots || []).slice(n) };
  }

  /* ---------- Tinkerer, Test Bench: says what an answer comes to before it counts ---------- */
  function bench(p, i, left, text) {
    if (!text.trim()) return { good: false, note: 'Type anything. The bench shows what it comes to, and nothing counts until you send it.' };
    const r = check(p, i, left, text);
    return r.status === 'right' || r.status === 'full' ? { good: true, note: 'It fits! Send it.' } : { good: false, note: r.note };
  }

  return { visions, trail, swap, bench, heft, plain };
});
