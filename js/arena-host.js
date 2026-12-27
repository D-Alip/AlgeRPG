/* AlgeRPG Arena: runs a match. It hands out the questions, waits for everyone, lets the rules play the round,
   and tells every phone what to show. The big screen and the phones only draw what they get from here.
   No page code in here, so tests\arena-test.js can play whole matches with it. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./arena.js'), require('./arena-bots.js'), require('./arena-questions.js'), require('./data.js'));
  else root.TU_ArenaHost = make(root.TU_Arena, root.TU_ArenaBots, root.TU_ArenaQuestions, root.TU_Data);
})(typeof self !== 'undefined' ? self : this, function (A, B, Q, D) {
  'use strict';
  const botNames = ['Moss', 'Pebble', 'Fern', 'Bramble', 'Acorn', 'Thistle'], MOST = 6;
  const moveNames = { hit: 'Hit', protect: 'Protect', outsmart: 'Outsmart', observe: 'Observe', special: 'Special' };
  const plain = (n) => { const r = Math.round(n * 2) / 2; return Number.isInteger(r) ? String(r) : r.toFixed(1); };

  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), some = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
  // Why the winner won, when it isn't plain to see from the stars
  function why(m) {
    const w = m.winners && m.players[m.winners[0]]; if (!w) return '';
    if (m.by === 'falls') return `${some(m.players.filter((p) => p.stars === w.stars).map((p) => p.name))} have the same number of stars. ${w.name} was knocked out least.`;
    if (m.by === 'last') return m.group ? `Same stars, and knocked out just as often: ${w.name} was first to answer the last question right.` : `You went down together: ${w.name} was first to answer the last question right.`;
    return '';
  }

  // What everyone can see about someone: short words for the big screen and the phones
  function signs(m, p) {
    const out = [], who = (id) => { const q = m.players.find((x) => String(x.id) === String(id)); return q ? q.name : ''; };
    if (p.hidden) out.push(['hidden', `Hidden for ${p.hidden} more round${p.hidden > 1 ? 's' : ''}`]);
    if (p.suit) out.push(['suit', `Iron Suit for ${p.suit.left} more round${p.suit.left > 1 ? 's' : ''}: takes half damage`]);
    if (p.aware) out.push(['aware', 'Aware: can find a hidden Thief, and a right Protect heals 5']);
    if (p.pumped) out.push(['pumped', 'Pumped: the next attack does half as much again']);
    if (p.chilled) out.push(['chilled', 'Chilled: earns no focus this round, and attacks do 20% less']);
    if (p.staggered) out.push(['staggered', 'Staggered: earns no focus this round, except with Outsmart']);
    if (p.sculpted) out.push(['hunted 1', `Takes half as much again from ${Object.keys(p.sculpted).map(who).join(' and ')}`]);
    if (p.broken) out.push(['broken shield', 'Broken shield: Protect only blocks a quarter this round']);
    if (p.hunted) for (const id in p.hunted) out.push([`hunted ${p.hunted[id]}`, `Takes ${['', 'half as much again', 'twice as much', 'three times as much'][p.hunted[id]]} from ${who(id)}`]);
    if (p.stray) for (const id in p.stray) if (!p.hunted || !p.hunted[id]) out.push(['stray', `Takes a quarter more from ${who(id)}`]);
    if (p.traps) out.push(['trapped', 'Trapped: one of the moves costs 8 health this round']);
    return out;
  }

  /* What hits someone in a crowd: a melee fighter throws something at the others. The only melee fighter is hit by a stray
     shot, and with no melee fighter at all the attacks crash into each other in mid-air. */
  const thrown = { barbarian: 'boot', thief: 'bottle' }, shot = { ranger: ['arrow', 'arrow'], magician: ['orb', 'spell'], tinkerer: ['gear', 'gear'] };
  function crowdHow(m, e) {
    const cls = (i) => m.players[i].cls, close = (i) => !!A.classes[cls(i)].melee, rest = e.crowd.filter((i) => i !== e.to), by = rest.find(close);
    if (by !== undefined) return { what: thrown[cls(by)], from: by, say: `${cls(by) === 'thief' ? 'an empty bottle' : 'a muddy boot'} from ${m.players[by].name}` };
    if (close(e.to)) return { what: shot[cls(rest[0])][0], from: rest[0], say: `a stray ${shot[cls(rest[0])][1]} from ${m.players[rest[0]].name}` };
    return { what: 'rain', from: -1, all: rest.concat(e.to).map((i) => shot[cls(i)][0]), say: 'falling pieces: the attacks crashed in mid-air' };
  }

  // One line for the big screen about something that happened
  function tell(m, e) {
    const n = (i) => (i >= 0 ? m.players[i].name : 'the crowd'), a = n(e.from), b = n(e.to), d = plain(e.damage || 0);
    const tr = e.trick ? A.tricks[e.trick].name : '';
    const fx = (e.effects || []).map((x) => ({ chilled: 'is chilled', staggered: 'is staggered and hunted', robbed: 'loses 1 focus', broken: 'has a broken shield', trapped: 'is trapped' }[x] || (x.startsWith('hunted') ? `is hunted (${x.slice(6)})` : ''))).filter(Boolean);
    switch (e.kind) {
      case 'protect': return `${a} protects${e.broken ? ' behind a broken shield' : ''}${e.heal ? ` and gets ${plain(e.heal)} health back` : ''}.`;
      case 'observe': return `${a} observes${e.right ? ' and sees everything' : ', but misses the details'}.`;
      case 'hide': return `${a} disappears into the shadows.`;
      case 'suit': return `${a} climbs into the Iron Suit.`;
      case 'miss': return e.why === 'dark' ? `${a} ${tr ? `uses ${tr}` : 'swings'} into the dark${e.pumped ? ' and is pumped' : ''}.` : e.why === 'hidden' ? `${a} goes after ${b}, but nobody is there.` : `${a} is too late: ${b} is already down.`;
      case 'hit': return e.spoils ? `${a} runs at ${b}${e.right ? ' and spoils the Dragon Arrow' : ', but the arrow still flies'}.` : e.stab ? (e.damage ? `Backstab! ${a} comes out of the shadows and does ${d} to ${b}.` : `${a} jumps out of the shadows, but ${b} blocks it.`) : e.held && !e.damage ? `${b} blocks the Hit of ${a}.` : `${a} hits ${b} for ${d}.`;
      case 'parry': return `${b} runs into the shield of ${a} and takes ${d}.`;
      case 'outsmart': return e.held ? `${b} sees through the ${tr} of ${a}${fx.length ? `, but ${fx.join(' and ')}` : ''}.` : `${a} uses ${tr} on ${b} for ${d}${fx.length ? `. ${b} ${fx.join(' and ')}` : ''}${e.pumped ? `. ${a} is pumped` : ''}.`;
      case 'special': return e.special === 'rampage' ? (e.held ? `${b} saw the Rampage of ${a} coming and steps aside.` : `Rampage! ${a} does ${d} to ${b}.`) : e.special === 'arrow' ? (e.held ? `The Dragon Arrow of ${a} goes nowhere.` : `Dragon Arrow! ${a} does ${d} to ${b}.`) : e.held ? `The Falling Star breaks on the shield of ${b}.` : `The Falling Star of ${a} does ${d} to ${b}.`;
      case 'burst': return e.held ? `${b} blocks the burst of the Iron Suit.` : `The Iron Suit of ${a} bursts and does ${d} to ${b}.`;
      case 'trap': return `${b} steps into the trap of ${a}: ${moveNames[e.move]} costs ${d}.`;
      case 'crowd': return `Crowded! ${b} takes ${d} from ${crowdHow(m, e).say}.`;
      case 'down': return `${b} is knocked out${m.group && e.who.length ? `. ${[...new Set(e.stars)].map((k, i) => { const l = e.who.filter((_, j) => e.stars[j] === k).map(n); return `${k}${i ? '' : k > 1 ? ' stars' : ' star'}${l.length > 1 ? ' each' : ''} for ${some(l)}`; }).join(', ')}` : ''}.`;
      default: return '';
    }
  }

  // What a phone sends is never trusted: only classes, trinkets and gear that the game knows get in
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const wear = (g, slot, or) => (g && has(D.items, g[slot]) && D.items[g[slot]].slot === slot ? g[slot] : or);

  /* on.phone(id, view): something new for one phone. on.screen(state): something new for the big screen.
     on.show(before, log, after): the round is played, show it, then call shown(). */
  function Host(on, opt = {}) {
    const rnd = opt.rnd || Math.random, later = opt.later || ((f, ms) => setTimeout(f, ms)), now = opt.now || (() => Date.now()), seconds = opt.seconds || Q.SECONDS, tries = opt.tries || 60, grace = opt.grace || 400; // grace: an answer in the last moment still has to travel
    let list = [], phase = 'lobby', m = null, turn = 0, log = [], S = {}, lastQ = null, serial = 0, ends = 0, no = 0, old = null; // old: how it was before the round that is being shown
    const by = (id) => list.find((p) => p.id === id), people = () => list.filter((p) => !p.bot), at = (id) => m.players.findIndex((p) => p.id === id);

    function join(d) {
      if (phase !== 'lobby' || list.length >= MOST || !d) return null;
      const id = 'p' + ++serial, cls = has(A.classes, d.cls) ? d.cls : 'barbarian';
      list.push({ id, name: String(d.name || A.classes[cls].name).replace(/[<>&"]/g, '').trim().slice(0, 12) || A.classes[cls].name, cls, look: d.look === 'her' ? 'her' : 'him', gear: { weapon: wear(d.gear, 'weapon', 'club'), armor: wear(d.gear, 'armor', null), boots: wear(d.gear, 'boots', null) }, bot: !!d.bot, trinket: has(Q.trinkets, d.trinket) ? d.trinket : 'compass', on: false, level: Math.min(Q.LEVELS, Math.max(1, Math.round(Number(d.level)) || 2)), row: 0 });
      tellAll(); return id;
    }
    function addBot(cls) {
      const free = B.kinds.filter((k) => !list.some((p) => p.cls === k)), c = cls || (free.length ? free : B.kinds)[Math.floor(rnd() * (free.length || B.kinds.length))], name = botNames.find((n) => !list.some((p) => p.name === n)) || 'Moss';
      return join({ name, cls: c, look: rnd() < 0.5 ? 'her' : 'him', bot: true });
    }
    function leave(id) { if (phase === 'lobby') list = list.filter((p) => p.id !== id); else { const p = by(id); if (!p || p.bot) return; p.bot = p.away = true; if (phase === 'solve') botTurn(p); if (phase === 'last' && lastQ.in.includes(id) && !lastQ.done && !S[id].given) later(() => { if (p.away && phase === 'last' && !lastQ.done && !S[id].given) lastAnswer(p, rnd() < B.RIGHT); }, 3000); if (phase === 'wait') { S[id].ready = true; if (people().every((x) => S[x.id].ready)) { tellAll(); later(go, 1500); return; } } } tellAll(); } // a computer player takes over until they are back
    function start() { if (phase !== 'lobby' || list.length < 2) return false; m = A.newMatch(list); newRound(); return true; }

    function newRound() {
      phase = 'solve'; turn++; S = {}; log = []; no = m.round; const mine = turn;
      ends = now() + seconds * 1000;
      for (const p of list) S[p.id] = { q: Q.make(p.level, rnd), given: false, right: false, quick: false, pick: null, tries: 0, note: '', from: now() };
      tellAll();
      later(() => { if (turn === mine && phase === 'solve') { const mix = B.plan(m, tries, rnd); list.forEach((p) => { S[p.id].mix = mix[at(p.id)]; if (p.bot) botTurn(p); }); } }, 30);
      later(() => { if (turn === mine && phase === 'solve') { for (const p of list) if (!S[p.id].given) settle(p, false, true); } }, seconds * 1000 + grace);
    }
    function botTurn(p) {
      const mine = turn, s = S[p.id]; if (s.pick) return;
      const think = opt.fast ? 0 : 3000 + rnd() * 9000;
      later(() => { if (turn !== mine || phase !== 'solve' || s.pick || !p.bot) return; if (!s.given) { s.given = true; s.right = rnd() < B.RIGHT; s.quick = s.right && rnd() < B.QUICK; } const i = at(p.id), c = B.draw(s.mix || B.plan(m, 20, rnd)[i], s.right, rnd); s.pick = { move: c.move, to: c.to }; tellAll(); next(); }, think);
    }
    function settle(p, right, late) {
      const s = S[p.id]; s.given = true; s.right = right; s.quick = right && now() - s.from <= seconds * 1000 / 3; s.late = !!late;
      Q.move(p, right); tellAll();
    }
    function from(id, d) {
      const p = by(id); if (!p || !d || typeof d !== 'object') return; if (d.do === 'answer' && !(Array.isArray(d.values) && d.values.length < 4) && !(Array.isArray(d.picks) && d.picks.length < 9)) return;
      if (d.do === 'back' && p.away) { p.bot = p.away = false; tellAll(); return; }
      if (p.bot) return;
      if (d.do === 'trinket' && typeof d.on === 'boolean') { p.on = d.on; tellOne(p); return; }
      if (phase === 'lobby') { if (d.do === 'change') { if (has(Q.trinkets, d.trinket)) p.trinket = d.trinket; tellAll(); } return; }
      const s = S[id];
      if (phase === 'solve' && d.do === 'answer' && s && !s.given && d.turn === turn) {
        const given = { trinket: p.on ? p.trinket : '', values: d.values, picks: d.picks }, right = Q.check(s.q, given);
        // Trail Compass on a question with one gap: once, it only says where to look
        if (!right && given.trinket === 'compass' && Array.isArray(d.values) && Q.gaps(s.q) === 1 && !s.tries && now() < ends) { s.tries = 1; s.note = Number(d.values[0]) > s.q.answers[0] ? 'Too high. Try again.' : 'Too low. Try again.'; tellOne(p); return; }
        settle(p, right); return;
      }
      if (phase === 'solve' && d.do === 'pick' && s && s.given && !s.pick && d.turn === turn) {
        const o = A.options(m, at(id)).find((x) => x.move === d.move); if (!o) return;
        const to = o.targets ? (o.targets.includes(d.to) ? d.to : -1) : -1; if (o.targets && o.targets.length && to < 0) return;
        s.pick = { move: d.move, to }; tellAll(); next(); return;
      }
      if (phase === 'wait' && d.do === 'ready') { S[id].ready = true; tellAll(); if (people().every((x) => S[x.id].ready)) go(); return; }
      if (phase === 'last' && d.do === 'answer' && lastQ && lastQ.in.includes(id) && !lastQ.done && d.turn === turn && !S[id].given) lastAnswer(p, Q.check(S[id].q, { trinket: p.on ? p.trinket : '', values: d.values, picks: d.picks }));
    }
    function next() {
      if (phase !== 'solve' || !m.players.every((p) => S[p.id].pick)) return;
      phase = 'show'; const before = old = A.copy(m), picks = m.players.map((p) => { const s = S[p.id]; return { move: s.pick.move, to: s.pick.to, right: s.right, quick: s.quick }; });
      log = []; A.resolve(m, picks, log); const lines = log.map((e) => tell(before, e)).filter(Boolean);
      S.lines = lines; tellAll(); on.show(before, log, m, lines, picks);
    }
    function shown() { if (phase !== 'show') return; phase = 'wait'; for (const p of list) S[p.id].ready = p.bot; tellAll(); if (!people().length) later(go, 2500); }
    function go() { if (phase !== 'wait') return; if (!m.over) newRound(); else if (m.tie && !m.winners) lastRound(); else end(); }

    // Still equal: one more question each, and the first right answer wins
    function lastRound() {
      phase = 'last'; turn++; const mine = turn; lastQ = { in: m.tie.map((i) => m.players[i].id), done: false }; S = {}; ends = now() + seconds * 1000;
      for (const p of list) S[p.id] = { q: Q.make(p.level, rnd), given: !lastQ.in.includes(p.id), right: false, note: '', from: now() };
      tellAll();
      for (const id of lastQ.in) { const p = by(id); if (p.bot) later(() => { if (turn === mine && !lastQ.done && !S[id].given) lastAnswer(p, rnd() < B.RIGHT); }, opt.fast ? 0 : 7000 + rnd() * 15000); }
      later(() => { if (turn === mine && phase === 'last' && !lastQ.done) lastRound(); }, seconds * 1000 + grace);
    }
    function lastAnswer(p, right) {
      S[p.id].given = true; S[p.id].right = right;
      if (right) { lastQ.done = true; m.winners = [at(p.id)]; m.by = 'last'; end(); return; }
      tellAll(); if (lastQ.in.every((id) => S[id].given)) { const mine = turn; later(() => { if (turn === mine && phase === 'last') lastRound(); }, opt.fast ? 0 : 2500); }
    }
    function end() { phase = 'end'; tellAll(); }
    function again() { phase = 'lobby'; m = null; turn++; S = {}; tellAll(); }

    const card = (p) => { const i = m ? at(p.id) : -1, t = phase === 'show' ? old : m, q = m ? t.players[i] : p, s = S[p.id] || {}; return { id: p.id, i, name: p.name, cls: p.cls, look: p.look, gear: p.gear, bot: p.bot, away: !!p.away, trinket: p.trinket, hp: m ? q.hp : A.HP, focus: m ? q.focus : 0, bar: A.classes[p.cls].bar, stars: m ? q.stars : 0, falls: m && m.group ? q.falls : 0, signs: m ? signs(t, q) : [], timing: p.cls === 'barbarian' && m ? A.timing(q) : '', state: phase === 'solve' ? (s.pick ? 'ready' : s.given ? 'choosing' : 'solving') : phase === 'wait' ? (s.ready ? 'ready' : 'reading') : phase === 'last' && lastQ ? (!lastQ.in.includes(p.id) ? '' : s.given ? 'answered' : 'solving') : '' }; };
    const screen = () => ({ phase, turn, round: no, rounds: m ? m.rounds : A.ROUNDS, group: m ? m.group : list.length > 2, over: !!(m && m.over), tie: !!(m && m.over && m.tie && !m.winners), players: list.map(card), lines: S.lines || [], ends, left: Math.max(0, ends - now()), winners: phase === 'end' ? m.winners.map((i) => m.players[i].id) : null, why: phase === 'end' ? why(m) : '' });
    function view(p) {
      const v = Object.assign(screen(), { you: p.id, away: !!p.away }), s = S[p.id], q = s && s.q;
      delete v.lines;
      if ((phase === 'solve' || (phase === 'last' && lastQ.in.includes(p.id))) && q) {
        v.trinketOn = p.on;
        if (!s.given) v.q = { level: q.level, name: q.name, kind: q.kind, parts: q.parts, plain: q.plain, gaps: q.answers.length, small: { kind: q.small.kind, parts: q.small.parts, plain: q.small.plain }, lens: p.on && p.trinket === 'lens' ? q.lens : null, stone: p.on && p.trinket === 'stone' ? q.stone.map((e) => ({ text: e.text, choices: e.choices })) : null, fill: p.on && p.trinket === 'compass' && q.answers.length > 1 ? q.answers[0] : null, first: q.answers.length && q.kind === 'share' ? q.answers[0] : 0, note: s.note };
        else v.result = { right: s.right, quick: s.quick, late: !!s.late, parts: (p.on && p.trinket === 'purse' ? q.small : q).parts, answers: (p.on && p.trinket === 'purse' ? q.small : q).answers, why: (p.on && p.trinket === 'purse' ? q.small : q).why };
        if (phase === 'solve' && s.given) { const i = at(p.id), me = m.players[i]; v.options = s.pick ? null : A.options(m, i); v.picked = s.pick; v.trick = A.trick(me); }
      }
      return v;
    }
    const tellOne = (p) => { if (!p.bot || p.away) on.phone(p.id, view(p)); };
    function tellAll() { on.screen(screen()); for (const p of list) tellOne(p); }
    return { join, addBot, leave, start, from, shown, again, screen, view: (id) => { const p = by(id); return p ? view(p) : null; }, get phase() { return phase; }, get match() { return m; }, tellAll };
  }
  return { Host, why, times, signs, tell, crowdHow, moveNames, plain, MOST };
});
