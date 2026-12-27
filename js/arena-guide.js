/* AlgeRPG Arena: How to play. Short pages with cards, for the big screen and for every phone.
   The numbers come from the rules (js/arena.js), and tests/arena-test.js checks that what is said here is true. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./arena.js'), require('./arena-questions.js'), null);
  else root.TU_ArenaGuide = make(root.TU_Arena, root.TU_ArenaQuestions, root);
})(typeof self !== 'undefined' ? self : this, function (A, Q, root) {
  'use strict';
  const R = A.R, hero = (cls, look) => ({ cls, look, gear: { weapon: 'club' } });
  // A card: pic (one or two small pictures) or hero, a head, one short text, and for heroes the parts of the focus bar
  const pages = () => [
    { title: 'How a round goes', cards: [
      { pic: ['phone'], head: '1. Solve', text: 'Everyone gets a question on their phone, at their own level. You have ' + Q.SECONDS + ' seconds.' },
      { pic: ['secret'], head: '2. Choose', text: 'Pick a move in secret. Nobody sees it until all moves are in.' },
      { pic: ['tv'], head: '3. Watch', text: 'All moves happen on the big screen. The next round starts when everyone is ready.' },
    ], foot: 'Every hero has ' + A.HP + ' health.' },
    { title: 'Right answers make you strong', cards: [
      { pic: ['tick'], head: 'Right', text: 'Your attack does all its damage. Protect and Observe stop everything they beat.' },
      { pic: ['cross'], head: 'Wrong or too late', text: 'You still get a move, but your attack does half. Protect and Observe only stop half.' },
      { pic: ['star'], head: 'Your Special', text: 'It always works fully, even after a wrong answer.' },
    ], foot: 'After every question you see how it is solved. Take your time to read it.' },
    { title: 'What beats what', cards: [
      { pic: ['shield', 'sword'], head: 'Protect beats Hit', text: 'The shield stops it, and the attacker loses ' + R.lostFocus + ' focus.' },
      { pic: ['sword', 'eye'], head: 'Hit beats Observe', text: 'Who only watches is easy to hit. Blades, clubs and arrows do a quarter more.' },
      { pic: ['eye', 'idea'], head: 'Observe beats Outsmart', text: 'You see the trick coming, and nothing happens.' },
      { pic: ['idea', 'shield'], head: 'Outsmart beats Protect', text: 'The trick goes around the shield. Most tricks also break it for a round.' },
    ], foot: 'Protect hits back at Barbarians and Thieves: ' + R.parry + ' damage, or ' + R.parryQuick + ' if your answer was quick. Arrows and magic come from too far away.' },
    { title: 'Fill your focus, use your Special', cards: [
      { hero: hero('barbarian', 'him'), bar: A.classes.barbarian.bar, head: 'Rampage', text: 'A wild attack on one player. Observe stops it.' },
      { hero: hero('magician', 'her'), bar: A.classes.magician.bar, head: 'Falling Star', text: 'Hits everyone at once. Protect stops it.' },
      { hero: hero('ranger', 'him'), bar: A.classes.ranger.bar, head: 'Dragon Arrow', text: R.arrow + ' damage. Only a Hit from its target stops it.' },
      { hero: hero('thief', 'her'), bar: A.classes.thief.bar, head: 'Hide in Shadows', text: 'Hard to find for ' + R.hide + ' rounds. A Hit from there does ' + R.backstab + '.' },
      { hero: hero('tinkerer', 'him'), bar: A.classes.tinkerer.bar, head: 'Iron Suit', text: 'Takes half the damage, then it bursts.' },
    ], foot: 'A right answer fills 1 part of your bar, and blocking an attack with Protect fills 2. Observe fills nothing. If your attack is stopped, you lose ' + R.lostFocus + '.' },
    { title: 'Question too hard? Use your trinket', cards: ['stone', 'lens', 'compass', 'purse', 'scale'].map((k) => ({ pic: [k], head: Q.trinkets[k].name, text: Q.trinkets[k].line + '.' })), foot: 'You choose one trinket for the match. Tap it on your phone to switch it on or off, as often as you like.' },
    { title: 'How to win', cards: [
      { pic: ['sword', 'sword'], head: 'Two players', text: 'A duel. The last one standing wins.' },
      { pic: ['star'], head: 'Three or more', text: 'Knock someone out: ' + R.starsMost + ' stars for the most damage, ' + R.starsHelp + ' for everyone who helped. One more if they were alone in the lead.' },
      { pic: ['heart'], head: 'Knocked out?', text: 'You are back next round, with full health.' },
      { pic: ['crash'], head: 'No crowds', text: 'If ' + R.crowd + ' or more attack the same player, they also hurt each other.' },
      { pic: ['cup'], head: 'The winner', text: 'Most stars after ' + A.ROUNDS + ' rounds. If it is equal: whoever was knocked out least.' },
    ], foot: '' },
  ];
  function html(p) {
    const pic = root.TU_ArenaPics.pic, Art = root.TU_Art;
    const art = (c) => (c.hero ? Art.hero(c.hero) : c.pic.map((n, i) => (i && c.head.includes('beats') ? '<i>beats</i>' : '') + `<img src="${pic(n)}" alt="">`).join(''));
    return `<h1>${p.title}</h1><div class="cards n${p.cards.length}">${p.cards.map((c) => `<div class="card"><div class="art">${art(c)}</div><div class="say"><h2>${c.head}</h2>${c.bar ? `<div class="pips">${'<i class="full"></i>'.repeat(c.bar)}</div>` : ''}<p>${c.text}</p></div></div>`).join('')}</div><p class="foot">${p.foot}</p>`;
  }
  return { pages, html };
});
