/* AlgeRPG: says in everyday words what a problem wants from you, with the problem's own numbers.
   Every explanation has a story (the situation), a goal (what to look for) and an example of how to write it.
   No page code in here, so tests\test.js can run it with Node. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./math.js'));
  else root.TU_Plain = make(root.TU_Math);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const { polyHTML, productHTML, num } = M;
  const X = '<i>x</i>', X2 = X + '<sup>2</sup>', X3 = X + '<sup>3</sup>';
  const size = Math.abs;
  const many = (n, thing) => `${num(n)} ${thing}${n === 1 ? '' : 's'}`;
  const listed = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const brackets = (...list) => productHTML(list.map((p) => ({ p })));
  // An example that is not the answer by accident
  const example = (options, answer) => options.find((o) => o !== answer);

  // What stands in front of the brackets is done already. Returns that and what is left to look at.
  function split(st, index) {
    if (!index) return { front: '', inner: st.poly };
    const f = st.parts[0].p, d = f.length - 1;
    return { front: `The ${polyHTML(f)} in front is done, so look only at the brackets. `, inner: st.poly.slice(d).map((c) => c / f[d]) };
  }

  const jobs = {
    // everything shares a number, an x, or both
    uproot(st) {
      const outer = st.parts[0].p, terms = st.poly.map((c, d) => ({ c, d })).filter((t) => t.c).reverse();
      if (outer.length === 1) { // only a number: sharing fairly
        const flat = st.poly.length === 2, names = flat ? ['coin', 'purse'] : ['bead', 'ribbon', 'cloth'];
        const have = terms.filter((t) => t.c > 0), owe = terms.filter((t) => t.c < 0), say = (list) => listed(list.map((t) => many(size(t.c), names[t.d])));
        const story = flat
          ? `You have ${many(terms[0].c, 'purse')} with ${X} coins in each, ${owe.length ? `and you owe ${say(owe)}` : `and ${num(terms[1].c)} loose coins`}.`
          : `Call ${X2} a cloth, ${X} a ribbon and a plain number beads. You have ${say(have)}${owe.length ? `, and you owe ${say(owe)}` : ''}.`;
        return {
          story: `${story} Share it all fairly${owe.length ? ', debts too,' : ''} with as many people as you can.`,
          goal: 'How many people can share? That number goes in front. What each of them gets goes in the brackets.',
          like: example([flat ? '5(' + X + ' + 2)' : `5(${X2} + 2)`, flat ? '7(' + X + ' + 3)' : `7(${X2} + 3)`], st.answer),
        };
      }
      if (st.poly.length === 3) { // 6x² + 9x: two pieces with a side in common
        const [a, b] = terms.map((t) => polyHTML(new Array(t.d).fill(0).concat(size(t.c)))), cut = terms[1].c < 0;
        return {
          story: cut ? `A rug covers ${a}. You cut a strip of ${b} off its end. The strip is as wide as the rug.` : `Two rugs lie end to end. One covers ${a}, the other ${b}. They are equally wide.`,
          goal: `What is the biggest width that fits both? It goes in front. The length ${cut ? 'that is left' : 'of both together'} goes in the brackets.`,
          like: example([`4${X}(${X} + 5)`, `8${X}(${X} + 9)`], st.answer),
        };
      }
      const loads = listed(terms.map((t) => polyHTML(new Array(t.d).fill(0).concat(size(t.c)))));
      return {
        story: `You have three loads to carry: ${loads}. You want one size of crate that fits them all, always full.`,
        goal: 'What is the biggest crate that works? It goes in front. How many crates each load takes goes in the brackets, with the same plus and minus signs.',
        like: example([`5${X}(${X2} + 2${X} + 3)`, `4${X}(${X2} + 2${X} + 3)`], st.answer),
      };
    },
    // x² + bx + c
    cleave(st, { front, inner }) { // the examples below use numbers that never turn up in an answer
      const [c, b] = inner;
      return {
        story: `${front}A square room, ${X} steps long and ${X} steps wide, was rebuilt. Each side got a bit longer or shorter. Now the floor covers ${polyHTML(inner)}.`,
        goal: `How much did each side change? The two changes make ${num(c)} when you multiply them and ${num(b)} when you add them. Longer is a plus, shorter is a minus.`,
        like: brackets([10, 1], [-11, 1]),
      };
    },
    // one square minus another
    mirror(st, { front, inner }) {
      const big = polyHTML([0, 0, inner[2]]), cut = num(-inner[0]);
      return {
        story: `${front}A square cloth covers ${big}. Someone cut a square of ${cut} out of it. You want to sew what is left into one rectangle, without wasting any.`,
        goal: `How long are its two sides? Start with the squares: what times itself makes ${big}, and what times itself makes ${cut}?`,
        like: inner[2] === 1 ? brackets([-13, 1], [13, 1]) : brackets([-11, 7], [11, 7]),
      };
    },
    // (ax + p)(x + q)
    great(st) {
      const [c, b, a] = st.poly;
      return {
        story: `A floor covers ${polyHTML(st.poly)}. One side is ${num(a)}${X} and a bit, the other is ${X} and a bit. A bit can be a minus too: then that side is shorter.`,
        goal: `How big are the two bits? They make ${num(c)} when you multiply them. Try the pairs until the middle comes out at ${polyHTML([0, b])}.`,
        like: brackets([1, 7], [-2, 1]),
      };
    },
  };

  const stage = (st, index = 0) => jobs[st.spell](st, split(st, index));

  // Two numbers with a product and a sum
  function numbers(p) {
    const [a, b] = p.numbers, c = size(a * b), s = a + b;
    const pick = (options) => options.find(([u, v]) => u * v !== a * b).map(num).join(', ');
    if (a > 0 && b > 0) {
      return {
        story: `You fence off a garden of ${c} square steps. Its length and its width together are ${s} steps.`,
        goal: `How long and how wide is it? You need two numbers that make ${c} when you multiply them and ${s} when you add them.`,
        like: pick([[2, 11], [3, 13]]),
      };
    }
    if (a < 0 && b < 0) {
      return {
        story: `You paid two bills. Together they cost you ${many(-s, 'coin')}. Multiply the two amounts and you get ${c}.`,
        goal: 'How much was each bill? You lost both amounts, so both numbers get a minus.',
        like: pick([[-2, -11], [-3, -13]]),
      };
    }
    return {
      story: `You earned some coins and spent some. Now you have ${many(size(s), 'coin')} ${s > 0 ? 'more' : 'less'} than before. Multiply the two amounts and you get ${c}.`,
      goal: 'How much did you earn, and how much did you spend? What you earned is a plus, what you spent is a minus.',
      like: pick([[11, -2], [13, -3]]),
    };
  }

  // Which x makes it zero: told for the first part that is still open
  function roots(left) {
    const [f0, f1] = left[0].factor, part = `<b>${polyHTML(left[0].factor)}</b>`, coins = many(size(f0), 'coin');
    const why = 'Ten empty purses hold nothing. So when a multiplication comes out at 0, one of its parts must be 0.';
    if (f0 === 0) return { story: `${why} The ${part} in front is such a part.`, goal: `Which number for ${X} makes that part 0?`, like: `${X} = 20` };
    const story = f1 === 1
      ? (f0 > 0 ? `Take ${part}: you have ${X} coins, get ${num(f0)} more, and end up with exactly 0.` : `Take ${part}: you have ${X} coins, spend ${num(-f0)}, and have exactly 0 left.`)
      : (f0 > 0 ? `Take ${part}: you have ${many(f1, 'purse')} with ${X} coins in each, get ${coins} on top, and end up with exactly 0.` : `Take ${part}: you have ${many(f1, 'purse')} with ${X} coins in each, spend ${coins}, and have exactly 0 left.`);
    return {
      story: `${why} ${story}`,
      goal: `How much ${f1 === 1 ? 'did you start with' : 'was in each purse'}? That is ${X}.${f0 > 0 ? ' If it was a debt, write a minus.' : ''}`,
      like: f1 === 1 ? `${X} = 20` : `${X} = 13/7`,
    };
  }

  // Choosing an opening attack. spells: the ones you know, each with a yes-or-no question
  function choice(st, index, spells) {
    return {
      story: `${split(st, index).front}You want to turn this sum into a multiplication, because then it is easy to see what makes it 0.`,
      goal: 'Ask yourself these, and stop at the first yes:',
      steps: spells.slice().sort((a, b) => a.turn - b.turn).map((s) => `${s.ask.replace(/x³/g, X3).replace(/x²/g, X2).replace(/\bx\b/g, X)} <b>${s.name}</b>`),
    };
  }

  return { stage, numbers, roots, choice, many };
});
