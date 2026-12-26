/* AlgeRPG Arena: the questions. One short step each, filled in with number keys. Six levels, from times tables to
   2x² + 7x + 3. A question is plain data, so it can travel to a phone:
     level, kind, parts (text, with 0 and 1 for the first and second gap), answers, any (the two may be swapped),
     same (one number that goes into both gaps), plain (what it asks, in everyday words), why (how it works out),
     lens (four answers, one is true), stone (up to three easy questions), small (the same kind with small numbers).
   No page code in here. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./math.js'));
  else root.TU_ArenaQuestions = make(root.TU_Math);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const LEVELS = 6, SECONDS = 30, X = '<i>x</i>', X2 = X + '<sup>2</sup>';
  const names = ['Times table', 'What do they share?', 'Two numbers', 'Two squares', 'Two brackets', 'The big one'];
  const trinkets = {
    stone: { name: 'Splitting Stone', line: 'Your question breaks into up to three easy ones' },
    lens: { name: 'Seer\'s Lens', line: 'You see four answers, and one of them is true' },
    compass: { name: 'Trail Compass', line: 'Fills one of two gaps. With one gap, it tells you once if your number is too high or too low' },
    purse: { name: 'Small Purse', line: 'You get the same kind of question with small numbers' },
    scale: { name: 'Pocket Scale', line: 'You see what your numbers come to while you type' },
  };
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const mix = (r, l) => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = int(r, 0, i); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const num = (n) => String(n).replace('-', '−'), sign = (n) => (n < 0 ? '−' : '+'), abs = Math.abs;
  const and = (a, b) => `${num(a)} and ${num(b)}`;
  // Four answers in a mixed order, the right one among them
  function four(r, right, wrongs) {
    const key = (l) => l.join(), seen = [key(right)], out = [];
    for (const w of wrongs) if (out.length < 3 && w.every((n) => n > 0) && !seen.includes(key(w))) { seen.push(key(w)); out.push(w); }
    for (let d = 1; out.length < 3; d++) { const w = right.map((n, i) => n + (i ? 0 : d)); if (!seen.includes(key(w))) { seen.push(key(w)); out.push(w); } }
    return mix(r, out.concat([right]));
  }
  const easy = (r, text, right, wrongs) => ({ text, right: String(right), choices: mix(r, [String(right)].concat([...new Set(wrongs.map(String))].filter((w) => w !== String(right)).slice(0, 2))) });
  const factorsOf = (n) => { const o = []; for (let a = 1; a * a <= n; a++) if (n % a === 0) o.push([a, n / a]); return o; };

  const makers = {
    times(r, small) {
      const a = small ? int(r, 2, 4) : int(r, 3, 9), b = small ? int(r, 2, 5) : int(r, 4, 9), c = a * b, half = Math.max(1, b - 2);
      return {
        parts: [`${a} × `, 0, ` = ${c}`], answers: [b], plain: `${a} bags hold ${c} coins together, the same in each. How many coins are in one bag?`,
        why: [`${a} × ${b} = ${c}`, `${a} bags with ${b} coins each are ${c} coins.`],
        lens: four(r, [b], [[b + 1], [b - 1], [b + 2]]),
        stone: [easy(r, `${a} × ${half} = ?`, a * half, [a * half + a, a * half - 1, a * half + 2]), easy(r, `From ${a * half} to ${c}, how much is missing?`, c - a * half, [c - a * half + 1, c - a * half - 1]), easy(r, `${c - a * half} is ${a} × ?`, b - half, [b - half + 1, b - half + 2])],
      };
    },
    share(r, small) {
      const g = small ? int(r, 2, 4) : int(r, 2, 9); let c, d; do { c = int(r, 1, small ? 2 : 4); d = int(r, 1, small ? 5 : 9); } while (gcd(c, d) !== 1);
      const a = g * c, b = g * d, inner = `${c === 1 ? '' : c}${X} + ${d}`;
      return {
        parts: [`${a}${X2} + ${b}${X} = `, 0, `${X}(${inner})`], answers: [g], plain: `What is the biggest number that goes into both ${a} and ${b}?`,
        why: [`${a} ÷ ${g} = ${c} and ${b} ÷ ${g} = ${d}`, `So ${g}${X} goes in front, and ${inner} stays in the bracket.`],
        lens: four(r, [g], [[g + 1], [g * 2], [g - 1], [g + 2]]),
        stone: [easy(r, `Which number goes into both ${a} and ${b}?`, g, [g + 1, g + 2, g * 2 + 1].filter((z) => a % z || b % z))].concat(c > 1 ? [easy(r, `${a} ÷ ${g} = ?`, c, [c + 1, c + 2])] : []),
      };
    },
    pair(r, small) {
      let p, q; do { p = int(r, small ? 1 : 2, small ? 4 : 9); q = int(r, small ? 1 : 2, small ? 4 : 9); } while (p === q); if (p > q) [p, q] = [q, p];
      const c = p * q, s = p + q, others = factorsOf(c).filter(([a]) => a !== p);
      return {
        parts: [`? × ? = ${c}<br>? + ? = ${s}<br>`, 0, ' and ', 1], answers: [p, q], any: true, plain: `Two numbers. Multiply them and you get ${c}. Add them and you get ${s}. Which two?`,
        why: [`${p} × ${q} = ${c}`, `${p} + ${q} = ${s}`],
        lens: four(r, [p, q], others.concat([[p, q + 1], [p + 1, q], [p + 1, q + 1]])),
        stone: [easy(r, `Which two make ${c} when you multiply them?`, and(p, q), [and(p + 1, q), and(p, q + 1), and(p + 1, q + 1)]), easy(r, `${p} + ${q} = ?`, s, [s + 1, s - 1])],
      };
    },
    squares(r, small) {
      const n = small ? int(r, 2, 5) : int(r, 3, 12), c = n * n;
      return {
        parts: [`${X2} − ${c} = (${X} − `, 0, `)(${X} + `, 0, ')'], answers: [n], same: true, plain: `Which number, times itself, makes ${c}? It goes into both brackets.`,
        why: [`${n} × ${n} = ${c}`, `The middle cancels out: −${n}${X} + ${n}${X} = 0. That leaves ${X2} − ${c}.`],
        lens: four(r, [n], [[n + 1], [n - 1], [n + 2]]),
        stone: [easy(r, `Which number times itself is ${c}?`, n, [n + 1, n - 1, n + 2])],
      };
    },
    brackets(r, small) {
      const top = small ? 4 : 9; let p, q; do { p = int(r, 1, top); q = int(r, 1, top) * (r() < 0.5 ? -1 : 1); if (q > 0 && r() < 0.4) { p = -p; q = -q; } } while (p + q === 0 || p === q || abs(p * q) > 48);
      if (p < 0 !== q < 0 && p < 0) [p, q] = [q, p];
      const b = p + q, c = p * q, apart = c < 0, s = abs(b), P = abs(p), Q = abs(q), any = !apart;
      const words = apart ? `Two numbers that multiply to ${P * Q}. One is ${s} bigger than the other, and the bigger one goes behind the ${b > 0 ? 'plus' : 'minus'}.` : `Two numbers that multiply to ${P * Q} and add up to ${s}.`;
      const pairs = factorsOf(P * Q).filter(([a, z]) => !(a === Math.min(P, Q) && z === Math.max(P, Q)));
      return {
        parts: [`${X2} ${sign(b)} ${s === 1 ? '' : s}${X} ${sign(c)} ${abs(c)} = (${X} ${sign(p)} `, 0, `)(${X} ${sign(q)} `, 1, ')'], answers: [P, Q], any, plain: words,
        why: [`${P} × ${Q} = ${P * Q}`, apart ? `${sign(p)}${P} and ${sign(q)}${Q} together make ${num(b)}, the number in front of ${X}.` : `${P} + ${Q} = ${s}, the number in front of ${X}.`],
        lens: four(r, [P, Q], (apart ? [[Q, P]] : []).concat(pairs, [[P + 1, Q], [P, Q + 1]])),
        stone: [easy(r, `Which two make ${P * Q} when you multiply them?`, and(P, Q), [and(P + 1, Q), and(P, Q + 1), and(P + 1, Q + 1)]), apart ? easy(r, `${sign(p) === '+' ? '' : '−'}${P} ${sign(q)} ${Q} = ?`, num(b), [num(-b), num(b + 1), num(b - 1)]) : easy(r, `${P} + ${Q} = ?`, s, [s + 1, s - 1])],
      };
    },
    big(r, small) {
      let a, p, q; do { a = int(r, 2, small ? 2 : 3); p = int(r, 1, small ? 3 : 7); q = int(r, 1, small ? 3 : 6) * (small || r() < 0.6 ? 1 : -1); } while (gcd(a, p) !== 1 || a * q + p === 0 || a * abs(q) === p);
      const b = a * q + p, c = p * q, Q = abs(q), s = abs(b);
      return {
        parts: [`${a}${X2} ${sign(b)} ${s === 1 ? '' : s}${X} ${sign(c)} ${abs(c)} = (${a}${X} + `, 0, `)(${X} ${sign(q)} `, 1, ')'], answers: [p, Q], plain: `The two numbers multiply to ${p * Q}. And ${a} times the second one ${q > 0 ? 'plus the first is' : 'taken away from the first is'} ${num(b)}.`,
        why: [`${p} × ${Q} = ${p * Q}`, `The middle: ${a} × ${q < 0 ? `(−${Q})` : Q} + ${p} = ${num(b)}, the number in front of ${X}.`],
        lens: four(r, [p, Q], [[Q, p], [p + 1, Q], [p, Q + 1], [p + 1, Q + 1]]),
        stone: [easy(r, `Which two make ${p * Q} when you multiply them?`, and(p, Q), [and(p + 1, Q), and(p, Q + 1), and(p + 1, Q + 1)]), easy(r, `${a} × ${Q} = ?`, a * Q, [a * Q + 1, a * Q + a, a * Q - 1]), easy(r, `${q < 0 ? '−' : ''}${a * Q} + ${p} = ?`, num(b), [num(b + 1), num(b - 1), num(b + 2)])],
      };
    },
  };
  const kinds = Object.keys(makers);

  function make(level, rnd = Math.random) {
    const at = Math.min(LEVELS, Math.max(1, level)), kind = kinds[at - 1], one = (small) => Object.assign({ level: at, kind, name: names[at - 1] }, makers[kind](rnd, small));
    const q = one(false); q.small = one(true); return q;
  }
  const gaps = (q) => q.answers.length;
  /* Was it right? given: { trinket: the one that is on, or nothing; values: the numbers typed; picks: the answers tapped (Splitting Stone) } */
  function check(q, given) {
    if (!given) return false;
    const t = given.trinket, z = t === 'purse' ? q.small : q;
    if (t === 'stone') return Array.isArray(given.picks) && given.picks.length === q.stone.length && q.stone.every((e, i) => e.right === given.picks[i]);
    const v = (given.values || []).map(Number), a = z.answers;
    if (v.length !== a.length || v.some((n) => !Number.isFinite(n))) return false;
    return a.every((n, i) => n === v[i]) || (!!z.any && a.length === 2 && v[0] === a[1] && v[1] === a[0]);
  }
  // Pocket Scale: what the typed numbers come to, or nothing while a gap is empty
  function weigh(q, values) {
    const v = values.map((x) => (x === '' || x === undefined ? NaN : Number(x))); if (v.length < gaps(q) || v.some((x) => !Number.isFinite(x))) return '';
    const poly = (l) => M.polyHTML(l), neg = (part) => /−\s*$/.test(part);
    if (q.kind === 'times') { const a = parseInt(q.parts[0], 10); return `${a} × ${v[0]} = ${a * v[0]}`; }
    if (q.kind === 'share') { const c = q.answers[0], [, a, b] = q.plain.match(/both (\d+) and (\d+)/).map(Number); return poly([0, (v[0] * b) / c, (v[0] * a) / c]); }
    if (q.kind === 'pair') return `${v[0]} × ${v[1]} = ${v[0] * v[1]}, and ${v[0]} + ${v[1]} = ${v[0] + v[1]}`;
    if (q.kind === 'squares') return poly([-v[0] * v[0], 0, 1]);
    const a = q.kind === 'big' ? parseInt(q.parts[0], 10) : 1, p = neg(q.parts[0]) ? -v[0] : v[0], s = neg(q.parts[2]) ? -v[1] : v[1];
    return poly(M.mul([p, a], [s, 1]));
  }
  // Two right in a row: a level up. One wrong: a level down
  function move(state, right) {
    if (right) { state.row = (state.row || 0) + 1; if (state.row >= 2) { state.level = Math.min(LEVELS, state.level + 1); state.row = 0; } } else { state.level = Math.max(1, state.level - 1); state.row = 0; }
    return state;
  }
  return { LEVELS, SECONDS, names, kinds, trinkets, make, check, weigh, move, gaps };
});
