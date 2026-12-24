/* AlgeRPG: Rage. Breaks one hard problem into a run of easy questions made from its own numbers.
   Each question has a few answers to choose from; its note says what it was good for, plain says it in everyday words.
   No page code in here, so tests\test.js can run it with Node. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./math.js'));
  else root.TU_Rage = make(root.TU_Math);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const { polyHTML, num, productHTML } = M;
  const X = '<i>x</i>';
  const term = (c, d) => polyHTML(new Array(d).fill(0).concat(c));          // c·x^d
  const plus = (n) => (n < 0 ? `− ${num(-n)}` : `+ ${num(n)}`);
  const inBrackets = (n) => (n < 0 ? `(${num(n)})` : num(n));
  const and = (a, b) => `${num(a)} and ${num(b)}`;
  const size = Math.abs;
  const many = (n, thing) => `${num(n)} ${thing}${n === 1 ? '' : 's'}`;

  function runs(rng) {
    // The right answer and up to three different wrong ones
    function ask(text, right, wrongs, note = '', plain = '') {
      const others = [];
      for (const w of wrongs) if (w !== right && !others.includes(w) && others.length < 3) others.push(w);
      const at = Math.floor(rng() * (others.length + 1));
      return { text, right, choices: others.slice(0, at).concat(right, others.slice(at)), note, plain };
    }
    const askNumber = (text, n, wrongs, note, plain) => ask(text, num(n), wrongs.concat(n + 1, n - 1, n + 2, n + 3).filter((v) => (n >= 0 && !wrongs.includes(v) ? v >= 0 : true)).map(num), note, plain);

    // Two numbers that multiply to c and add to b
    function pair(c, b, p, q) {
      const all = [], n = size(c), apart = c < 0, want = size(b);
      for (let a = 1; a * a <= n; a++) if (n % a === 0) all.push([a, n / a]);
      const own = [Math.min(size(p), size(q)), Math.max(size(p), size(q))];
      const other = all.find(([a]) => a > 1 && a !== own[0]) || own;
      const reach = ([u, v]) => (apart ? v - u : u + v);
      const wrong = all.filter(([a]) => a !== own[0]).sort((s, t) => size(reach(s) - want) - size(reach(t) - want));
      for (const extra of [[own[0], own[1] + 1], [own[0] + 1, own[1] + 1], [own[0] + 1, own[1] + 2], [own[0], own[1] + 3]]) if (extra[0] * extra[1] !== n && reach(extra) !== want) wrong.push(extra);
      const [u, v] = own;
      return [
        askNumber(`${num(other[0])} × ? = ${num(n)}`, other[1], [], `The numbers you want multiply to ${num(n)}, like ${and(...other)}.`,
          other[0] === 1 ? `One purse holds ${many(n, 'coin')}. How much is in it?` : `${many(other[0], 'purse')} with the same amount in each hold ${many(n, 'coin')} together. How much is in one?`),
        ask(apart ? `Which pair makes ${num(n)} and is ${num(want)} apart?` : `Which pair makes ${num(n)} and adds up to ${num(want)}?`, and(u, v), wrong.map((w) => and(...w)), `${num(u)} × ${num(v)} = ${num(n)}`,
          `You want two numbers. Multiply them and you get ${num(n)}. ${apart ? `One is ${num(want)} bigger than the other` : `Add them and you get ${num(want)}`}.`),
        ask(`Now the signs. Which two add up to ${num(b)}?`, p <= q ? and(p, q) : and(q, p), [[-u, -v], [u, v], [-u, v], [-v, u]].map(([s, t]) => (s <= t ? and(s, t) : and(t, s))), `${num(p)} ${plus(q)} = ${num(b)}, and ${inBrackets(p)} × ${inBrackets(q)} = ${num(c)}.`,
          `A plus is money you get, a minus is money you spend. Which two leave you with ${b < 0 ? 'a debt of ' : ''}${many(want, 'coin')}?`),
      ];
    }
    const brackets = (...list) => productHTML(list.length === 2 && list[0].join() === list[1].join() ? [{ p: list[0], n: 2 }] : list.map((p) => ({ p })));

    const stages = {
      uproot(st) {
        const outer = st.parts[0].p, inner = st.parts[1].p, k = outer.length - 1, g = outer[k];
        const terms = st.poly.map((c, d) => [c, d]).filter(([c]) => c).reverse();
        const list = terms.map(([c]) => num(size(c))), names = list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
        const out = [];
        if (g > 1) out.push(askNumber(`What is the biggest number that divides ${names}?`, g, [1, g * 2, g > 3 ? g - 2 : g + 1], `${num(g)} comes out in front.`, `You have piles of ${names}. What is the most people who can share every pile evenly?`));
        out.push(ask(`Does every term have an ${X}?`, k ? 'Yes' : 'No', k ? ['No'] : ['Yes'], k ? `Then an ${X} comes out too: ${polyHTML(outer)} goes in front.` : `Then only the number comes out: ${polyHTML(outer)} goes in front.`, `Look at each part between the plus and minus signs. Is there an ${X} in all of them?`));
        for (const [c, d] of terms) {
          const e = d - k, r = c / g;
          out.push(ask(`${term(c, d)} ÷ ${polyHTML(outer)} = ?`, term(r, e), [term(-r, e), e ? term(r, e - 1) : term(r, 1), term(r + (r === -1 ? 2 : 1), e), term(r + (r === 1 ? 2 : -1), e)], '', `What do you multiply ${polyHTML(outer)} by to get ${term(c, d)}?`));
        }
        out[out.length - 1].note = `That leaves ${polyHTML(inner)} in the bracket.`;
        return out;
      },
      cleave(st) {
        const [p, q] = twoNumbers(st), B = (s, t) => brackets([s, 1], [t, 1]);
        return pair(p * q, p + q, p, q).concat(ask(`${and(p, q)} go into the brackets. Which is it?`, B(p, q), [B(-p, -q), B(-p, q), B(p, -q)], '', `Write each number behind an ${X}, with its own plus or minus.`));
      },
      mirror(st) {
        const [, [b, a]] = st.parts.slice(-2).map((x) => x.p), ax = term(a, 1), ab = term(a * b, 1), out = [], side = (n) => `A square floor has ${many(n, 'tile')}. How many are along one side?`;
        if (a > 1) out.push(askNumber(`Which number times itself makes ${num(a * a)}?`, a, [], `So ${term(a * a, 2)} is ${ax} times itself.`, side(a * a)));
        out.push(askNumber(`Which number times itself makes ${num(b * b)}?`, b, [], `So the two parts are ${ax} and ${num(b)}.`, side(b * b)));
        out.push(ask(`−${ab} + ${ab} = ?`, '0', [term(2 * a * b, 1), ab, '−' + ab], 'The middle has to cancel out, so one bracket gets a minus and the other a plus.', 'You lose something and get exactly as much back. What do you have now?'));
        out.push(ask('So which brackets are they?', brackets([-b, a], [b, a]), [brackets([-b, a], [-b, a]), brackets([b, a], [b, a]), brackets([-b * b, a], [1, a])], '', 'Both brackets hold the same two parts. In one the second part is taken away, in the other it is added.'));
        return out;
      },
      great(st) { // (ax + p)(x + q)
        const [p, a] = st.parts[0].p, q = st.parts[1].p[0], c = p * q, m = a * q, same = polyHTML([q, 1]);
        const list = [askNumber(`Multiply the ends: ${num(a)} × ${inBrackets(c)} = ?`, a * c, [-a * c, a + c], `Now look for two numbers that multiply to ${num(a * c)} and add to ${num(m + p)}.`,
          c < 0 ? `${many(a, 'person').replace('persons', 'people')} each owe ${many(-c, 'coin')}. How much is that together? A debt is a minus.` : `${many(a, 'purse')} with ${many(c, 'coin')} in each. How much is that together?`)].concat(pair(a * c, m + p, m, p));
        list[3].note = `Split the middle: ${term(a, 2)} ${m < 0 ? '−' : '+'} ${term(size(m), 1)} ${p < 0 ? '−' : '+'} ${term(size(p), 1)} ${plus(c)}`;
        list.push(ask(`${term(a, 2)} ${m < 0 ? '−' : '+'} ${term(size(m), 1)}. What is the most that comes out in front?`, term(a, 1), [X, num(a), term(a, 2)], `First half: ${term(a, 1)}( … )`, 'What is the biggest thing that both parts have in them?'));
        list.push(askNumber(`${term(m, 1)} ÷ ${term(a, 1)} = ?`, q, [-q, m], `First half: ${term(a, 1)}(${same})`, `What do you multiply ${term(a, 1)} by to get ${term(m, 1)}?`));
        list.push(askNumber(`Second half: ${polyHTML([c, p])} = ? × (${same})`, p, [-p, c], `Both halves hold (${same}), so ${term(a, 1)} ${plus(p)} is the other bracket.`, `How many times do you need (${same}) to get ${polyHTML([c, p])}?`));
        return list;
      },
    };
    function twoNumbers(st) {
      const list = []; st.parts.forEach(({ p, n = 1 }) => { if (p.length === 2 && p[0] !== 0) for (let i = 0; i < n; i++) list.push(p[0]); });
      return list;
    }
    function root({ value, factor: [f0, f1] }) {
      if (f0 === 0) return [askNumber('A product is zero when one part is zero. 5 × ? = 0', 0, [], `${X} is a part of its own, so ${X} = 0 works.`, '5 purses hold nothing at all. How much is in each?')];
      if (f1 === 1) return [askNumber(`? ${plus(f0)} = 0`, value, [-value], `So ${polyHTML([f0, 1])} is zero when ${X} = ${num(value)}.`,
        f0 > 0 ? `You get ${many(f0, 'coin')} and end up with exactly 0. How much did you start with? A debt is a minus.` : `You spend ${many(-f0, 'coin')} and have exactly 0 left. How much did you start with?`)];
      return [
        askNumber(`${polyHTML([f0, f1])} = 0, so ${term(f1, 1)} = ?`, -f0, [f0], '',
          f0 > 0 ? `${many(f1, 'purse')} and ${many(f0, 'coin')} on top come to exactly 0. How much is in the purses together? A debt is a minus.` : `You empty ${many(f1, 'purse')}, spend ${many(-f0, 'coin')}, and nothing is left. How much was in the purses together?`),
        ask(`${term(f1, 1)} = ${num(-f0)}, so ${X} = ?`, num(value), [num(-value), num(-f0 * f1), num(-f0 - f1)], `${num(-f0)} divided by ${num(f1)} is ${num(value)}.`,
          f0 > 0 ? `${many(f1, 'person').replace('persons', 'people')} share a debt of ${many(f0, 'coin')}. How much is it for each? A debt is a minus.` : `${many(f1, 'purse')} hold ${many(-f0, 'coin')} together. How much is in one?`),
      ];
    }
    return { pair, stages, root };
  }

  /* What is left of the problem, piece by piece: brackets first, then the numbers that make it zero.
     roots: the ones still to find, or [] when the brackets are enough (on the road). */
  function pieces(problem, stage = 0, roots = [], rng = Math.random) {
    const make = runs(rng);
    if (problem.numbers) { const [p, q] = problem.numbers; return [{ kind: 'numbers', asks: make.pair(p * q, p + q, p, q), done: problem.answer }]; }
    return problem.stages.slice(stage).map((st) => ({ kind: 'stage', stage: st, asks: make.stages[st.spell](st), done: st.answer }))
      .concat(roots.map((k) => ({ kind: 'root', root: k, asks: make.root(k), done: `${X} = ${num(k.value)}` })));
  }
  return { pieces };
});
