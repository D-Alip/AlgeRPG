/* AlgeRPG: everything you can tune without touching the game code.
   Attacks, classes, items, enemies and the road through Factor Forest. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TU_Data = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* The opening attacks: each one is a way to factor. power: how hard it lands (1 = your attack).
     plain: what it is for in a few words. ask and turn: the question that leads to it, and when to ask it. */
  const spells = {
    uproot: {
      name: 'Uproot', math: 'common factor', power: 1, section: 0,
      plain: 'every part shares something', turn: 1, ask: 'Is the same number, or an x, in every part?',
      use: 'Every term shares a number, an x, or both.',
      lesson: ['6<i>x</i><sup>2</sup> + 9<i>x</i>', '3 divides 6 and 9, and both terms have an <i>x</i>, so 3<i>x</i> comes out in front.', '3<i>x</i>(2<i>x</i> + 3)'],
    },
    cleave: {
      name: 'Cleave', math: 'x² + bx + c', power: 1.2, section: 1,
      plain: 'x², some x and a number', turn: 3, ask: 'Does it start with a plain x²?',
      use: 'Three terms, with a plain x² in front.',
      lesson: ['<i>x</i><sup>2</sup> + 7<i>x</i> + 12', 'Find two numbers that multiply to 12 and add to 7: that is 3 and 4.', '(<i>x</i> + 3)(<i>x</i> + 4)'],
    },
    mirror: {
      name: 'Mirror Break', math: 'difference of squares', power: 1.1, section: 2,
      plain: 'one square minus another', turn: 2, ask: 'Is it one square minus another, with nothing in between?',
      use: 'Two squares with a minus between them, no middle term.',
      lesson: ['<i>x</i><sup>2</sup> − 49', '<i>x</i><sup>2</sup> is <i>x</i> squared and 49 is 7 squared. One bracket gets a minus, the other a plus.', '(<i>x</i> − 7)(<i>x</i> + 7)'],
    },
    great: {
      name: 'Great Cleave', math: 'ax² + bx + c', power: 1.7, section: 3,
      plain: 'a number in front of x²', turn: 4, ask: 'Does it start with a number and x²?',
      use: 'Three terms, with a number in front of x².',
      lesson: ['2<i>x</i><sup>2</sup> + 7<i>x</i> + 3', 'Multiply the ends: 2 · 3 = 6. Two numbers that multiply to 6 and add to 7: 6 and 1. Split the middle into 6<i>x</i> + <i>x</i>, then factor 2<i>x</i>(<i>x</i> + 3) + 1(<i>x</i> + 3).', '(2<i>x</i> + 1)(<i>x</i> + 3)'],
    },
  };

  /* The five stats. Every class starts with 15 points, and every level brings one more to give away. */
  const stats = {
    might: { name: 'Might', line: '2 more attack with melee weapons, and a 3% better chance that a problem comes with smaller numbers', short: 'melee attack, smaller numbers' },
    fort: { name: 'Fortitude', line: '6 more health', short: 'health' },
    nimble: { name: 'Nimbleness', line: '2 more attack with ranged weapons, 0.08 s more for a perfect dodge, and easier dodge questions at 3, 6, 9 and 12', short: 'ranged attack, better dodging' },
    wits: { name: 'Wits', line: '2 more attack with magic, 1% more time to solve, and a Swift zone that is 2% longer', short: 'magic attack, time, Swift' },
    luck: { name: 'Luck', line: '2% better chance of a lucky hit, 1% with magic, and 4% more gold. A lucky hit does 50% more', short: 'lucky hits, gold' },
  };

  /* The classes. points: where the 15 points are. magic: its own attack is magic, so it only counts with a focus or empty hands.
     power: what pays for the skills, and when it earns 1 more (when: hit, swift, clean, dodge or trouble).
     trait: what only this class has. first: what it starts with. help: for when a problem is too hard. */
  const classes = {
    barbarian: {
      name: 'Barbarian', points: { might: 5, fort: 5, nimble: 1, wits: 1, luck: 3 }, first: 'Ashwood Club', colors: ['#e8782c', '#fcc44c', '#b84c28'],
      line: 'Hits hard up close, has the most health of all, and is luckier than it should be.',
      power: { name: 'Fury', when: 'hit', more: 'when you get a dodge wrong' },
      trait: { tough: 2, name: 'Thick skin', line: 'With a melee weapon, every blow does 2 less to you, even one that always hits' },
      help: { id: 'rage', name: 'Rage', cost: 3, line: 'Too hard? Breaks the problem into a quick run of easy questions', how: 'If a problem is too hard, rage. It breaks into a quick run of easy questions, and every right answer knocks a piece off.' },
      origin: 'You are a Barbarian, {child} of the hills. You have never owned a book, but you know that anything breaks if you hit it in the right place. An x is only a number that went missing. Find it, and a piece of the road comes back.',
    },
    magician: {
      name: 'Magician', points: { might: 1, fort: 2, nimble: 3, wits: 6, luck: 3 }, magic: true, first: 'Hazel Wand', colors: ['#5a78c8', '#b5cfe6', '#354a80'],
      line: 'The strongest magic of all, but breaks easily.',
      power: { name: 'Mana', when: 'swift', more: 'when you solve it fast enough to be Swift', free: 'when you solve a problem without a mistake' },
      trait: { firstCheaper: 1, name: 'Well prepared', line: 'The first skill of every fight costs 1 less' },
      help: { id: 'sight', name: 'Second Sight', cost: 3, line: 'Too hard? Shows four answers, and one of them is true, until the problem is solved', how: 'If a problem is too hard, look with your Second Sight. You see four answers, and one of them is true. Multiply to find out which.' },
      origin: 'You are a Magician, {child} of a candlemaker. Your teachers said that whoever knows the name of a thing has power over it. An x is only a number that lost its name. Say it out loud, and a piece of the road comes back.',
    },
    ranger: {
      name: 'Ranger', points: { might: 1, fort: 2, nimble: 5, wits: 4, luck: 3 }, first: 'Old Shortbow', colors: ['#5b8a48', '#bcd977', '#3a5a3c'],
      line: 'The hardest shots, from far away. Weak up close.',
      power: { name: 'Focus', when: 'clean', more: 'when you solve a problem without a mistake' },
      trait: { ranged: 3, name: 'Sharp eye', line: '+3 attack with every ranged weapon' },
      help: { id: 'track', name: 'Follow the Trail', cost: 3, line: 'Too hard? Finds half of every answer and stops the clock, until the problem is solved', how: 'If a problem is too hard, follow its trail. Half of the answer is found for you, and the clock stands still while you look for the rest.' },
      origin: 'You are a Ranger, {child} of the last road warden. You can read a week-old footprint in the rain. An x is only a number that walked off, and everything that walks leaves a trail. Follow it, and a piece of the road comes back.',
    },
    thief: {
      name: 'Thief', points: { might: 2, fort: 3, nimble: 5, wits: 2, luck: 3 }, first: 'Cracked Dagger', colors: ['#8a4f8c', '#d49cbc', '#502c58'],
      line: 'Fights up close or from afar, and soon dodges better than anyone.',
      power: { name: 'Cunning', when: 'dodge', more: 'for a perfect dodge, or half of one for a right answer' },
      trait: { gold: 0.25, finesse: true, name: 'Light fingers', line: '25% more gold in everything, and daggers, knives and other light weapons use your Nimbleness' },
      help: { id: 'swap', name: 'Sleight of Hand', cost: 3, line: 'Too hard? Swaps the problem for one of the same kind with small numbers', how: 'If a problem is too hard, use some Sleight of Hand. You pocket the big numbers and leave small ones. The problem stays the same kind.' },
      origin: 'You are a Thief, {child} of nobody in particular. You know every trick there is for making things disappear. Whoever took these numbers is good, but you are better. An x is only stolen goods. Steal it back, and a piece of the road comes back too.',
    },
    tinkerer: {
      name: 'Tinkerer', points: { might: 1, fort: 4, nimble: 3, wits: 5, luck: 2 }, magic: true, first: 'Hazel Wand', colors: ['#b47a50', '#ffe898', '#6b4038'],
      line: 'Tough for someone who fights with magic, and always knows a good price.',
      power: { name: 'Scrap', when: 'trouble', more: 'when something goes wrong: a mistake, or a wrong dodge' },
      trait: { thrift: 0.2, shelf: 1, name: 'Old customer', line: 'Shops are 20% cheaper for you, and show 1 more item' },
      help: { id: 'bench', name: 'Test Bench', cost: 3, line: 'Too hard? Shows what your answer comes to while you type, until the problem is solved', how: 'If a problem is too hard, put it on your Test Bench. It shows what your answer comes to while you type, so you can try things out without making a mistake.' },
      origin: 'You are a Tinkerer, {child} of a clockmaker. You have never met a thing you could not take apart and put back together. An x is only a missing part. Work out which one fits, and a piece of the road comes back.',
    },
  };

  /* Rage: time: seconds per easy question, step: extra damage for each one answered in time without a mistake, up to max.
     bench: seconds the Test Bench adds. */
  const rage = { time: 10, step: 0.1, max: 0.5, bench: 30 };

  /* The skills. cost: power it takes. level: when you learn it. mult: how many times as hard it hits as your main weapon alone.
     On the hit: fire: sets on fire and stops the Hydra's heads, burn: turns the fire goes on, area: hits mirror images too,
       heads: Hydra heads it cuts on top, pierce: goes through shells, spikes and mirror images, crack: shells and spikes are gone for good,
       row: more for each problem in a row without a mistake, up to most. clean: more without a mistake. low: more below half its health.
       heal: part of the damage that heals you. noheal: turns the enemy can't heal. steal: the gold it carries.
       still: no clock on this problem. swift: counts as Swift.
     On the enemy's next attack: skip: it doesn't come, half: half of its blows don't come, miss: so many blows miss, soften: part of its damage,
       slow: seconds more for each blow. dome: blows that do nothing, whenever they come.
     pal: { turns, part: of a normal hit, most }: fights beside you. wait: goes off after your next problem, that many times as hard. */
  const attacks = {
    skull:  { cls: 'barbarian', name: 'Skull Splitter', cost: 2, level: 1, mult: 1.8, line: 'Hits 1.8 times as hard' },
    cry:    { cls: 'barbarian', name: 'War Cry', cost: 3, level: 2, mult: 1, half: true, line: 'A normal hit, and half of its next blows don\'t come' },
    thirst: { cls: 'barbarian', name: 'Blood Thirst', cost: 3, level: 3, mult: 1.3, heal: 0.25, noheal: 2, line: 'Hits 1.3 times as hard. A quarter of it heals you, and it can\'t heal for 2 turns' },
    whirl:  { cls: 'barbarian', name: 'Whirlwind', cost: 4, level: 4, mult: 2, area: true, heads: 2, line: 'Hits twice as hard, mirror images too. Cuts 2 more Hydra heads' },
    world:  { cls: 'barbarian', name: 'Worldbreaker', cost: 6, level: 5, mult: 3, skip: true, line: 'Hits 3 times as hard, and its next attack doesn\'t come' },

    fireball: { cls: 'magician', name: 'Fireball', cost: 2, level: 1, mult: 1.3, fire: true, burn: 2, line: 'Hits 1.3 times as hard, and it burns for 2 turns' },
    frost:    { cls: 'magician', name: 'Frost Chains', cost: 3, level: 2, mult: 1, soften: 0.5, slow: 1, line: 'A normal hit. Its next attack does half damage, and you get 1 second more for each blow', free: { line: 'A normal hit, and its next attack does half damage' } },
    stop:     { cls: 'magician', name: 'Stopped Time', cost: 3, level: 3, mult: 1.3, still: true, swift: true, line: 'Hits 1.3 times as hard. No clock on this problem, and it counts as Swift', free: { mult: 1.9, line: 'Hits 1.9 times as hard' } },
    chain:    { cls: 'magician', name: 'Chain Lightning', cost: 4, level: 4, mult: 2, area: true, heads: 2, line: 'Hits twice as hard, mirror images too. Cuts 2 more Hydra heads' },
    star:     { cls: 'magician', name: 'Falling Star', cost: 6, level: 5, mult: 3.2, pierce: true, area: true, line: 'Hits 3.2 times as hard, through shells, spikes and mirror images' },

    heart:  { cls: 'ranger', name: 'Heartseeker', cost: 2, level: 1, mult: 1.6, row: 0.1, most: 0.5, line: 'Hits 1.6 times as hard, and a bit more for each problem in a row without a mistake' },
    snare:  { cls: 'ranger', name: 'Thorn Snare', cost: 3, level: 2, mult: 1, miss: 2, line: 'A normal hit, and the first 2 blows of its next attack miss' },
    wolf:   { cls: 'ranger', name: 'Call of the Wolf', cost: 3, level: 3, mult: 1, pal: { turns: 3, part: 1 / 3, most: 1, word: 'Wolf' }, line: 'A normal hit, and a wolf bites for 3 turns, each time a third of a normal hit' },
    storm:  { cls: 'ranger', name: 'Arrow Storm', cost: 4, level: 4, mult: 2, area: true, heads: 2, line: 'Hits twice as hard, mirror images too. Cuts 2 more Hydra heads' },
    dragon: { cls: 'ranger', name: 'Dragon Arrow', cost: 6, level: 5, mult: 2.3, fire: true, burn: 3, line: 'Hits 2.3 times as hard, and it burns for 3 turns' },

    stab:    { cls: 'thief', name: 'Backstab', cost: 2, level: 1, mult: 1.6, clean: 0.6, line: 'Hits 1.6 times as hard, or 2.2 times without a mistake' },
    smoke:   { cls: 'thief', name: 'Smoke Bomb', cost: 3, level: 2, mult: 1, miss: 3, line: 'A normal hit, and the first 3 blows of its next attack miss' },
    pocket:  { cls: 'thief', name: 'Pickpocket', cost: 3, level: 3, mult: 1.3, steal: true, line: 'Hits 1.3 times as hard, and takes the gold it carries' },
    cuts:    { cls: 'thief', name: 'Thousand Cuts', cost: 4, level: 4, mult: 2, area: true, heads: 2, line: 'Hits twice as hard, mirror images too. Cuts 2 more Hydra heads' },
    shadow:  { cls: 'thief', name: 'Shadow Strike', cost: 6, level: 5, mult: 2.6, low: 0.9, line: 'Hits 2.6 times as hard, or 3.5 times when it is below half its health' },

    keg:    { cls: 'tinkerer', name: 'Powder Keg', cost: 2, level: 1, mult: 1.7, fire: true, line: 'Hits 1.7 times as hard, with fire. One blast, it doesn\'t burn on' },
    dome:   { cls: 'tinkerer', name: 'Tin Dome', cost: 3, level: 2, mult: 1, dome: 2, line: 'A normal hit, and the next 2 blows that would hit you do nothing' },
    turret: { cls: 'tinkerer', name: 'Clockwork Turret', cost: 3, level: 3, mult: 1, pal: { turns: Infinity, part: 0.25, most: 2, word: 'Turret' }, line: 'A normal hit, and a turret that shoots every turn, a quarter of a normal hit. You can build 2' },
    hammer: { cls: 'tinkerer', name: 'Steam Hammer', cost: 4, level: 4, mult: 2.2, crack: true, line: 'Hits 2.2 times as hard, and cracks shells and spikes for the rest of the fight' },
    doom:   { cls: 'tinkerer', name: 'Doomsday Clock', cost: 6, level: 5, wait: 4, line: 'No hit now. After your next problem it goes off, 4 times as hard' },
  };

  /* Pace. time and dodge: how many times the normal time you get. free: no timer at all.
     Things marked timed: true only help against the clock, so a run without one leaves them out. */
  const paces = {
    standard: { name: 'Standard', time: 1, dodge: 1, line: '2 to 5 minutes for a whole problem, 2 to 3 seconds per dodge' },
    relaxed: { name: 'Relaxed', time: 2, dodge: 1.5, line: 'twice the time on problems, half as much again to dodge' },
    leisure: { name: 'Leisure Run', time: 1, dodge: 1, free: true, line: 'no timer at all. Every right answer dodges perfectly, but there is no Swift bonus' },
  };

  /* The gear of the first version. The game itself wears what is in items.js. This is how heroes look in the arena, which only knows
     these, and what journeys from before then had (now, by class: what it has become). */
  const items = {
    club:      { slot: 'weapon', name: 'Old Club', tier: 9, price: 0, add: {}, line: 'It is a stick, but thicker.',
      as: { magician: 'Old Staff', ranger: 'Old Bow', thief: 'Old Knife', tinkerer: 'Old Wrench' }, lines: { magician: 'A walking stick with ambitions.', ranger: 'It has been shot at many things and has hit some.', thief: 'Mostly used for cheese, until now.', tinkerer: 'Fits nothing. Hits everything.' } },
    sword:     { slot: 'weapon', name: 'Iron Sword', tier: 0, price: 45, add: { attack: 4 }, line: '+4 attack', as: { magician: 'Iron Staff', ranger: 'Hunting Bow', thief: 'Iron Dagger', tinkerer: 'Iron Hammer' } },
    rapier:    { slot: 'weapon', name: 'Thorn Blade', tier: 1, price: 75, add: { attack: 3, swift: 0.5 }, line: '+3 attack, and Swift hits multiply by 0.5 more', timed: true, as: { magician: 'Thorn Staff', ranger: 'Thorn Bow', thief: 'Thorn Dagger', tinkerer: 'Spring Hammer' } },
    axe:       { slot: 'weapon', name: 'Oakheart Axe', tier: 1, price: 85, add: { attack: 9, time: -0.15 }, line: '+9 attack, but 15% less time', as: { magician: 'Oakheart Staff', ranger: 'Oakheart Longbow', thief: 'Oakheart Cleaver', tinkerer: 'Oakheart Mallet' } },
    sickle:    { slot: 'weapon', name: 'Root Sickle', tier: 2, price: 100, add: { attack: 5, root: 0.6 }, line: '+5 attack, root strikes hit 60% harder', as: { magician: 'Root Staff', ranger: 'Root Bow', thief: 'Root Fang', tinkerer: 'Root Pick' } },
    moonsteel: { slot: 'weapon', name: 'Moonsteel Blade', tier: 3, price: 140, add: { attack: 10 }, line: '+10 attack', as: { magician: 'Moonsteel Staff', ranger: 'Moonsteel Bow', thief: 'Moonsteel Dagger', tinkerer: 'Moonsteel Hammer' } },

    bark:      { slot: 'armor', name: 'Bark Vest', tier: 0, price: 40, add: { armor: 2 }, line: 'Every blow does 2 less' },
    ringmail:  { slot: 'armor', name: 'Ringmail', tier: 1, price: 85, add: { armor: 4 }, line: 'Every blow does 4 less' },
    briar:     { slot: 'armor', name: 'Briar Mail', tier: 2, price: 110, add: { armor: 3, reflect: 14 }, line: 'Every blow does 3 less, a perfect dodge deals 14 damage' },

    soft:      { slot: 'boots', name: 'Soft Boots', tier: 0, price: 35, add: { dodge: 0.4 }, line: '+0.4 s to dodge each blow', timed: true },
    fox:       { slot: 'boots', name: 'Fox Boots', tier: 1, price: 80, add: { dodge: 0.3, forgive: 1 }, line: '+0.3 s to dodge, the first blow that lands each fight does nothing' },
    wind:      { slot: 'boots', name: 'Wind Boots', tier: 2, price: 100, add: { dodge: 0.9 }, line: '+0.9 s to dodge each blow', timed: true },

    sandcharm: { slot: 'charm', name: 'Sand Charm', tier: 0, price: 40, add: { time: 0.2 }, line: '+20% time on problems', timed: true },
    acorn:     { slot: 'charm', name: 'Lucky Acorn', tier: 0, price: 40, add: { gold: 0.5 }, line: '+50% gold' },
    candle:    { slot: 'charm', name: 'Long Candle', tier: 1, price: 90, add: { window: 1 / 6 }, line: 'Swift counts for the first half of the time, not just the first third', timed: true },
    ember:     { slot: 'charm', name: 'Ember Ring', tier: 1, price: 85, add: { streak: 1 }, line: 'Your streak adds twice as much damage' },
    hourglass: { slot: 'charm', name: 'Great Hourglass', tier: 2, price: 120, add: { time: 0.45 }, line: '+45% time on problems', timed: true },
  };

  const potions = {
    draught: { name: 'Healing Draught', price: 15, line: 'Gives 30 health back' },
    sand:    { name: 'Pinch of Sand', price: 12, line: '+30 s on this problem, and a longer Swift zone', timed: true, solving: true },
    fire:    { name: 'Fire Root', price: 18, line: 'Your next hit does 100% more, and counts as fire' },
    stone:   { name: 'Stone Skin', price: 18, line: 'The next attack does no damage' },
    feather: { name: 'Owl Feather', price: 10, line: 'Shows a hint', solving: true },
  };

  /* What an enemy can have on top. from: the first place where it turns up. not: never together with these.
     line: what it does, clue: what the Monsterpedia says until the hero has found out what helps.
     clock: only about time, so a run without a timer leaves it out. */
  const effects = {
    spiky: { name: 'Spiky', clue: 'There must be a way to hit it without touching the spikes.', from: 0, line: 'Every melee hit you land costs you 3 health', helps: 'a shield, or fighting from afar' },
    greedy: { name: 'Greedy', clue: 'It can only take what it can reach.', from: 0, line: 'A wrong dodge costs you 3 gold, a right one 1. You get it back when you win', helps: 'dodging' },
    sleepy: { name: 'Sleepy', clue: 'It hits hard, but not often. What if that one attack never came?', from: 0, line: 'Attacks only every second turn, but twice as hard', helps: 'a skill that stops blows, just before it wakes up', not: ['fleeing'] },
    lucky: { name: 'Lucky', clue: 'Something in its fur glitters.', from: 0, line: 'A quarter more health, and twice the gold', helps: 'nothing, enjoy it' },
    quick: { name: 'Quick', clue: 'More blows, more questions. Something on your feet might help.', from: 0, line: 'One more blow in every attack', helps: 'foot wear', not: ['heavy'] },
    fleeing: { name: 'Fleeing', clue: 'It keeps looking over its shoulder.', from: 0, line: 'Runs off with its gold after 4 turns', helps: 'hitting hard', not: ['sleepy', 'undying'] },
    poisonous: { name: 'Poisonous', clue: 'The poison gets in through the nose.', from: 1, line: 'A wrong dodge poisons you: 4 health a turn, for 3 turns. After a right one it is 2 a turn', helps: 'the Herb Mask' },
    shelled: { name: 'Shelled', clue: 'Steel slides off. Not everything is made of steel.', from: 1, line: 'Its hard shell swallows part of every hit. Magic goes through', helps: 'one big hit instead of two small ones' },
    healing: { name: 'Healing', clue: 'There must be a way to stop it healing.', from: 1, line: 'Heals a little every turn', helps: 'fire' },
    raging: { name: 'Raging', clue: 'Better not leave it half beaten.', from: 1, line: 'Below half its health, its blows do half as much again', helps: 'a big skill to finish it' },
    heavy: { name: 'Heavy', clue: 'One blow is only one question.', from: 1, line: 'All its blows come as one, and that one is very hard', helps: 'dodging, or a skill that stops a blow', not: ['quick'] },
    draining: { name: 'Draining', clue: 'It can only drink from what it touches.', from: 1, line: 'A wrong dodge costs you 1 {power}, a right one half of that', helps: 'dodging' },
    dusty: { name: 'Dusty', clue: 'Dust gets in your eyes. Good shoes don\'t need eyes.', from: 2, line: 'Half a second less to dodge each blow', helps: 'foot wear', clock: true },
    mirrored: { name: 'Mirrored', clue: 'Is there something that hits both of them at once?', from: 2, line: 'A mirror image takes your hit, and is back two turns later', helps: 'two weapons, or a skill that hits mirror images too' },
    frosty: { name: 'Frosty', clue: 'Your ears freeze first.', from: 2, line: 'Breathes frost that always hits, in turn 1, 4, 7 and so on', helps: 'the Frost Hood', not: ['burning'] },
    chilling: { name: 'Chilling', clue: 'Cold makes thinking slow. Something might give the time back.', from: 2, line: 'A quarter of your time to solve is gone from the start', helps: 'charms with more time', clock: true },
    watchful: { name: 'Watchful', clue: 'It sees every quick move coming.', from: 2, line: 'Swift doesn\'t count', helps: 'taking your time', clock: true },
    stubborn: { name: 'Stubborn', clue: 'It seems to get tired of standing firm.', from: 2, line: 'In the first 2 turns, skills hit no harder than a normal attack', helps: 'saving your {power}' },
    burning: { name: 'Burning', clue: 'Your face burns first.', from: 3, line: 'Breathes fire that always hits, in turn 1, 4, 7 and so on', helps: 'the Circlet of Fire, or a Soot Mask', not: ['frosty'] },
    webbed: { name: 'Webbed', clue: 'It only seems to want one of your hands.', from: 3, line: 'Ties up your off-hand for the first 2 turns', helps: 'a weapon for both hands' },
    cursed: { name: 'Cursed', clue: 'Whoever makes no mistakes has nothing to fear.', from: 3, line: 'A mistake costs you a whole blow, not half', helps: 'being careful' },
    bursting: { name: 'Bursting', clue: 'It glows from the inside. That can\'t end well.', from: 3, line: 'When it falls, a last blast of fire always hits', helps: 'enough health, or the Circlet of Fire' },
    undying: { name: 'Undying', clue: 'Was that really all?', from: 3, line: 'Gets up once more, with a third of its health', helps: 'saving a skill', not: ['fleeing'] },
    calling: { name: 'Calling', clue: 'It is stalling for something.', from: 3, line: 'From turn 3 a friend helps it: one more blow', helps: 'hitting hard' },
  };

  /* What you fight. blows: dodge questions in every attack. damage: health each of them costs. fx: effects it always has.
     flies: melee weapons do 5 less. sure: { el, name, damage, every, from }: an attack that always hits, instead of its blows.
     heals: health back every turn. slip: what a mistake costs (without it: half a blow).
     twist: what a wrong math move does on top. xp, gold and carry (for Pickpocket) of the ordinary ones are in places. */
  const enemies = {
    boar: {
      clue: 'It has only one trick, and it does it twice.', helps: 'dodging twice in a row, or a skill that stops blows',
      name: 'Bramble Boar', place: 0, hp: 350, blows: 2, damage: 12, xp: 45, gold: 35, carry: 20, guardian: true,
      types: { gcf2: 1 }, trait: 'Charges twice in every attack.', intro: 'It has grown thorns where its bristles were, and it is standing on your road.',
    },
    troll: {
      clue: 'There must be a way to stop it healing, and to breathe in that cloud.', helps: 'fire or a blade that keeps its wounds open, and the Herb Mask against the cloud',
      name: 'Moss Troll', place: 1, hp: 700, blows: 2, damage: 22, xp: 70, gold: 50, carry: 30, guardian: true, heals: 15, twist: 'heal',
      sure: { el: 'poison', name: 'Poison cloud', damage: 20, every: 2, from: 2 },
      types: { tri: 4, gtri: 2, gcf2: 1 }, trait: 'Heals 15 health every turn. Every second turn it breathes out a poison cloud that always hits.', wrong: 'a wrong math move heals it once more', intro: 'What looked like a hill stands up and turns around.',
    },
    stag: {
      clue: 'Four blows, one after the other. It is worst for those who get them all wrong.', helps: 'good foot wear, a shield, and careful math moves',
      name: 'Mirror Stag', place: 2, hp: 1000, blows: 4, damage: 15, xp: 95, gold: 70, carry: 40, guardian: true, twist: 'reflect',
      types: { sq: 3, sq2: 2, gsq: 2, tri: 1 }, trait: 'Four quick blows in every attack.', wrong: 'after a wrong math move, half of your next hit bounces off', intro: 'Two stags step out of the mist. One of them is a reflection.',
    },
    hydra: {
      clue: 'Every x cuts off a head. Something must keep them from growing back.', helps: 'fire against the heads, and the Circlet of Fire or a Soot Mask against its breath',
      name: 'The Hydra', place: 3, hp: 1300, blows: 0, damage: 12, xp: 220, gold: 150, carry: 60, guardian: true, boss: true, heads: 9, slip: 14, twist: 'head',
      sure: { el: 'fire', name: 'Breath of fire', damage: 40, every: 3, from: 3 },
      types: {}, phases: [{ tri: 3, sq: 1 }, { atri: 2, gtri: 2, gsq: 1 }, { cub: 1 }],
      trait: 'Nine heads. Three heads bite together, 12 damage each. Every x you find cuts one off, and 2 grow back every second turn. After fire it takes them 4 turns. Every third turn it breathes fire that always hits.', wrong: 'after a wrong math move, a head grows back',
      intro: 'The road ends in black water. Heads rise out of it, more and more of them.',
    },

    // The Edge
    hare: { name: 'Thistle Hare', place: 0, size: 0.9, blows: 1, damage: 9, fx: ['fleeing'], intro: 'Its ears are leaves, and it does not like being looked at.' },
    hedgehog: { name: 'Bramble Hedgehog', place: 0, size: 1, blows: 1, damage: 8, fx: ['spiky'], intro: 'It rolls up. Then it rolls towards you.' },
    rat: { name: 'Acorn Rat', place: 0, size: 0.9, blows: 2, damage: 5, intro: 'It has hidden acorns everywhere, and now it can\'t remember where. That is somehow your fault.' },
    goblin: { name: 'Twig Goblin', place: 0, size: 1, blows: 1, damage: 11, intro: 'A bundle of twigs with opinions, and a very big stick.' },
    piglet: { name: 'Mud Piglet', place: 0, size: 1.2, blows: 1, damage: 10, intro: 'The boar\'s youngest. It wants to be just like its father.' },
    crow: { name: 'Road Crow', place: 0, size: 0.8, blows: 2, damage: 6, flies: true, intro: 'It has been watching you since the first bend, and it likes shiny things.' },
    // The Mosswood
    toad: { name: 'Spore Toad', place: 1, size: 1, blows: 1, damage: 16, fx: ['poisonous'], intro: 'It has sat still for so long that mushrooms moved in.' },
    beetle: { name: 'Bark Beetle', place: 1, size: 0.9, blows: 1, damage: 17, fx: ['shelled'], intro: 'You thought it was a tree stump until it lowered its horn.' },
    wolf: { name: 'Moss Wolf', place: 1, size: 1, blows: 2, damage: 11, intro: 'It lay down for a nap a hundred years ago. You just stepped on its tail.' },
    snail: { name: 'Bog Snail', place: 1, size: 1.3, blows: 1, damage: 15, intro: 'Slow, wet, and not going to move aside for you.' },
    viper: { name: 'Fern Viper', place: 1, size: 0.85, blows: 2, damage: 12, intro: 'One of the ferns is looking at you.' },
    brute: { name: 'Stump Brute', place: 1, size: 1.15, blows: 1, damage: 21, intro: 'Somebody cut this tree down once. It has not forgotten.' },
    // The Glass Glade
    moth: { name: 'Glass Moth', place: 2, size: 0.9, blows: 3, damage: 10, flies: true, fx: ['dusty'], intro: 'You can see the stars through its wings.' },
    fox: { name: 'Mist Fox', place: 2, size: 0.9, blows: 2, damage: 13, fx: ['mirrored'], intro: 'There are two of it. There is one of it. There are two of it.' },
    heron: { name: 'Frost Heron', place: 2, size: 1, blows: 1, damage: 25, flies: true, intro: 'It stands on one leg and waits for something to move. You just moved.' },
    crab: { name: 'Crystal Crab', place: 2, size: 1.15, blows: 2, damage: 15, intro: 'It has decorated itself with everything that shines, and it needs one more piece.' },
    owl: { name: 'Pale Owl', place: 2, size: 1, blows: 2, damage: 14, flies: true, intro: 'Its head turns all the way round, and then once more.' },
    lizard: { name: 'Shard Lizard', place: 2, size: 1, blows: 3, damage: 10, intro: 'It drops its tail. The tail is made of glass, and it lands point down.' },
    // The Deep Roots
    bat: { name: 'Lantern Bat', place: 3, size: 0.9, blows: 2, damage: 17, flies: true, fx: ['burning'], intro: 'Someone\'s lantern went missing. This is where it went.' },
    spider: { name: 'Root Spider', place: 3, size: 1, blows: 2, damage: 18, fx: ['webbed'], intro: 'Those were not roots.' },
    bear: { name: 'Blind Bear', place: 3, size: 1.2, blows: 1, damage: 36, intro: 'It can\'t see you. It can hear your heart, though.' },
    mole: { name: 'Armored Mole', place: 3, size: 1.1, blows: 2, damage: 18, intro: 'It found an old suit of armor down here, and it fits.' },
    worm: { name: 'Rot Worm', place: 3, size: 1, blows: 1, damage: 32, intro: 'The front end is the one with the teeth. So is the back end.' },
    gecko: { name: 'Cave Lizard', place: 3, size: 0.95, blows: 3, damage: 12, intro: 'It walks along the ceiling until it is right above you.' },

    wisp: { name: 'Stray Wisp', place: 0, blows: 1, damage: 5, wisp: true, intro: 'A small light with a grudge.', trait: 'Carries the kinds of problems you missed.' },
  };

  /* The road: 8 steps in each of the four places. There is a camp with a shop before the first, and a campfire after the fourth.
     quick: seconds for each blow. hp: health of an ordinary creature. xp, gold, carry: what it is worth, and the gold it has on it.
     odds: how often an ordinary creature has an effect, two: how often it is two. easier: the kinds of problems for a second weapon.
     sure, shell: how hard fire and frost hit, and how much a hard shell swallows. fixed: what every camp there sells.
     bed: what a night costs in the camp, fire: at the campfire halfway.
     hard: an attack that costs more health than this wears out gear from here twice. */
  const places = [
    { bed: 12, fire: 18, hard: 8, quick: 3.2, hp: 240, xp: 10, gold: 8, carry: 6, odds: 0.15, two: 0, sure: 0, shell: 15, types: { gcf1: 1, gcf2: 2 }, easier: ['gcf2'], fixed: ['Wooden Shield', 'Soft Boots'] },
    { bed: 18, fire: 27, hard: 14, quick: 2.9, hp: 400, xp: 14, gold: 12, carry: 9, odds: 0.3, two: 0, sure: 0, shell: 22, types: { tri: 4, gtri: 2, gcf2: 1 }, easier: ['gcf2', 'tri'], fixed: ['Herb Mask', 'Marsh Boots'] },
    { bed: 24, fire: 36, hard: 20, quick: 2.5, hp: 520, xp: 18, gold: 16, carry: 12, odds: 0.45, two: 0.25, sure: 14, shell: 28, types: { sq: 3, sq2: 2, gsq: 2, tri: 1 }, easier: ['tri', 'sq'], fixed: ['Snow Boots', 'Frosted Oak Shield'] },
    { bed: 30, fire: 45, hard: 26, quick: 2.4, hp: 640, xp: 22, gold: 20, carry: 15, odds: 0.6, two: 0.25, sure: 16, shell: 34, types: { atri: 3, gtri: 1, tri: 1, cub: 1 }, easier: ['tri', 'sq'], fixed: ['Soot Mask', 'Ironroot Shield'] },
  ];
  const beast = { kind: 'beast' }, steps = [
    { kind: 'road', type: 'gcf1', name: 'The Fallen Oak', scene: 'A fallen oak blocks the road. Find what its two halves share and it rolls aside.', time: 75 }, beast, beast,
    { kind: 'road', type: 'gcf2', name: 'Stepping Stones', scene: 'The stones have sunk into the stream. Pull out what they have in common to raise them.', time: 80 }, beast,
    { kind: 'road', type: 'gcf2', look: 'cart', name: 'The Stuck Cart', scene: 'A cart sits up to its axles in mud, and its load is in the way. Find what every crate shares and lift them out together.', time: 80 }, beast,
    { kind: 'fight', enemy: 'boar', name: 'Bramble Boar' },
    { kind: 'road', type: 'pair', name: 'The Twin Knots', scene: 'Two ropes hold the bridge up, each tied with a number. The knots only take the right pair.', time: 60 }, beast, beast,
    { kind: 'road', type: 'tri', easy: true, name: 'The Hollow Gate', scene: 'A gate has grown shut between two trees. It opens for two brackets.', time: 100 }, beast,
    { kind: 'road', type: 'gtri', name: 'The Sunken Well', scene: 'The road has sunk around an old well. Take off the lid first, then turn the wheel.', time: 120 }, beast,
    { kind: 'fight', enemy: 'troll', name: 'Moss Troll' },
    { kind: 'road', type: 'sq', name: 'The Still Pond', scene: 'The road runs into a pond and comes out of its reflection.', time: 75 }, beast, beast,
    { kind: 'road', type: 'sq2', name: 'The Glass Bridge', scene: 'A bridge of glass, and half of it is only a reflection. Two brackets show which half will hold you.', time: 90 }, beast,
    { kind: 'road', type: 'gsq', name: 'The Frozen Fork', scene: 'Two layers of ice. Take off the first, then break the second.', time: 110 }, beast,
    { kind: 'fight', enemy: 'stag', name: 'Mirror Stag' },
    { kind: 'road', type: 'acpair', name: 'The Lantern Pair', scene: 'Two dark lanterns mark the way into the deep forest. Each wants its number.', time: 80 }, beast, beast,
    { kind: 'road', type: 'atri', name: 'The Rootway', scene: 'Roots as thick as houses. Only a great cleave gets through.', time: 160 }, beast,
    { kind: 'road', type: 'cub', name: 'The Knotted Heart', scene: 'All the roots meet here, in one big knot. Loosen what they share, then pull the rest apart.', time: 170 }, beast,
    { kind: 'fight', enemy: 'hydra', name: 'The Hydra' },
  ];
  const sections = [
    { name: 'The Edge', camp: 'Woodcutter\'s Camp', small: 'hare', big: 'boar', like: '6x² + 9x' },
    { name: 'The Mosswood', camp: 'Mossy Camp', small: 'toad', big: 'troll', like: 'x² + 7x + 12' },
    { name: 'The Glass Glade', camp: 'Glade Camp', small: 'moth', big: 'stag', like: 'x² − 49' },
    { name: 'The Deep Roots', camp: 'Last Light Camp', small: 'bat', big: 'hydra', like: '2x² + 7x + 3' },
  ];

  /* Endless mode: one creature after another in a place you have reached. XP runs out there, and gold with it: extra is how much XP there is
     on top of what the place's own road gives (0.25 = 25% more). small, big, wisp: the part of that XP one creature pays.
     every: each so many creatures the big one comes. hp, damage: how much tougher each next creature is.
     bigHP: health of the big one compared to the road. */
  const endless = { extra: 0.25, small: 0.1, big: 0.25, wisp: 0.35, every: 4, hp: 0.1, damage: 0.05, bigHP: 0.7 };

  /* The story, one page at a time. {name}, {origin} and {child} (son or daughter) are filled in.
     stone: what the stone beside the road says. foe: who is in the picture. */
  const story = [
    { title: 'When everything added up', scene: [0, 5], stone: '3 + 4 = 7',
      text: 'The kingdom was built on numbers. Beside every road and every bridge, the old masons set a stone with an equation on it. As long as both sides were equal, the road held.' },
    { title: 'The Unknown', scene: [3, 8], stone: 'x + 4 = 7',
      text: 'Then something woke up in the Tower of Sums, at the far end of the kingdom. Nobody has seen it up close, so people call it the Unknown. In one night it stole a number from every stone and left an x in its place. By morning the roads had fallen apart.' },
    { title: 'Factor Forest', scene: [1, 6], foe: 'troll',
      text: 'It is worst in Factor Forest. The road lies in pieces, the animals have turned strange, and something with too many heads has settled at the far end. The scholars who went in were chased out. The soldiers who went in got stuck on the math.' },
    { title: 'That leaves you, {name}', scene: [0, 3], hero: true, stone: 'x + 4 = 7',
      text: '{origin}' }, // from the class
  ];

  /* Who else is on the road. {foe} is the creature the quitter knows about. */
  const talk = {
    quitter: { title: 'An adventurer who has had enough', lines: [
      'We were four when we came in. I\'m the one who can still walk. Take what you want, I\'m going home.',
      'You know what doesn\'t bite? A bakery. My sister has one. I start on Monday.',
      'I\'ve been hit by a hedgehog. A hedgehog! Buy something, and let\'s not talk about it.',
      'My party said they would hold it off while I ran. I ran. I should have stopped sooner.',
      'I\'ve slept on roots for eleven nights. This stuff is worn, but it still beats having nothing.',
      'The others wanted one more fight before supper. There was no supper.',
      'I thought it would be swords. Nobody told me about the brackets.',
      'My knees say no. My back says no. My purse says: sell the boots.',
      'I came for glory. I would settle for dry socks. Here, have a look.',
      'It took our healer first, and then it was only a matter of time. Please, take this off my hands.'],
    tells: 'I\'ve seen {foe} from closer than I wanted. For a potion I tell you everything I know.' },
    trader: { title: 'A traveling trader', lines: [
      'Camps get what falls off my wagon. You get what stays on it.',
      'Everything here is new. Nobody has died in any of it.',
      'I go where the shops don\'t. That\'s why it costs what it costs.',
      'Look with your eyes first, then with your purse.',
      'I had a guard. He bought a sword from me and went off to be a hero. So it goes.',
      'The road is broken, the prices aren\'t.',
      'You look like somebody who reads the small numbers. Good. Read these.',
      'I don\'t bargain. I once did, and I still think about it.',
      'Three things today. Tomorrow I\'m somewhere else.',
      'If something with too many heads asks for me: you haven\'t seen me.'] },
  };

  const rules = {
    // all bonuses of a hit are added up, never multiplied: a skill, Swift, the streak, luck, a counter, Rage and Fire Root
    swiftWindow: 0.2, perWits: 0.02, swiftMost: 0.6, // solve the whole problem within this part of the time for the Swift bonus. Every Wits makes it longer
    swiftHit: 0.5,      // what a Swift hit does on top
    streakStep: 0.05, streakMax: 6, // each right answer in a row adds 5% damage, up to 6
    rootTime: 45, doubleRoot: 2, weakSpell: 0.75, counter: 0.3, rage: 0.5,
    secondStreak: 0.5, // a second weapon gets this much of the streak, and raises it by this much
    leastTime: 30, // seconds that are always left after a mistake, to read what was wrong
    secondTime: 0.7, pairLess: 4, // a second weapon: part of the time for its easier problem, and what the first hit loses
    furyMax: 6, furyStart: 3, earnNormal: 2, earnSkill: 1, // power for skills, at the start of every fight and after every hit
    startBy: [3, 2, 1, 1, 1, 0], // energy at the start of the first fight after a bed, the second, and so on
    baseHP: 30, perFort: 6, perPoint: 2, perBare: 1, smaller: 0.03, wit: 0.01, luckyChance: 0.02, luckyMagic: 0.01, luckyHit: 0.5, luckyGold: 0.04,
    // dodging: a right answer takes this part of a blow away. perfect: seconds for a perfect dodge, more for each Nimbleness, and a part of the time
    right: 0.5, perfect: 0.5, perNimble: 0.08, perfectPart: 0.05, wordTime: 1, wordPerfect: 0.5, parryBack: 0.5, sharpBack: 0.75, parry: [6, 4, 3, 2, 2],
    back: 1 / 3, backMore: 1 / 2, // of what a fight cost comes back after it
    returns: 0.15, // chance that a beaten creature is back when you walk to the camp, halved after each one
    stallFrom: 3, stallMost: 3, // from this round on, so many turns in a row without a try bring another enemy
    weak: 0.75, repair: 0.3, sell: 0.3, // what is left of worn gear below half, the price of a full repair, and what selling brings
    life: { gear: [[40, 60], [50, 75], [60, 90], [75, 110], [100, 150]], feet: [[6, 10], [8, 12], [10, 15], [12, 18], [16, 25]], charm: [[15, 25], [20, 30], [25, 40], [30, 50], [40, 65]] },
    meet: 0.1, // how often somebody is on the road, on average
    flying: 5, spikes: 3, poison: 4, poisonTurns: 3, burn: 4, burnTurns: 2, burstFire: 16, dust: 0.5, chilling: 0.25, webTurns: 2, stubborn: 2, fleeAfter: 4, mirrorBack: 2,
    healing: 0.06, heavy: 1.2, fxGold: 0.5, sureKept: 0.5,
    roadXP: 16, roadGold: 14, roadHurt: 5, findChance: 0.5,
    levelHP: 5, levelAttack: 1, xpBase: 60, xpStep: 40,
    fresh: 4, // so many beaten creatures, and the camps have new things
    worn: 0.1, wornMost: 4, // a guardian that beat you has this much less health when you come back, up to so many times
    readTime: 15, // seconds the clock waits while you read a problem in plain words
  };

  return { spells, rage, attacks, stats, classes, paces, endless, items, potions, effects, enemies, places, steps, sections, story, talk, rules };
});
