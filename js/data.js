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

  /* The classes. add: what each is good at (the same words as on items). power: what pays for the attacks, and what
     gives it: right (a right answer), swift and streak (on top of it), slip (a mistake), hurt (a blow that lands),
     dodge (a whole attack dodged), attacked (every attack). help: for when a problem is too hard. */
  const classes = {
    barbarian: {
      name: 'Barbarian', hp: 60, attack: 11, add: {}, colors: ['#e8782c', '#fcc44c', '#b84c28'],
      line: 'Fights angry, and has the most health of all.',
      power: { name: 'Fury', right: 1, swift: 1, hurt: 1, slip: 2 },
      gets: 'Every right answer gives 1 Fury, a Swift one 2. A blow that hits you gives 1, and a mistake makes you so angry that it gives 2.',
      help: { id: 'rage', name: 'Rage', cost: 3, line: 'Too hard? Breaks the problem into a quick run of easy questions', how: 'If a problem is too hard, rage. It breaks into a quick run of easy questions, and every right answer knocks a piece off.' },
      origin: 'You are a Barbarian, {child} of the hills. You have never owned a book, but you know that anything breaks if you hit it in the right place. An x is only a number that went missing. Find it, and a piece of the road comes back.',
    },
    magician: {
      name: 'Magician', hp: 56, attack: 12, add: {}, colors: ['#5a78c8', '#b5cfe6', '#354a80'],
      line: 'Hits hard, breaks easily, and never has to hurry.',
      power: { name: 'Mana', right: 2, slip: 1 },
      gets: 'Every right answer gives 2 Mana, fast or slow. A mistake still teaches you something: 1 Mana.',
      help: { id: 'sight', name: 'Second Sight', cost: 3, line: 'Too hard? Shows four answers, and one of them is true, until the problem is solved', how: 'If a problem is too hard, look with your Second Sight. You see four answers, and one of them is true. Multiply to find out which.' },
      origin: 'You are a Magician, {child} of a candlemaker. Your teachers said that whoever knows the name of a thing has power over it. An x is only a number that lost its name. Say it out loud, and a piece of the road comes back.',
    },
    ranger: {
      name: 'Ranger', hp: 57, attack: 11, add: { streak: 0.6 }, colors: ['#5b8a48', '#bcd977', '#3a5a3c'],
      line: 'Patient. Every right answer in a row adds 8% damage instead of 5%.',
      power: { name: 'Focus', right: 1, streak: 1, slip: 1 },
      gets: 'A right answer gives 1 Focus, and 2 when the one before it was right as well. A mistake gives 1: now you know where not to look.',
      help: { id: 'track', name: 'Follow the Trail', cost: 3, line: 'Too hard? Finds half of every answer and stops the clock, until the problem is solved', how: 'If a problem is too hard, follow its trail. Half of the answer is found for you, and the clock stands still while you look for the rest.' },
      origin: 'You are a Ranger, {child} of the last road warden. You can read a week-old footprint in the rain. An x is only a number that walked off, and everything that walks leaves a trail. Follow it, and a piece of the road comes back.',
    },
    thief: {
      name: 'Thief', hp: 54, attack: 11, add: { forgive: 1, gold: 0.25 }, colors: ['#8a4f8c', '#d49cbc', '#502c58'],
      line: 'Hard to hit. The first blow that would land in each fight misses, and there is 25% more gold in everything.',
      power: { name: 'Cunning', right: 1, swift: 1, dodge: 1, slip: 1 },
      gets: 'Every right answer gives 1 Cunning, a Swift one 2. Dodge a whole attack and you get 1 more. A mistake gives 1.',
      help: { id: 'swap', name: 'Sleight of Hand', cost: 3, line: 'Too hard? Swaps the problem for one of the same kind with small numbers', how: 'If a problem is too hard, use some Sleight of Hand. You pocket the big numbers and leave small ones. The problem stays the same kind.' },
      origin: 'You are a Thief, {child} of nobody in particular. You know every trick there is for making things disappear. Whoever took these numbers is good, but you are better. An x is only stolen goods. Steal it back, and a piece of the road comes back too.',
    },
    tinkerer: {
      name: 'Tinkerer', hp: 57, attack: 10, add: { armor: 1, thrift: 0.2 }, colors: ['#b47a50', '#ffe898', '#6b4038'],
      line: 'Always prepared. Every blow does 1 less, and the peddler charges 20% less.',
      power: { name: 'Scrap', right: 1, attacked: 1, slip: 2 },
      gets: 'Every right answer gives 1 Scrap. Every attack on you leaves 1 lying around, and a mistake gives 2: broken parts are still parts.',
      help: { id: 'bench', name: 'Test Bench', cost: 3, line: 'Too hard? Shows what your answer comes to while you type, until the problem is solved', how: 'If a problem is too hard, put it on your Test Bench. It shows what your answer comes to while you type, so you can try things out without making a mistake.' },
      origin: 'You are a Tinkerer, {child} of a clockmaker. You have never met a thing you could not take apart and put back together. An x is only a missing part. Work out which one fits, and a piece of the road comes back.',
    },
  };

  /* Rage: time: seconds per easy question, step: extra damage for each one answered in time without a mistake, up to max.
     bench: seconds the Test Bench adds. */
  const rage = { time: 10, step: 0.1, max: 0.5, bench: 30 };

  /* The attacks each class pays for. cost: power it takes. level: when you learn it.
     On your next hits: hits: how many, bonus: extra damage (0.8 = +80%, a list gives one for each hit),
       streak: more for each right answer in your streak, clean: more without a mistake on this problem,
       low: more when the enemy is below half its health, heal: part of the damage that heals you, swift: counts as Swift,
       still: the clock stands still until then, steal: takes a potion, once per fight.
     Against the next attack: later: moves it comes later, soften: part of its damage, miss: its first blows that miss,
       shield: blows that do nothing, whenever they come.
     Beside you: pal: { moves: how many right answers it stays for, part: of your attack, done after each of them,
       most: how many you can have, wait: only once, at the end }. burn: the same, starting after the hit.
     free: what it says in a Leisure Run, when the clock in the line makes no sense. */
  const attacks = {
    skull:  { cls: 'barbarian', name: 'Skull Splitter', cost: 2, level: 1, hits: 1, bonus: 0.8, line: '+80% damage on your next hit' },
    cry:    { cls: 'barbarian', name: 'War Cry', cost: 3, level: 2, later: 1, soften: 0.5, line: 'The next attack on you comes one move later and does half damage' },
    thirst: { cls: 'barbarian', name: 'Blood Thirst', cost: 3, level: 3, hits: 1, bonus: 0.4, heal: 0.5, line: '+40% damage on your next hit, and half the damage heals you' },
    whirl:  { cls: 'barbarian', name: 'Whirlwind', cost: 4, level: 4, hits: 3, bonus: 0.6, line: '+60% damage on your next 3 hits' },
    world:  { cls: 'barbarian', name: 'Worldbreaker', cost: 6, level: 5, hits: 1, bonus: 2.5, line: '+250% damage on your next hit' },

    fireball: { cls: 'magician', name: 'Fireball', cost: 2, level: 1, hits: 1, bonus: 0.5, burn: { moves: 2, part: 0.25 }, line: '+50% damage on your next hit, and the fire burns on for 2 more right answers' },
    frost:    { cls: 'magician', name: 'Frost Chains', cost: 3, level: 2, later: 2, soften: 0.5, line: 'The next attack on you comes 2 moves later and does half damage' },
    stop:     { cls: 'magician', name: 'Stopped Time', cost: 3, level: 3, hits: 1, bonus: 0.2, still: true, swift: true, line: 'The clock stands still until your next hit, which does +20% damage and counts as Swift', free: '+80% damage on your next hit' },
    chain:    { cls: 'magician', name: 'Chain Lightning', cost: 5, level: 4, hits: 3, bonus: [0.3, 0.6, 0.9], line: '+30%, then +60%, then +90% damage on your next 3 hits' },
    star:     { cls: 'magician', name: 'Falling Star', cost: 6, level: 5, hits: 1, bonus: 2, later: 1, line: '+200% damage on your next hit, and the next attack comes one move later' },

    heart:  { cls: 'ranger', name: 'Heartseeker', cost: 2, level: 1, hits: 1, bonus: 0.5, streak: 0.1, line: '+50% damage on your next hit, and 10% more for each right answer in your streak' },
    snare:  { cls: 'ranger', name: 'Thorn Snare', cost: 3, level: 2, later: 1, miss: 2, line: 'The next attack comes one move later, and its first 2 blows miss' },
    wolf:   { cls: 'ranger', name: 'Call of the Wolf', cost: 3, level: 3, pal: { moves: 4, part: 0.45, most: 1, word: 'Wolf' }, line: 'A wolf fights beside you and bites after each of your next 4 right answers' },
    storm:  { cls: 'ranger', name: 'Arrow Storm', cost: 4, level: 4, hits: 2, bonus: 0.85, line: '+85% damage on your next 2 hits' },
    dragon: { cls: 'ranger', name: 'Dragon Arrow', cost: 6, level: 5, hits: 1, bonus: 1.9, burn: { moves: 3, part: 0.3 }, line: '+190% damage on your next hit, and the fire burns on for 3 more right answers' },

    stab:    { cls: 'thief', name: 'Backstab', cost: 2, level: 1, hits: 1, bonus: 0.5, clean: 0.5, line: '+50% damage on your next hit, and twice that without a mistake on this problem' },
    smoke:   { cls: 'thief', name: 'Smoke Bomb', cost: 3, level: 2, miss: 3, line: 'The first 3 blows of the next attack miss you' },
    pocket:  { cls: 'thief', name: 'Pickpocket', cost: 3, level: 3, hits: 1, bonus: 0.6, steal: true, line: '+60% damage on your next hit, and you take a potion, once per fight' },
    cuts:    { cls: 'thief', name: 'Thousand Cuts', cost: 4, level: 4, hits: 4, bonus: 0.45, line: '+45% damage on your next 4 hits' },
    shadow:  { cls: 'thief', name: 'Shadow Strike', cost: 6, level: 5, hits: 1, bonus: 1.7, low: 1.7, line: '+170% damage on your next hit, and twice that when the enemy is below half its health' },

    keg:    { cls: 'tinkerer', name: 'Powder Keg', cost: 2, level: 1, hits: 1, bonus: 0.85, line: '+85% damage on your next hit' },
    dome:   { cls: 'tinkerer', name: 'Tin Dome', cost: 3, level: 2, shield: 3, line: 'The next 3 blows that would hit you do nothing, whenever they come' },
    turret: { cls: 'tinkerer', name: 'Clockwork Turret', cost: 3, level: 3, pal: { moves: Infinity, part: 0.25, most: 3, word: 'Turret' }, line: 'Shoots after each of your right answers, for the whole fight. You can build 3' },
    hammer: { cls: 'tinkerer', name: 'Steam Hammer', cost: 4, level: 4, hits: 1, bonus: 1.3, later: 1, line: '+130% damage on your next hit, and the next attack comes one move later' },
    doom:   { cls: 'tinkerer', name: 'Doomsday Clock', cost: 6, level: 5, pal: { moves: 2, part: 5, most: 1, wait: true, word: 'Doomsday Clock' }, line: 'Goes off after your second right answer from now and does 5 times your attack' },
  };

  /* Pace. time and dodge: how many times the normal time you get. free: no timer at all.
     Things marked timed: true only help against the clock, so a run without one leaves them out. */
  const paces = {
    standard: { name: 'Standard', time: 1, dodge: 1, line: '45 seconds to over 2 minutes per problem, about 3 seconds per dodge' },
    relaxed: { name: 'Relaxed', time: 2, dodge: 1.5, line: 'twice the time on problems, half as much again to dodge' },
    leisure: { name: 'Leisure Run', time: 1, dodge: 1, free: true, line: 'no timer at all, not even for dodging, and so no Swift bonus' },
  };

  // What you can train when you level up
  const training = {
    might: { name: 'Might', line: '+2 attack', add: { attack: 2 } },
    mind: { name: 'Mind', line: '+10% time on problems', add: { time: 0.1 }, timed: true },
    grace: { name: 'Grace', line: '+0.25 s to dodge each blow', add: { dodge: 0.25 }, timed: true },
    vigor: { name: 'Vigor', line: '+10 health', add: { hp: 10 } },
  };

  /* tier: from which part of the forest it can turn up (0 to 3). as: what the other classes call it */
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
    draught: { name: 'Healing Draught', price: 15, line: 'Restores 30 health' },
    sand:    { name: 'Pinch of Sand', price: 12, line: '+30 s on this problem, and a longer Swift zone', timed: true },
    fire:    { name: 'Fire Root', price: 18, line: '+100% damage on your next hit' },
    stone:   { name: 'Stone Skin', price: 18, line: 'The next attack does no damage' },
    feather: { name: 'Owl Feather', price: 10, line: 'Shows a hint' },
  };

  /* moves: your moves between two attacks. blows: attacks to dodge, one quick solve each.
     quick: seconds per blow. level: how hard the quick solves are (1 to 4). */
  const enemies = {
    boar: {
      name: 'Bramble Boar', hp: 95, blows: 2, damage: 12, moves: 2, quick: 3.2, level: 1, xp: 45, gold: 35,
      types: { gcf2: 1 }, trait: 'Charges twice in every attack.', intro: 'It has grown thorns where its bristles were, and it is standing on your road.',
    },
    troll: {
      name: 'Moss Troll', hp: 210, blows: 2, damage: 22, moves: 2, quick: 2.9, level: 2, xp: 70, gold: 50, regrow: 10,
      types: { tri: 4, gtri: 2, gcf2: 1 }, trait: 'Slow and heavy. Regrows 10 health with every blow that lands.', intro: 'What looked like a hill stands up and turns around.',
    },
    stag: {
      name: 'Mirror Stag', hp: 310, blows: 4, damage: 17, moves: 2, quick: 2.5, level: 3, xp: 95, gold: 70,
      types: { sq: 3, sq2: 2, gsq: 2, tri: 1 }, trait: 'Four quick blows in every attack.', intro: 'Two stags step out of the mist. One of them is a reflection.',
    },
    hydra: {
      name: 'The Hydra', hp: 720, blows: 0, damage: 28, moves: 2, quick: 2.4, level: 4, xp: 220, gold: 150, boss: true,
      types: {}, phases: [{ tri: 3, sq: 1 }, { atri: 2, gtri: 2, gsq: 1 }, { cub: 1 }],
      trait: 'Every head still standing strikes. Cut them all and they grow back.', intro: 'The road ends in black water. Heads rise out of it, and each one is a root of the same equation.',
    },
    // the small ones: you only meet them in endless mode
    hare: {
      name: 'Thistle Hare', hp: 60, blows: 1, damage: 9, moves: 2, quick: 3.2, level: 1,
      types: { gcf1: 1, gcf2: 2 }, trait: 'One quick kick in every attack.', intro: 'Its ears are leaves, and it does not like being looked at.',
    },
    toad: {
      name: 'Spore Toad', hp: 135, blows: 1, damage: 19, moves: 2, quick: 3, level: 2,
      types: { tri: 4, gtri: 2, gcf2: 1 }, trait: 'One heavy lash of its tongue in every attack.', intro: 'It has sat still for so long that mushrooms moved in.',
    },
    moth: {
      name: 'Glass Moth', hp: 200, blows: 3, damage: 13, moves: 2, quick: 2.6, level: 3,
      types: { sq: 3, sq2: 2, gsq: 2 }, trait: 'Three light blows in every attack.', intro: 'You can see the stars through its wings.',
    },
    bat: {
      name: 'Lantern Bat', hp: 270, blows: 2, damage: 23, moves: 2, quick: 2.5, level: 4,
      types: { atri: 3, gtri: 1, tri: 1, cub: 1 }, trait: 'Swoops twice in every attack.', intro: 'Someone\'s lantern went missing. This is where it went.',
    },
    wisp: {
      name: 'Stray Wisp', hp: 55, blows: 1, damage: 5, moves: 3, quick: 3, level: 1,
      types: {}, trait: 'Carries the kinds of problems you missed.', intro: 'A small light with a grudge.',
    },
  };

  /* The 12 steps. Every third one is a fight. There is a camp before steps 1, 4, 7 and 10. */
  const steps = [
    { kind: 'road', type: 'gcf1', name: 'The Fallen Oak', scene: 'A fallen oak blocks the road. Find what its two halves share and it rolls aside.', time: 75 },
    { kind: 'road', type: 'gcf2', name: 'Stepping Stones', scene: 'The stones have sunk into the stream. Pull out what they have in common to raise them.', time: 80 },
    { kind: 'fight', enemy: 'boar', name: 'Bramble Boar' },
    { kind: 'road', type: 'pair', name: 'The Twin Knots', scene: 'Two ropes hold the bridge up, each tied with a number. The knots only take the right pair.', time: 60 },
    { kind: 'road', type: 'tri', easy: true, name: 'The Hollow Gate', scene: 'A gate has grown shut between two trees. It opens for two brackets.', time: 100 },
    { kind: 'fight', enemy: 'troll', name: 'Moss Troll' },
    { kind: 'road', type: 'sq', name: 'The Still Pond', scene: 'The road runs into a pond and comes out of its reflection.', time: 75 },
    { kind: 'road', type: 'gsq', name: 'The Frozen Fork', scene: 'Two layers of ice. Take off the first, then break the second.', time: 110 },
    { kind: 'fight', enemy: 'stag', name: 'Mirror Stag' },
    { kind: 'road', type: 'acpair', name: 'The Lantern Pair', scene: 'Two dark lanterns mark the way into the deep forest. Each wants its number.', time: 80 },
    { kind: 'road', type: 'atri', name: 'The Rootway', scene: 'Roots as thick as houses. Only a great cleave gets through.', time: 160 },
    { kind: 'fight', enemy: 'hydra', name: 'The Hydra' },
  ];
  const sections = [
    { name: 'The Edge', camp: 'Woodcutter\'s Camp', small: 'hare', big: 'boar', like: '6x² + 9x' },
    { name: 'The Mosswood', camp: 'Mossy Camp', small: 'toad', big: 'troll', like: 'x² + 7x + 12' },
    { name: 'The Glass Glade', camp: 'Glade Camp', small: 'moth', big: 'stag', like: 'x² − 49' },
    { name: 'The Deep Roots', camp: 'Last Light Camp', small: 'bat', big: 'hydra', like: '2x² + 7x + 3' },
  ];

  /* Endless mode: one creature after another in a place you have reached. extra: how much XP and gold there is
     to earn on top of what the place's own road gives (0.25 = 25% more). After that, fights there give nothing.
     small, big, wisp: the part of that extra one creature pays. every: each so many creatures the big one comes.
     hp, damage: how much tougher each next creature is. bigHP: health of the big one compared to the road.
     heal: part of your health you get back after each creature. */
  const endless = { extra: 0.25, small: 0.1, big: 0.25, wisp: 0.35, every: 4, hp: 0.1, damage: 0.05, bigHP: 0.7, heal: 0.25 };

  /* The story, one page at a time. {name}, {origin} and {child} (son or daughter) are filled in.
     stone: what the stone beside the road says. foe: who is in the picture. */
  const story = [
    { title: 'When everything added up', scene: [0, 5], stone: '3 + 4 = 7',
      text: 'The kingdom was built on numbers. Beside every road and every bridge, the old masons set a stone with an equation on it. As long as both sides were equal, the road held.' },
    { title: 'The Unknown', scene: [3, 8], stone: 'x + 4 = 7',
      text: 'Then something woke up in the Tower of Sums, at the far end of the kingdom. Nobody has seen it up close, so people call it the Unknown. In one night it stole a number from every stone and left an x in its place. By morning the roads had fallen apart.' },
    { title: 'Factor Forest', scene: [1, 6], foe: 'troll',
      text: 'It is worst in Factor Forest. The road lies in twelve pieces, the animals have turned strange, and something with too many heads has settled at the far end. The scholars who went in were chased out. The soldiers who went in got stuck on the math.' },
    { title: 'That leaves you, {name}', scene: [0, 3], hero: true, stone: 'x + 4 = 7',
      text: '{origin}' }, // from the class
  ];

  const rules = {
    swiftWindow: 1 / 3, // answer within this part of the time for the Swift bonus
    swiftHit: 1.5,      // damage of a Swift hit
    streakStep: 0.05, streakMax: 6, // each right answer in a row adds 5% damage, up to 6
    rootPower: 0.8, rootTime: 45, doubleRoot: 2, weakSpell: 0.75, counter: 0.3,
    furyMax: 6, furyStart: 3, // after a rest
    roadXP: 16, roadGold: 14, roadHurt: 5, findChance: 0.5,
    levelHP: 5, levelAttack: 1,
    worn: 0.1, wornMost: 4, // a guardian that beat you has this much less health when you come back, up to so many times
    readTime: 15, // seconds the clock waits while you read a problem in plain words
  };

  return { spells, rage, attacks, classes, paces, endless, training, items, potions, enemies, steps, sections, story, rules };
});
