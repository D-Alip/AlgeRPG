/* AlgeRPG Arena: the small pictures, drawn pixel by pixel. Used by the big screen (arrows, shields, stars) and by How to play. */
window.TU_ArenaPics = (function () {
  'use strict';
  const { Px, ramps: C } = window.TU_Pixel;
  const draw = {
    arrow: (p) => p.path([[2, 7], [18, 7]], 1.6, C.wood).poly([[17, 3], [23, 7], [17, 11]], C.steel).dots(C.red[2], 2, 5, 3, 5, 2, 9, 3, 9, 4, 6, 4, 8),
    dragon: (p) => p.path([[1, 7], [17, 7]], 3, C.flame).poly([[16, 1], [24, 7], [16, 13]], C.flame).dots(C.red[1], 4, 3, 8, 11, 12, 3),
    orb: (p) => p.ell(11, 7, 6, 6, C.blue).ell(10, 6, 3, 3, C.ice).dots('#ffffff', 9, 4, 8, 5),
    frost: (p) => p.path([[4, 7], [20, 7]], 2, C.ice).path([[12, 1], [12, 13]], 2, C.ice).path([[7, 2], [17, 12]], 1.6, C.pale).path([[17, 2], [7, 12]], 1.6, C.pale),
    ghost: (p) => p.ell(12, 7, 8, 6, C.plum).ell(10, 6, 5, 4, C.pink).dots('#ffffff', 9, 5, 14, 5),
    earth: (p) => p.poly([[3, 13], [7, 3], [11, 9], [15, 1], [21, 13]], C.stone).path([[4, 13], [20, 13]], 2, C.moss),
    gear: (p) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.rect(11 + Math.cos(a) * 6 - 1, 7 + Math.sin(a) * 6 - 1, 3, 3, C.gold); } p.ell(12, 7, 5, 5, C.gold).ell(12, 7, 2, 2, C.wood); },
    wrench: (p) => p.path([[4, 12], [17, 4]], 3, C.steel).ell(18, 3.6, 4, 3.6, C.steel).rect(18, 0, 3, 3, '#000000'),
    mark: (p) => { p.ell(12, 7, 7, 7, C.red).ell(12, 7, 5, 5, C.bone).ell(12, 7, 2.6, 2.6, C.red); },
    purse: (p) => p.ell(12, 9, 6, 5, C.wood).rect(9, 2, 7, 3, C.wood).rect(8, 4, 9, 1, C.gold[2]).dots(C.gold[3], 11, 8, 12, 9, 11, 10),
    cry: (p) => p.path([[4, 4], [8, 7], [4, 10]], 2, C.red).path([[11, 2], [16, 7], [11, 12]], 2, C.flame),
    boot: (p) => p.rect(6, 1, 6, 9, C.wood).ell(13, 10, 6, 3, C.wood).rect(6, 12, 13, 1, C.boar[0]).dots(C.moss[1], 9, 11, 15, 10, 17, 11),
    bottle: (p) => p.rect(9, 5, 7, 8, C.green).rect(11, 1, 3, 4, C.green).rect(11, 0, 3, 1, C.wood[2]).dots('#ffffff', 10, 6, 10, 7),
    star: (p) => p.poly([[12, 0], [14, 5], [20, 5], [15, 8], [17, 13], [12, 10], [7, 13], [9, 8], [4, 5], [10, 5]], C.flame).dots('#ffffff', 11, 5, 12, 4),
    shield: (p) => p.poly([[4, 1], [20, 1], [19, 8], [12, 13], [5, 8]], C.steel).path([[12, 2], [12, 11]], 1.4, C.gold).path([[6, 5], [18, 5]], 1.4, C.gold),
    broken: (p) => p.poly([[4, 1], [11, 1], [9, 5], [12, 7], [10, 12], [5, 8]], C.steel).poly([[14, 1], [20, 1], [19, 8], [13, 12], [15, 7], [12, 5]], C.steel),
    eye: (p) => p.ell(12, 7, 10, 6, C.bone).ell(12, 7, 4.4, 4.4, C.blue).ell(12, 7, 2, 2, '#1c1430').dots('#ffffff', 11, 5),
    trap: (p) => p.path([[2, 11], [22, 11]], 2, C.steel).poly([[3, 10], [5, 4], [7, 10]], C.steel).poly([[8, 10], [10, 3], [12, 10]], C.steel).poly([[13, 10], [15, 3], [17, 10]], C.steel).poly([[18, 10], [20, 4], [22, 10]], C.steel),
    // For How to play
    phone: (p) => p.rect(8, 0, 10, 15, '#3b2434').rect(9, 2, 8, 10, C.bone).rect(10, 3, 6, 2, C.blue[2]).rect(10, 6, 2, 2, C.wood[2]).rect(13, 6, 2, 2, C.wood[2]).rect(10, 9, 2, 2, C.wood[2]).rect(13, 9, 2, 2, C.wood[2]).dots(C.gold[3], 12, 13, 13, 13),
    secret: (p) => p.rect(2, 3, 7, 10, C.blue).rect(9, 1, 8, 12, C.bone).rect(17, 3, 7, 10, C.red).path([[11, 4], [13, 3], [15, 5], [13, 7]], 1.4, C.plum[1]).dots(C.plum[1], 13, 10, 12, 10),
    tv: (p) => p.rect(2, 1, 21, 11, '#3b2434').rect(3, 2, 19, 9, C.blue).rect(3, 8, 19, 3, C.moss).rect(6, 5, 3, 4, C.red[2]).rect(16, 5, 3, 4, C.plum[2]).rect(8, 13, 9, 1, C.wood).dots('#ffffff', 12, 6, 11, 5, 13, 7, 13, 5, 11, 7),
    sword: (p) => p.path([[21, 1], [9, 10]], 2.6, C.steel).path([[6, 7], [11, 13]], 1.8, C.gold).path([[8, 11], [4, 14]], 2, C.wood),
    idea: (p) => p.ell(12, 6, 5.4, 5.4, C.gold).rect(10, 11, 5, 3, C.steel).path([[11, 9], [11, 6], [13, 6], [13, 9]], 0.8, C.flame).dots('#ffffff', 9, 3, 10, 3, 9, 4),
    tick: (p) => p.path([[5, 7], [10, 12], [20, 2]], 3, C.green),
    cross: (p) => p.path([[6, 2], [18, 13]], 3, C.red).path([[18, 2], [6, 13]], 3, C.red),
    heart: (p) => p.ell(9, 5, 4.4, 4.4, C.red).ell(16, 5, 4.4, 4.4, C.red).poly([[5, 7], [20, 7], [12.5, 14]], C.red).dots('#ffffff', 7, 3, 8, 3, 7, 4),
    crash: (p) => p.poly([[12, 0], [14, 4], [20, 1], [17, 6], [23, 8], [17, 9], [19, 14], [13, 11], [8, 14], [9, 9], [2, 8], [8, 6], [5, 1], [11, 4]], C.flame).ell(12.5, 7.5, 2.4, 2.4, C.bone),
    cup: (p) => p.path([[6, 3], [4, 6], [8, 8]], 1.4, C.gold).path([[19, 3], [21, 6], [17, 8]], 1.4, C.gold).poly([[7, 1], [18, 1], [16, 8], [9, 8]], C.gold).rect(12, 8, 2, 4, C.gold).rect(8, 12, 10, 2, C.wood),
    stone: (p) => p.poly([[3, 12], [5, 4], [11, 2], [9, 8], [11, 13]], C.stone).poly([[14, 2], [20, 4], [23, 12], [14, 13], [12, 8]], C.stone),
    lens: (p) => p.path([[15, 9], [21, 14]], 2.6, C.wood).ell(10, 6, 6, 6, C.gold).ell(10, 6, 4.2, 4.2, C.ice).dots('#ffffff', 8, 4, 9, 3),
    compass: (p) => p.ell(12, 7, 7, 7, C.gold).ell(12, 7, 5.2, 5.2, C.bone).poly([[12, 2], [14, 7], [10, 7]], C.red).poly([[10, 7], [14, 7], [12, 12]], C.steel),
    scale: (p) => p.path([[12, 1], [12, 13]], 1.6, C.gold).path([[4, 4], [20, 3]], 1.4, C.gold).ell(4, 9, 3.6, 2, C.steel).ell(20, 8, 3.6, 2, C.steel).rect(8, 13, 9, 1, C.wood),
  };
  const kept = {}; const pic = (n) => kept[n] || (kept[n] = (() => { const p = new Px(26, 16); draw[n](p); p.d = p.d.map((c) => (c === '#000000' ? null : c)); return p.outline().url(); })());
  return { pic };
})();
