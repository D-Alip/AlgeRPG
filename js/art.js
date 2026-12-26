/* AlgeRPG: every picture, drawn as pixel art in code. The engine is in pixel.js, the creatures of the longer road are in art-beasts.js,
   the gear is in art-gear.js. The arena does without those two and shows heroes with their old gear. */
window.TU_Art = (function () {
  'use strict';
  const { Px, ramps: C, dither, hash, tone, number, INK } = window.TU_Pixel, Beasts = window.TU_Beasts, Gear = window.TU_GearArt;
  const kept = new Map();
  const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
  const sprite = (px, cls = '', more = '') => `<img class="figure ${cls}" alt="" draggable="false" style="--w:${px.w};--h:${px.h}" src="${px.url()}" ${more}>`;

  /* ---------- the hero, with the gear that is worn ---------- */
  const mane = { fire: ['#8c3420', '#cc5c2c', '#f08c3c', '#fcc070'], straw: ['#a8702c', '#dca044', '#f6cc6c', '#fff0b0'] };
  const looks = {
    him: { skin: C.skinB, tunic: C.skinB, cloak: C.boar, trim: C.gold, hair: mane.fire },
    her: { skin: C.skinC, tunic: C.wine, cloak: C.boar, trim: C.gold, hair: mane.straw },
  };
  // The other classes. legs and arm: what they wear there
  const folk = {
    magician: {
      him: { skin: C.skinA, tunic: C.blue, cloak: C.navy, trim: C.gold, legs: C.navy, hair: ['#8c8ca4', '#b8b8c8', '#dcdce4', '#f8f8f4'] },
      her: { skin: C.skinC, tunic: C.plum, cloak: C.grape, trim: C.gold, legs: C.grape, hair: ['#1e1828', '#362a40', '#54405c', '#78607c'] },
    },
    ranger: {
      him: { skin: C.skinC, tunic: C.green, cloak: C.pine, trim: C.cloth, legs: C.wood, hair: ['#1e1620', '#38262c', '#54383a', '#745048'] },
      her: { skin: C.skinA, tunic: C.moss, cloak: C.pine, trim: C.cloth, legs: C.wood, hair: ['#7c3420', '#b4542c', '#dc7c40', '#f4a868'] },
    },
    thief: {
      him: { skin: C.skinB, tunic: ['#2a2436', '#423852', '#5c4e6c', '#7c6c88'], cloak: C.night, trim: C.red, legs: ['#241c30', '#382c46', '#4c3e5c', '#645474'], hair: ['#2c1c1c', '#4c3028', '#6c4838', '#8c6450'] },
      her: { skin: C.skinA, tunic: ['#38203c', '#583258', '#784a74', '#9c6c94'], cloak: C.night, trim: C.gold, legs: ['#241c30', '#382c46', '#4c3e5c', '#645474'], hair: ['#6c7488', '#98a4b4', '#c4d0d8', '#ecf4f4'] },
    },
    tinkerer: {
      him: { skin: C.skinB, tunic: C.cloth, cloak: C.wood, trim: C.steel, legs: ['#3a4660', '#52648a', '#7088ac', '#94accc'], hair: ['#4c2c20', '#74482c', '#9c683c', '#c08c58'] },
      her: { skin: C.skinC, tunic: C.pink, cloak: C.wood, trim: C.steel, legs: ['#3a4660', '#52648a', '#7088ac', '#94accc'], hair: ['#94341c', '#d05c24', '#f08838', '#fcb868'] },
    },
  };
  const boots = { soft: C.cloth, fox: ['#9c4030', '#dc7434', '#f6a25c', '#fff0d0'], wind: C.ice };
  const weapons = {
    club(p, x, y) { p.path([[x - 1, y + 6], [x + 2, y - 8]], 3, C.wood).path([[x + 2, y - 8], [x + 5, y - 22]], 8, C.wood).dots(C.steel[2], x + 1, y - 12, x + 6, y - 14, x + 2, y - 18, x + 7, y - 20, x + 4, y - 23).dots(C.steel[3], x + 1, y - 13, x + 2, y - 19).path([[x - 1, y + 2], [x + 1, y - 3]], 3.4, C.cloth); },
    sword(p, x, y) { p.path([[x + 1, y - 3], [x + 6, y - 25]], 4, C.steel).path([[x + 1, y - 5], [x + 5, y - 24]], 1, '#ffffff').path([[x - 4, y - 5], [x + 6, y - 2]], 2.6, C.gold).path([[x, y], [x - 1, y + 5]], 3, C.wood); },
    rapier(p, x, y) { p.path([[x + 1, y - 3], [x + 6, y - 28]], 2, C.leaf[3]).path([[x + 2, y - 10], [x - 1, y - 13]], 1, C.leaf[1]).path([[x + 4, y - 18], [x + 8, y - 20]], 1, C.leaf[1]).ell(x + 1, y - 4, 4.4, 2.8, C.leaf).ell(x + 1, y - 5, 1.6, 1.6, C.pink); },
    axe(p, x, y) { p.path([[x - 2, y + 10], [x + 4, y - 23]], 3, C.wood).poly([[x + 3, y - 25], [x + 12, y - 27], [x + 15, y - 18], [x + 11, y - 11], [x + 2, y - 15]], C.steel).path([[x + 12, y - 26], [x + 15, y - 18], [x + 11, y - 12]], 1, '#ffffff'); },
    sickle(p, x, y) { p.path([[x, y + 5], [x + 2, y - 9]], 3.4, C.wood).path([[x + 2, y - 10], [x - 2, y - 19], [x + 3, y - 26], [x + 13, y - 24]], 4, C.steel).path([[x, y - 13], [x, y - 20], [x + 5, y - 24]], 1, '#ffffff'); },
    moonsteel(p, x, y) { p.path([[x + 1, y - 3], [x + 7, y - 28]], 5, C.ice).path([[x + 2, y - 6], [x + 6, y - 26]], 1, '#ffffff').path([[x - 6, y - 8], [x, y - 2], [x + 9, y - 4]], 3, C.blue).ell(x + 1, y - 4, 1.4, 1.4, '#fff2b0').path([[x, y], [x - 1, y + 5]], 3, C.navy); },
  };
  /* ---------- the weapons of the other classes: one shape each, told apart by what they are made of ---------- */
  const star = (p, x, y, c) => p.path([[x - 2, y], [x + 2, y]], 1, c).path([[x, y - 2], [x, y + 2]], 1, c);
  const arms = {
    magician(p, x, y, id) { // a staff, with something else on top each time
      p.path([[x - 4, y + 14], [x + 1, y - 14]], 3, id === 'moonsteel' ? C.navy : id === 'rapier' ? C.leaf : C.wood);
      const [u, v] = [x + 2, y - 19];
      if (id === 'club') p.path([[x + 1, y - 14], [u - 3, v - 1], [u + 1, v - 5], [u + 5, v - 1], [u + 2, v + 2]], 2.4, C.wood);
      if (id === 'sword') p.path([[x + 1, y - 14], [u - 4, v]], 2, C.steel).path([[x + 1, y - 14], [u + 4, v]], 2, C.steel).ell(u, v - 2, 4, 4, C.blue).dots('#ffffff', u - 1, v - 4);
      if (id === 'rapier') { p.ell(u, v, 5.4, 5, C.pink).ell(u, v, 2.4, 2.2, C.gold).dots(C.leaf[3], x - 3, y, x, y - 8).path([[x - 1, y - 2], [x - 5, y - 5]], 1.6, C.leaf).path([[x + 1, y - 9], [x + 5, y - 10]], 1.6, C.leaf); }
      if (id === 'axe') p.ell(u, v - 1, 7, 6.4, C.wood).ell(u, v - 2, 5, 4.4, C.gold).ell(u - 1, v - 3, 2, 1.6, C.gold[3]).path([[x - 3, y + 2], [x + 1, y - 1]], 2, C.gold);
      if (id === 'sickle') p.path([[x + 1, y - 12], [u - 5, v - 3], [u, v - 8], [u + 6, v - 5]], 3, C.wood).path([[x + 1, y - 13], [u + 5, v + 1], [u + 7, v - 4]], 2.4, C.wood).ell(u + 1, v - 2, 2.6, 2.6, C.leaf[3]);
      if (id === 'moonsteel') { p.ell(u, v - 2, 6.6, 6.6, C.ice).ell(u + 3, v - 4, 5, 5, '#000000'); star(p, u + 3, v - 4, '#fff2b0'); }
    },
    ranger(p, x, y, id) { // a bow, drawn
      const limb = { club: C.wood, sword: C.boar, rapier: C.leaf, axe: C.gold, sickle: C.moss, moonsteel: C.ice }[id], big = id === 'axe' ? 3 : 0;
      p.path([[x - 3, y - 19 - big], [x - 9, y - 1], [x - 3, y + 14 + big]], 1, C.bone[3]);
      p.path([[x - 3, y - 19 - big], [x + 5, y - 12], [x + 6, y - 2], [x + 5, y + 7], [x - 3, y + 14 + big]], id === 'axe' ? 3.6 : 3, limb).path([[x + 6, y - 5], [x + 6, y + 1]], 3.6, C.cloth);
      if (id === 'sword' || id === 'moonsteel') p.ell(x - 3, y - 19, 1.6, 1.6, id === 'sword' ? C.steel : C.gold).ell(x - 3, y + 14, 1.6, 1.6, id === 'sword' ? C.steel : C.gold);
      if (id === 'rapier') p.dots(C.pink[2], x + 5, y - 13, x + 6, y + 8).path([[x + 5, y - 10], [x + 9, y - 13]], 1, C.leaf[1]).path([[x + 5, y + 5], [x + 9, y + 7]], 1, C.leaf[1]);
      if (id === 'sickle') p.path([[x - 3, y - 19], [x + 1, y - 22]], 1.6, C.wood).path([[x - 3, y + 14], [x + 1, y + 17]], 1.6, C.wood).ell(x + 5, y - 11, 1.4, 1.4, C.flame[2]);
      p.path([[x - 9, y - 2], [x + 13, y - 2]], 1.4, C.wood[2]).poly([[x + 12, y - 5], [x + 17, y - 2], [x + 12, y + 1]], id === 'moonsteel' ? C.ice : C.steel).path([[x - 10, y - 4], [x - 7, y - 2]], 1, C.red[2]).path([[x - 10, y], [x - 7, y - 2]], 1, C.red[2]);
    },
    thief(p, x, y, id) { // a dagger, held low
      const blade = { club: C.steel, sword: C.steel, rapier: C.leaf, axe: C.steel, sickle: C.bone, moonsteel: C.ice }[id];
      if (id === 'axe') p.poly([[x + 1, y - 4], [x + 3, y - 19], [x + 11, y - 17], [x + 8, y - 4]], blade).path([[x + 10, y - 16], [x + 8, y - 5]], 1, '#ffffff').dots(C.steel[0], x + 5, y - 15);
      else if (id === 'sickle') p.path([[x + 1, y - 3], [x + 6, y - 9], [x + 6, y - 18]], 3.4, blade).path([[x + 6, y - 10], [x + 6, y - 17]], 1, '#ffffff');
      else p.path([[x + 1, y - 3], [x + (id === 'club' ? 4 : 6), y - (id === 'club' ? 13 : id === 'moonsteel' ? 20 : 17)]], id === 'rapier' ? 2.2 : id === 'moonsteel' ? 4.4 : 3.6, blade).path([[x + 2, y - 5], [x + (id === 'club' ? 4 : 6), y - (id === 'club' ? 12 : 16)]], 1, '#ffffff');
      if (id === 'rapier') p.path([[x + 3, y - 8], [x, y - 11]], 1, C.leaf[1]).path([[x + 5, y - 13], [x + 8, y - 14]], 1, C.leaf[1]).ell(x + 1, y - 3, 3, 2, C.pink);
      else p.path([[x - 3, y - 4], [x + 5, y - 2]], 2.2, id === 'club' ? C.wood : id === 'moonsteel' ? C.blue : C.gold);
      p.path([[x, y], [x - 1, y + 5]], 3, id === 'moonsteel' ? C.navy : C.wood);
    },
    tinkerer(p, x, y, id) { // something to hit things with
      p.path([[x - 2, y + 9], [x + 3, y - 16]], 3, id === 'moonsteel' ? C.navy : id === 'club' ? C.steel : C.wood);
      const [u, v] = [x + 4, y - 19];
      if (id === 'club') p.ell(u, v - 1, 6, 5.6, C.steel).poly([[u - 2, v - 8], [u + 3, v - 8], [u + 2, v - 1], [u - 1, v - 1]], '#000000');
      if (id === 'sword') p.poly([[u - 7, v - 5], [u + 7, v - 3], [u + 6, v + 5], [u - 8, v + 3]], C.steel).path([[u - 6, v - 4], [u + 6, v - 2]], 1, '#ffffff');
      if (id === 'rapier') { p.poly([[u + 4, v - 6], [u + 9, v - 5], [u + 8, v + 5], [u + 3, v + 4]], C.steel).poly([[u - 9, v - 6], [u - 5, v - 5], [u - 6, v + 4], [u - 10, v + 3]], C.steel); for (let i = -4; i < 4; i += 2) p.path([[u + i, v - 4], [u + i + 1, v + 3]], 1, i % 4 ? C.leaf[1] : C.leaf[3]); }
      if (id === 'axe') p.poly([[u - 9, v - 7], [u + 9, v - 5], [u + 8, v + 7], [u - 10, v + 5]], C.wood).path([[u - 5, v - 6], [u - 6, v + 5]], 2, C.gold).path([[u + 5, v - 5], [u + 4, v + 6]], 2, C.gold);
      if (id === 'sickle') p.path([[u - 11, v + 4], [u - 5, v - 3], [u + 2, v - 4], [u + 10, v + 5]], 3.4, C.steel).path([[u - 8, v], [u - 3, v - 4], [u + 3, v - 4]], 1, '#ffffff').ell(u, v - 2, 2.4, 2.4, C.moss);
      if (id === 'moonsteel') { p.poly([[u - 8, v - 6], [u + 8, v - 4], [u + 7, v + 6], [u - 9, v + 4]], C.ice).path([[u - 7, v - 5], [u + 7, v - 3]], 1, '#ffffff'); star(p, u - 1, v, C.blue[0]); }
    },
  };

  /* ---------- the other heroes ---------- */
  function folkPx(cls, look, gear, k) {
    const p = new Px(52, 54, k), c = folk[cls][look], her = look === 'her', boot = gear.boot || boots[gear.boots] || ['#4a2c30', '#6b4038', '#8a5a46', '#a8745a'], mage = cls === 'magician';
    const fringe = (...pts) => p.path(pts, 3, c.hair), wide = her ? 16 : 18, left = her ? 10 : 9;
    // what hangs behind
    if (cls === 'ranger') p.path([[8, 30], [5, 14]], 5, C.wood).path([[4, 14], [2, 7]], 1, C.bone[2]).path([[6, 13], [6, 6]], 1, C.bone[2]).dots(C.red[2], 1, 6, 2, 5, 3, 6, 5, 5, 6, 4, 7, 5);
    if (cls === 'tinkerer') p.rect(3, 27, 9, 14, C.wood).rect(3, 31, 9, 2, C.gold).ell(6, 26, 3, 3, C.steel).path([[4, 27], [2, 20]], 1.6, C.steel).ell(2, 19, 2, 2, C.gold);
    else p.poly([[11, 28], [cls === 'thief' ? 7 : 4, 47], [17, 48], [21, 28]], c.cloak);
    if (her && mage) p.path([[9, 16], [6, 26], [8, 37]], 8, c.hair);
    if (cls === 'ranger' && her) p.path([[10, 20], [7, 28], [9, 36]], 5, c.hair).rect(6, 35, 5, 2, C.gold[1]);
    p.rect(12, 42, 5, 6, c.legs).rect(19, 42, 5, 6, c.legs);
    p.rect(10, 46, 8, 5, boot).rect(19, 46, 9, 5, boot).rect(19, 46, 6, 1, boot[3]).rect(11, 46, 5, 1, boot[3]);
    // the body
    if (mage) p.poly([[11, 27], [25, 27], [29, 47], [7, 47]], c.tunic).rect(8, 46, 21, 1, C.gold[2]).dots(C.gold[3], 13, 43, 22, 44, 17, 41);
    else p.ell(18, 31, wide / 2, 5, c.tunic).rect(left, 31, wide, 13, c.tunic);
    if (cls === 'ranger' && !gear.armor) p.poly([[left, 40], [left + wide, 40], [left + wide + 1, 45], [left - 1, 45]], c.tunic).path([[12, 28], [24, 40]], 2.2, C.wood).ell(18, 34, 1.4, 1.4, C.gold);
    if (cls === 'thief' && !gear.armor) p.path([[13, 28], [19, 36], [24, 28]], 1.6, c.tunic[3]).path([[11, 33], [25, 39]], 1.6, C.wood).dots(C.steel[3], 14, 35, 18, 36, 22, 38);
    if (cls === 'tinkerer' && !gear.armor) p.poly([[12, 32], [24, 32], [26, 46], [11, 46]], C.wood).path([[12, 32], [13, 27]], 1.4, C.wood[3]).path([[24, 32], [23, 27]], 1.4, C.wood[3]).rect(15, 36, 7, 4, C.wood[2]).path([[17, 36], [17, 33]], 1, C.steel[3]).path([[20, 36], [20, 34]], 1, C.gold[3]);
    if (gear.armor === 'bark') p.rect(10, 29, 16, 13, C.wood).rect(14, 30, 1, 11, C.wood[0]).rect(19, 30, 1, 11, C.wood[0]);
    if (gear.armor === 'ringmail') { p.rect(10, 29, 16, 13, C.steel); for (let y = 30; y < 41; y += 2) for (let x = 11 + (y % 4) / 2; x < 25; x += 3) p.dots(C.steel[0], x, y); }
    if (gear.armor === 'briar') p.rect(10, 29, 16, 13, C.pine).path([[10, 32], [18, 35], [25, 31]], 1.4, C.leaf[2]).path([[10, 38], [18, 40], [25, 36]], 1.4, C.leaf[2]).dots(C.pink[2], 14, 33, 21, 38);
    if (gear.chest) gear.chest(p);
    p.rect(10, 40, 16, 2, C.wood[0]).rect(17, 40, 3, 2, c.trim[2]);
    // the head
    if (mage) {
      p.ell(17.5, 18, 10.4, 10, c.hair).ell(20, 19, 8.8, 8.6, c.skin);
      if (her) fringe([13, 13], [11, 19], [12, 25]); else p.path([[10, 15], [9, 21]], 3.4, c.hair);
    } else if (cls === 'ranger') {
      p.poly([[7, 14], [3, 4], [16, 7]], c.cloak).ell(16.5, 17, 12, 12, c.cloak).ell(20.5, 19, 8.6, 8.4, c.skin).ell(20.5, 12, 7, 2.8, c.hair);
      if (her) fringe([14, 13], [13, 18], [14, 23]);
      p.path([[14, 8], [8, 2], [3, 0]], 2.4, her ? C.red : C.gold).path([[13, 8], [8, 3]], 1, '#ffffff');
    } else if (cls === 'thief') {
      p.ell(16.5, 17.5, 11.6, 11.4, c.cloak).ell(20.4, 19, 8.6, 8.4, c.skin);
      if (her) p.ell(18.5, 12, 9.4, 5, c.hair).path([[12, 12], [11, 18], [12, 24]], 3.4, c.hair).path([[20, 11], [26, 14]], 3, c.hair).poly([[4, 17], [8, 7], [20, 5], [27, 9], [18, 9], [9, 16]], c.cloak);
      else p.ell(20, 12, 7.4, 2.8, c.hair).poly([[4, 18], [7, 7], [18, 4], [28, 10], [18, 9.4], [9, 17]], c.cloak);
    } else {
      p.ell(17, 16, 11.4, 11, c.hair).ell(20, 19, 9, 8.6, c.skin);
      if (her) p.ell(7, 9, 5, 5, c.hair).ell(24, 5, 4.6, 4.4, c.hair).ell(18.6, 11, 9.4, 4, c.hair).path([[12, 13], [11, 19]], 3, c.hair);
      else p.ell(18, 10.4, 10, 4.4, c.hair, 0.6).poly([[8, 9], [11, 3], [14, 8]], c.hair).poly([[14, 8], [18, 2], [20, 8]], c.hair).poly([[20, 8], [25, 3], [26, 9]], c.hair).path([[10, 14], [10, 20]], 3, c.hair);
      p.rect(9, 11, 20, 2, C.wood[1]).ell(16.5, 11, 4, 3.6, C.gold).ell(16.5, 11, 2.4, 2.2, C.ice).ell(25, 11, 4, 3.6, C.gold).ell(25, 11, 2.4, 2.2, C.ice).dots('#ffffff', 15, 10, 24, 10);
    }
    // the face
    p.rect(20, 18, 2, 3, INK).rect(25, 18, 2, 3, INK).dots('#ffffff', 20, 18, 25, 18);
    if (cls === 'thief' && !her) p.poly([[12, 22], [28, 21], [27, 26], [20, 30], [14, 27]], C.red).path([[13, 22], [28, 21.4]], 1, C.red[3]);
    else if (!(mage && !her)) p.dots(C.pink[1], 17, 22, 18, 22, 27, 22).dots(c.skin[0], 22, 23, 23, 23);
    if (cls === 'thief' && her) p.poly([[12, 26], [27, 25], [25, 30], [13, 31]], c.trim).path([[12, 29], [6, 32], [3, 38]], 4, c.trim).dots(C.wood[0], 24, 21, 24, 22);
    if (mage && !her) p.path([[13, 22], [16, 28], [21, 29], [26, 24]], 4, c.hair).poly([[14, 25], [27, 25], [22, 41], [19, 39]], c.hair).path([[19, 23], [27, 23]], 1.6, c.hair[2]).path([[18, 16], [22, 16.4]], 1.4, c.hair[1]).path([[25, 16.4], [27, 16]], 1.4, c.hair[1]);
    if (cls === 'ranger' && !her) p.path([[14, 24], [18, 27], [24, 26.6], [27, 23.6]], 2, c.hair).path([[20, 23.4], [26, 23.4]], 1, c.hair[1]);
    if (cls === 'tinkerer' && !her) p.path([[17, 24], [21, 23], [24, 23.4], [28, 24.6]], 2.4, c.hair).dots(C.pink[1], 24, 22, 23, 22);
    if (mage && !gear.cap) p.poly([[7, 11], [29, 11], [22, 3], [10, -1], [14, 5]], c.cloak).ell(18, 11.6, 14, 2.8, c.cloak).rect(9, 8, 17, 2, C.gold[1]).dots(C.gold[3], 16, 4, 15, 5, 17, 5, 16, 6, 16, 5);
    if (gear.head) gear.head(p);
    if (gear.off) { gear.off(p, 8, 39); p.ell(8, 39, 2.6, 2.6, c.skin); }
    if (k < 1) p.dots(INK, 20, 20, 26, 20);
    // the arm and what it holds
    const drawnBow = cls === 'ranger' && (!gear.hold || gear.bow), [hx, hy] = drawnBow ? [35, 33] : [33, 37];
    if (gear.hold) gear.hold(p, hx, hy); else arms[cls](p, hx, hy, gear.weapon || 'club'); p.d = p.d.map((v) => (v === '#000000' ? null : v));
    p.path([[24, 31], [28, drawnBow ? 33 : 35], [hx - 1, hy]], her ? 5 : 5.4, gear.armor === 'ringmail' ? C.steel : c.tunic).ell(hx, hy, 2.8, 2.8, cls === 'thief' || cls === 'tinkerer' ? C.wood : c.skin);
    if (mage) p.path([[27, 33], [31, 37]], 6.4, c.tunic).path([[30, 34], [32, 40]], 1.4, C.gold[2]).ell(hx, hy, 2.8, 2.8, c.skin);
    if (drawnBow) p.path([[24, 33], [27, 32]], 4, c.tunic).ell(27, 31, 2.2, 2.2, c.skin);
    return p.outline().shadow(18, 52, 14);
  }

  function heroPx(look, gear, k = 1) {
    const p = new Px(52, 54, k), c = looks[look], boot = gear.boot || boots[gear.boots] || ['#4a2c30', '#6b4038', '#8a5a46', '#a8745a'], wild = true;
    p.poly([[10, 28], [4, 47], [17, 48], [20, 28]], c.cloak);
    p.rect(12, 42, 5, 6, wild ? c.skin : C.grape).rect(19, 42, 5, 6, wild ? c.skin : C.grape);
    p.rect(10, 46, 8, 5, boot).rect(19, 46, 9, 5, boot).rect(19, 46, 6, 1, boot[3]).rect(11, 46, 5, 1, boot[3]);
    if (wild && !gear.boots) p.rect(10, 45, 8, 2, C.bone).rect(19, 45, 8, 2, C.bone);
    p.ell(18, 31, look === 'him' ? 10 : 8.6, 5, c.tunic).rect(look === 'him' ? 9 : 10, 31, look === 'him' ? 18 : 16, 13, c.tunic);
    if (look === 'him' && !gear.armor) p.path([[11, 30], [24, 40]], 2.6, C.wood).dots(c.skin[0], 14, 35, 15, 35, 21, 34, 22, 34, 18, 38);
    if (look === 'her' && !gear.armor) p.path([[12, 30], [18, 34], [24, 30]], 1.2, C.gold[2]).dots(C.gold[2], 18, 36, 18, 38);
    if (gear.armor === 'bark') { p.rect(10, 29, 16, 13, C.wood).rect(14, 30, 1, 11, C.wood[0]).rect(19, 30, 1, 11, C.wood[0]); }
    if (gear.armor === 'ringmail') { p.rect(10, 29, 16, 13, C.steel); for (let y = 30; y < 41; y += 2) for (let x = 11 + (y % 4) / 2; x < 25; x += 3) p.dots(C.steel[0], x, y); }
    if (gear.armor === 'briar') { p.rect(10, 29, 16, 13, C.pine).path([[10, 32], [18, 35], [25, 31]], 1.4, C.leaf[2]).path([[10, 38], [18, 40], [25, 36]], 1.4, C.leaf[2]).dots(C.pink[2], 14, 33, 21, 38); }
    if (gear.chest) gear.chest(p);
    if (wild) { // a fur kilt and a fur collar
      p.poly([[9, 41], [27, 41], [28, 45], [25, 47], [23, 45], [20, 47], [17, 45], [14, 47], [11, 45], [8, 46]], C.boar);
      p.ell(18, 28.5, 11.5, 3.2, C.bone, 0.9).dots(C.bone[0], 9, 30, 13, 31, 17, 31, 22, 31, 26, 30);
    }
    p.rect(10, 40, 16, 2, c.trim[1]).rect(17, 40, 3, 2, c.trim[3]);
    if (look === 'him') { // horned helmet, red beard in a braid
      p.path([[9, 11], [3, 9], [2, 2]], 4, C.bone).path([[28, 10], [34, 8], [35, 1]], 4, C.bone);
      p.ell(16.5, 18, 11, 10.5, c.hair).ell(19.5, 18, 9, 8.6, c.skin).ell(18.5, 11, 10.6, 7.6, C.steel).rect(8, 13, 21, 3, C.steel[1]).dots(C.steel[3], 10, 14, 15, 14, 20, 14, 25, 14).rect(18, 4, 2, 9, C.steel[1]);
    }
    if (look === 'her') { // small horns, a long braid, war paint
      p.path([[11, 9], [6, 6], [6, 1]], 3.2, C.bone).path([[25, 8], [30, 6], [31, 1]], 3.2, C.bone);
      p.ell(16.5, 16, 12, 11.8, c.hair).ell(20.5, 19, 8.6, 8.4, c.skin).ell(19, 10.4, 9.4, 4, c.hair).path([[13, 12], [11.5, 17], [12, 22]], 2.6, c.hair);
      p.rect(8, 11, 21, 2, C.wood[1]).dots(C.gold[2], 18, 11, 18, 12, 19, 11, 19, 12);
      p.path([[8, 22], [5, 28], [7, 34]], 5, c.hair).rect(4, 34, 5, 2, C.gold[1]).ell(6.5, 38, 2, 2.6, c.hair).dots(c.hair[0], 6, 26, 5, 29, 7, 32);
    }
    p.rect(20, 18, 2, 3, INK).rect(25, 18, 2, 3, INK).dots('#ffffff', 20, 18, 25, 18);
    if (look === 'him') p.path([[13, 20], [15, 25], [20, 26.5], [26, 24]], 4.4, c.hair).ell(21, 27.5, 5, 4, c.hair).path([[21, 30], [21, 34]], 3.4, c.hair).rect(19, 32, 4, 1, C.gold[2]).path([[19, 23], [27, 23]], 1.6, c.hair[1]).path([[19, 16], [22, 16.6]], 1, c.hair[0]).path([[25, 16.6], [27, 16]], 1, c.hair[0]);
    else p.dots(C.pink[1], 17, 22, 18, 22, 27, 22).dots(c.skin[0], 22, 23, 23, 23);
    if (look === 'her') p.dots(C.ice[2], 19, 22, 20, 22, 21, 22, 25, 22, 26, 22, 27, 22).dots(C.ice[2], 19, 23, 26, 23);
    if (gear.head) gear.head(p);
    if (gear.off) { gear.off(p, 8, 39); p.ell(8, 39, 2.6, 2.6, c.skin); }
    if (k < 1) p.dots(INK, 20, 20, 26, 20);
    (gear.hold || weapons[gear.weapon] || weapons.club)(p, 33, 37);
    p.path([[24, 31], [28, 35], [32, 37]], look === 'him' ? 6 : 5, gear.armor === 'ringmail' ? C.steel : wild ? c.skin : c.tunic).ell(33, 37, 2.8, 2.8, c.skin);
    if (wild) p.path([[28, 33.5], [27, 37]], 1.8, C.gold[1]);
    return p.outline().shadow(18, 52, 14);
  }
  // The gear of the longer road, as something the two functions above can draw
  function worn(wear) {
    const it = (slot) => (wear[slot] ? window.TU_Items.byId[wear[slot]] : null), main = it('main'), off = it('off'), chest = it('chest'), head = it('head'), feet = it('feet');
    return { armor: chest ? 'new' : null, chest: chest && Gear.chest(chest), head: head && Gear.head(head), cap: !!head && ['hat', 'helm', 'hood'].includes(Gear.headStyle(head)), boots: feet ? 'new' : null, boot: feet && Gear.boots(feet),
      hold: main && Gear.inHand(main), bow: !!main && ['bow', 'longbow'].includes(Gear.shapeOf(main)), off: off && Gear.inHand(off) };
  }
  // h: anything with a class, a look (him or her) and what it wears. Without art-gear.js it is the old gear
  const now = (h) => !!(h.wear && Gear && window.TU_Items);
  const hero = (h, k = 1) => once(['hero', h.cls, h.look, now(h) ? Object.values(h.wear).join() : [h.gear.weapon, h.gear.armor, h.gear.boots].join(), k].join(), () => { const g = now(h) ? worn(h.wear) : h.gear; return sprite(folk[h.cls] ? folkPx(h.cls, h.look, g, k) : heroPx(h.look, g, k), 'hero-art'); });

  /* ---------- the monsters, all facing left ---------- */
  const flower = (p, x, y, c = C.pink) => p.ell(x, y, 2.4, 2.4, c[2]).dots(c[3], x - 1, y - 1, x + 1, y - 1).dots('#fcc44c', x, y);
  const shroom = (p, x, y, r = 4, cap = C.red) => { p.rect(x - 1, y, 3, r, C.bone).ell(x, y, r, r * 0.7, cap).rect(x - r + 1, y + 1, r * 2 - 2, 1, cap[0]).dots('#fff8e0', x - r * 0.4, y - 1, x + r * 0.35, y - 2); return p; };

  function boar(k = 1) {
    const p = new Px(60, 44, k), dark = [C.boar[0], C.boar[0], C.boar[1], C.boar[1]];
    p.rect(22, 32, 6, 8, dark).rect(44, 32, 6, 8, dark).path([[53, 22], [57, 18], [55, 14]], 2.4, C.boar);
    p.ell(35, 23, 19, 13, C.boar).rect(16, 33, 7, 8, C.boar).rect(37, 33, 7, 8, C.boar).rect(16, 39, 7, 2, INK).rect(37, 39, 7, 2, INK).rect(22, 39, 6, 1, INK).rect(44, 39, 6, 1, INK);
    p.path([[19, 13], [31, 9], [45, 12], [53, 21]], 4, C.pine);
    [[22, 9], [27, 6], [34, 5], [39, 6], [46, 9], [51, 15]].forEach(([x, y], i) => p.ell(x, y, 3.2, 2.4, i % 2 ? C.leaf : C.moss));
    p.ell(16, 24, 12.5, 11, C.boar).poly([[17, 14], [23, 5], [26, 15]], C.boar).dots(C.pink[1], 22, 10, 22, 11, 23, 12);
    p.ell(6, 28, 5.6, 5, C.pink).rect(3, 27, 2, 3, C.pink[0]).rect(7, 27, 2, 3, C.pink[0]).path([[13, 33], [10, 30], [11, 25]], 3, C.bone);
    p.rect(12, 20, 3, 4, INK).dots('#ffffff', 12, 20).path([[9, 17], [15, 18]], 2, C.boar[0]).dots(C.pink[1], 18, 27, 19, 27, 20, 27);
    flower(p, 31, 6); flower(p, 45, 11, C.gold); p.dots(C.red[2], 38, 10, 39, 10, 25, 11, 50, 18, 51, 18);
    return p.outline().shadow(32, 42, 24);
  }
  function troll(k = 1) {
    const p = new Px(68, 64, k);
    p.path([[56, 32], [62, 44], [59, 56]], 9, [C.moss[0], C.moss[0], C.moss[1], C.moss[1]]).rect(23, 50, 10, 10, C.moss).rect(43, 50, 10, 10, C.moss);
    p.ell(39, 38, 23, 20, C.moss).ell(32, 45, 12, 9, [C.moss[1], C.moss[2], C.moss[2], C.moss[3]]);
    p.poly([[18, 49], [60, 49], [55, 56], [22, 56]], C.wood).rect(18, 49, 42, 1, C.wood[3]);
    p.ell(41, 21, 21, 8, C.leaf, 0.7); for (let i = 0; i < 7; i++) p.rect(23 + i * 6, 25, 3, 3 + ((i * 7) % 5), C.leaf[i % 2 ? 1 : 0]);
    p.ell(24, 30, 15, 12, C.moss).path([[11, 26], [22, 23], [35, 25]], 2.6, C.moss[0]).rect(16, 28, 3, 4, INK).rect(28, 28, 3, 4, INK).dots('#ffffff', 16, 28, 28, 28);
    p.ell(21, 34, 4.6, 3.4, [C.moss[1], C.moss[2], C.moss[3], C.moss[3]]).path([[14, 39], [22, 41], [32, 38]], 1.4, INK).rect(16, 36, 2, 4, C.bone[2]).rect(28, 35, 2, 4, C.bone[2]).dots(C.pink[1], 12, 34, 13, 34, 33, 33, 34, 33);
    p.path([[44, 36], [34, 48], [21, 56]], 10, C.moss).ell(17, 56, 6.4, 5, C.moss).dots(C.bone[2], 12, 59, 15, 60, 18, 60);
    shroom(p, 36, 12, 5); shroom(p, 28, 16, 3, C.gold); p.path([[52, 18], [53, 8]], 2, C.wood).ell(57, 6, 4.4, 3, C.leaf).ell(49, 5, 3.6, 2.6, C.leaf);
    return p.outline().shadow(38, 61, 28);
  }
  function stag(k = 1) {
    const p = new Px(62, 68, k), back = [C.pale[0], C.pale[0], C.pale[1], C.pale[1]];
    p.path([[30, 47], [32, 63]], 3.4, back).path([[52, 45], [55, 63]], 3.4, back);
    p.ell(39, 41, 17.5, 10, C.pale).path([[25, 46], [24, 63]], 3.6, C.pale).path([[46, 48], [45, 63]], 3.6, C.pale).ell(56, 37, 3.4, 3, '#fbfff0');
    [[22, 63], [30, 63], [43, 63], [53, 63]].forEach(([x, y]) => p.rect(x, y, 4, 2, C.blue[0]));
    p.path([[28, 42], [23, 32], [19, 25]], 9.5, C.pale);
    const horn = (pts, w = 2.2) => p.path(pts, w, '#fbfff0');
    horn([[19, 18], [16, 11], [8, 7]]); horn([[16, 11], [18, 4]], 1.8); horn([[11, 8], [9, 2]], 1.8); horn([[23, 18], [28, 11], [37, 9]]); horn([[28, 11], [27, 4]], 1.8); horn([[33, 10], [37, 3]], 1.8);
    [[8, 7], [18, 4], [9, 2], [37, 9], [27, 4], [37, 3]].forEach(([x, y]) => p.ell(x, y, 1.6, 1.6, '#8fe0e8'));
    p.path([[23, 21], [30, 17]], 4, C.pale).ell(17, 24, 8.6, 7, C.pale).ell(9, 26, 5, 4, C.pale).dots(INK, 4, 25, 5, 25, 4, 26);
    p.rect(14, 22, 2, 4, INK).dots('#ffffff', 14, 22).dots(C.pink[2], 17, 27, 18, 27, 19, 27);
    p.path([[18, 34], [24, 39], [31, 36]], 3.6, C.leaf); flower(p, 20, 36); flower(p, 25, 39, C.gold); flower(p, 30, 37);
    p.ell(38, 36, 1.4, 1.4, '#fbfff0').ell(44, 37, 1.4, 1.4, '#fbfff0').ell(49, 40, 1.2, 1.2, '#fbfff0').ell(41, 41, 1.2, 1.2, '#fbfff0');
    return p.outline('#33385c').shadow(38, 65, 22);
  }
  function wisp(k = 1) {
    const p = new Px(34, 42, k);
    p.poly([[8, 21], [12, 10], [17, 3], [19, 10], [24, 7], [26, 21]], C.wisp).ell(17, 24, 10.5, 10, C.wisp).ell(17, 26, 7, 6.6, '#f6ffe4');
    p.rect(13, 23, 2, 4, INK).rect(19, 23, 2, 4, INK).dots('#ffffff', 13, 23, 19, 23).dots(C.pink[2], 11, 28, 12, 28, 22, 28, 23, 28).dots(INK, 16, 29, 17, 29);
    return p.outline('#2c6468').shadow(17, 40, 7);
  }
  function hare(k = 1) {
    const p = new Px(50, 50, k), fur = C.cloth, back = [fur[0], fur[0], fur[1], fur[1]];
    p.ell(44, 32, 4, 4, C.bone).rect(21, 41, 5, 5, back);
    p.ell(30, 33, 14, 10, fur).ell(36, 36, 9, 8.4, fur).path([[40, 45], [30, 45]], 4, fur).rect(16, 40, 5, 6, fur);
    p.path([[23, 17], [30, 10], [38, 8]], 5, C.leaf).path([[24, 16], [31, 10], [36, 9]], 1, C.leaf[0]).path([[17, 15], [18, 6], [23, 1]], 5, C.leaf).path([[18, 13], [19, 6], [22, 3]], 1, C.leaf[0]);
    p.ell(16, 22, 9.4, 8.4, fur).ell(9, 25, 4, 3.2, C.bone).dots(C.pink[1], 5, 24, 6, 24, 5, 25).rect(12, 19, 3, 4, INK).dots('#ffffff', 12, 19).path([[9, 17], [14, 17.6]], 1.4, fur[0]).dots(C.pink[1], 17, 25, 18, 25, 19, 25);
    [[27, 23], [35, 24], [42, 28]].forEach(([x, y], i) => { p.path([[x, y + 2], [x, y - 2]], 2, C.pine).ell(x, y - 4, 3, 2.6, C.plum).dots(C.plum[3], x - 1, y - 6, x + 1, y - 6, x, y - 5); if (i === 1) p.dots(C.leaf[2], x - 3, y, x + 3, y); });
    return p.outline().shadow(28, 47, 18);
  }
  function toad(k = 1) {
    const p = new Px(60, 48, k), skin = C.moss, dark = [skin[0], skin[0], skin[1], skin[1]];
    p.ell(48, 36, 9, 7, dark).ell(33, 29, 22, 14, skin, 0.3).ell(26, 36, 15, 6, [C.bone[0], C.bone[1], C.bone[2], C.bone[2]]);
    p.ell(46, 37, 9, 7, skin).path([[50, 43], [40, 44]], 4, skin).path([[17, 36], [15, 43], [10, 44]], 4.4, skin).path([[28, 38], [27, 44], [22, 44]], 4.4, dark);
    p.ell(13, 17, 6, 6, skin).ell(28, 15, 6, 6, skin).ell(12, 17, 3.6, 4, C.gold).ell(27, 15, 3.6, 4, C.gold).rect(11, 15, 2, 5, INK).rect(26, 13, 2, 5, INK).dots('#ffffff', 11, 15, 26, 13);
    p.path([[7, 28], [20, 31], [35, 27]], 1.4, skin[0]).dots(skin[0], 9, 24, 11, 24).dots(C.pink[1], 9, 32, 10, 32, 32, 31, 33, 31).dots(skin[3], 40, 20, 41, 20, 48, 25, 44, 28);
    shroom(p, 43, 12, 6); shroom(p, 52, 19, 4, C.gold); shroom(p, 35, 13, 3, C.pink);
    return p.outline().shadow(32, 45, 24);
  }
  function moth(k = 1) {
    const p = new Px(62, 56, k), wing = C.ice, far = [wing[0], wing[0], wing[1], wing[1]];
    p.poly([[30, 24], [38, 3], [54, 5], [46, 24]], far).poly([[32, 26], [48, 24], [56, 38], [40, 38]], far);
    p.poly([[25, 25], [26, 3], [46, 0], [50, 14], [34, 28]], wing).poly([[28, 28], [44, 26], [52, 42], [36, 47], [27, 36]], wing);
    p.ell(39, 11, 4.4, 4, C.blue).ell(39, 11, 2, 2, '#ffffff').ell(41, 36, 3.6, 3.4, C.blue).ell(41, 36, 1.6, 1.6, '#ffffff').path([[27, 24], [44, 4]], 1, '#ffffff').path([[29, 30], [46, 40]], 1, '#ffffff');
    p.path([[24, 28], [32, 38], [38, 48]], 7, C.pale); [[27, 33], [31, 38], [35, 43]].forEach(([x, y]) => p.path([[x - 2, y + 2], [x + 3, y - 1]], 1, C.pale[0]));
    p.ell(20, 26, 8, 7, C.pale).ell(24, 31, 6, 3.4, '#fbfff0').path([[17, 20], [12, 12], [5, 10]], 1.4, C.pale[1]).path([[21, 19], [19, 10], [13, 5]], 1.4, C.pale[1]).ell(5, 10, 1.6, 1.6, '#8fe0e8').ell(13, 5, 1.6, 1.6, '#8fe0e8');
    p.rect(14, 24, 4, 5, INK).dots('#ffffff', 14, 24, 15, 24).dots(C.pink[2], 19, 30, 20, 30, 13, 30);
    return p.outline('#33385c').shadow(28, 54, 10);
  }
  function bat(k = 1) {
    const p = new Px(66, 54, k), fur = C.plum, skin = C.grape;
    p.poly([[38, 22], [48, 6], [63, 4], [60, 14], [64, 22], [56, 24], [55, 33], [46, 29], [40, 34]], skin).path([[40, 24], [50, 9], [62, 5]], 2, fur).path([[48, 11], [55, 31]], 1, skin[0]).path([[50, 9], [62, 21]], 1, skin[0]);
    p.poly([[24, 22], [16, 5], [2, 1], [4, 12], [0, 20], [8, 22], [9, 31], [17, 28], [22, 34]], skin).path([[23, 24], [15, 8], [3, 2]], 2, fur).path([[16, 10], [9, 30]], 1, skin[0]).path([[14, 8], [2, 19]], 1, skin[0]);
    p.poly([[22, 14], [22, 4], [29, 11]], fur).poly([[33, 11], [40, 4], [40, 14]], fur).dots(C.pink[1], 24, 9, 24, 10, 25, 11, 38, 9, 38, 10, 37, 11);
    p.ell(31, 26, 11.5, 12, fur, 0.3).rect(24, 20, 5, 5, '#ffe898').rect(33, 20, 5, 5, '#ffe898').rect(24, 21, 2, 4, INK).rect(33, 21, 2, 4, INK).path([[23, 18], [28, 19.6]], 1.4, fur[0]).path([[34, 19.6], [39, 18]], 1.4, fur[0]).dots(C.pink[2], 30, 26, 31, 26).rect(28, 29, 2, 3, C.bone[3]).rect(32, 29, 2, 3, C.bone[3]);
    p.path([[27, 37], [28, 41]], 2, fur[0]).path([[35, 37], [34, 41]], 2, fur[0]).ell(31, 45, 8, 6.4, '#c8705c').rect(25, 40, 12, 2, C.gold).ell(31, 45, 5, 4.4, C.flame).rect(25, 49, 12, 2, C.gold);
    return p.outline();
  }
  const enemy = {
    boar: () => once('boar', () => sprite(boar())), troll: () => once('troll', () => sprite(troll())), stag: () => once('stag', () => sprite(stag())), wisp: () => once('wisp', () => sprite(wisp(), 'floaty')),
    hare: () => once('hare', () => sprite(hare())), toad: () => once('toad', () => sprite(toad())), moth: () => once('moth', () => sprite(moth(), 'floaty')), bat: () => once('bat', () => sprite(bat(), 'floaty')),
    hydra: () => once('hydra', () => { const h = Beasts.hydra(); return `<div class="figure hydra" style="--w:${h.body.w};--h:${h.body.h}">${sprite(h.stumps)}${[...h.heads.keys()].reverse().map((i) => sprite(h.heads[i], 'head', `data-head="${i}"`)).join('')}${sprite(h.body)}${sprite(h.water)}</div>`; }),
  };

  const floats = ['crow'];
  if (Beasts) for (const [id, draw] of Object.entries(Beasts.draw)) enemy[id] = () => once('beast' + id, () => sprite(draw(1), floats.includes(id) ? 'floaty' : ''));

  /* ---------- what blocks the road ---------- */
  const blocks = {
    gcf1(p) { p.path([[18, 26], [14, 15]], 4, C.wood).path([[36, 26], [40, 14]], 4, C.wood).ell(13, 12, 7, 6, C.leaf, 0.6).ell(41, 11, 8, 7, C.leaf, 0.6).path([[11, 35], [52, 35]], 17, C.wood).ell(54, 35, 5.4, 8.6, C.cloth).ell(54, 35, 3, 5, C.wood[2]).ell(54, 35, 1.4, 2.4, C.cloth[2]).ell(26, 27, 9, 2.6, C.moss, 0.5); shroom(p, 45, 25, 3); },
    gcf2(p) { p.ell(34, 40, 33, 7, C.water); [[8, 38], [22, 43], [40, 37], [52, 43]].forEach(([x, y]) => p.path([[x, y], [x + 7, y]], 1, '#eefbe4')); [[14, 36, 8], [33, 38, 9], [53, 36, 8]].forEach(([x, y, r]) => p.ell(x, y + 2, r + 1, 5, INK).ell(x, y, r, 4.4, C.stone)); p.ell(30, 35, 4, 1.4, C.leaf); },
    pair(p) { p.path([[9, 17], [33, 31], [58, 17]], 2, C.cloth).path([[9, 30], [33, 42], [58, 30]], 2, C.cloth); for (let i = 0; i < 6; i++) p.rect(14 + i * 7, 33 + [2, 6, 8, 8, 6, 2][i], 5, 6, C.wood); p.rect(5, 12, 6, 34, C.wood).rect(56, 12, 6, 34, C.wood).ell(8, 17, 5, 4.6, C.cloth).ell(59, 17, 5, 4.6, C.cloth).path([[5, 17], [11, 17]], 1, C.cloth[0]).path([[56, 17], [62, 17]], 1, C.cloth[0]); },
    tri(p) { p.ell(33, 22, 18, 14, C.pine).rect(15, 22, 36, 24, C.pine).rect(33, 9, 1, 37, INK).path([[11, 47], [11, 22], [33, 6], [55, 22], [55, 47]], 8, C.wood).path([[20, 18], [24, 27], [20, 38]], 2, C.leaf).path([[46, 16], [41, 28], [46, 40]], 2, C.leaf); flower(p, 23, 27); flower(p, 42, 29, C.gold); p.ell(30, 32, 1.6, 1.6, C.gold[2]).ell(37, 32, 1.6, 1.6, C.gold[2]); },
    sq(p) { p.ell(34, 39, 32, 8, C.water).path([[34, 42], [34, 46]], 3, C.ice[1]).path([[34, 35], [34, 10]], 4, C.ice).path([[34, 22], [24, 13]], 2.6, C.ice).path([[34, 26], [45, 15]], 2.6, C.ice).ell(23, 11, 5, 4, C.ice, 0.6).ell(46, 13, 5, 4, C.ice, 0.6).ell(34, 8, 7, 5, C.ice, 0.6).ell(14, 40, 4.4, 1.8, C.leaf).ell(55, 38, 4.4, 1.8, C.leaf); flower(p, 14, 38); },
    gsq(p) { p.poly([[4, 46], [13, 20], [24, 30], [30, 46]], C.ice).poly([[40, 46], [54, 17], [64, 46]], C.ice).poly([[21, 46], [33, 5], [46, 27], [48, 46]], C.ice).path([[32, 10], [28, 34]], 1.6, '#ffffff').path([[13, 24], [10, 38]], 1.4, '#ffffff').path([[53, 22], [49, 38]], 1.4, '#ffffff'); },
    acpair(p) { for (const [x, d] of [[10, 1], [57, -1]]) { p.path([[x, 47], [x, 15], [x + 11 * d, 12]], 3.4, C.wood).rect(x + 7 * d - (d < 0 ? 9 : 0), 15, 10, 2, C.gold).rect(x + 7 * d - (d < 0 ? 9 : 0), 17, 10, 11, C.night).rect(x + 7 * d - (d < 0 ? 9 : 0), 28, 10, 2, C.gold).ell(x + 12 * d, 23, 2, 2.6, C.flame[0]); } shroom(p, 18, 42, 3, C.flame); shroom(p, 47, 43, 3, C.flame); },
    atri(p) { p.path([[3, 32], [26, 16], [40, 34], [64, 45]], 9, C.grape).path([[3, 45], [15, 25], [36, 31], [63, 9]], 10, C.wood).path([[14, 47], [30, 39], [50, 41], [62, 30]], 6, C.wood); shroom(p, 22, 20, 4, C.flame); shroom(p, 48, 17, 3, C.flame); shroom(p, 40, 38, 3, C.flame); },
  };
  if (Beasts) Object.assign(blocks, Beasts.blocks);
  const block = (type) => once('block' + type, () => { const p = new Px(68, 50); blocks[type](p); return sprite(p.outline(), 'block'); });

  /* ---------- trees and places ---------- */
  function pine(p, x, base, h, ramp) {
    const th = Math.max(5, Math.round(h / 4.2)), max = h * 0.31, trunk = Math.max(2, Math.round(h * 0.1));
    p.rect(x - 1, base - trunk, Math.max(2, h * 0.07), trunk + 1, C.wood);
    for (let r = 0; r < h - trunk; r++) {
      const tier = Math.floor(r / th), t = (r % th) / th, hw = max * ((tier * th) / h * 0.75 + t * 0.42 + 0.07), y = base - h + r;
      for (let dx = -Math.round(hw); dx <= Math.round(hw); dx++) {
        if (t > 0.72 && Math.abs(dx) >= hw - 1 && (x + dx + r) % 2) continue;
        const s = dx / (hw || 1) + (hash(x + dx, r >> 1, 3) - 0.5) * 0.5;
        p.set(x + dx, y, t > 0.86 ? ramp[0] : s < -0.55 ? ramp[3] : s < 0 ? ramp[2] : s < 0.62 ? ramp[1] : ramp[0]);
      }
    }
  }
  function round(p, x, base, h, ramp) {
    p.rect(x - h * 0.05, base - h * 0.35, Math.max(2, h * 0.12), h * 0.36, C.wood);
    const puffs = [[0, 0.66, 0.31], [-0.24, 0.52, 0.23], [0.25, 0.54, 0.22], [0.02, 0.45, 0.24]].map(([a, b, c]) => [x + a * h, base - b * h, c * h]);
    for (let y = Math.floor(base - h); y < base - h * 0.2; y++) for (let i = Math.floor(x - h * 0.5); i <= x + h * 0.5; i++) {
      let light = -9;
      for (const [cx, cy, r] of puffs) { const nx = (i - cx) / r, ny = (y - cy) / r; if (nx * nx + ny * ny <= 1) light = Math.max(light, -(nx * 0.6 + ny * 0.9)); }
      if (light > -9) p.set(i, y, tone(ramp, light + (hash(i >> 1, y >> 1, 5) - 0.5) * 0.7));
    }
  }
  function oldTree(p, x, base, h, ramp) {
    const w = h * 0.13;
    for (let r = 0; r < h; r++) { const t = r / h, hw = w * (0.62 + Math.max(0, t - 0.75) * 3.6); for (let dx = -Math.round(hw); dx <= hw; dx++) { const s = dx / hw + (hash((x + dx) >> 1, r >> 3, 9) - 0.5) * 0.6; p.set(x + dx, base - h + r, s < -0.5 ? ramp[2] : s < 0.35 ? ramp[1] : ramp[0]); } }
    p.path([[x, base - h * 0.55], [x + w * 2.4, base - h * 0.8]], w * 0.6, ramp).path([[x, base - h * 0.45], [x - w * 2.4, base - h * 0.66]], w * 0.5, ramp);
  }
  const mix = (ramp, hex, a) => ramp.map((c) => { const f = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const A = f(c), B = f(hex); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * a).toString(16).padStart(2, '0')).join(''); });

  const autumn = ['#9c4a34', '#d0743c', '#f0a24c', '#fcd078'];
  const worlds = [
    { sky: ['#7fc0c8', '#a4d6c8', '#d4e8b8', '#fde8a8', '#fcd08c'], sun: '#fff6cc', trees: [C.leaf, C.green, autumn], grass: C.leaf, dirt: C.cloth, haze: '#c8e0b0', cloud: true, kinds: [round, pine, round] },
    { sky: ['#78b49c', '#9ccca4', '#c4deac', '#e8ecb4', '#f4ecb8'], sun: '#fffbd8', trees: [C.pine, C.green, C.moss], grass: C.moss, dirt: C.wood, haze: '#a8d0a4', cloud: true, kinds: [pine, round, pine] },
    { sky: ['#34406c', '#4a6490', '#6890ac', '#94bcbc', '#c4dcc4'], sun: '#fdfbe0', trees: [C.ice, C.pale, C.blue], grass: ['#3c5c78', '#548490', '#78aca4', '#acd4bc'], dirt: C.pale, haze: '#88b0b8', stars: true, kinds: [pine, pine, round] },
    { sky: ['#2e2044', '#50305c', '#844a68', '#bc6c6c', '#e89c74'], sun: '#ffdca0', trees: [C.grape, C.plum, C.grape], grass: ['#3c2c44', '#5c4058', '#7c5868', '#a87c74'], dirt: C.boar, haze: '#9c5c70', stars: true, kinds: [oldTree, oldTree, pine], glow: true },
  ];
  const W = 640, H = 130, LINE = 98;
  function scenePx(section, seed) {
    const p = new Px(W, H), w = worlds[section], rnd = (i, s = 0) => hash(i, seed * 17 + s, section + 1);
    for (let y = 0; y < LINE + 6; y++) for (let x = 0; x < W; x++) { const v = (y / (LINE + 6)) * (w.sky.length - 1), i = Math.floor(v); p.set(x, y, w.sky[Math.min(w.sky.length - 1, i + (v - i > dither(x, y) ? 1 : 0))]); }
    if (w.stars) for (let i = 0; i < 90; i++) p.set(rnd(i, 1) * W, 8 + rnd(i, 2) * 50, rnd(i, 3) > 0.7 ? '#ffffff' : w.sky[3]);
    const sunX = 320 + (rnd(1, 4) - 0.5) * 90;
    p.ell(sunX, 50, 15, 15, w.sky[4]).ell(sunX, 50, 11, 11, w.sun);
    if (w.cloud) for (let i = 0; i < 12; i++) { const x = i * 56 + rnd(i, 5) * 30, y = 38 + rnd(i, 6) * 18; [[0, 0, 9, 4], [8, 1, 7, 3], [-7, 1, 6, 3], [2, -3, 5, 3.4]].forEach(([a, b, c, d]) => p.ell(x + a, y + b, c, d, ['#f4ecc8', '#fffbe4', '#fffbe4', '#ffffff'])); }
    for (let x = 0; x < W; x++) { const top = 74 + Math.sin(x / 37 + seed) * 6 + Math.sin(x / 13) * 2; for (let y = Math.round(top); y < LINE + 4; y++) p.set(x, y, mix(w.trees[1], w.haze, 0.72)[y < top + 2 ? 2 : 1]); }
    const row = (gap, base, lo, hi, fade, s, skip) => { for (let i = 0; i * gap < W + gap; i++) { const x = Math.round(i * gap + rnd(i, s) * gap * 0.8); if (skip && Math.abs(x - 320) < skip) continue; const n = Math.floor(rnd(i, s + 1) * 3); w.kinds[n](p, x, base + Math.round(rnd(i, s + 2) * 3), Math.round(lo + rnd(i, s + 3) * (hi - lo)), fade ? mix(w.trees[n], w.haze, fade) : w.trees[n]); } };
    row(15, LINE + 1, 26, 44, 0.55, 10); row(27, LINE + 5, 42, 66, 0.18, 20);
    for (let y = LINE; y < H; y++) for (let x = 0; x < W; x++) {
      const edge = LINE + 2 + Math.round(Math.sin(x / 29 + seed) * 1.6), wave = Math.sin(x / 41 + seed * 2) * 2; if (y < edge) continue;
      const path = y > 109 + wave && y < 123 + wave * 0.7, n = hash(x >> 1, y >> 1, seed);
      p.set(x, y, path ? (n > 0.975 ? w.dirt[1] : n < 0.06 ? w.dirt[3] : y < 111 + wave ? w.dirt[1] : w.dirt[2]) : y === edge ? w.grass[3] : n > 0.92 ? w.grass[2] : n < 0.05 ? w.grass[0] : w.grass[1]);
    }
    for (let i = 0; i < 190; i++) { const x = Math.round(rnd(i, 30) * W), y = rnd(i, 31) > 0.5 ? 101 + Math.round(rnd(i, 32) * 6) : 125 + Math.round(rnd(i, 32) * 3); p.dots(w.grass[3], x, y, x + 1, y - 1, x + 2, y); if (i % 6 === 0) flower(p, x + 5, y, [C.pink, C.gold, C.ice, C.flame][(i / 6 + section) % 4]); }
    for (let i = 0; i < 14; i++) { const x = Math.round(rnd(i, 40) * W), y = 105 + Math.round(rnd(i, 41) * 3); if (w.glow) p.ell(x, y - 1, 6, 4, mix(C.flame, w.grass[1], 0.6)[1]); shroom(p, x, y, 3, w.glow ? C.flame : section === 2 ? C.blue : C.red); }
    if (w.glow) for (let i = 0; i < 9; i++) { const x = 30 + i * 72 + Math.round(rnd(i, 50) * 20), y = 60 + Math.round(rnd(i, 51) * 10); p.path([[x, y - 16], [x, y]], 1, C.wood[0]).ell(x, y + 3, 6, 6, '#c8705c').ell(x, y + 3, 3.4, 4, C.flame); }
    return p;
  }
  function scene(section, seed = 1) {
    const url = once(`scene${section},${seed}`, () => scenePx(section, seed).url());
    const motes = Array.from({ length: 9 }, (_, i) => `<i class="mote m${section}" style="left:${Math.round(hash(i, seed, 1) * 92 + 4)}%;bottom:${Math.round(hash(i, seed, 2) * 50 + 22)}%;animation-delay:-${(hash(i, seed, 3) * 9).toFixed(1)}s"></i>`).join('');
    return `<div class="scene" aria-hidden="true" style="background-color:${worlds[section].sky[0]};background-image:url(${url})">${motes}</div>`;
  }

  /* ---------- camp ---------- */
  function tentPx(k = 1, lit = true) {
    const p = new Px(56, 42, k);
    p.path([[28, 6], [28, 1]], 2, C.wood).poly([[4, 38], [28, 4], [52, 38]], C.cloth).poly([[28, 4], [52, 38], [38, 38]], [C.cloth[0], C.cloth[1], C.cloth[1], C.cloth[2]]).poly([[17, 38], [27, 12], [36, 38]], lit ? '#f08c3c' : C.grape[1]);
    if (lit) p.poly([[22, 38], [27, 22], [32, 38]], '#fcc44c');
    p.rect(3, 37, 50, 2, C.wood[1]);
    return p.outline();
  }
  const tent = () => once('tent', () => sprite(tentPx(), 'tent'));
  const fire = () => once('fire', () => {
    const p = new Px(24 * 4, 28);
    for (let f = 0; f < 4; f++) {
      const x = f * 24 + 12, s = [0, 2, -1, -2][f], one = new Px(24, 28);
      one.path([[4, 25], [20, 21]], 4, C.wood).path([[4, 21], [20, 25]], 4, C.wood).ell(12, 17, 6.4, 6, C.flame[0]).poly([[6, 16], [12 + s, 3 + (f % 2) * 2], [18, 16]], C.flame[0]).ell(12, 18, 4.4, 4.6, C.flame[1]).poly([[8, 17], [12 + s * 0.6, 8 + (f % 2)], [16, 17]], C.flame[1]).ell(12, 19, 2.8, 3, C.flame[2]).ell(12, 20, 1.4, 1.6, C.flame[3]);
      p.put(one.outline(), x - 12, 0);
    }
    return `<i class="fire" aria-hidden="true" style="background-image:url(${p.url()})"></i>`;
  });

  /* ---------- the map ---------- */
  /* Ten spots in each of the four places: the camp, four steps, the campfire, four more steps, the last one with a guardian.
     The road runs along the bottom to the right, then back along the top. */
  const spots = [];
  for (let q = 0; q < 4; q++) for (let j = 0; j < 10; j++) {
    const back = q > 1, x = back ? 448 - (q - 2) * 212 - j * 20.6 : 30 + q * 213 + j * 20.6, wave = Math.sin((q * 10 + j) * 1.05) * 8;
    spots.push([Math.round(x), Math.round((back ? 152 : 222) + wave)]);
  }
  spots[20] = [452, 176];
  const MW = 480, MH = 270, STEPS = 32;
  const spotOf = (step) => Math.floor(step / 8) * 10 + (step % 8) + (step % 8 < 4 ? 1 : 2);
  // where the hero stands, as parts of the map: behind a tent, not in it
  const stand = (i) => { const [x, y] = i % 10 ? spots[i] : [spots[i][0] + (i < 20 ? -14 : 12), spots[i][1] + 5]; return [(x / MW) * 100, (y / MH) * 100]; };
  function curve() {
    const out = [];
    for (let i = 0; i < spots.length - 1; i++) {
      const p = [spots[i - 1] || spots[i], spots[i], spots[i + 1], spots[i + 2] || spots[i + 1]], part = [];
      for (let t = 0; t < 1; t += 0.02) part.push([0, 1].map((a) => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t * t + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t * t * t)));
      out.push(part);
    }
    return out;
  }
  // marks: for each step 'road', 'beast', or the guardian that waits there
  function mapPx(step, marks) {
    const p = new Px(MW, MH), lanes = curve(), next = step < STEPS ? spotOf(step) : spots.length, sky = ['#7cb4b4', '#a8ccb0', '#e0d8a0', '#fcc888', '#f0a078'];
    const zone = (x, y) => { const v = Math.sin(x / 23) * 6 + (hash(x >> 2, y >> 2, 8) - 0.5) * 10; return y + v > 190 ? (x + v < 232 ? 0 : 1) : x + v > 246 ? 2 : 3; };
    for (let y = 0; y < 82; y++) for (let x = 0; x < MW; x++) { const v = (y / 82) * 4, i = Math.floor(v); p.set(x, y, sky[Math.min(4, i + (v - i > dither(x, y) ? 1 : 0))]); }
    p.ell(396, 34, 12, 12, '#fff2c0'); [[60, 26], [170, 18], [290, 30], [452, 22]].forEach(([x, y]) => [[0, 0, 13, 4], [9, 1, 9, 3], [-9, 1, 8, 3], [2, -3, 7, 4]].forEach(([a, b, c, d]) => p.ell(x + a, y + b, c, d, ['#f4dcb4', '#fff4d4', '#fff4d4', '#ffffff'])));
    [[50, 78, 44], [128, 78, 60], [226, 80, 48], [318, 78, 62], [420, 80, 50]].forEach(([x, y, h]) => p.poly([[x - h * 1.1, y + 12], [x, y - h * 0.62], [x + h * 1.1, y + 12]], ['#6c7c98', '#8498a8', '#a4b8b8']).poly([[x - h * 0.24, y - h * 0.42], [x, y - h * 0.62], [x + h * 0.24, y - h * 0.42]], '#f4f0dc'));
    for (let y = 76; y < MH; y++) for (let x = 0; x < MW; x++) { if (y < 80 + Math.sin(x / 31) * 4) continue; const g = worlds[zone(x, y)].grass, n = hash(x >> 1, y >> 1, 2); p.set(x, y, n > 0.95 ? g[2] : n < 0.03 ? g[0] : g[1]); }
    p.ell(62, 116, 46, 12, C.night[1]).ell(62, 116, 42, 9, C.night[2]).ell(330, 187, 25, 7, C.water).path([[322, 185], [332, 185]], 1, '#eefbe4').path([[334, 189], [342, 189]], 1, '#eefbe4');
    lanes.forEach((part, i) => { const done = i < next - 1; part.forEach(([x, y], j) => { if (done) p.ell(x, y + 1, 4.4, 3, C.boar[0]); else if (j % 7 < 3) p.ell(x, y, 1.8, 1.4, i === next - 1 ? '#ffe898' : C.night[1]); }); if (done) part.forEach(([x, y]) => p.ell(x, y, 3.6, 2.4, C.cloth[2])); });
    const all = lanes.flat(), things = [];
    for (let i = 0; i < 520; i++) { const x = Math.round(hash(i, 1, 4) * (MW - 8) + 4), y = Math.round(90 + hash(i, 2, 4) * 176); if (all.some(([a, b]) => Math.abs(a - x) < 17 && b - y < 13 && y - b < 27) || (Math.abs(x - 330) < 32 && Math.abs(y - 187) < 14) || (Math.abs(x - 62) < 52 && Math.abs(y - 116) < 14) || things.some((t) => Math.abs(t.x - x) < 7 && Math.abs(t.y - y) < 5)) continue; things.push({ x, y, k: hash(i, 3, 4) }); }
    things.sort((a, b) => a.y - b.y).forEach(({ x, y, k }) => { const w = worlds[zone(x, y)], n = Math.floor(k * 2.99); w.kinds[n](p, x, y, Math.round(16 + k * 12), w.trees[n]); });
    spots.forEach(([x, y], i) => {
      const part = i % 10;
      if (!part) { const t = tentPx(0.42, i <= next); p.put(t, x - t.w / 2, y - t.h + 5); return; }
      if (part === 5) { const lit = i < next; p.ell(x, y + 2, 6, 3, C.stone).ell(x, y + 1, 4.4, 2, C.night).path([[x - 4, y + 2], [x + 3, y - 1]], 1.8, C.wood).path([[x + 4, y + 2], [x - 3, y - 1]], 1.8, C.wood); if (lit) p.poly([[x - 3, y], [x, y - 9], [x + 4, y]], C.flame).ell(x, y - 1, 1.6, 2, '#fff2b0'); return; }
      const s = Math.floor(i / 10) * 8 + part - (part < 5 ? 1 : 2), done = s < step, guard = part === 9;
      if (guard && !done) { const h = marks[s] === 'hydra' && Beasts ? Beasts.hydra(0.5) : null; if (h) h.heads.slice().reverse().concat(h.body, h.water).forEach((l) => p.put(l, x - 46, y - 37)); else { const a = { boar, troll, stag }[marks[s]](0.5); p.put(a, x - a.w / 2, y - a.h + 6); } return; }
      const beast = marks[s] === 'beast', r = guard ? 7.4 : 6.4; p.ell(x, y + 1, r + 1, 5.4, INK).ell(x, y, r, 4.6, done ? C.gold : s === step ? C.flame : beast ? C.wine : C.stone);
      if (done) p.path([[x - 3, y], [x - 1, y + 2], [x + 3, y - 2]], 1.4, C.boar[0]); else if (beast) p.ell(x, y + 1, 2.2, 1.7, C.bone[3]).dots(C.bone[3], x - 3, y - 1, x - 1, y - 3, x + 1, y - 3, x + 3, y - 1); else number(p, s + 1, x, y - 2, INK);
    });
    return p;
  }
  /* step: how many are cleared, at: index of the place where the hero stands */
  function map(step, at, heroArt, marks) {
    const next = step < STEPS ? spotOf(step) : 0, pc = (x, y) => `left:${((x / MW) * 100).toFixed(2)}%;top:${((y / MH) * 100).toFixed(2)}%`;
    const names = [['The Edge', 122, 256], ['The Mosswood', 336, 256], ['The Glass Glade', 352, 106], ['The Deep Roots', 172, 106]].map(([t, x, y], i) => `<span class="place ${i > Math.min(3, Math.floor(step / 8)) ? 'far' : ''}" style="${pc(x, y)}">${t}</span>`).join('');
    const arrow = once('arrow', () => { const a = new Px(13, 12); a.poly([[1, 1], [11, 1], [6, 9]], C.gold).rect(3, 1, 7, 1, C.gold[3]); return sprite(a.outline(), 'arrow-art'); });
    const [hx, hy] = stand(at), up = step < STEPS && step % 8 === 7 ? (step === STEPS - 1 ? 42 : 34) : 12;
    return `<div class="map" role="img" aria-label="Map of Factor Forest. ${step} of ${STEPS} steps restored."><img class="ground" alt="" draggable="false" src="${once('map' + step, () => mapPx(step, marks).url(4))}">${names}
      ${step < STEPS ? `<div class="arrow" style="${pc(spots[next][0], spots[next][1] - up)}">${arrow}</div>` : ''}<div class="walker" style="left:${hx}%;top:${hy}%">${heroArt}</div></div>`;
  }

  /* ---------- icons ---------- */
  const slanted = (p, blade, w = 3) => p.path([[6, 12], [15, 3]], w, blade).path([[4, 10], [8, 14]], 2, C.gold).path([[5, 13], [2, 16]], 2.6, C.wood);
  const drawn = {
    full: (p) => { for (const [x, y, a, b] of [[2, 2, 1, 1], [16, 2, -1, 1], [2, 16, 1, -1], [16, 16, -1, -1]]) p.rect(Math.min(x, x + 5 * a), y, 6, 1, C.bone[3]).rect(x, Math.min(y, y + 5 * b), 1, 6, C.bone[3]).rect(Math.min(x, x + 5 * a), y + b, 6, 1, C.bone[2]).rect(x + a, Math.min(y, y + 5 * b), 1, 6, C.bone[2]); return p; },
    coin: (p) => p.ell(9, 9, 7, 7, C.gold).ell(9, 9, 4, 4, C.gold[1]).rect(8, 7, 2, 5, C.gold[3]),
    draught: (p) => p.ell(9, 11, 6, 5.6, C.red).rect(7, 3, 4, 4, C.ice).rect(6, 1, 6, 2, C.wood).dots('#ffffff', 6, 9, 6, 10, 7, 8),
    sand: (p) => p.poly([[4, 3], [14, 3], [9, 9]], C.gold).poly([[4, 15], [9, 9], [14, 15]], C.gold).rect(3, 1, 12, 2, C.wood).rect(3, 15, 12, 2, C.wood),
    fire: (p) => p.poly([[4, 7], [14, 7], [9, 17]], C.flame).ell(9, 8, 5.4, 3.6, C.flame).path([[9, 6], [6, 1]], 2, C.leaf[2]).path([[9, 6], [12, 1]], 2, C.leaf[1]),
    stone: (p) => p.ell(9, 10, 7, 5.6, C.stone).ell(7, 7, 4, 3, C.stone).path([[10, 7], [12, 11], [10, 14]], 1, C.stone[0]),
    feather: (p) => p.path([[4, 15], [9, 8], [15, 2]], 5.4, C.cloth).path([[2, 17], [8, 10], [14, 3]], 1, C.wood[1]),
    club: (p) => p.path([[3, 16], [8, 10]], 2.6, C.wood).path([[9, 9], [14, 4]], 6, C.wood).dots(C.steel[3], 9, 6, 13, 3, 12, 8, 15, 6), sword: (p) => slanted(p, C.steel), rapier: (p) => slanted(p, C.leaf, 1.8).ell(6, 12, 2, 2, C.pink),
    axe: (p) => p.path([[3, 16], [13, 5]], 2.4, C.wood).poly([[9, 1], [16, 2], [17, 9], [12, 8]], C.steel), sickle: (p) => p.path([[4, 16], [7, 11]], 3, C.wood).path([[7, 11], [4, 5], [10, 2], [16, 5]], 3, C.steel), moonsteel: (p) => slanted(p, C.ice, 4).ell(14, 4, 1, 1, '#ffffff'),
    bark: (p) => vest(p, C.wood).rect(8, 5, 1, 10, C.wood[0]), ringmail: (p) => vest(p, C.steel).dots(C.steel[0], 7, 7, 10, 7, 8, 10, 11, 10, 7, 13, 10, 13), briar: (p) => vest(p, C.pine).path([[5, 8], [9, 10], [13, 7]], 1.4, C.leaf[2]).dots(C.pink[2], 9, 12, 7, 6),
    soft: (p) => boot(p, C.cloth), fox: (p) => boot(p, ['#9c4030', '#dc7434', '#f6a25c', '#fff0d0']).rect(5, 2, 6, 2, '#fff0d0'), wind: (p) => boot(p, C.ice).path([[4, 7], [1, 4]], 2, '#ffffff'),
    sandcharm: (p) => cord(p).ell(9, 12, 4, 4, C.cloth), acorn: (p) => cord(p).ell(9, 13, 3.4, 4, C.gold).ell(9, 10, 4.4, 2, C.wood), candle: (p) => p.rect(7, 8, 5, 8, C.bone).ell(9, 5, 2, 3, C.flame).rect(4, 15, 11, 2, C.gold),
    ember: (p) => p.ell(9, 11, 6, 5.6, C.gold).ell(9, 11, 3.4, 3, '#000000').ell(9, 5, 3, 3, C.flame), hourglass: (p) => p.poly([[3, 3], [15, 3], [9, 9]], C.ice).poly([[3, 15], [9, 9], [15, 15]], C.gold).rect(2, 1, 14, 2, C.gold).rect(2, 15, 14, 2, C.gold),
  };
  // the skills
  Object.assign(drawn, {
    // a normal attack: melee, ranged, magic
    swords: (p) => p.path([[3, 3], [13, 13]], 2.6, C.steel).path([[15, 3], [5, 13]], 2.6, C.steel).path([[10, 15], [15, 10]], 1.8, C.gold).path([[3, 10], [8, 15]], 1.8, C.gold).path([[13, 13], [16, 16]], 2.2, C.wood).path([[5, 13], [2, 16]], 2.2, C.wood),
    bow: (p) => p.path([[4, 2], [2, 15], [16, 16]], 1, C.bone[3]).path([[4, 2], [13, 5], [16, 15]], 2.6, C.wood).path([[2, 16], [14, 4]], 1.4, C.wood[2]).poly([[12, 1], [18, 0], [17, 6]], C.steel),
    wand: (p) => { p.path([[3, 16], [11, 7]], 2.6, C.wood).ell(13, 5, 3.4, 3.4, C.blue).dots('#ffffff', 12, 4); star(p, 5, 5, C.gold[3]); star(p, 15, 13, C.gold[3]); return p; },
    // the helps of the other classes
    sight: (p) => p.poly([[1, 9], [9, 3], [17, 9], [9, 15]], C.bone).ell(9, 9, 4, 4, C.blue).ell(9, 9, 1.8, 2, INK).dots('#ffffff', 8, 8).path([[4, 3], [3, 1]], 1, C.gold[2]).path([[9, 1], [9, 0]], 1, C.gold[2]).path([[14, 3], [15, 1]], 1, C.gold[2]),
    track: (p) => p.ell(9, 12, 5, 4.2, C.wood).ell(3.4, 8, 2, 2.6, C.wood).ell(7, 4, 2, 2.8, C.wood).ell(12, 4, 2, 2.8, C.wood).ell(15.6, 8, 2, 2.6, C.wood),
    swap: (p) => p.path([[3, 7], [6, 3], [12, 3]], 2.4, C.plum).poly([[11, 0], [17, 3.5], [11, 7]], C.plum).path([[16, 11], [13, 15], [7, 15]], 2.4, C.gold).poly([[8, 11], [2, 14.5], [8, 18]], C.gold),
    bench: (p) => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.path([[9, 9], [9 + Math.cos(a) * 7.4, 9 + Math.sin(a) * 7.4]], 3, C.steel); } return p.ell(9, 9, 6, 6, C.steel).ell(9, 9, 2.6, 2.6, '#000000'); },
    // their attacks
    fireball: (p) => p.path([[1, 3], [8, 9]], 3, C.flame[0]).path([[4, 1], [10, 8]], 2.4, C.flame[1]).ell(11.6, 11.6, 6, 6, C.flame).ell(12, 12, 3, 3, C.flame[3]),
    frost: (p) => { for (const [x, y] of [[5, 5], [9, 9], [13, 13]]) p.ell(x, y, 3.4, 3.4, C.ice).ell(x, y, 1.4, 1.4, '#000000'); return p.path([[13, 2], [13, 7]], 1, C.ice[3]).path([[11, 4], [16, 5]], 1, C.ice[3]).path([[4, 11], [4, 16]], 1, C.ice[3]).path([[2, 13], [7, 14]], 1, C.ice[3]); },
    stop: (p) => p.ell(9, 9, 7.6, 7.6, C.gold).ell(9, 9, 5.6, 5.6, C.bone[3]).path([[9, 9], [9, 5]], 1.4, INK).path([[9, 9], [12, 9]], 1.4, INK).path([[2, 16], [16, 2]], 1.6, C.blue),
    chain: (p) => p.poly([[10, 0], [3, 9], [8, 9], [5, 18], [15, 7], [10, 7], [14, 0]], C.gold).path([[11, 2], [7, 8]], 1, '#ffffff').path([[15, 12], [17, 15]], 1.4, C.ice[2]).path([[2, 3], [4, 5]], 1.4, C.ice[2]),
    star: (p) => p.path([[1, 1], [8, 8]], 2.6, C.flame[1]).path([[5, 0], [10, 7]], 1.6, C.flame[2]).path([[0, 5], [7, 10]], 1.6, C.flame[2]).poly([[11.5, 5], [13.4, 9.6], [18, 10], [14.6, 13], [15.8, 17.8], [11.5, 15], [7.2, 17.8], [8.4, 13], [5, 10], [9.6, 9.6]], C.gold).dots('#ffffff', 11, 9, 10, 10),
    heart: (p) => p.ell(6.4, 7, 4, 4, C.red).ell(12.4, 7, 4, 4, C.red).poly([[2.6, 9], [16.2, 9], [9.4, 17]], C.red).path([[1, 16], [16, 2]], 1.6, C.wood[2]).poly([[13, 1], [18, 0], [17, 5]], C.steel),
    snare: (p) => p.ell(9, 10, 7.4, 6, C.wood).ell(9, 10, 5, 3.8, '#000000').poly([[3, 6], [5, 1], [6, 6]], C.leaf).poly([[8, 5], [10, 0], [11, 5]], C.leaf).poly([[13, 6], [16, 2], [16, 8]], C.leaf).poly([[4, 14], [5, 18], [7, 15]], C.leaf).poly([[11, 15], [14, 18], [14, 13]], C.leaf),
    wolf: (p) => p.poly([[2, 8], [3, 0], [8, 5]], C.stone).poly([[10, 5], [15, 0], [16, 8]], C.stone).ell(9, 9, 7, 5.6, C.stone).poly([[5, 11], [13, 11], [9, 18]], C.pale).rect(5, 8, 2, 2, C.gold[2]).rect(11, 8, 2, 2, C.gold[2]).dots(INK, 6, 9, 12, 9, 8, 16, 9, 16, 9, 17, 10, 16),
    storm: (p) => { for (const [x, y] of [[4, 2], [10, 0], [15, 4]]) p.path([[x, y], [x - 2, y + 10]], 1.4, C.wood[2]).poly([[x - 4, y + 9], [x, y + 10], [x - 3, y + 14]], C.steel).dots(C.red[2], x - 1, y, x + 1, y); return p; },
    dragon: (p) => p.path([[1, 17], [11, 7]], 2, C.wood).poly([[9, 3], [18, 0], [15, 9], [12, 6]], C.flame).ell(12, 7, 3.4, 3.4, C.red).dots(C.gold[3], 12, 6).poly([[8, 8], [3, 6], [6, 11]], C.red).poly([[11, 11], [12, 16], [8, 12]], C.red),
    stab: (p) => p.path([[4, 4], [12, 12]], 3.4, C.steel).path([[4, 4], [11, 11]], 1, '#ffffff').path([[10, 15], [15, 10]], 2.2, C.gold).path([[13, 13], [16, 16]], 2.8, C.wood).dots(C.red[2], 2, 7, 3, 10, 2, 13),
    smoke: (p) => p.ell(6, 7, 4.6, 4, C.stone).ell(12, 5.6, 5, 4.4, C.stone).ell(10, 9, 5, 3.6, C.stone).ell(9, 14, 4, 3.8, C.night).path([[11, 11], [14, 9]], 1.4, C.wood[2]).dots(C.flame[2], 15, 8),
    pocket: (p) => p.ell(9, 11.4, 6.4, 6, C.wood).poly([[5, 7], [13, 7], [15, 1], [9, 4], [3, 1]], C.wood).rect(5, 6, 8, 2, C.gold).ell(9, 12, 2.4, 2.6, C.red).rect(8, 9, 2, 1, C.bone[3]),
    cuts: (p) => { for (let i = 0; i < 4; i++) p.path([[2 + i * 4, 1 + i], [0 + i * 4.6, 16 - (3 - i)]], 1.8, i % 2 ? C.steel : C.red); return p; },
    shadow: (p) => p.ell(9, 7, 6, 6, C.night).poly([[2, 18], [4, 9], [14, 9], [16, 18]], C.night).ell(9.4, 8, 3.8, 3.4, INK).dots('#ff9c86', 7, 8, 8, 8, 11, 8, 12, 8).path([[14, 14], [18, 5]], 1.8, C.steel),
    keg: (p) => p.rect(3, 4, 12, 13, C.wood).ell(9, 4, 6, 2, C.wood[3]).rect(3, 7, 12, 2, C.steel).rect(3, 13, 12, 2, C.steel).path([[10, 4], [13, 1], [16, 2]], 1, C.bone[3]).ell(16.4, 2, 1.6, 1.6, C.flame),
    dome: (p) => p.ell(9, 13, 8, 10, C.steel).poly([[0, 14], [18, 14], [18, 19], [0, 19]], '#000000').rect(1, 13, 17, 2, C.gold).path([[9, 3], [9, 12]], 1, C.steel[0]).path([[5, 5], [4, 12]], 1, C.steel[0]).path([[13, 5], [14, 12]], 1, C.steel[0]).ell(9, 2, 1.6, 1.6, C.gold),
    turret: (p) => p.path([[5, 17], [9, 11]], 1.8, C.wood).path([[13, 17], [9, 11]], 1.8, C.wood).ell(7, 8, 4.6, 4.6, C.steel).path([[8, 7], [17, 5]], 3.4, C.steel).rect(15, 3, 3, 5, C.gold).ell(6.6, 8, 1.8, 1.8, C.gold),
    hammer: (p) => p.path([[4, 17], [9, 8]], 2.6, C.wood).poly([[2, 3], [13, 1], [14, 8], [3, 10]], C.steel).rect(5, 4, 2, 5, C.gold).ell(16, 3, 2, 1.6, C.bone[3]).ell(17, 7, 1.4, 1.2, C.bone[3]).ell(15, 0.6, 1.2, 1, C.bone[3]),
    doom: (p) => p.ell(9, 11, 7.4, 7, C.night).ell(9, 11, 4.8, 4.6, C.bone[3]).path([[9, 11], [9, 8]], 1.2, INK).path([[9, 11], [11, 12]], 1.2, INK).ell(4, 3.4, 2.4, 2, C.gold).ell(14, 3.4, 2.4, 2, C.gold).path([[9, 4], [10, 1]], 1.4, C.bone[1]).ell(11, 1, 1.6, 1.4, C.flame),
    // what flies when they hit from afar
    spark: (p) => { p.ell(9, 9, 4.4, 4.4, C.blue).ell(9, 9, 2, 2, '#ffffff'); star(p, 3, 4, C.ice[3]); star(p, 14, 14, C.ice[3]); return p; },
    arrow: (p) => p.path([[1, 9], [13, 9]], 1.6, C.wood[2]).poly([[12, 6], [18, 9], [12, 12]], C.steel).path([[1, 6], [4, 9]], 1.4, C.red[2]).path([[1, 12], [4, 9]], 1.4, C.red[2]),
    bolt: (p) => p.poly([[5, 3], [13, 3], [17, 9], [13, 15], [5, 15], [1, 9]], C.gold).ell(9, 9, 3, 3, '#000000'),
    fury: (p) => p.poly([[4, 11], [6, 4], [8, 7], [10, 0], [13, 6], [15, 11]], C.flame).ell(9.5, 12, 5.6, 5, C.flame).ell(9.5, 13.5, 2.8, 3, '#fff2b0'),
    skull: (p) => p.ell(9, 8, 7, 6.4, C.bone).rect(5, 12, 8, 5, C.bone).rect(5, 8, 3, 3, INK).rect(10, 8, 3, 3, INK).dots(INK, 9, 12, 7, 15, 7, 16, 9, 15, 9, 16, 11, 15, 11, 16).path([[10, 1], [8, 4], [10, 6]], 1, C.red[1]),
    cry: (p) => p.path([[2, 5], [4, 11], [9, 13], [13, 9]], 3, C.bone).path([[10, 11], [14, 5]], 5, C.bone).rect(3, 9, 3, 2, C.gold[1]).ell(14, 4, 3, 2, C.wood[0]).dots(C.flame[2], 10, 1, 17, 8, 18, 1),
    thirst: (p) => p.poly([[9, 1], [15, 11], [3, 11]], C.red).ell(9, 11.5, 6, 5.4, C.red).dots('#ffd8c0', 6, 10, 6, 11, 7, 12),
    whirl: (p) => p.path([[2, 12], [5, 4], [13, 3], [16, 10], [10, 15], [6, 11], [10, 8]], 2.8, C.ice).dots('#ffffff', 5, 5, 12, 3, 9, 14),
    world: (p) => p.ell(9, 10, 8, 7, C.stone).path([[11, 2], [7, 7], [12, 10], [8, 17]], 2.4, C.flame).path([[8, 7], [3, 9]], 1.2, C.flame[1]).path([[12, 10], [16, 11]], 1.2, C.flame[1]),
  });
  function vest(p, r) { return p.rect(5, 4, 9, 12, r).rect(2, 4, 4, 5, r).rect(13, 4, 4, 5, r).ell(9, 3, 2, 2, '#000000'); }
  function boot(p, r) { return p.rect(5, 2, 6, 11, r).ell(11, 13, 5, 3, r).rect(5, 15, 11, 1, C.boar[0]); }
  function cord(p) { return p.path([[3, 2], [5, 7], [9, 9], [13, 7], [15, 2]], 1.6, C.wood); }
  const icon = (name) => once('icon' + name, () => { const p = new Px(19, 19); drawn[name](p); p.d = p.d.map((c) => (c === '#000000' ? null : c)); return sprite(p.outline(), 'icon'); });

  const clean = (p) => { p.d = p.d.map((c) => (c === '#000000' ? null : c)); return p; };
  const gearIcon = (h, id) => once('gear' + id, () => sprite(clean(Gear.icon(window.TU_Items.byId[id])).outline(), 'icon'));

  // What stands beside the hero
  const palArt = {
    wolf(p) {
      p.path([[4, 9], [1, 4]], 3, C.stone).ell(11, 11, 8, 5, C.stone);
      for (const x of [5, 9, 14, 18]) p.rect(x, 14, 2, 5, C.stone);
      return p.ell(20, 8, 5, 4.6, C.stone).poly([[16, 5], [17, 0], [20, 4]], C.stone).poly([[20, 4], [23, 0], [24, 6]], C.stone).ell(25, 10, 2.6, 2, C.pale).dots(INK, 27, 9, 21, 8, 21, 7).dots(C.gold[2], 22, 7);
    },
  };
  const pal = (name) => once('pal' + name, () => { const p = palArt[name] ? new Px(29, 20) : new Px(19, 19); (palArt[name] || drawn[name])(p); p.d = p.d.map((c) => (c === '#000000' ? null : c)); return sprite(p.outline(), 'pal'); });

  /* ---------- tiles for the page ---------- */
  function tiles() {
    const wood = new Px(48, 48), grass = new Px(48, 48);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const plank = Math.floor(y / 12), n = hash((x + plank * 13) >> 3, y, 6);
      wood.set(x, y, y % 12 === 11 ? '#5c3430' : (x + plank * 19) % 48 === 0 ? '#5c3430' : y % 12 === 0 ? '#9c6248' : n > 0.8 ? '#7a4638' : '#8a5240');
      const m = hash(x >> 1, y >> 1, 12); grass.set(x, y, m > 0.9 ? C.pine[2] : m < 0.1 ? C.pine[0] : C.pine[1]);
    }
    [[8, 10], [30, 22], [18, 38], [41, 41]].forEach(([x, y]) => grass.dots(C.pine[3], x, y, x + 1, y - 1, x + 2, y));
    flower(grass, 38, 9); flower(grass, 7, 29, C.gold);
    return { wood: wood.url(), grass: grass.url() };
  }

  return { scene, hero, enemy, block, map, icon, gearIcon, pal, stand, tent, fire, tiles, MW, MH };
})();
