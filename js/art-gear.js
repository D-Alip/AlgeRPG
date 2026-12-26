/* AlgeRPG: how the gear looks, in the hero's hands and as a small icon. The shape comes from the name (an axe, a staff, a jar),
   the colors from what it is made of. art.js uses it. */
window.TU_GearArt = (function () {
  'use strict';
  const { Px, ramps: C, INK } = window.TU_Pixel;
  const slate = ['#3a3c50', '#565a70', '#7c8296', '#aab2c0'], silver = ['#7c8ca4', '#b0c0cc', '#dce8e8', '#ffffff'], glass = ['#5a86a8', '#8cbccc', '#c0e4e4', '#f4fff8'], fox = ['#9c4030', '#dc7434', '#f6a25c', '#fff0d0'];
  // What it is made of, by the words in its name. The first that fits counts
  const made = [
    [/ember|fire|pyre|molten|magma|dragon|lantern|lamp|burning|coalwalker|hydra|phoenix|nine heads/i, C.flame], [/moon|star|night|unknown|shadow|dream/i, ['#3c4a8c', '#6478b8', '#a0b8dc', '#fff2b0']],
    [/frost|ice|icicle|snow|glacier|avalanche|blizzard|frozen|still/i, C.ice], [/glass|crystal|shard|mirror|prism|dew/i, glass], [/silver|pale|birch|owl|bone|stag|antler|tooth|tusk|chalk/i, C.bone],
    [/moss|fern|bog|toad|herb|spore|willow|marsh|leaf|clover/i, C.moss], [/thorn|bramble|nettle|briar|hedge/i, C.leaf], [/fox/i, fox], [/black|slate|soot|coal|grave|mole|raven|crow|bat/i, slate],
    [/gold|crown|king|sun|brass|copper|lucky|honey|coin|penny|medal/i, C.gold], [/iron|steel|chain|ring|militia|guard|veteran|temper|quarry|siege|miner|keen|duel|plate/i, C.steel],
    [/oak|ash|wood|root|heart|bark|yew|club|splinter|straw|hazel|beetle|whittled|plank|barrel/i, C.wood], [/hide|leather|wolf|bear|boar|hunter|trail|wool|patched|quilt|padded/i, C.boar],
  ];
  const stuff = (it) => (made.find(([r]) => r.test(it.name)) || [0, [C.steel, C.moss, C.ice, slate][it.place]])[1];
  const trim = (it) => [C.wood, C.leaf, C.blue, C.gold, C.red][it.rarity]; // the grip gets richer with the rarity
  const blade = (r) => (r === C.wood || r === C.boar ? C.steel : r);

  /* ---------- in the hand: x, y is where the hand is ---------- */
  const hold = {
    sword: (p, x, y, r, t) => p.path([[x + 1, y - 3], [x + 6, y - 24]], 4, blade(r)).path([[x + 1, y - 5], [x + 5, y - 23]], 1, '#ffffff').path([[x - 4, y - 5], [x + 6, y - 2]], 2.6, t).path([[x, y], [x - 1, y + 5]], 3, C.wood),
    great: (p, x, y, r, t) => p.path([[x + 1, y - 4], [x + 8, y - 31]], 6.4, blade(r)).path([[x + 2, y - 7], [x + 7, y - 29]], 1.4, '#ffffff').path([[x - 7, y - 7], [x + 8, y - 3]], 3, t).path([[x, y], [x - 2, y + 9]], 3, C.wood).ell(x - 2, y + 10, 2, 2, t),
    dagger: (p, x, y, r, t) => p.path([[x + 1, y - 3], [x + 5, y - 15]], 3.6, blade(r)).path([[x + 2, y - 5], [x + 5, y - 14]], 1, '#ffffff').path([[x - 3, y - 4], [x + 5, y - 2]], 2.2, t).path([[x, y], [x - 1, y + 5]], 3, C.wood),
    rapier: (p, x, y, r, t) => p.path([[x + 1, y - 3], [x + 6, y - 28]], 2, blade(r)).ell(x + 1, y - 4, 4.6, 3, t).ell(x + 1, y - 5, 1.6, 1.6, C.gold[3]).path([[x, y], [x - 1, y + 5]], 3, C.wood),
    axe: (p, x, y, r, t) => p.path([[x - 2, y + 7], [x + 4, y - 20]], 3, C.wood).poly([[x + 3, y - 22], [x + 11, y - 23], [x + 13, y - 16], [x + 10, y - 10], [x + 2, y - 13]], blade(r)).path([[x + 11, y - 22], [x + 13, y - 16], [x + 10, y - 11]], 1, '#ffffff').path([[x + 1, y - 12], [x + 4, y - 14]], 3.4, t),
    greataxe: (p, x, y, r, t) => p.path([[x - 3, y + 12], [x + 4, y - 24]], 3.4, C.wood).poly([[x + 3, y - 27], [x + 13, y - 30], [x + 17, y - 20], [x + 13, y - 10], [x + 2, y - 15]], blade(r)).path([[x + 13, y - 29], [x + 17, y - 20], [x + 13, y - 11]], 1, '#ffffff').poly([[x + 2, y - 25], [x - 6, y - 25], [x - 8, y - 18], [x + 1, y - 16]], blade(r)).path([[x - 1, y + 2], [x, y - 3]], 3.6, t),
    club: (p, x, y, r, t) => p.path([[x - 1, y + 6], [x + 2, y - 8]], 3, C.wood).path([[x + 2, y - 8], [x + 4, y - 18]], 7, r === C.steel ? C.wood : r).dots(C.steel[3], x + 1, y - 11, x + 6, y - 13, x + 2, y - 17, x + 6, y - 19).path([[x - 1, y + 2], [x + 1, y - 3]], 3.4, t),
    mace: (p, x, y, r, t) => { p.path([[x - 1, y + 6], [x + 3, y - 14]], 2.8, C.wood); for (const [a, b] of [[-6, -2], [6, 1], [-1, -7], [4, -6], [-4, 5]]) p.path([[x + 4, y - 18], [x + 4 + a, y - 18 + b]], 2, blade(r)); return p.ell(x + 4, y - 18, 5, 5, blade(r)).path([[x - 1, y + 1], [x, y - 2]], 3.4, t); },
    greatclub: (p, x, y, r, t) => p.path([[x - 3, y + 10], [x + 2, y - 8]], 3.6, C.wood).path([[x + 2, y - 8], [x + 6, y - 26]], 10, r === C.steel ? C.wood : r).dots(C.steel[3], x, y - 12, x + 7, y - 13, x + 1, y - 20, x + 9, y - 22, x + 4, y - 28).path([[x - 1, y + 2], [x + 1, y - 3]], 3.8, t),
    hammer: (p, x, y, r, t) => p.path([[x - 3, y + 11], [x + 4, y - 20]], 3.4, C.wood).poly([[x - 6, y - 28], [x + 14, y - 25], [x + 12, y - 14], [x - 8, y - 17]], r).path([[x - 5, y - 27], [x + 13, y - 24]], 1, '#ffffff').path([[x, y - 27], [x - 2, y - 16]], 2, t).path([[x + 9, y - 25], [x + 7, y - 15]], 2, t),
    spear: (p, x, y, r, t) => p.path([[x - 6, y + 15], [x + 5, y - 22]], 2.6, C.wood).poly([[x + 2, y - 21], [x + 8, y - 33], [x + 9, y - 19]], blade(r)).path([[x + 5, y - 22], [x + 7, y - 30]], 1, '#ffffff').path([[x + 2, y - 17], [x + 7, y - 16]], 2.4, t),
    sickle: (p, x, y, r, t) => p.path([[x, y + 5], [x + 2, y - 9]], 3.4, C.wood).path([[x + 2, y - 10], [x - 2, y - 19], [x + 3, y - 26], [x + 13, y - 24]], 4, blade(r)).path([[x, y - 13], [x, y - 20], [x + 5, y - 24]], 1, '#ffffff').path([[x + 1, y - 7], [x + 3, y - 9]], 3.4, t),
    scythe: (p, x, y, r, t) => p.path([[x - 5, y + 14], [x + 4, y - 26]], 3, C.wood).path([[x + 3, y - 27], [x + 13, y - 27], [x + 19, y - 17]], 4.4, blade(r)).path([[x + 5, y - 28], [x + 13, y - 28]], 1, '#ffffff').path([[x, y - 8], [x + 5, y - 9]], 2.6, t),
    pick: (p, x, y, r, t) => p.path([[x - 1, y + 6], [x + 3, y - 14]], 3, C.wood).path([[x - 7, y - 11], [x + 1, y - 17], [x + 7, y - 16], [x + 12, y - 9]], 3, blade(r)).path([[x, y], [x + 1, y - 3]], 3.4, t),
    bow: (p, x, y, r, t) => p.path([[x - 3, y - 19], [x - 9, y - 1], [x - 3, y + 14]], 1, C.bone[3]).path([[x - 3, y - 19], [x + 5, y - 12], [x + 6, y - 2], [x + 5, y + 7], [x - 3, y + 14]], 3, r === C.steel ? C.wood : r).path([[x + 6, y - 5], [x + 6, y + 1]], 3.6, t).path([[x - 9, y - 2], [x + 13, y - 2]], 1.4, C.wood[2]).poly([[x + 12, y - 5], [x + 17, y - 2], [x + 12, y + 1]], C.steel).path([[x - 10, y - 4], [x - 7, y - 2]], 1, C.red[2]).path([[x - 10, y], [x - 7, y - 2]], 1, C.red[2]),
    longbow: (p, x, y, r, t) => p.path([[x - 3, y - 24], [x - 9, y - 2], [x - 3, y + 17]], 1, C.bone[3]).path([[x - 3, y - 24], [x + 6, y - 14], [x + 7, y - 3], [x + 6, y + 8], [x - 3, y + 17]], 3.6, r === C.steel ? C.wood : r).path([[x + 7, y - 6], [x + 7, y + 1]], 4, t).path([[x - 9, y - 3], [x + 14, y - 3]], 1.4, C.wood[2]).poly([[x + 13, y - 6], [x + 18, y - 3], [x + 13, y]], C.steel).ell(x - 3, y - 24, 1.8, 1.8, t).ell(x - 3, y + 17, 1.8, 1.8, t),
    crossbow: (p, x, y, r, t) => p.path([[x - 8, y + 3], [x + 11, y - 6]], 4.4, C.wood).path([[x + 4, y - 17], [x + 11, y - 12], [x + 13, y - 4], [x + 10, y + 5]], 3, r).path([[x + 4, y - 17], [x - 1, y - 2], [x + 10, y + 5]], 1, C.bone[3]).path([[x - 1, y - 3], [x + 16, y - 10]], 1.4, C.steel[3]).path([[x - 7, y + 1], [x - 3, y - 1]], 3, t).path([[x - 3, y + 3], [x - 3, y + 7]], 2, C.wood),
    pistol: (p, x, y, r, t) => p.path([[x - 3, y + 1], [x + 9, y - 5]], 3.6, C.wood).path([[x + 4, y - 11], [x + 10, y - 7], [x + 9, y + 1]], 2.4, r).path([[x + 4, y - 11], [x + 2, y - 3], [x + 9, y + 1]], 1, C.bone[3]).path([[x, y - 3], [x + 12, y - 8]], 1, C.steel[3]).path([[x - 1, y], [x - 1, y + 5]], 2.6, t),
    sling: (p, x, y, r, t) => p.path([[x, y + 6], [x + 1, y - 4]], 3.4, r).path([[x + 1, y - 4], [x - 4, y - 14]], 2.8, r).path([[x + 1, y - 4], [x + 8, y - 13]], 2.8, r).path([[x - 4, y - 14], [x - 7, y - 5], [x + 8, y - 13]], 1, C.red[1]).ell(x - 7, y - 5, 2.6, 2.6, C.stone).path([[x, y + 2], [x, y - 1]], 3.6, t),
    thrown: (p, x, y, r, t) => { for (const [a, b] of [[-3, -4], [2, -6], [7, -4]]) p.path([[x, y - 1], [x + a, y + b * 2.2]], 2.4, blade(r)).path([[x + a, y + b * 2.2 + 1], [x + a, y + b * 2.2]], 1, '#ffffff'); return p.path([[x - 2, y], [x + 3, y - 1]], 2.6, t); },
    stones: (p, x, y, r) => p.ell(x + 2, y - 4, 4, 3.6, C.stone).ell(x - 2, y - 2, 3, 2.6, C.stone).ell(x + 6, y - 1, 3, 2.6, r),
    boomerang: (p, x, y, r) => p.path([[x, y - 1], [x + 4, y - 13], [x + 14, y - 16]], 5, r).path([[x + 2, y - 3], [x + 5, y - 12]], 1, '#ffffff'),
    quiver: (p, x, y, r, t) => p.path([[x - 3, y + 6], [x + 3, y - 8]], 7, r === C.steel ? C.wood : r).path([[x, y - 5], [x + 5, y - 7]], 2, t).path([[x + 2, y - 9], [x + 4, y - 17]], 1.2, C.wood[2]).path([[x + 5, y - 9], [x + 8, y - 16]], 1.2, C.wood[2]).ell(x + 4, y - 17, 1.8, 2.4, C.red).ell(x + 8, y - 16, 1.8, 2.4, C.pale),
    wand: (p, x, y, r, t) => p.path([[x - 1, y + 5], [x + 5, y - 13]], 2.6, C.wood).ell(x + 6, y - 16, 3.6, 3.6, r === C.wood ? C.leaf : r).dots('#ffffff', x + 5, y - 17).path([[x, y - 1], [x + 1, y - 3]], 3, t).dots(r[3], x + 11, y - 19, x + 1, y - 19, x + 10, y - 12),
    fork: (p, x, y, r, t) => p.path([[x, y + 4], [x + 2, y - 7]], 2.6, r).path([[x - 2, y - 17], [x - 2, y - 9], [x + 2, y - 7], [x + 7, y - 9], [x + 8, y - 18]], 2.4, r).path([[x, y], [x + 1, y - 2]], 3, t),
    staff: (p, x, y, r, t) => p.path([[x - 4, y + 14], [x + 1, y - 14]], 3, C.wood).path([[x + 1, y - 13], [x - 4, y - 19], [x + 1, y - 25]], 2, t).path([[x + 1, y - 13], [x + 8, y - 18], [x + 5, y - 25]], 2, t).ell(x + 2, y - 20, 4.6, 4.6, r === C.wood || r === C.steel ? C.blue : r).dots('#ffffff', x + 1, y - 22),
    crook: (p, x, y, r, t) => p.path([[x - 4, y + 14], [x + 1, y - 14]], 3, C.wood).path([[x + 1, y - 13], [x - 3, y - 20], [x + 1, y - 26], [x + 7, y - 24], [x + 7, y - 18], [x + 3, y - 17]], 2.6, C.wood).ell(x + 3, y - 20, 2, 2, r === C.wood ? C.leaf : r).path([[x - 1, y - 2], [x - 1, y + 1]], 3.4, t),
    cannon: (p, x, y, r, t) => p.path([[x - 9, y + 3], [x + 13, y - 7]], 9, r === C.wood ? C.steel : r).ell(x + 14, y - 7.6, 3.4, 5, t).ell(x + 14, y - 7.6, 1.8, 3, INK).path([[x - 3, y - 5], [x, y + 3]], 2, t).ell(x - 5, y - 6, 3, 3, C.gold).path([[x - 1, y + 3], [x - 1, y + 7]], 3, C.wood).ell(x + 15, y - 15, 2.4, 2, C.bone[3]).ell(x + 17, y - 19, 1.8, 1.6, C.bone[3]),
    orb: (p, x, y, r) => p.ell(x + 1, y - 7, 6.4, 6.4, r).ell(x - 1, y - 9, 2, 1.8, '#ffffff').path([[x - 3, y - 1], [x + 1, y + 1], [x + 5, y - 2]], 2, C.gold),
    jar: (p, x, y, r, t) => p.ell(x + 1, y - 6, 5.4, 6, glass).ell(x + 1, y - 4, 3.8, 3.8, r).rect(x - 2, y - 14, 6, 3, t).dots('#ffffff', x - 2, y - 8),
    pouch: (p, x, y, r, t) => p.ell(x + 1, y - 3, 5.6, 5.4, C.cloth).poly([[x - 2, y - 7], [x + 4, y - 7], [x + 6, y - 12], [x + 1, y - 9.4], [x - 4, y - 12]], C.cloth).rect(x - 2, y - 8, 6, 2, t).ell(x + 1, y - 2, 2, 2, r),
    gear: (p, x, y, r) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.path([[x + 1, y - 5], [x + 1 + Math.cos(a) * 7, y - 5 + Math.sin(a) * 7]], 2.6, r); } return p.ell(x + 1, y - 5, 5.4, 5.4, r).ell(x + 1, y - 5, 2, 2, INK); },
    coil: (p, x, y, r) => { for (let i = 0; i < 4; i++) p.path([[x - 4, y - 1 - i * 3.4], [x + 6, y - 3 - i * 3.4]], 2, r); return p.path([[x + 6, y - 14], [x + 9, y - 18]], 1.6, r).dots('#ffffff', x + 10, y - 19); },
    book: (p, x, y, r, t) => p.poly([[x - 6, y - 13], [x + 8, y - 14], [x + 8, y + 2], [x - 6, y + 3]], r === C.steel ? C.wine : r).path([[x + 7, y - 13], [x + 7, y + 1]], 1.4, C.bone[3]).path([[x - 4, y - 13], [x - 4, y + 2]], 1.6, t).ell(x + 1.5, y - 6, 2.4, 2.4, t),
    page: (p, x, y) => p.poly([[x - 5, y - 14], [x + 7, y - 15], [x + 8, y + 1], [x - 4, y + 2]], C.bone).path([[x + 4, y - 14], [x + 7, y - 11]], 1.4, C.bone[0]),
    barrel: (p, x, y, r, t) => p.ell(x, y - 3, 9, 10, C.steel).ell(x, y - 3, 8, 9, r === C.steel ? C.wood : r).path([[x - 7, y - 5], [x + 7, y - 5]], 1, C.boar[0]).path([[x - 7, y], [x + 7, y]], 1, C.boar[0]).ell(x, y - 3, 2.6, 2.8, t),
    shield: (p, x, y, r, t) => p.poly([[x - 9, y - 13], [x, y - 15], [x + 9, y - 13], [x + 8, y - 1], [x, y + 9], [x - 8, y - 1]], C.steel).poly([[x - 7, y - 11], [x, y - 13], [x + 7, y - 11], [x + 6, y - 1], [x, y + 6], [x - 6, y - 1]], r).path([[x, y - 12], [x, y + 5]], 1.6, t).path([[x - 6, y - 5], [x + 6, y - 5]], 1.6, t).dots('#ffffff', x - 5, y - 10, x - 4, y - 10),
  };
  // Which shape: by words of the name, then by kind
  const shapes = [
    [/greatsword|kingfeller/i, 'great'], [/greataxe|woodcutter's axe|oakheart|nine heads/i, 'greataxe'], [/greatclub|regret/i, 'greatclub'], [/hammer|maul|avalanche/i, 'hammer'], [/pike|spear|stake/i, 'spear'], [/scythe/i, 'scythe'], [/sickle/i, 'sickle'], [/pick$/i, 'pick'],
    [/throwing axes|hatchet|axe|rootsplitter/i, 'axe'], [/mace/i, 'mace'], [/club/i, 'club'], [/rapier|stagsong/i, 'rapier'], [/hand crossbow/i, 'pistol'], [/crossbow/i, 'crossbow'], [/longbow|goodbye|straight line|heartwood/i, 'longbow'], [/elbow|bow/i, 'bow'], [/sling/i, 'sling'],
    [/stones/i, 'stones'], [/boomerang/i, 'boomerang'], [/quiver/i, 'quiver'], [/throwing|darts|needles|spare knives|soot knives|stars$/i, 'thrown'], [/cannon|pump|thunder/i, 'cannon'], [/fork/i, 'fork'], [/crooked|shepherd|mossgrown/i, 'crook'], [/staff|equation/i, 'staff'], [/orb|globe|moon on a string/i, 'orb'],
    [/lid/i, 'barrel'], [/gear|clockwork/i, 'gear'], [/coil/i, 'coil'], [/tome|grimoire/i, 'book'], [/blank page/i, 'page'], [/bottled|spring|universe|fireworks/i, 'jar'], [/pouch|bag|salt|dust/i, 'pouch'],
    [/dagger|knife|dirk|fang|nightbloom|last word|other half|ember blade/i, 'dagger'],
  ];
  const plainShape = { 'one melee': 'sword', 'two melee': 'great', 'off melee': 'dagger', 'one ranged': 'thrown', 'two ranged': 'bow', 'off ranged': 'thrown', 'one arcane': 'wand', 'two arcane': 'staff', 'off arcane': 'orb', 'comp arcane': 'pouch' };
  function shapeOf(it) {
    if (it.type === 'shield') return /lid/i.test(it.name) ? 'barrel' : 'shield';
    if (it.kind === 'arcane' && it.type === 'one') return /fork/i.test(it.name) ? 'fork' : 'wand';
    if (/moon blade/i.test(it.name)) return 'sword';
    return (shapes.find(([r]) => r.test(it.name)) || [0, plainShape[`${it.type} ${it.kind}`] || 'sword'])[1];
  }
  const inHand = (it) => (p, x, y) => hold[shapeOf(it)](p, x, y, stuff(it), trim(it));

  /* ---------- worn: on the 52 by 54 picture of a hero ---------- */
  const styleOf = (it) => (/mail|chain|ring|scale/i.test(it.name) ? 'mail' : /coat|cloak|robe|mantle|vest|jerkin/i.test(it.name) && !/bark vest/i.test(it.name) ? 'coat' : 'plate');
  const chest = (it) => (p) => {
    const r = stuff(it), t = trim(it), style = styleOf(it); p.rect(10, 29, 16, 13, r);
    if (style === 'mail') for (let y = 30; y < 41; y += 2) for (let x = 11 + (y % 4) / 2; x < 25; x += 3) p.dots(r[0], x, y);
    if (style === 'plate') p.rect(14, 30, 1, 11, r[0]).rect(21, 30, 1, 11, r[0]).rect(11, 34, 14, 1, r[3]);
    if (style === 'coat') p.rect(17, 29, 2, 13, r[0]).dots(t[2], 16, 31, 16, 34, 16, 37).path([[11, 29], [17, 32], [25, 29]], 1.6, r[3]).poly([[10, 41], [26, 41], [28, 46], [8, 46]], r);
    if (/briar|fern/i.test(it.name)) p.path([[10, 32], [18, 35], [25, 31]], 1.4, C.leaf[2]).path([[10, 38], [18, 40], [25, 36]], 1.4, C.leaf[2]).dots(C.pink[2], 14, 33, 21, 38);
    if (it.rarity > 2) p.ell(18, 33, 2, 2, t);
  };
  const headStyle = (it) => (/mask|scarf|cowl/i.test(it.name) ? 'mask' : /circlet|crown|visor|stagcrown/i.test(it.name) ? 'crown' : /hat/i.test(it.name) ? 'hat' : /helm|iron cap/i.test(it.name) ? 'helm' : 'hood');
  const head = (it) => (p) => {
    const r = stuff(it), t = trim(it), style = headStyle(it);
    if (style === 'mask') p.poly([[12, 21], [28, 20.4], [28, 25], [21, 29], [13, 26]], r).path([[13, 21.4], [28, 21]], 1, r[3]);
    if (style === 'crown') { p.rect(9, 10, 20, 3, r); for (const x of [10, 14, 18, 22, 26]) p.poly([[x - 1, 10], [x + 1, 5], [x + 3, 10]], r); p.ell(19, 11, 1.8, 1.8, t); if (/stag|antler/i.test(it.name)) p.path([[11, 9], [6, 3], [2, 2]], 2, C.bone).path([[27, 9], [32, 3], [36, 2]], 2, C.bone); }
    if (style === 'hat') p.ell(18, 11.4, 15, 3, r).ell(18, 7, 9, 5.6, r).rect(9, 9, 18, 2, t);
    if (style === 'helm') p.ell(18, 9.6, 11.6, 8, r).rect(7, 12, 23, 3, r[1]).rect(17, 2, 2, 11, r[3]).dots(r[3], 9, 13, 14, 13, 21, 13, 26, 13);
    if (style === 'hood') p.ell(17, 10, 12, 7.6, r).path([[7, 12], [6, 20], [9, 27]], 5, r).rect(9, 12, 19, 2, r[0]).ell(26, 12, 1.6, 1.6, t);
    if (/antler/i.test(it.name)) p.path([[11, 6], [6, 1], [2, 1]], 2, C.bone).path([[25, 6], [30, 1], [34, 1]], 2, C.bone);
  };

  /* ---------- icons, 19 by 19 ---------- */
  const cord = (p) => p.path([[3, 2], [5, 7], [9, 9], [13, 7], [15, 2]], 1.6, C.wood);
  const charms = [
    [/string|thread|silk/i, (p, r) => p.ell(9, 9, 7, 6, r).path([[3, 7], [15, 11]], 1, r[0]).path([[4, 12], [14, 5]], 1, r[3]).path([[12, 14], [16, 17]], 1.4, r[1])], [/coin|penny|token|medal|seal|purse/i, (p, r) => p.ell(9, 10, 7, 7, r).ell(9, 10, 4.4, 4.4, r[1]).path([[9, 7], [9, 13]], 1.4, r[3])],
    [/pebble|stone of|warm stone/i, (p, r) => p.ell(9, 10, 7, 5.4, r === C.steel ? C.stone : r).ell(7, 8, 2, 1.4, '#ffffff')], [/berries/i, (p) => p.ell(6, 11, 4, 4, C.red).ell(12, 12, 4, 4, C.plum).ell(9, 6, 3.6, 3.6, C.red).path([[9, 4], [12, 1]], 1.4, C.leaf)],
    [/acorn/i, (p) => cord(p).ell(9, 13, 3.4, 4, C.gold).ell(9, 10, 4.4, 2, C.wood)], [/button/i, (p, r) => p.ell(9, 9, 7, 7, r).ell(9, 9, 5, 5, r[1]).dots(INK, 7, 7, 11, 7, 7, 11, 11, 11)], [/shell/i, (p) => p.ell(9, 10, 7, 6.6, C.cloth).path([[13, 14], [15, 8], [9, 5], [5, 9], [8, 12], [11, 10]], 1.4, C.wood[1])],
    [/wing|feather/i, (p, r) => p.path([[4, 15], [9, 8], [15, 2]], 5.4, r).path([[2, 17], [8, 10], [14, 3]], 1, C.wood[1])], [/bell/i, (p) => p.ell(9, 8, 5, 5.6, C.gold).rect(3, 11, 13, 3, C.gold).ell(9, 15, 2, 2, C.wood)], [/bead|prism|eye/i, (p, r) => cord(p).ell(9, 12, 5, 5, r).dots('#ffffff', 7, 10, 8, 10).ell(9, 13, 1.6, 1.6, r[0])],
    [/lamp|lantern/i, (p) => p.path([[6, 4], [9, 1], [12, 4]], 1.4, C.gold).rect(4, 4, 11, 2, C.gold).rect(5, 6, 9, 8, C.night).ell(9.4, 10, 3, 3.4, C.flame).rect(4, 14, 11, 2, C.gold)], [/candle/i, (p) => p.rect(7, 8, 5, 8, C.bone).ell(9, 5, 2, 3, C.flame).rect(4, 15, 11, 2, C.gold)],
    [/root|troll heart/i, (p, r) => p.ell(6.4, 7, 4, 4, C.moss).ell(12.4, 7, 4, 4, C.moss).poly([[2.6, 9], [16.2, 9], [9.4, 17]], r)], [/tooth|wishbone/i, (p) => p.path([[4, 2], [7, 10], [9, 16]], 3, C.bone).path([[14, 2], [11, 10], [9, 16]], 3, C.bone)], [/ring|horseshoe/i, (p, r) => p.ell(9, 11, 6, 5.6, C.gold).ell(9, 11, 3.4, 3, '#000000').ell(9, 5, 3, 3, r)],
    [/jar/i, (p) => p.rect(4, 5, 11, 12, glass).rect(4, 10, 11, 7, C.red).rect(5, 2, 9, 3, C.wood).path([[7, 13], [11, 12]], 2, INK)], [/map/i, (p) => p.poly([[2, 4], [7, 2], [12, 4], [17, 2], [17, 14], [12, 16], [7, 14], [2, 16]], C.cloth).path([[5, 12], [8, 8], [13, 10]], 1, C.red[1]).dots(C.red[1], 14, 6, 15, 7, 14, 8, 13, 7)],
    [/mirror/i, (p) => p.ell(9, 7, 6, 6.4, C.gold).ell(9, 7, 4.4, 4.8, glass).path([[7, 4], [10, 8], [8, 11]], 1, INK).path([[9, 13], [9, 17]], 2.6, C.gold)], [/hourglass|sand/i, (p) => p.poly([[3, 3], [15, 3], [9, 9]], C.ice).poly([[3, 15], [9, 9], [15, 15]], C.gold).rect(2, 1, 14, 2, C.gold).rect(2, 15, 14, 2, C.gold)], [/clock/i, (p, r) => p.ell(9, 9, 7.6, 7.6, r).ell(9, 9, 5.6, 5.6, C.bone[3]).path([[9, 9], [9, 5]], 1.4, INK).path([[9, 9], [12, 9]], 1.4, INK)],
    [/scale/i, (p) => p.poly([[3, 3], [15, 3], [16, 10], [9, 17], [2, 10]], C.plum).path([[9, 4], [9, 15]], 1, C.plum[3])], [/clover/i, (p) => p.ell(6, 6, 4, 4, C.leaf).ell(12, 6, 4, 4, C.leaf).ell(6, 12, 4, 4, C.leaf).ell(12, 12, 4, 4, C.leaf).path([[9, 9], [13, 17]], 1.4, C.pine)], [/crown/i, (p) => p.rect(3, 11, 13, 4, C.gold).poly([[3, 11], [3, 4], [7, 11]], C.gold).poly([[6, 11], [9.4, 2], [13, 11]], C.gold).poly([[12, 11], [16, 4], [16, 11]], C.gold).ell(9, 13, 1.4, 1.4, C.red)],
    [/seven/i, (p) => p.path([[4, 4], [14, 4], [8, 16]], 3, C.gold)], [/die/i, (p) => p.poly([[3, 4], [15, 3], [16, 15], [4, 16]], C.bone).dots(INK, 6, 7, 7, 7, 12, 6, 13, 6, 9, 10, 10, 10, 7, 13, 13, 12)], [/hand/i, (p) => p.ell(9, 12, 5, 5, C.skinA).path([[5, 10], [4, 4]], 2, C.skinA).path([[8, 9], [8, 2]], 2, C.skinA).path([[11, 9], [11, 2]], 2, C.skinA).path([[13, 11], [16, 7]], 2, C.skinA).ell(9, 12, 1.8, 1.8, C.gold)],
  ];
  function paint(it) {
    if (it.kind || it.type === 'shield') { // the same as in the hand, only smaller
      const shape = shapeOf(it), k = { great: 0.42, greataxe: 0.42, scythe: 0.42, spear: 0.4, longbow: 0.42, staff: 0.44, crook: 0.44, dagger: 0.72, jar: 0.72, pouch: 0.8, orb: 0.9, gear: 0.85, coil: 0.66, book: 0.72, page: 0.72, shield: 0.66, barrel: 0.74, thrown: 0.74, stones: 1, pistol: 0.74, sling: 0.7, quiver: 0.62, boomerang: 0.7, wand: 0.66, fork: 0.68, cannon: 0.6 }[shape] || 0.5;
      const big = new Px(60, 60), dot = big.d; hold[shape](big, 28, 38, stuff(it), trim(it));
      let x0 = 60, x1 = 0, y0 = 60, y1 = 0; dot.forEach((c, i) => { if (c) { const x = i % 60, y = (i / 60) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
      const z = Math.min(k, 17 / Math.max(x1 - x0 + 1, y1 - y0 + 1)), p = new Px(19 / z, 19 / z, z); hold[shape](p, 28 - (x0 + x1) / 2 + 9 / z, 38 - (y0 + y1) / 2 + 9 / z, stuff(it), trim(it)); return p;
    }
    const p = new Px(19, 19), r = stuff(it), t = trim(it);
    if (it.type === 'chest') { p.rect(5, 4, 9, 12, r).rect(2, 4, 4, 5, r).rect(13, 4, 4, 5, r).ell(9, 3, 2, 2, '#000000'); const s = styleOf(it); if (s === 'mail') p.dots(r[0], 7, 7, 10, 7, 8, 10, 11, 10, 7, 13, 10, 13); if (s === 'plate') p.rect(8, 6, 1, 9, r[0]).rect(6, 9, 7, 1, r[3]); if (s === 'coat') p.rect(9, 5, 1, 11, r[0]).dots(t[2], 7, 8, 7, 11, 7, 14); if (it.rarity > 2) p.ell(9, 8, 1.6, 1.6, t); }
    else if (it.type === 'feet') { p.rect(5, 2, 6, 11, r).ell(11, 13, 5, 3, r).rect(5, 15, 11, 1, C.boar[0]).rect(5, 2, 6, 2, t); if (/sandals|slippers|shoes/i.test(it.name)) p.rect(4, 1, 8, 7, '#000000'); if (/wind|leap|not taken|step/i.test(it.name)) p.path([[4, 7], [1, 4]], 2, '#ffffff'); }
    else if (it.type === 'head') {
      const s = headStyle(it);
      if (s === 'mask') p.poly([[2, 5], [16, 5], [15, 11], [9, 16], [3, 11]], r).ell(6, 8, 1.8, 1.6, INK).ell(12, 8, 1.8, 1.6, INK).path([[2, 5], [16, 5]], 1, r[3]); if (s === 'crown') p.rect(2, 10, 15, 4, r).poly([[2, 10], [3, 3], [6, 10]], r).poly([[6, 10], [9, 1], [12, 10]], r).poly([[12, 10], [15, 3], [16, 10]], r).ell(9, 12, 1.6, 1.6, t);
      if (s === 'hat') p.ell(9, 13, 8.4, 2.6, r).ell(9, 9, 5.4, 5, r).rect(4, 10, 11, 2, t); if (s === 'helm') p.ell(9, 9, 7, 7, r).rect(2, 9, 15, 3, r[1]).rect(4, 12, 4, 4, r).rect(11, 12, 4, 4, r).rect(8, 2, 2, 8, r[3]); if (s === 'hood') p.ell(9, 9, 7, 7.4, r).ell(10, 11, 4.4, 5, INK).rect(3, 14, 13, 2, t); if (/antler|stag/i.test(it.name)) p.path([[4, 4], [1, 0]], 1.4, C.bone).path([[14, 4], [17, 0]], 1.4, C.bone);
    } else (charms.find(([x]) => x.test(it.name)) || charms[2])[1](p, r);
    return p;
  }
  return { inHand, shapeOf, chest, head, headStyle, boots: stuff, icon: paint };
})();
