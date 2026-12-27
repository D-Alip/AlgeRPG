/* AlgeRPG: all the gear. Every line of a list is one thing, from the weakest to the strongest of its kind in that place.
   ~ was in the game before, ! has only an effect, ^ gives Fortitude instead of a number of health.
   After the name: the stat it raises, then its effect. What the effects do is in "fx" and "special" below.
   Journeys remember gear by its number, which is its place in the finished list. So new things only ever go in a new set
   at the very end of "more", and nothing is taken out. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.TU_Items = make(); })(typeof self !== 'undefined' ? self : this, function () {
  const rarities = ['common', 'uncommon', 'rare', 'legendary', 'ancient'], places = ['The Edge', 'The Mosswood', 'The Glass Glade', 'The Deep Roots'];
  const types = { one: 'Main hand', two: 'Both hands', off: 'Off-hand, second hit', comp: 'Off-hand, component', shield: 'Off-hand, shield', chest: 'Chest gear', head: 'Head gear', feet: 'Foot wear', charm: 'Charm' };
  const kinds = { melee: 'Melee', ranged: 'Ranged', arcane: 'Magic' }, casters = ['magician', 'tinkerer'];
  // Does this build on the class's best stat? Focuses and components for casters, melee for the Barbarian, ranged for the Ranger, light or ranged for the Thief
  const suits = (item, cls) => !item.kind || (casters.includes(cls) ? item.kind === 'arcane' : cls === 'barbarian' ? item.kind === 'melee' : item.kind === 'ranged' || (cls === 'thief' && item.light));
  // From the weakest to the strongest of each rarity, per place. Within one place a rarer thing is always stronger. Ranged weapons do 15% less
  const range = {
    one: [[[3, 5], [5, 7], [7, 9], [9, 11]], [[6, 7], [8, 9], [10, 12], [12, 14]], [[8, 9], [10, 12], [13, 15], [15, 17]], [0, [13, 14], [16, 17], [19, 20]], [0, 0, [19, 19], [23, 23]]],
    two: [[[7, 9], [11, 14], [16, 19], [20, 23]], [[10, 12], [15, 17], [20, 23], [25, 28]], [[13, 15], [18, 21], [24, 28], [30, 34]], [0, 0, [31, 31], [38, 38]], [0, 0, 0, [44, 44]]],
    off: [[[4, 6], [7, 9], [10, 12], [13, 15]], [[7, 8], [10, 11], [13, 15], [16, 18]], [0, [12, 14], [16, 18], [19, 22]], [0, 0, 0, [25, 25]], [0, 0, 0, [29, 29]]],
    chest: [[[8, 12], [16, 22], [24, 32], [34, 42]], [[14, 16], [25, 28], [35, 40], [46, 52]], [[20, 20], [32, 32], [45, 48], [60, 60]], [0, 0, 0, [70, 70]], [0, 0, 0, [84, 84]]],
    head: [[[4, 6], [7, 10], [10, 14], [14, 18]], [[7, 7], [11, 12], [15, 17], [19, 22]], [0, [14, 14], [19, 19], [24, 26]], [0, 0, [23, 23], [29, 29]], [0, 0, 0, [35, 35]]],
    feet: [[[0.7, 1], [0.8, 1.1], [0.9, 1.2], [1, 1.3]], [[1.1, 1.2], [1.3, 1.3], [1.3, 1.4], [1.4, 1.6]], [0, [1.4, 1.4], [1.5, 1.6], [1.7, 1.7]], [0, 0, [1.8, 1.8], 0], [0, 0, 0, [2.3, 2.3]]],
  };
  // Every weapon for the main hand hits this much harder, by place: the stats alone count for less than they did. The two first ones are a bit better still
  const weight = [5, 7, 9, 11], firsts = { 'Cracked Dagger': 9, 'Hazel Wand': 9 };
  /* A shield blocks so many percent more of a blow when the answer is right. Light ones block 5 less, but they can parry, like light weapons.
     armor: what mail, plates and jerkins take off every blow, by place and rarity. Robes take off about half. Cloaks and coats only give health.
     Boots: wide is what they add to the time for a perfect dodge. Uncommon ones give either that (the ones with Nimbleness) or time to dodge. */
  const blocks = [10, 16, 22, 29, 37], lightShields = ['Barrel Lid', 'Hide Shield', 'Barkbound Shield', 'Fernguard Shield', 'Owlfeather Shield', 'Soot Shield', 'Mirror Shield', 'Stillwater'];
  const armor = [[2, 3, 3], [3, 4, 5], [5, 6, 7], [6, 7, 8, 9, 10]], wide = [0, 0.25, 0.3, 0.4, 0.5];
  // The special effects of rare gear
  const fx = {
    fire: 'fire: the enemy burns for 2 turns', shell: 'goes through shells and spikes', noheal: 'an enemy you hit can\'t heal that turn', mirror: 'mirror images don\'t stop it', leech: 'every hit gives you 3 health back', gold: 'every hit earns 1 gold', chill: 'after your hit, every blow does 2 less that turn', hunt: '+4 attack against guardians', swift: '+5 attack when you are Swift',
    counter: 'a perfect dodge deals 14 damage', firstblow: 'the first blow of every fight does nothing', sure: 'attacks that always hit do 5 less', power: 'a wrong dodge earns 1 energy', regen: '3 health back every turn', spikes: 'every blow that costs you health deals 4 damage back', one: '', two: '',
    nimble: '+1 attack for each point of Nimbleness', fort: '+2 attack for each point of Fortitude', luck: '+1 attack for each point of Luck', wits: '+1 attack for each point of Wits', bash: '+1 attack for each point of Fortitude', robe: '+2 health for each point of Wits',
    poison: 'against poison', frost: 'against frost', heat: 'against fire', both: 'against fire and poison',
  };
  /* What the effects do, for the rules and the fights. Numbers of the same kind add up.
     burn, spores: turns. per: attack for each point of a stat, hpPer: health for each point. against: which sure hits it protects from.
     wrong: wrong answers that are gone from every dodge question. perfect: seconds more for a perfect dodge. half: half of a fight's cost comes back. */
  const does = {
    fire: { burn: 2, fire: 1 }, shell: { pierce: 1 }, noheal: { noheal: 1 }, mirror: { seeing: 1 }, leech: { leech: 3 }, gold: { hitGold: 1 }, chill: { chill: 2 }, hunt: { hunt: 4 }, swift: { swiftAttack: 5 },
    counter: { counter: 14 }, firstblow: { firstBlow: 1 }, sure: { sureLess: 5 }, power: { angry: 1 }, regen: { regen: 3 }, spikes: { spikes: 4 },
    nimble: { per: { nimble: 1 } }, fort: { per: { fort: 2 } }, luck: { per: { luck: 1 } }, wits: { per: { wits: 1 } }, bash: { per: { fort: 1 } }, robe: { hpPer: { wits: 2 } },
    poison: { against: ['poison'] }, frost: { against: ['frost'] }, heat: { against: ['fire'] }, both: { against: ['fire', 'poison'] },
  };
  const special = {
    // weapons and focuses
    'a problem without a mistake hits once more, with 10 attack': { echo: 10 }, 'a problem without a mistake brings it back: one more hit, with 10 attack': { echo: 10 },
    'a perfect dodge gives you a free normal hit': { freeHit: 1 }, 'every third normal attack hits twice': { thirdTwice: 1 }, 'when you solve Swift, the enemy skips its attack, once every 3 turns': { swiftSkip: 1 },
    'you choose two skills at once and pay only for the dearer one': { twoSkills: 1 }, 'ignores shells and spikes, and the enemy loses its next blow': { pierce: 1, loseBlow: 1 }, '+10 attack for every normal attack in a row': { inRow: 10 },
    'hits everything, and a head or a mirror image it cuts never comes back': { area: 1, forGood: 1 }, 'if you missed the first problem, this hit does 200% more': { lastWord: 1 }, 'its problem is as easy as a dodge question': { quickSecond: 1 },
    'your best stat counts for all the others too': { allEqual: 1 }, '+3 attack for each point of Fortitude': { per: { fort: 3 } }, 'the first mistake in a fight costs no health': { freeSlip: 1 }, '0.3 s more to dodge': { dodge: 0.3 },
    '6 health back after every fight': { after: 6 }, '+1 attack for every 5 seconds left on the clock': { leftOver: 5 }, 'every third spell hits twice': { thirdSpell: 1 }, 'in turn 3 of every fight, your last spell lands again by itself': { turnThree: 1 },
    'does half damage even when you miss its problem': { halfAnyway: 1 }, 'the enemy needs one more turn to reach you': { far: 1 }, 'a lucky hit lets you shoot again': { luckyAgain: 1 },
    'shells, mirror images and webs don\'t matter, and the enemy needs 2 more turns to reach you': { pierce: 1, seeing: 1, noWeb: 1, far: 2 },
    // components
    '+2 attack for your spells': { spell: 2 }, '6% more solving time': { time: 0.06 }, 'your spells poison: 4 damage a turn for 2 turns': { spores: 2 }, '+6 attack for a Swift spell': { swiftSpell: 6 }, 'after a spell, every blow does 1 less that turn': { spellChill: 1 },
    'your spells set the enemy on fire for 1 turn': { spellBurn: 1 }, '+4 attack for your skills': { skill: 4 }, '2 health back every turn': { regen: 2 }, 'spells go through mirror images': { spellSeeing: 1 }, '+15 attack for the first spell of a fight': { firstSpell: 15 },
    'every second turn earns 1 more energy': { secondTurn: 1 }, 'every skill costs 1 less energy': { cheaper: 1 }, 'once per fight you can use any skill of any class': { blank: 1 },
    // armor
    'the first blow of every attack does nothing': { firstOfEach: 1 }, 'attacks that always hit count as normal blows for you': { sureAsBlow: 1 }, 'whatever a blow does to you, the enemy takes as well': { mirrorBlow: 1 },
    'once per fight you stay up with 1 health': { stay: 1 }, 'you start every fight with full energy, and you can hold 8': { mantle: 1 }, 'against frost, and you see every attack two turns ahead': { against: ['frost'], ahead: 1 },
    'against fire, and one wrong math move is crossed out': { against: ['fire'], cross: 1 }, 'against everything that always hits, without the harder question': { against: ['fire', 'frost', 'poison'], masked: 1 },
    '1 wrong answer is gone from every dodge question, and the last blow of every attack misses': { wrong: 1, lastMisses: 1 }, '1 wrong answer is gone from every dodge question': { wrong: 1 }, 'your Luck counts double': { luckTwice: 1 },
    // charms
    '5% more solving time': { time: 0.05 }, '2 more gold from every creature': { goldEach: 2 }, '5 more health': { hp: 5 }, '4 health back after every fight': { after: 4 }, '10% more solving time': { time: 0.1 }, '25% more gold': { gold: 0.25 },
    'poison wears off 1 turn sooner': { poisonLess: 1 }, 'the first blow that hits you in a fight does 5 less': { firstLess: 5 }, '0.2 s more to dodge': { dodge: 0.2 }, 'Healing Draughts give 8 more health': { draught: 8 },
    '+1 attack for each right answer in your streak, up to 6': { streakAttack: 1 }, '12% more solving time': { time: 0.12 }, 'dust can\'t shorten your time to dodge': { noDust: 1 }, 'fire does 4 less to you': { fireLess: 4 }, 'enemies carry 5 more gold': { carry: 5 }, '15 more health': { hp: 15 },
    '0.15 s more for a perfect dodge': { perfect: 0.15 }, 'half of what a fight cost you comes back, instead of a third': { half: 1 }, 'shop prices are 10% lower': { thrift: 0.1 }, 'the Swift zone is 10% longer': { window: 0.1 }, 'your streak adds twice as much damage': { streak: 1 },
    '1 more energy at the start of a fight': { start: 1 }, 'a perfect dodge gives 6 health back': { dodgeHeal: 6 }, 'you see the next enemy\'s effect before you set out': { map: 1 }, 'the first wrong math move of a fight costs nothing': { freeMove: 1 },
    'one mistake per fight doesn\'t end your streak': { keepStreak: 1 }, 'one math move that doesn\'t fit is crossed out': { cross: 1 }, 'nothing can tie up your off-hand': { noWeb: 1 }, 'shops show 1 more item': { shelf: 1 }, 'rare items turn up in shops half as often again': { rareOften: 0.5 },
    '5 health back every turn': { regen: 5 }, '35% more solving time': { time: 0.35 }, 'a Swift solve earns 1 more energy': { swiftEnergy: 1 }, 'once per fight you get 20 s more when the time runs out': { moreTime: 20 }, 'you also get the gold a beaten enemy still carried': { purse: 1 },
    'fire and poison do half damage': { halfElement: 1 }, 'every shop has at least one rare item': { rareSure: 1 }, 'once per fight, a blow that would knock you out leaves you with 20 health': { phoenix: 20 }, 'every third skill is free': { thirdFree: 1 },
    'every 7th right answer in a row hits once more with your full attack': { seven: 1 }, 'once per fight, when you fall below half your health, the enemy loses as much as you have lost': { balance: 1 },
    '+1 Luck': { stat: { luck: 1 } }, '+2 Luck': { stat: { luck: 2 } }, '+1 Fortitude': { stat: { fort: 1 } }, '+1 Nimbleness': { stat: { nimble: 1 } }, 'every lucky hit earns 3 gold': { luckyGold: 3 }, '+5 attack when you are below half your health': { low: 5 },
    'a lucky hit does 100% more instead of 50%': { luckyDouble: 1 }, 'after 5 hits without luck, the next one is always lucky': { luckySure: 5 },
  };
  // What only helps against the clock is left out of a run without one
  const clocked = ['time', 'dodge', 'perfect', 'window', 'moreTime', 'noDust', 'swiftEnergy', 'swiftAttack', 'swiftSpell', 'swiftSkip', 'leftOver'];
  const things = {
    one: [
      [['Cracked Dagger', '~Iron Sword', 'Ashwood Club', 'Farmer\'s Sickle', 'Militia Sword'], ['Mossy Mace', 'Hunter\'s Knife', 'Steel Sword'], ['Silvered Dagger', 'Tempered Sword', 'Glassbound Mace'], ['Blackiron Axe', 'Veteran\'s Sword']],
      [['Woodsman\'s Axe|Fortitude', 'Keen Sword|Might'], ['Fernwrapped Dagger|Nimbleness', '~Thorn Blade|Wits', 'Boartusk Spear|Might'], ['Frosted Sword|Wits', 'Mothwing Rapier|Nimbleness'], ['Lanternlit Mace|Luck', 'Gravecut Axe|Might']],
      [['Hedgewarden\'s Sword|Fortitude|shell'], ['Trollbane Axe|Might|noheal'], ['~Root Sickle|Luck|leech', 'Twin Moon Blade|Nimbleness|mirror'], ['~Moonsteel Blade|Might|hunt', 'Emberheart Sword|Might|fire']],
      [[], ['Rootsplitter|Might|a problem without a mistake hits once more, with 10 attack'], ['Stagsong|Nimbleness|a perfect dodge gives you a free normal hit'], ['Nightbloom|Luck|every third normal attack hits twice']],
      [[], [], ['First Light|Wits|when you solve Swift, the enemy skips its attack, once every 3 turns'], ['The Missing Number|Might|you choose two skills at once and pay only for the dearer one']]],
    two: [
      [['Splintered Greatclub', '~Woodcutter\'s Axe', 'Knotted Maul', 'Heavy Oak Hammer'], ['Bogwood Greatclub', 'Quarry Hammer', 'Steelbound Greataxe'], ['Pale Birch Pike', 'Icebreaker Maul', 'Silverbound Greatsword'], ['Ironroot Greataxe', 'Siege Hammer']],
      [['Oxhorn Greatclub|Fortitude', 'Bearpaw Maul|Might'], ['~Oakheart Axe|Might', 'Wolfjaw Greatsword|Nimbleness'], ['Snowdrift Pike|Luck', 'Shardstone Hammer|Might'], ['Deepwood Greataxe|Fortitude', 'Runecut Greatsword|Wits']],
      [[], ['Mossbreaker Maul|Might|noheal'], ['Frostbound Greatsword|Wits|chill', '~Crystal Maul|Might|shell'], ['~Moonstone Greatsword|Might|hunt', 'Pyre Greataxe|Might|fire', 'Gravetide Scythe|Fortitude|leech']],
      [[], [], ['Avalanche|Might|ignores shells and spikes, and the enemy loses its next blow'], ['Old Kingfeller|Might|+10 attack for every normal attack in a row']],
      [[], [], [], ['Nine Heads\' End|Might|hits everything, and a head or a mirror image it cuts never comes back']]],
    off: [
      [['Chipped Knife', '~Iron Knife', 'Pocket Knife', 'Whittled Stake'], ['Fernleaf Knife', 'Barbed Hatchet', 'Steel Dirk'], ['Etched Dagger', 'Frostbitten Hatchet'], ['Coalblack Dirk', 'Tunneler\'s Pick']],
      [['Quick Knife|Nimbleness'], ['Bramble Hatchet|Might', '~Nettle Dagger|Nimbleness', 'Toadspit Dagger|Luck'], ['Moonlit Dagger|Luck', 'Hoarfrost Hatchet|Wits'], ['Batwing Dagger|Nimbleness', 'Molten Hatchet|Might']],
      [[], ['Beetlejaw Dagger|Might|shell'], ['~Glass Fang|Nimbleness|mirror', 'Foxfire Dagger|Luck|fire'], ['~Ember Blade|Might|fire', 'Webcutter Dagger|Luck|leech']],
      [[], [], [], ['Last Word|Nimbleness|if you missed the first problem, this hit does 200% more']],
      [[], [], [], ['The Other Half|Nimbleness|its problem is as easy as a dodge question']]],
    shield: [
      [['Barrel Lid', '~Wooden Shield', 'Hide Shield', 'Plank Shield'], ['Barkbound Shield', 'Studded Shield', 'Watchman\'s Shield'], ['Frosted Oak Shield', 'Polished Shield'], ['Slate Shield', 'Ironroot Shield']],
      [['Hedgehog Shield|Fortitude'], ['Snailshell Shield|Fortitude', '~Iron Shield|Might', 'Fernguard Shield|Wits'], ['Mirrorwood Shield|Nimbleness', 'Owlfeather Shield|Luck'], ['Soot Shield|Fortitude', 'Mole King\'s Shield|Luck']],
      [[], ['Thornwall Shield|Might|spikes'], ['~Mirror Shield|Nimbleness|counter', 'Icewall Shield|Fortitude|sure'], ['Heartroot Shield|Fortitude|regen']],
      [[], [], ['Stillwater|Wits|the first blow of every attack does nothing'], ['Hydrascale|Fortitude|attacks that always hit count as normal blows for you']],
      [[], [], [], ['Wall of Equals|Fortitude|whatever a blow does to you, the enemy takes as well']]],
    chest: [
      [['Patched Vest', '~Bark Vest', 'Wool Coat', '^Leather Jerkin'], ['Moss Cloak', '^Chain Shirt', 'Hunter\'s Coat'], ['^Padded Mail', 'Birch Plate', 'Quilted Coat'], ['^Slate Mail', 'Blackiron Plate']],
      [['^Boarhide Vest|Fortitude'], ['Fernweave Robe|Luck', '~Ringmail|Fortitude', 'Wolfskin Coat|Nimbleness'], ['Snowfox Cloak|Nimbleness', '^Silver Scale|Might'], ['Lamplighter\'s Coat|Wits', '^Rootplate|Fortitude']],
      [['^Woodland Guard\'s Mail|Fortitude|firstblow'], ['Beetleback Plate|Might|sure'], ['~Briar Mail|Nimbleness|counter'], ['Emberplate|Might|power']],
      [[], [], [], ['^Coat of Second Chances|Fortitude|once per fight you stay up with 1 health']],
      [[], [], [], ['The Kingdom\'s Mantle|Fortitude|you start every fight with full energy, and you can hold 8']]],
    head: [
      [['Straw Hat', '^Leather Cap', 'Woodcutter\'s Hood'], ['Mossy Hood', '^Iron Cap', 'Hunter\'s Hat'], ['Wool Hood', '^Steel Helm', 'Birchbark Mask'], ['^Slate Helm', 'Blackiron Helm']],
      [['Padded Hood|Fortitude'], ['Vinegar Scarf|Wits|poison', '~Herb Mask|Fortitude|poison', '^Antler Cap|Might'], ['Frost Hood|Fortitude|frost', 'Feathered Hat|Nimbleness'], ['Soot Mask|Wits|heat', 'Miner\'s Helm|Fortitude']],
      [[], ['Toadskin Cowl|Luck|poison'], ['Crystal Visor|Wits|frost'], ['~Circlet of Fire|Wits|heat', 'Ember Crown|Might|heat', 'Blackroot Helm|Fortitude|both']],
      [[], [], ['Stagcrown|Nimbleness|against frost, and you see every attack two turns ahead'], ['Hood of Nine Eyes|Wits|against fire, and one wrong math move is crossed out']],
      [[], [], [], ['Mask of the Unknown|Luck|against everything that always hits, without the harder question']]],
    feet: [
      [['Worn Sandals', 'Straw Shoes', '~Soft Boots', 'Muddy Boots'], ['Moss Slippers', 'Marsh Boots', 'Trail Boots'], ['Wool Socks', 'Snow Boots', 'Glazier\'s Shoes'], ['Miner\'s Boots', 'Climber\'s Boots']],
      [['Fern Sandals|Luck', 'Hare Slippers|Nimbleness'], ['Toadleap Boots|Nimbleness', '~Fox Boots|Luck'], ['Icewalker Boots|Fortitude', 'Mothsoft Shoes|Nimbleness'], ['Spidersilk Shoes|Nimbleness', 'Coalwalker Boots|Fortitude'], ],
      [[], ['Wolfrunner Boots|Nimbleness|one'], ['Foxshadow Boots|Luck|one', '~Wind Boots|Nimbleness|two'], ['Lanternstep Boots|Wits|two']],
      [[], [], ['Stagleap|Nimbleness|1 wrong answer is gone from every dodge question, and the last blow of every attack misses'], []],
      [[], [], [], ['Steps Not Taken|Nimbleness|1 wrong answer is gone from every dodge question']]],
    charm: [
      [['Knotted String: 5% more solving time', 'Copper Coin: 2 more gold from every creature', 'River Pebble: 5 more health', 'Dried Berries: 4 health back after every fight', '~Sand Charm: 10% more solving time', '~Lucky Acorn: 25% more gold'], ['Mushroom Button: poison wears off 1 turn sooner', 'Snail Shell: the first blow that hits you in a fight does 5 less', 'Beetle Wing: 0.2 s more to dodge', 'Traveler\'s Bell: Healing Draughts give 8 more health'], ['Glass Bead: +1 attack for each right answer in your streak, up to 6', 'Frozen Feather: 12% more solving time', 'Moth Lamp: dust can\'t shorten your time to dodge'], ['Candle Stub: fire does 4 less to you', 'Miner\'s Token: enemies carry 5 more gold', 'Root Knot: 15 more health']],
      [['Fox Tooth|Nimbleness|0.15 s more for a perfect dodge', 'Merchant\'s Seal|Luck|shop prices are 10% lower'], ['~Long Candle|Wits|the Swift zone is 10% longer', '~Ember Ring|Might|your streak adds twice as much damage', 'Warm Stone|Luck|1 more energy at the start of a fight', 'Leech Jar|Fortitude|a perfect dodge gives 6 health back', 'Old Map|Wits|you see the next enemy\'s effect before you set out'], ['Cracked Mirror|Wits|the first wrong math move of a fight costs nothing', 'Silver Thread|Might|one mistake per fight doesn\'t end your streak', 'Owl Eye|Wits|one math move that doesn\'t fit is crossed out'], ['Spider Silk|Nimbleness|nothing can tie up your off-hand', 'Deep Lantern|Luck|shops show 1 more item']],
      [['Wishbone|Luck|rare items turn up in shops half as often again'], ['Troll Heart|Fortitude|5 health back every turn'], ['~Great Hourglass|Wits|35% more solving time', 'Prism|Wits|a Swift solve earns 1 more energy', 'Frozen Clock|Wits|once per fight you get 20 s more when the time runs out'], ['Highwayman\'s Purse|Luck|you also get the gold a beaten enemy still carried', 'Hydra Scale|Fortitude|fire and poison do half damage']],
      [[], ['Four-Leaf Clover|Luck|every shop has at least one rare item'], ['Phoenix Feather|Fortitude|once per fight, a blow that would knock you out leaves you with 20 health'], ['Crown of Acorns|Wits|every third skill is free']],
      [[], [], [], ['The Stolen Seven|Might|every 7th right answer in a row hits once more with your full attack', 'Stone of Balance|Luck|once per fight, when you fall below half your health, the enemy loses as much as you have lost']]],
  };
  const no = [[], [], [], []];
  const more = [
    { type: 'one', kind: 'arcane', data: [
      [['Hazel Wand', '!Chalk Wand|the first mistake in a fight costs no health'], ['Willow Wand', '!Glowworm Wand|0.3 s more to dodge'], ['Icicle Wand'], ['Spark Rod']],
      [['Copper Tuning Fork|Wits'], ['Toadstool Wand|Luck'], ['Snowglass Wand|Wits'], ['Lantern Rod|Wits']],
      [[], [], ['Starlit Wand|Luck|luck'], ['Ember Wand|Wits|fire']],
      [[], [], [], ['Question Mark|Wits|+1 attack for every 5 seconds left on the clock']], no] },
    { type: 'two', kind: 'arcane', data: [
      [['Crooked Staff', '!Shepherd\'s Staff|6 health back after every fight'], ['Mossgrown Staff', 'Kettle Cannon'], ['Frostwood Staff'], ['Steam Cannon']],
      [['Owlhead Staff|Wits'], ['Humming Staff|Wits'], ['Glassblower\'s Staff|Nimbleness'], ['Magma Pump|Wits']],
      [[], [], ['Blizzard Staff|Wits|chill'], ['Tower Staff|Wits|wits']],
      [[], [], [], ['Thunder in a Jar|Wits|every third spell hits twice']],
      [[], [], [], ['The First Equation|Wits|in turn 3 of every fight, your last spell lands again by itself']]] },
    { type: 'off', kind: 'arcane', data: [
      [['Glass Orb'], ['Moss Orb'], ['Snow Globe'], ['Coal Orb']],
      [[], ['Toad\'s Eye Orb|Luck'], ['Mirror Orb|Nimbleness'], []],
      [[], [], [], ['Burning Orb|Wits|fire']],
      [[], [], [], ['Moon on a String|Luck|does half damage even when you miss its problem']], no] },
    { type: 'comp', kind: 'arcane', data: [
      [['!Pouch of Chalk|+2 attack for your spells', '!Brass Gear|6% more solving time'], ['!Bag of Spores|your spells poison: 4 damage a turn for 2 turns', '!Copper Coil|+6 attack for a Swift spell'], ['!Frost Salt|after a spell, every blow does 1 less that turn'], ['!Ember Dust|your spells set the enemy on fire for 1 turn']],
      [['Spell Tome|Wits|+4 attack for your skills'], ['Clockwork Heart|Fortitude|2 health back every turn'], ['Prism Dust|Luck|spells go through mirror images'], ['Fireworks|Wits|+15 attack for the first spell of a fight']],
      [[], ['Grimoire of Thorns|Wits|spikes'], ['Perpetual Spring|Wits|every second turn earns 1 more energy'], ['Bottled Lightning|Wits|wits']],
      [[], [], [], ['Pocket Universe|Wits|every skill costs 1 less energy']],
      [[], [], [], ['The Blank Page|Wits|once per fight you can use any skill of any class']]] },
    { type: 'one', kind: 'ranged', data: [
      [['Slingshot', 'Throwing Stones'], ['Throwing Knives', 'Hunter\'s Sling'], ['Frosted Darts'], ['Miner\'s Hand Crossbow']],
      [['Balanced Throwing Knives|Nimbleness'], ['Poacher\'s Hand Crossbow|Luck'], ['Icicle Darts|Wits'], ['Blackiron Throwing Axes|Nimbleness']],
      [[], [], ['Moth Needles|Nimbleness|nimble'], ['Fire Darts|Luck|fire']],
      [[], [], ['Boomerang Moon|Nimbleness|a problem without a mistake brings it back: one more hit, with 10 attack'], []], no] },
    { type: 'two', kind: 'ranged', data: [
      [['Old Shortbow', 'Ash Bow'], ['Yew Bow', 'Heavy Crossbow'], ['Birch Longbow', 'Bone Bow'], ['Blackiron Crossbow']],
      [['Fletcher\'s Bow|Wits'], ['Thornwood Bow|Nimbleness', 'Boar Hunter\'s Crossbow|Nimbleness'], ['Stagbone Longbow|Nimbleness'], ['Deepwood Longbow|Luck']],
      [[], ['Owlwing Bow|Wits|hunt'], ['Frostfall Longbow|Nimbleness|chill'], ['Dragonbreath Crossbow|Nimbleness|fire']],
      [[], [], ['The Long Goodbye|Nimbleness|the enemy needs one more turn to reach you'], ['Heartwood|Luck|a lucky hit lets you shoot again']],
      [[], [], [], ['The Straight Line|Nimbleness|shells, mirror images and webs don\'t matter, and the enemy needs 2 more turns to reach you']]] },
    { type: 'off', kind: 'ranged', data: [
      [['Pocket Stones'], ['Small Quiver', 'Spare Knives'], ['Snow Darts'], ['Iron Stars']],
      [[], ['Barbed Quiver|Nimbleness'], ['Glass Stars|Nimbleness'], ['Soot Knives|Luck']],
      [[], [], ['Shadow Quiver|Nimbleness|mirror'], []], no, no] },
    { type: 'one', kind: 'melee', data: [no, no, [[], ['Lucky Cutlass|Luck|luck'], ['Duelist\'s Rapier|Nimbleness|nimble'], []], no, [[], [], [], ['All Things Equal|Might|your best stat counts for all the others too']]] },
    { type: 'two', kind: 'melee', data: [no, no, [[], ['Mountain Maul|Fortitude|fort'], [], []], [[], [], [], ['Giant\'s Regret|Fortitude|+3 attack for each point of Fortitude']], no] },
    { type: 'shield', kind: '', data: [no, no, [[], [], ['Bastion Shield|Fortitude|bash'], []], no, no] },
    { type: 'chest', kind: '', data: [no, no, [[], ['Scholar\'s Robe|Wits|robe'], [], []], no, no] },
    { type: 'head', kind: '', data: [no, no, no, [[], [], ['Crown of Fools|Luck|your Luck counts double'], []], no] },
    { type: 'charm', kind: '', data: [[['Clover Leaf: +1 Luck'], ['Iron Button: +1 Fortitude', 'Swallow Feather: +1 Nimbleness'], ['Bent Horseshoe: +2 Luck'], []], [[], ['Lucky Penny|Luck|every lucky hit earns 3 gold'], [], ['Old Medal|Might|+5 attack when you are below half your health']], [[], [], ['Loaded Die|Luck|a lucky hit does 100% more instead of 50%'], []], [[], [], [], ['Hand of Fortune|Luck|after 5 hits without luck, the next one is always lucky']], no] },
    { type: 'chest', kind: '', data: [[['Apprentice\'s Robe'], [], ['Mistlinen Robe'], []], [[], ['Ivy Robe|Wits'], [], ['Candlelit Robe|Wits']], [[], [], ['Starwoven Robe|Wits|robe'], []], [[], [], [], ['Robe of Open Questions|Wits|the first mistake in a fight costs no health']], no] },
    { type: 'charm', kind: '', data: [no, no, [[], ['Honey Jar|Fortitude|half of what a fight cost you comes back, instead of a third'], [], []], no, no] },
  ];
  const sets = Object.keys(things).map((type) => ({ type, kind: ['one', 'two', 'off'].includes(type) ? 'melee' : '', data: things[type], first: true })).concat(more);
  const factor = { one: 1, two: 1.3, off: 0.85, shield: 1, chest: 1, head: 0.8, feet: 0.85, charm: 1, comp: 0.9 }, dear = [1, 1.4, 2.1, 4, 8], base = [40, 65, 90, 120], plus = [0, 1, 1, 2, 3];
  const main = { one: (v) => `+${v} attack`, two: (v) => `+${v} attack`, off: (v) => `${v} damage of its own`, shield: (v) => `a right dodge blocks ${v}% more`, chest: (v) => `+${v} health`, head: (v) => `+${v} health`, feet: (v) => `+${v} s to dodge` };
  const armorOf = (it) => (it.type !== 'chest' || /cloak|coat|mantle/i.test(it.name) ? 0 : /robe/i.test(it.name) ? Math.ceil(armor[it.place][it.rarity] / 2) : armor[it.place][it.rarity]);
  // Light weapons and light shields can parry. In the hands of a Thief, light weapons use Might or Nimbleness, whichever is higher
  const light = /Dagger|Knife|Dirk|Rapier|Fang|Stake|Twin Moon|Ember Blade|Stagsong|Nightbloom|Webcutter|Last Word|The Other Half/;
  const statKeys = { Might: 'might', Fortitude: 'fort', Nimbleness: 'nimble', Wits: 'wits', Luck: 'luck' };
  const items = [];
  for (const { type, kind, data, first } of sets) data.forEach((byPlace, r) => byPlace.forEach((list, place) => list.forEach((line, i) => {
    const was = line.includes('~'), plain = line.includes('!'), forti = line.includes('^'); line = line.replace(/[~!^]/g, '');
    let name, stat = null, effect = null, value = null, fortitude = 0;
    if (type === 'charm' && r === 0) [name, effect] = line.split(': '); else if (plain) [name, effect] = line.split('|'); else [name, stat, effect] = line.split('|');
    const n = list.length, t = n > 1 ? i / (n - 1) : 0.5;
    if (range[type] && !plain) { const [lo, hi] = range[type][r][place], v = (lo + (hi - lo) * t) * (kind === 'ranged' ? 0.85 : 1); value = type === 'feet' ? Math.round(v * 10) / 10 : Math.round(v); }
    if (type === 'one' || type === 'two') value = firsts[name] || (value || 0) + weight[place];
    if (type === 'shield') value = blocks[r] + place - (lightShields.includes(name) ? 5 : 0);
    const more = type === 'feet' && (r !== 1 || stat === 'Nimbleness') ? wide[r] : 0; if (more && r === 1) value = 0;
    const spread = n > 1 ? t - 0.5 : 0, words = [];
    if (forti) { fortitude = Math.max(1, r ? Math.ceil(value / 6) : Math.floor(value / 6)); value = fortitude * 6; if (stat === 'Fortitude') { fortitude += plus[r]; } words.push(`+${fortitude} Fortitude (${fortitude * 6} health)`); } else if (value !== null && (value || type !== 'feet')) words.push(main[type](value));
    if (more) words.push(`+${more} s for a perfect dodge`);
    const guard = armorOf({ type, name, place, rarity: r }); if (guard) words.push(`every blow does ${guard} less`);
    if (stat && !(forti && stat === 'Fortitude')) words.push(`+${plus[r]} ${stat}`); if (effect && fx[effect] !== '') words.push(fx[effect] || effect);
    items.push({ id: `${type}${kind ? '-' + kind : ''}-${rarities[r]}-${place}-${i}${first ? '' : 'b'}`, name, type, kind, rarity: r, place, value, stat, bonus: stat ? plus[r] : 0, code: effect ? does[effect] || special[effect] || null : null, effect: effect && fx[effect] !== '' ? fx[effect] || effect : null, wide: more, armor: guard, robe: type === 'chest' && /robe/i.test(name), fort: forti ? fortitude : 0, words, was, first: !!first, light: (kind === 'melee' && type !== 'two' && light.test(name)) || (type === 'shield' && lightShields.includes(name)), price: Math.round(base[place] * dear[r] * factor[type] * (1 + 0.24 * spread) / 5) * 5 });
  })));
  const slotOf = { one: 'main', two: 'main', off: 'off', comp: 'off', shield: 'off', chest: 'chest', head: 'head', feet: 'feet', charm: 'charm' };
  items.forEach((it, n) => {
    it.n = n; it.slot = slotOf[it.type]; it.stat = it.stat ? statKeys[it.stat] : null;
    if (it.light) it.words.push(`parries: answer × ${[6, 4, 3, 2, 2][it.rarity]}`);
    const plusStat = it.stat || it.fort || (it.code && it.code.stat), only = it.code ? Object.keys(it.code).every((k) => clocked.includes(k)) : true;
    it.timed = !plusStat && only && (it.type === 'feet' || (it.value === null && !!it.code));
  });
  const byId = Object.fromEntries(items.map((it) => [it.id, it])), byName = Object.fromEntries(items.map((it) => [it.name, it]));
  return { items, byId, byName, rarities, places, types, kinds, statKeys, suits, casters, range };
});
