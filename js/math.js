/* AlgeRPG: reads typed algebra, makes problems, checks answers.
   No page code in here, so tests\test.js can run it with Node. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TU_Math = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-7;

  /* ---------- polynomials: arrays of numbers, constant term first ---------- */

  const trim = (p) => {
    const q = p.slice();
    while (q.length > 1 && Math.abs(q[q.length - 1]) < EPS) q.pop();
    return q;
  };
  const add = (a, b, sign = 1) => {
    const out = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) out.push((a[i] || 0) + sign * (b[i] || 0));
    return trim(out);
  };
  const mul = (a, b) => {
    const out = new Array(a.length + b.length - 1).fill(0);
    a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y; }));
    return trim(out);
  };
  const same = (a, b) => {
    const p = trim(a), q = trim(b);
    return p.length === q.length && p.every((x, i) => Math.abs(x - q[i]) < EPS);
  };
  const degree = (p) => trim(p).length - 1;
  const evalAt = (p, x) => p.reduceRight((sum, c) => sum * x + c, 0);
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const isInt = (n) => Math.abs(n - Math.round(n)) < EPS;
  const allInts = (p) => p.every(isInt);
  const content = (p) => p.reduce((g, c) => gcd(g, Math.round(c)), 0);
  const lowPower = (p) => p.findIndex((c) => Math.abs(c) > EPS);

  /* ---------- reading what the player types ---------- */

  function normalize(text) {
    return String(text)
      .replace(/[−–—]/g, '-').replace(/[·×∙]/g, '*').replace(/÷/g, '/')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/½/g, '(1/2)')
      .replace(/[[{]/g, '(').replace(/[\]}]/g, ')')
      .replace(/X/g, 'x').replace(/\s+/g, '');
  }

  // Returns {poly, factors} or {error}. factors keeps the brackets apart as they were typed.
  function parse(text) {
    let s = normalize(text).replace(/=0$/, '');
    if (!s) return { error: 'Type an answer first.' };
    const odd = s.match(/[^0-9x.()+\-*/^]/);
    if (odd) return { error: `I can't read "${odd[0].replace('&', '&amp;').replace('<', '&lt;')}". Use numbers, x, brackets, + and −.` };
    const open = (s.match(/\(/g) || []).length, close = (s.match(/\)/g) || []).length;
    if (open !== close) return { error: open > close ? 'A bracket is still open.' : 'There is one closing bracket too many.' };
    let i = 0;
    const fail = (msg) => { throw new Error(msg); };

    function expr() {
      let first = term(), poly = first.poly, factors = first.factors, terms = 1;
      while (s[i] === '+' || s[i] === '-') {
        const sign = s[i++] === '+' ? 1 : -1;
        poly = add(poly, term().poly, sign);
        terms++;
      }
      return { poly, factors: terms === 1 ? factors : [poly] };
    }
    function term() {
      let left = factor();
      let poly = left.poly, factors = left.factors.slice();
      for (;;) {
        if (s[i] === '*') i++;
        else if (s[i] === '/') {
          i++;
          const by = factor();
          if (degree(by.poly) > 0 || Math.abs(by.poly[0]) < EPS) fail('Divide by plain numbers only.');
          poly = poly.map((c) => c / by.poly[0]);
          factors.push([1 / by.poly[0]]);
          continue;
        } else if (i >= s.length || !/[0-9x.(]/.test(s[i])) break;
        const right = factor();
        poly = mul(poly, right.poly);
        factors = factors.concat(right.factors);
      }
      return { poly, factors };
    }
    function factor() {
      if (s[i] === '-') { i++; const f = factor(); return { poly: mul([-1], f.poly), factors: [[-1]].concat(f.factors) }; }
      if (s[i] === '+') { i++; return factor(); }
      let base;
      if (s[i] === '(') {
        i++;
        base = expr();
        if (s[i] !== ')') fail('Check the brackets.');
        i++;
      } else if (s[i] === 'x') { i++; base = { poly: [0, 1], factors: [[0, 1]] }; }
      else {
        const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
        if (!m) fail('That looks unfinished. Check the signs and brackets.');
        i += m[0].length;
        base = { poly: [parseFloat(m[0])], factors: [[parseFloat(m[0])]] };
      }
      if (s[i] === '^') {
        i++;
        const m = /^\d+/.exec(s.slice(i));
        if (!m) fail('The power is missing.');
        i += m[0].length;
        const n = parseInt(m[0], 10);
        if (n > 6) fail('That power is too high for this forest.');
        let poly = [1], factors = [];
        for (let k = 0; k < n; k++) { poly = mul(poly, base.poly); factors = factors.concat(base.factors); }
        base = { poly, factors: factors.length ? factors : [[1]] };
      }
      return base;
    }

    try {
      const out = expr();
      if (i < s.length) fail('Check the brackets.');
      return { poly: trim(out.poly), factors: out.factors.map(trim) };
    } catch (e) {
      return { error: e.message };
    }
  }

  // "x = 3", "3/2", "-2 and 5", "x=1, x=4" -> list of numbers
  function parseNumbers(text) {
    const parts = normalize(String(text).replace(/\band\b|\bor\b|&|;/gi, ',')).replace(/x=/g, '').split(',').filter(Boolean);
    if (!parts.length) return { error: 'Type a number first.' };
    const values = [];
    for (const part of parts) {
      const p = parse(part);
      if (p.error) return { error: p.error };
      if (degree(p.poly) > 0) return { error: 'Just the number is enough here, like 3 or −2.' };
      values.push(p.poly[0]);
    }
    return { values };
  }

  /* ---------- writing math ---------- */

  const num = (n) => {
    if (isInt(n)) return String(Math.round(n)).replace('-', '−');
    for (let d = 2; d <= 60; d++) if (isInt(n * d)) return `${Math.round(n * d)}/${d}`.replace('-', '−');
    return String(Math.round(n * 1000) / 1000).replace('-', '−');
  };
  const X = '<i>x</i>';
  function polyHTML(p) {
    const q = trim(p);
    let out = '';
    for (let d = q.length - 1; d >= 0; d--) {
      const c = q[d];
      if (Math.abs(c) < EPS) continue;
      const size = Math.abs(c);
      const sign = c < 0 ? (out ? ' − ' : '−') : (out ? ' + ' : '');
      const body = d === 0 ? num(size) : (Math.abs(size - 1) < EPS ? '' : num(size)) + X + (d > 1 ? `<sup>${d}</sup>` : '');
      out += sign + body;
    }
    return out || '0';
  }
  // factors: list of {p, n}; single terms are written without brackets
  function productHTML(parts) {
    return parts.map(({ p, n = 1 }) => {
      const single = p.filter((c) => Math.abs(c) > EPS).length === 1;
      if (single && n === 1) return Math.abs(p[0] - 1) < EPS && p.length === 1 ? '' : polyHTML(p);
      return `(${polyHTML(p)})` + (n > 1 ? `<sup>${n}</sup>` : '');
    }).join('');
  }
  const signed = (n) => (n < 0 ? '− ' + num(-n) : '+ ' + num(n));
  const signedX = (n) => (n < 0 ? '− ' : '+ ') + (Math.abs(n) === 1 ? '' : num(Math.abs(n))) + X;

  /* ---------- chance ---------- */

  function rngFrom(seed) { // small repeatable random generator for the tests
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const flip = (r) => (r() < 0.5 ? -1 : 1);

  /* ---------- problems ----------
     A problem is poly = 0 with stages (a spell that turns it into a product)
     and roots (the numbers that make it zero). */

  function stage(spell, poly, parts, time, hints) {
    return { spell, poly, parts, time, hints, answer: productHTML(parts) };
  }
  const linear = (a, b) => [b, a]; // ax + b

  function uprootStage(poly, time) {
    const k = lowPower(poly), g = content(poly);
    const outer = new Array(k).fill(0).concat(g);
    const inner = poly.slice(k).map((c) => c / g);
    return {
      inner,
      outer,
      stage: stage('uproot', poly, [{ p: outer }, { p: inner }], poly.length > 3 ? 90 : 75, [
        k ? 'Every term has something in common. Look for the biggest number and an <i>x</i> that divide all of them.'
          : 'Which is the biggest number that divides every term?',
        `Pull ${polyHTML(outer)} out in front. Divide each term by it, and what is left goes in the bracket.`,
      ]),
    };
  }

  function pairList(n) {
    const out = [], size = Math.abs(n);
    for (let a = 1; a * a <= size; a++) if (size % a === 0) out.push([a, size / a]);
    return out;
  }
  const pairsText = (n) => pairList(n).map(([a, b]) => `${a} · ${b}`).join(', ');

  function triParts(p, q) { return p === q ? [{ p: linear(1, p), n: 2 }] : [{ p: linear(1, p), }, { p: linear(1, q) }]; }
  function triHints(p, q) {
    const c = p * q, b = p + q;
    const signs = c < 0 ? 'One is positive and one is negative.' : b < 0 ? 'Both are negative.' : 'Both are positive.';
    return [
      `Find two numbers that multiply to ${num(c)} and add to ${num(b)}. Without signs, the pairs for ${Math.abs(c)} are ${pairsText(c)}.`,
      `${signs} One of them is ${num(Math.abs(p) <= Math.abs(q) ? p : q)}. They go in the brackets.`,
    ];
  }
  const squareHints = (a, b) => [
    `Two squares with a minus between them: ${a === 1 ? X + '<sup>2</sup>' : `${a * a}${X}<sup>2</sup> is (${a}${X})<sup>2</sup>`} and ${b * b} is ${b}<sup>2</sup>. Use (first − second)(first + second).`,
    `The first is ${a === 1 ? X : a + X}, the second is ${b}. One bracket gets a minus, the other a plus.`,
  ];

  const makers = {
    // a(bx + c), a plain number in common
    gcf1(r) {
      const a = int(r, 2, 9), b = int(r, 1, 5);
      let c; do c = int(r, 1, 9); while (gcd(b, c) !== 1);
      const poly = mul([a], linear(b, c * flip(r)));
      return finish('gcf1', poly, [uprootStage(poly).stage]);
    },
    // ax(bx + c)
    gcf2(r) {
      const a = int(r, 2, 7), b = r() < 0.75 ? 1 : 2;
      let c; do c = int(r, 1, 9); while (gcd(b, c) !== 1);
      const poly = mul([0, a], linear(b, c * flip(r)));
      return finish('gcf2', poly, [uprootStage(poly).stage]);
    },
    // two numbers with a product and a sum
    pair(r) {
      let p, q; do { p = int(r, 2, 9); q = int(r, 1, 8); if (r() < 0.35) q = -q; } while (p === q || p + q === 0);
      return {
        type: 'pair', numbers: [p, q], time: 60,
        ask: `Find two numbers that multiply to <b>${num(p * q)}</b> and add to <b>${num(p + q)}</b>`,
        hints: [`List the pairs that multiply to ${Math.abs(p * q)}: ${pairsText(p * q)}.`,
          p * q < 0 ? 'The product is negative, so one number is positive and the other is negative.' : `Which of those pairs adds to ${num(p + q)}?`],
        solution: [`${num(p)} · ${q < 0 ? `(${num(q)})` : num(q)} = ${num(p * q)}`, `${num(p)} ${signed(q)} = ${num(p + q)}`],
        answer: `${num(p)} and ${num(q)}`,
      };
    },
    // x² + bx + c
    tri(r, easy) {
      let p, q;
      do { p = int(r, 1, 9); q = int(r, 1, 9); if (!easy) { p *= flip(r); q *= flip(r); } } while (p + q === 0 || Math.abs(p * q) > 48);
      const poly = mul(linear(1, p), linear(1, q));
      return finish('tri', poly, [stage('cleave', poly, triParts(p, q), 90, triHints(p, q))]);
    },
    // x² − n²
    sq(r) {
      const n = int(r, 2, 12), poly = [-n * n, 0, 1];
      return finish('sq', poly, [stage('mirror', poly, [{ p: linear(1, -n) }, { p: linear(1, n) }], 70, squareHints(1, n))]);
    },
    // a²x² − b²
    sq2(r) {
      const a = int(r, 2, 5);
      let b; do b = int(r, 1, 9); while (gcd(a, b) !== 1);
      const poly = [-b * b, 0, a * a];
      return finish('sq2', poly, [stage('mirror', poly, [{ p: linear(a, -b) }, { p: linear(a, b) }], 80, squareHints(a, b))]);
    },
    // k(x² − n²)
    gsq(r) {
      const k = int(r, 2, 5), n = int(r, 1, 7), poly = [-k * n * n, 0, k];
      const up = uprootStage(poly);
      return finish('gsq', poly, [up.stage,
        stage('mirror', poly, [{ p: [k] }, { p: linear(1, -n) }, { p: linear(1, n) }], 80, squareHints(1, n))]);
    },
    // k(x² + bx + c)
    gtri(r) {
      const k = int(r, 2, 4);
      let p, q; do { p = int(r, 1, 6) * flip(r); q = int(r, 1, 6) * flip(r); } while (p + q === 0);
      const poly = mul([k], mul(linear(1, p), linear(1, q)));
      return finish('gtri', poly, [uprootStage(poly).stage,
        stage('cleave', poly, [{ p: [k] }].concat(triParts(p, q)), 90, triHints(p, q))]);
    },
    // two numbers for the middle term of ax² + bx + c
    acpair(r) {
      const { a, p, q } = atriNumbers(r);
      const c = p * q, m = a * q, b = m + p;
      return {
        type: 'acpair', numbers: [m, p], time: 80,
        ask: `To factor ${polyHTML([c, b, a])}, multiply the ends: ${a} · ${c < 0 ? `(${num(c)})` : num(c)} = ${num(a * c)}. Find two numbers that multiply to <b>${num(a * c)}</b> and add to <b>${num(b)}</b>`,
        hints: [`The pairs that multiply to ${Math.abs(a * c)}: ${pairsText(a * c)}.`,
          a * c < 0 ? 'The product is negative, so one number is positive and the other is negative.' : b < 0 ? 'The product is positive and the sum is negative, so both are negative.' : `Which of those pairs adds to ${num(b)}?`],
        solution: [`${num(m)} · ${p < 0 ? `(${num(p)})` : num(p)} = ${num(a * c)}`, `${num(m)} ${signed(p)} = ${num(b)}`],
        answer: `${num(m)} and ${num(p)}`,
      };
    },
    // (ax + p)(x + q)
    atri(r) {
      const { a, p, q } = atriNumbers(r);
      const poly = mul(linear(a, p), linear(1, q)), b = poly[1], c = poly[0], m = a * q;
      return finish('atri', poly, [stage('great', poly, [{ p: linear(a, p) }, { p: linear(1, q) }], 150, [
        `Multiply the ends: ${a} · ${c < 0 ? `(${num(c)})` : num(c)} = ${num(a * c)}. Find two numbers that multiply to ${num(a * c)} and add to ${num(b)}.`,
        `The numbers are ${num(m)} and ${num(p)}. Split the middle: ${polyHTML([0, 0, a])} ${signedX(m)} ${signedX(p)} ${signed(c)}. Now factor each half.`,
      ])]);
    },
    // kx(x + p)(x + q), three roots
    cub(r) {
      let p, q; do { p = int(r, 1, 7) * flip(r); q = int(r, 1, 7) * flip(r); } while (p + q === 0 || p === q);
      const k = r() < 0.6 ? 1 : 2;
      const poly = mul([0, k], mul(linear(1, p), linear(1, q)));
      return finish('cub', poly, [uprootStage(poly).stage,
        stage('cleave', poly, [{ p: [0, k] }].concat(triParts(p, q)), 100, triHints(p, q))]);
    },
  };

  function atriNumbers(r) {
    let a, p, q;
    do { a = pick(r, [2, 2, 3, 3, 5]); p = int(r, 1, 7) * flip(r); q = int(r, 1, 6) * flip(r); }
    while (gcd(a, p) !== 1 || a * q + p === 0 || Math.abs(a * p * q) > 60 || a * q === p);
    return { a, p, q };
  }

  function finish(type, poly, stages) {
    const last = stages[stages.length - 1].parts;
    const roots = [];
    last.forEach(({ p, n = 1 }) => {
      if (degree(p) !== 1) return;
      const value = -p[0] / p[1];
      roots.push({ value: value === 0 ? 0 : value, factor: p, double: n > 1 });
    });
    return { type, poly, stages, roots, answer: stages[stages.length - 1].answer };
  }

  function make(type, rng = Math.random, easy = false) {
    if (!makers[type]) throw new Error('Unknown problem type: ' + type);
    return makers[type](rng, easy);
  }

  /* ---------- checking ---------- */

  function reducible(p) {
    const q = trim(p), d = q.length - 1;
    if (d < 2 || !allInts(q)) return false;
    if (lowPower(q) > 0) return true;
    if (d === 2) {
      const disc = q[1] * q[1] - 4 * q[2] * q[0];
      return disc >= 0 && isInt(Math.sqrt(disc));
    }
    for (let n = -60; n <= 60; n++) if (n && Math.abs(evalAt(q, n)) < EPS) return true;
    return false;
  }

  /* Result: {status, note}
     'right'  done            'full'  finished more than this stage asked for
     'nudge'  true but not finished, or unreadable: costs nothing
     'wrong'  a real mistake */
  function checkStage(st, text, hasNext) {
    const got = parse(text);
    if (got.error) return { status: 'nudge', note: got.error };
    let factors = got.factors;
    if (!same(got.poly, st.poly)) {
      // the bracket alone, without the number in front, is fine too
      const front = st.parts[0].p, isFront = st.parts.length > 1 && front.filter((c) => Math.abs(c) > EPS).length === 1;
      if (isFront && st.spell !== 'uproot' && same(mul(front, got.poly), st.poly)) factors = [front].concat(factors);
      else if (same(mul([-1], got.poly), st.poly)) return { status: 'wrong', note: 'Every sign is the wrong way round. Check the signs.' };
      else return { status: 'wrong', note: `Yours multiplies out to ${polyHTML(got.poly)}. It should be ${polyHTML(st.poly)}.` };
    }
    if (factors.length === 1 && degree(st.poly) > 0) return { status: 'nudge', note: 'That is still the same sum. Write it as a product, with brackets.' };
    if (!factors.every(allInts)) return { status: 'nudge', note: 'True, but keep whole numbers inside the brackets.' };
    const loose = factors.some((p) => p.length > 1 && lowPower(p) === 0 && content(p) > 1)
      || factors.some((p) => lowPower(p) > 0 && p.filter((c) => Math.abs(c) > EPS).length > 1);
    if (loose) return { status: 'nudge', note: 'True, but a bracket still has something in common. Pull that out too.' };
    const full = !factors.some((p) => p.filter((c) => Math.abs(c) > EPS).length > 1 && reducible(p));
    if (st.spell === 'uproot') return { status: full && hasNext ? 'full' : 'right', note: '' };
    return full ? { status: 'right', note: '' } : { status: 'nudge', note: 'True, but one bracket can still be factored.' };
  }

  // left: roots not found yet, all: every root of the problem
  function checkRoots(problem, left, text) {
    const got = parseNumbers(text);
    if (got.error) return { status: 'nudge', note: got.error };
    const hit = [];
    for (const v of got.values) {
      const found = problem.roots.find((k) => Math.abs(k.value - v) < EPS);
      if (!found) {
        const near = left.find((k) => !isInt(k.value) && Math.abs(k.value - v) < 0.01);
        if (near) return { status: 'nudge', note: 'Very close. Write it as a fraction, like 1/3.' };
        return { status: 'wrong', note: `Put in ${X} = ${num(v)} and the left side is ${num(evalAt(problem.poly, v))}, not 0.` };
      }
      if (left.includes(found) && !hit.includes(found)) hit.push(found);
    }
    if (!hit.length) return { status: 'nudge', note: 'You already have that one. Find another.' };
    return { status: 'right', hit, note: '' };
  }

  function checkPair(problem, text) {
    const got = parseNumbers(text);
    if (got.error) return { status: 'nudge', note: got.error };
    if (got.values.length !== 2) return { status: 'nudge', note: 'Type both numbers with a comma between them, like 3, 4.' };
    const [a, b] = got.values, [p, q] = problem.numbers;
    if (Math.abs(a * b - p * q) < EPS && Math.abs(a + b - p - q) < EPS) return { status: 'right', note: '' };
    const wrongs = [];
    if (Math.abs(a * b - p * q) >= EPS) wrongs.push(`multiply to ${num(a * b)}, not ${num(p * q)}`);
    if (Math.abs(a + b - p - q) >= EPS) wrongs.push(`add to ${num(a + b)}, not ${num(p + q)}`);
    return { status: 'wrong', note: `${num(a)} and ${num(b)} ${wrongs.join(', and ')}.` };
  }

  /* Does this spell work on what is left? 'best' and 'weak' both do the job, 'no' fizzles. */
  function spellFits(spell, st) {
    if (spell === st.spell) return { fit: 'best' };
    const names = { uproot: 'Uproot', cleave: 'Cleave', mirror: 'Mirror Break', great: 'Great Cleave' };
    if (st.spell === 'uproot') return { fit: 'no', why: 'Every term still has something in common. Take that out first.' };
    if (spell === 'uproot') return { fit: 'no', why: 'Nothing is common to every term any more.' };
    if (spell === 'mirror') return { fit: 'no', why: 'Mirror Break needs two squares with a minus between them, and no middle term.' };
    if (st.spell === 'great') return { fit: 'no', why: `Cleave needs a plain ${X}<sup>2</sup> in front. This one has a number there.` };
    const inner = st.parts.length === 3 || (st.parts[0].p.length <= 2 && lowPower(st.parts[0].p) === st.parts[0].p.length - 1);
    const lead = st.poly[st.poly.length - 1];
    if (spell === 'cleave' && !inner && Math.abs(lead) !== 1) return { fit: 'no', why: `Cleave needs a plain ${X}<sup>2</sup> in front. This one has a number there.` };
    return { fit: 'weak', why: `It works, but ${names[st.spell]} is made for this one, so the hit is weaker.` };
  }

  function rootHints(left) {
    const f = left[0].factor;
    const plain = f[0] === 0;
    return [
      'A product is zero when one of its parts is zero. Set one part equal to 0.',
      plain ? `The ${X} in front is a part too. When is ${X} itself zero?`
        : `Solve ${polyHTML(f)} = 0. ${f[1] === 1 ? 'What do you put in for ' + X + '?' : `First ${num(f[1])}${X} = ${num(-f[0])}.`}`,
    ];
  }

  /* ---------- quick solve, for dodging: one digit is always the answer ---------- */

  function quick(level, rng = Math.random) {
    const kinds = [['add', 'sub'], ['add', 'sub', 'teen'], ['add', 'teen', 'times', 'three'], ['teen', 'times', 'gap', 'three']][Math.max(0, Math.min(3, level - 1))];
    const kind = pick(rng, kinds);
    let text, answer, a, b, c;
    if (kind === 'add') { a = int(rng, 1, 8); b = int(rng, 1, 9 - a); text = `${a} + ${b}`; answer = a + b; }
    if (kind === 'sub') { a = int(rng, 2, 9); b = int(rng, 1, a); text = `${a} − ${b}`; answer = a - b; }
    if (kind === 'teen') { answer = int(rng, 3, 9); b = int(rng, Math.max(2, 11 - answer), 9); text = `${answer + b} − ${b}`; }
    if (kind === 'times') { [a, b] = pick(rng, [[2, 2], [2, 3], [3, 2], [2, 4], [4, 2], [3, 3], [1, 7], [5, 1]]); text = `${a} × ${b}`; answer = a * b; }
    if (kind === 'three') { a = int(rng, 1, 3); b = int(rng, 1, 3); c = int(rng, 1, 3); text = `${a} + ${b} + ${c}`; answer = a + b + c; }
    if (kind === 'gap') { a = int(rng, 1, 8); answer = int(rng, 1, 9 - a); text = `${a} + ? = ${a + answer}`; }
    const choices = [answer];
    for (const near of [1, -1, 2, -2, 3, -3, 4, -4].sort(() => rng() - 0.5)) {
      const v = answer + near;
      if (choices.length < 4 && v >= 0 && v <= 9) choices.push(v);
    }
    return { text, answer, choices: choices.sort((x, y) => x - y) };
  }

  // The steps of the full solution, for "Show me"
  function solution(problem) {
    if (problem.solution) return problem.solution;
    const lines = [polyHTML(problem.poly)];
    problem.stages.forEach((st) => lines.push('= ' + st.answer));
    return lines;
  }

  return {
    parse, parseNumbers, same, mul, add, evalAt, polyHTML, productHTML, num, make, types: Object.keys(makers),
    checkStage, checkRoots, checkPair, spellFits, rootHints, quick, solution, rngFrom, degree,
  };
});
