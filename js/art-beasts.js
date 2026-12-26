/* AlgeRPG: the creatures of the longer road, all facing left, drawn with the engine from pixel.js. art.js shows them. */
window.TU_Beasts = (function () {
  'use strict';
  const { Px, ramps: C, INK } = window.TU_Pixel;
  const deep = (r) => [r[0], r[0], r[1], r[1]]; // the far side of something
  const flower = (p, x, y, c = C.pink) => p.ell(x, y, 2.4, 2.4, c[2]).dots(c[3], x - 1, y - 1, x + 1, y - 1).dots('#fcc44c', x, y);
  const shroom = (p, x, y, r = 4, cap = C.red) => p.rect(x - 1, y, 3, r, C.bone).ell(x, y, r, r * 0.7, cap).rect(x - r + 1, y + 1, r * 2 - 2, 1, cap[0]).dots('#fff8e0', x - r * 0.4, y - 1);
  const eye = (p, x, y, h = 4, w = 2) => p.rect(x, y, w, h, INK).dots('#ffffff', x, y);
  const glow = (p, x, y, c = '#ffe898') => p.rect(x, y, 4, 4, c).rect(x, y + 1, 2, 3, INK);
  const ink = { cold: '#33385c', dark: '#241c30' };
  const slate = ['#3a3c50', '#565a70', '#7c8296', '#aab2c0'], clay = ['#6c3c34', '#98584a', '#c07c60', '#e0a884'], fern = ['#2f5a3c', '#4a864a', '#7cb458', '#bce07c'], glass = ['#5a86a8', '#8cbccc', '#c0e4e4', '#f4fff8'];

  const draw = {
    /* The Edge */
    hedgehog(k) {
      const p = new Px(54, 44, k);
      for (let i = 0; i < 15; i++) { const a = Math.PI * (0.96 + i * 0.072); p.path([[33 + Math.cos(a) * 13, 27 + Math.sin(a) * 11], [33 + Math.cos(a) * 21, 27 + Math.sin(a) * 19]], 2.6, i % 3 ? C.boar : C.pine); }
      p.ell(33, 27, 17, 13, C.boar, 0.5); for (const [x, y] of [[24, 19], [31, 16], [38, 18], [44, 23], [28, 24], [36, 25], [43, 30]]) p.path([[x, y + 3], [x + 2, y - 2]], 1.4, C.boar[3]);
      p.ell(31, 35, 14, 5, C.cloth).ell(16, 30, 9.4, 7.6, C.cloth).ell(22, 23, 3, 3, C.boar).ell(7, 32, 2.6, 2.4, INK).dots('#ffffff', 6, 31); eye(p, 12, 27); p.dots(C.pink[1], 17, 33, 18, 33, 19, 33);
      p.rect(20, 38, 6, 3, C.boar).rect(36, 38, 6, 3, C.boar); flower(p, 40, 12); p.ell(28, 9, 2.6, 2, C.leaf).dots(C.red[2], 46, 17, 47, 17, 46, 18);
      return p.outline().shadow(30, 41, 20);
    },
    rat(k) {
      const p = new Px(54, 44, k), f = ['#5c4c50', '#84706c', '#ac988c', '#d4c4b0'];
      p.path([[42, 34], [51, 32], [50, 22], [45, 19]], 2.4, C.pink); p.rect(24, 35, 5, 6, deep(f)).ell(33, 28, 13, 10, f).ell(38, 32, 8, 7, f).path([[41, 40], [32, 40]], 3.6, C.pink).rect(17, 34, 4, 6, f);
      p.ell(24, 12, 5, 5, f).ell(24, 12, 3, 3, C.pink).ell(16, 21, 10, 8, f).poly([[10, 17], [2, 24], [10, 28]], f).ell(3, 24, 1.8, 1.6, C.pink); eye(p, 11, 18); p.rect(6, 27, 2, 3, '#ffffff');
      p.path([[9, 25], [2, 28]], 1, f[0]).path([[9, 26], [4, 31]], 1, f[0]).ell(13, 33, 4.4, 4.6, C.gold).ell(13, 30, 5.4, 2.6, C.wood).path([[13, 28], [14, 26]], 1.4, C.wood).ell(19, 32, 2.4, 2, C.pink);
      return p.outline().shadow(28, 41, 18);
    },
    goblin(k) {
      const p = new Px(52, 56, k), w = C.wood;
      p.path([[23, 40], [20, 52]], 4, w).path([[32, 40], [34, 52]], 4, w).rect(15, 50, 8, 3, w).rect(30, 50, 8, 3, w);
      for (const x of [20, 24, 28, 32, 35]) p.path([[x, 24], [x + (x - 28) * 0.3, 43]], 3.6, x % 3 ? w : C.boar);
      p.path([[18, 33], [37, 31]], 2, C.leaf).path([[18, 38], [37, 37]], 2, C.leaf).path([[35, 28], [43, 34], [41, 42]], 3, w);
      p.ell(26, 17, 12, 9.6, C.moss).poly([[14, 14], [3, 9], [14, 21]], C.moss).poly([[37, 13], [48, 7], [38, 21]], C.moss).dots(C.pink[1], 8, 12, 9, 13, 10, 14, 43, 11, 42, 12);
      for (const [x, y, t] of [[18, 9, 16], [23, 7, 21], [29, 7, 31], [34, 9, 38]]) p.path([[x, y], [t, y - 7]], 1.8, w); p.ell(21, 1, 2.4, 1.6, C.leaf).ell(38, 2, 2.4, 1.6, C.leaf);
      glow(p, 17, 14); glow(p, 27, 14); p.path([[15, 11], [21, 13]], 1.4, C.moss[0]).path([[27, 13], [33, 11]], 1.4, C.moss[0]).path([[17, 22], [24, 23], [31, 21]], 1.4, INK).rect(19, 22, 2, 2, C.bone[3]).rect(27, 22, 2, 2, C.bone[3]);
      p.path([[20, 29], [12, 33], [10, 34]], 3, w).path([[11, 45], [8, 10]], 4, C.boar).ell(8, 9, 4.4, 5, C.boar).dots(C.boar[3], 6, 6, 10, 9, 7, 13).ell(10, 34, 2.6, 2.4, C.moss);
      return p.outline().shadow(27, 53, 16);
    },
    piglet(k) {
      const p = new Px(52, 40, k), mud = ['#4a3430', '#6a4c40', '#8a6650', '#aa8464'];
      p.path([[44, 20], [48, 16], [46, 13]], 1.8, C.pink).rect(20, 30, 5, 7, deep(C.pink)).rect(38, 30, 5, 7, deep(C.pink)).ell(31, 22, 15, 11, C.pink).rect(14, 30, 6, 7, C.pink).rect(32, 30, 6, 7, C.pink);
      p.ell(34, 28, 13, 6, mud, 0.8).ell(26, 15, 4, 2.4, mud).ell(40, 17, 3, 2.4, mud).rect(14, 34, 6, 3, mud).rect(32, 34, 6, 3, mud).rect(20, 35, 5, 2, INK).rect(38, 35, 5, 2, INK);
      p.ell(15, 21, 10, 9, C.pink).poly([[14, 13], [20, 5], [23, 14]], C.pink).poly([[8, 13], [8, 5], [14, 11]], C.pink).ell(6, 25, 4.6, 4, C.clay || clay).rect(4, 24, 1, 2, INK).rect(7, 24, 1, 2, INK); eye(p, 11, 18); p.dots('#ffffff', 11, 30, 11, 31).dots(mud[1], 18, 26, 19, 26, 19, 27).path([[9, 16], [13, 17]], 1.2, C.pink[0]);
      return p.outline().shadow(28, 38, 18);
    },
    crow(k) {
      const p = new Px(56, 48, k), f = ['#1e1c30', '#322e4a', '#4e4a6c', '#7c7c9c'];
      p.poly([[36, 26], [53, 33], [52, 39], [34, 34]], f).path([[28, 36], [27, 44]], 1.8, C.gold).path([[34, 36], [35, 44]], 1.8, C.gold).rect(23, 43, 6, 1, C.gold[1]).rect(32, 43, 6, 1, C.gold[1]);
      p.ell(29, 27, 13, 10.4, f).poly([[24, 20], [30, 3], [49, 0], [46, 9], [50, 13], [42, 18], [40, 27]], f).path([[29, 20], [45, 4]], 1, f[3]).path([[33, 23], [46, 12]], 1, f[3]);
      p.ell(18, 17, 9, 8, f).poly([[11, 14], [0, 19], [11, 22]], C.gold).path([[2, 19], [11, 18]], 1, C.gold[0]).rect(14, 13, 4, 4, '#ffe898').rect(14, 14, 2, 3, INK).path([[13, 11], [19, 13]], 1.4, f[0]).ell(4, 23, 2.4, 2.4, C.gold).dots('#ffffff', 3, 22);
      p.path([[18, 9], [21, 5]], 1.6, f).path([[21, 10], [25, 7]], 1.6, f);
      return p.outline().shadow(30, 45, 14);
    },
    /* The Mosswood */
    beetle(k) {
      const p = new Px(60, 46, k), b = ['#4c2c2c', '#74463c', '#9c6a4c', '#c89868'];
      for (const x of [22, 34, 46]) p.path([[x, 32], [x - 4, 38], [x - 6, 42]], 2.6, C.boar[0]);
      p.ell(38, 25, 20, 14, b, 0.3).path([[27, 14], [40, 18], [57, 27]], 1.4, b[0]); for (const [a, c] of [[30, 22], [38, 26], [46, 28], [34, 31]]) p.path([[a, c], [a + 6, c + 2]], 1, b[0]);
      p.ell(36, 13, 8, 2.6, C.moss, 0.6).ell(49, 18, 5, 2.2, C.moss, 0.6).ell(17, 28, 9, 7.6, C.boar); p.path([[14, 23], [9, 14], [3, 9]], 4, C.bone).path([[10, 16], [4, 17]], 2, C.bone); eye(p, 12, 26); p.path([[9, 33], [5, 36]], 2, C.boar[0]).path([[14, 34], [11, 38]], 2, C.boar[0]); shroom(p, 44, 9, 4, C.gold);
      return p.outline().shadow(32, 43, 22);
    },
    wolf(k) {
      const p = new Px(66, 52, k), f = ['#48584c', '#667a60', '#8ca078', '#c0cc9c'];
      p.path([[52, 26], [61, 22], [63, 12]], 6, f).rect(28, 36, 5, 11, deep(f)).rect(50, 35, 5, 12, deep(f));
      p.ell(38, 28, 18, 10, f, 0.4).ell(27, 28, 11, 11, f).rect(21, 36, 6, 11, f).rect(43, 35, 6, 12, f).ell(40, 19, 12, 3, C.moss, 0.7).ell(28, 17, 5, 2.4, C.leaf, 0.6);
      p.poly([[21, 13], [26, 1], [30, 14]], f).poly([[12, 12], [14, 1], [21, 11]], f).ell(18, 19, 10, 8.6, f).poly([[12, 17], [1, 22], [4, 28], [16, 28]], f).ell(2.6, 22.4, 2, 1.8, INK).path([[4, 27], [14, 27]], 1.2, INK).dots('#ffffff', 6, 28, 6, 29, 10, 28, 10, 29);
      p.rect(12, 16, 4, 4, '#ffe898').rect(12, 17, 2, 3, INK).path([[10, 13], [17, 16]], 1.6, f[0]); p.path([[33, 38], [34, 43]], 2, C.leaf).path([[45, 37], [46, 42]], 2, C.leaf); shroom(p, 45, 14, 3); flower(p, 35, 16);
      return p.outline().shadow(37, 49, 22);
    },
    snail(k) {
      const p = new Px(60, 48, k), b = ['#6c7044', '#949a5c', '#bcc47c', '#e4e8b0'];
      p.path([[8, 38], [24, 41], [44, 42], [57, 43]], 7, b).path([[10, 37], [12, 26], [14, 22]], 9, b);
      p.ell(37, 23, 17, 16, C.wood).path([[47, 34], [51, 20], [38, 9], [26, 17], [28, 29], [40, 31], [44, 22], [37, 17], [33, 22]], 2.4, C.boar[0]).path([[25, 14], [33, 9], [41, 9]], 1.4, C.wood[3]);
      p.ell(45, 9, 6, 2.6, C.moss, 0.6).path([[11, 19], [7, 9]], 1.8, b).path([[17, 18], [18, 7]], 1.8, b).ell(7, 8, 2.8, 2.8, '#ffffff').ell(18, 6, 2.8, 2.8, '#ffffff').rect(5, 7, 2, 3, INK).rect(16, 5, 2, 3, INK);
      p.path([[7, 28], [13, 29]], 1.2, b[0]).dots(C.pink[1], 16, 25, 17, 25); shroom(p, 30, 8, 3, C.pink); p.path([[4, 44], [56, 45]], 1, C.water[3]);
      return p.outline().shadow(32, 46, 24);
    },
    viper(k) {
      const p = new Px(60, 52, k), s = fern;
      p.path([[56, 41], [46, 46], [28, 45], [18, 39], [30, 33], [46, 36], [50, 30], [38, 25], [26, 28], [20, 22], [21, 14]], 7.4, s);
      for (const [x, y] of [[46, 45], [36, 46], [25, 43], [33, 33], [42, 35], [49, 31], [38, 25], [28, 27]]) p.path([[x - 2, y], [x + 1, y - 2]], 1.4, C.gold[2]);
      for (const [x, y, d] of [[52, 39, 1], [44, 26, 1], [30, 22, -1], [26, 16, 1], [40, 41, 1]]) p.path([[x, y], [x + 5 * d, y - 6]], 1.6, C.leaf).ell(x + 5 * d, y - 7, 2.4, 1.8, C.leaf);
      p.ell(16, 11, 9.4, 7, s).poly([[10, 8], [1, 12], [9, 17]], s).path([[2, 13], [11, 14]], 1, s[0]).path([[2, 14], [-1, 17]], 1, C.red[1]).path([[2, 14], [0, 19]], 1, C.red[1]).dots('#ffffff', 6, 15, 6, 16, 6, 17).rect(12, 7, 4, 4, C.gold[3]).rect(13, 7, 1, 4, INK).path([[10, 5], [17, 7]], 1.4, s[0]); p.ell(22, 5, 3, 1.8, C.leaf).ell(27, 8, 3, 1.8, C.leaf);
      return p.outline().shadow(36, 49, 22);
    },
    brute(k) {
      const p = new Px(66, 62, k), b = C.wood;
      p.path([[24, 46], [20, 57]], 9, b).path([[42, 46], [46, 57]], 9, b).path([[15, 58], [25, 58]], 4, b).path([[41, 58], [52, 58]], 4, b);
      p.poly([[17, 12], [49, 12], [53, 49], [14, 49]], b).ell(33, 12, 16.4, 5, C.cloth).ell(33, 12, 11, 3.2, C.wood[2]).ell(33, 12, 7.4, 2, C.cloth[2]).ell(33, 12, 3, 1, C.wood[1]); for (const x of [22, 30, 39, 46]) p.path([[x, 19], [x + 1, 33], [x - 1, 47]], 1, b[0]);
      p.path([[50, 24], [60, 32], [59, 45]], 8, b).ell(59, 47, 6, 5, b).path([[18, 24], [8, 32], [8, 44]], 8.4, b).ell(8, 47, 6.4, 5.4, b).dots(b[3], 5, 45, 9, 45);
      p.rect(21, 23, 6, 5, INK).rect(33, 23, 6, 5, INK).rect(22, 24, 3, 3, C.flame[2]).rect(34, 24, 3, 3, C.flame[2]).path([[18, 20], [28, 23]], 2, b[0]).path([[32, 23], [41, 20]], 2, b[0]).poly([[20, 33], [41, 32], [38, 40], [24, 40]], INK).dots(C.bone[3], 23, 34, 23, 35, 29, 34, 29, 35, 35, 33, 35, 34, 27, 39, 33, 39);
      p.path([[47, 10], [51, 3]], 2.4, b).ell(53, 3, 4, 2.6, C.leaf).ell(20, 48, 5, 2.4, C.moss, 0.5).ell(46, 47, 6, 2.6, C.moss, 0.5); shroom(p, 52, 21, 3); shroom(p, 14, 20, 3, C.gold);
      return p.outline().shadow(34, 60, 24);
    },
    /* The Glass Glade */
    fox(k) {
      const p = new Px(64, 48, k), f = ['#7c8cac', '#a8bccc', '#d4e2e0', '#fbfff4'];
      p.path([[46, 30], [57, 28], [61, 15], [55, 6]], 9, f).ell(55, 6, 4, 4, '#ffffff').rect(25, 34, 4, 10, deep(f)).rect(43, 34, 4, 10, deep(f)).ell(34, 28, 15, 8, f).path([[24, 32], [20, 44]], 4, f).path([[39, 33], [37, 44]], 4, f);
      p.path([[24, 27], [18, 21]], 9, f).poly([[18, 12], [22, 0], [26, 13]], f).poly([[9, 11], [10, 0], [17, 10]], f).dots(C.pink[2], 22, 6, 22, 7, 11, 6, 11, 7).ell(16, 17, 9, 7.4, f).poly([[11, 15], [1, 21], [12, 24]], f).ell(2, 21, 1.6, 1.6, INK).ell(13, 22, 5, 2.6, '#ffffff');
      p.rect(11, 15, 2, 3, C.blue[0]).rect(18, 15, 2, 3, C.blue[0]).dots('#8fe0e8', 11, 15, 18, 15).dots(C.pink[2], 15, 20, 21, 20); for (const [x, y] of [[8, 45], [30, 46], [52, 45]]) p.path([[x - 5, y], [x + 6, y]], 1.6, '#d4e2e0'); p.dots('#8fe0e8', 33, 24, 39, 26, 29, 29);
      return p.outline(ink.cold).shadow(32, 45, 22);
    },
    heron(k) {
      const p = new Px(56, 66, k), f = C.pale;
      p.path([[34, 40], [34, 62]], 1.8, C.blue[1]).path([[38, 40], [44, 48], [36, 51]], 1.8, C.blue[1]).path([[29, 62], [36, 62]], 1.6, C.blue[1]);
      p.poly([[36, 26], [54, 38], [52, 43], [34, 42]], f).ell(34, 34, 12, 8.6, f).poly([[26, 30], [44, 28], [52, 38], [36, 42]], C.blue).path([[30, 32], [48, 37]], 1, C.ice[3]).path([[32, 36], [46, 39]], 1, C.ice[3]);
      p.path([[25, 34], [20, 26], [26, 18], [21, 10]], 5, f).ell(18, 9, 7, 5.6, f).poly([[13, 7], [-1, 12], [13, 13]], C.gold).path([[0, 12], [12, 10]], 1, C.gold[0]).path([[20, 5], [30, 3], [38, 6]], 2, C.blue).rect(14, 7, 2, 3, INK).dots('#ffffff', 14, 7);
      for (const [x, y] of [[24, 40], [28, 43], [43, 43]]) p.poly([[x - 1, y], [x + 2, y], [x, y + 6]], C.ice); p.ell(34, 63, 14, 2, C.ice[2]);
      return p.outline(ink.cold).shadow(34, 64, 14);
    },
    crab(k) {
      const p = new Px(66, 48, k), s = ['#6a5a94', '#9080b8', '#bcb0dc', '#ece4fc'];
      for (const [x, y] of [[20, 36], [27, 39], [41, 39], [48, 36]]) p.path([[x, y - 4], [x + (x < 34 ? -6 : 6), y], [x + (x < 34 ? -8 : 8), y + 6]], 2.4, s);
      p.ell(34, 31, 17, 10, s); for (const [x, h, w] of [[24, 14, 4], [32, 20, 5], [41, 15, 4], [47, 9, 3]]) p.poly([[x - w, 26], [x - w + 1, 26 - h * 0.6], [x, 26 - h], [x + w, 26 - h * 0.5], [x + w, 26]], x === 32 ? glass : x === 41 ? C.pink : C.ice).path([[x - 1, 24], [x, 27 - h]], 1, '#ffffff');
      p.path([[19, 30], [9, 26], [8, 18]], 4, s).ell(8, 14, 7, 6, s).poly([[2, 6], [8, 13], [12, 5]], '#000000').path([[49, 30], [58, 27], [60, 20]], 3.6, s).ell(60, 17, 5, 4.6, s).poly([[56, 10], [60, 16], [64, 10]], '#000000');
      p.path([[25, 26], [22, 21]], 1.4, s).path([[33, 26], [34, 21]], 1.4, s).ell(22, 21, 2.6, 2.6, '#ffffff').ell(34, 21, 2.6, 2.6, '#ffffff').rect(20, 20, 2, 3, INK).rect(32, 20, 2, 3, INK).path([[23, 34], [28, 36], [34, 34]], 1.2, s[0]).dots(C.pink[2], 19, 32, 38, 32);
      p.d = p.d.map((c) => (c === '#000000' ? null : c)); return p.outline(ink.cold).shadow(34, 45, 22);
    },
    owl(k) {
      const p = new Px(58, 58, k), f = ['#a08c84', '#ccbca8', '#ece0c8', '#fffcec'];
      p.poly([[38, 22], [56, 12], [57, 30], [50, 42], [38, 42]], f).path([[42, 26], [54, 18]], 1, f[0]).path([[43, 32], [54, 27]], 1, f[0]).poly([[20, 22], [2, 10], [1, 29], [9, 42], [20, 42]], f).path([[16, 26], [5, 17]], 1, f[0]).path([[15, 32], [4, 27]], 1, f[0]);
      p.ell(29, 34, 14, 16, f).poly([[16, 14], [14, 3], [24, 9]], f).poly([[34, 9], [44, 3], [42, 14]], f).ell(29, 18, 15, 12, f).ell(23, 19, 7, 7, '#fffcec').ell(35, 19, 7, 7, '#fffcec').ell(23, 19, 4.4, 4.6, C.gold).ell(35, 19, 4.4, 4.6, C.gold).rect(21, 17, 3, 5, INK).rect(33, 17, 3, 5, INK).dots('#ffffff', 21, 17, 33, 17).poly([[26, 22], [32, 22], [28.6, 28]], C.flame);
      for (const [x, y] of [[23, 34], [29, 36], [35, 34], [26, 40], [32, 40]]) p.path([[x - 2, y], [x, y + 2], [x + 2, y]], 1, f[0]); p.path([[24, 49], [23, 53]], 2, C.gold).path([[33, 49], [34, 53]], 2, C.gold);
      return p.outline(ink.cold).shadow(29, 56, 12);
    },
    lizard(k) {
      const p = new Px(68, 42, k), s = glass;
      p.path([[42, 26], [54, 28], [60, 20], [66, 10]], 6, s).poly([[62, 14], [68, 2], [67, 16]], C.ice).path([[24, 30], [20, 38], [15, 39]], 3.4, s).path([[42, 30], [45, 38], [40, 39]], 3.4, s).path([[29, 31], [31, 38], [26, 39]], 3, deep(s)).path([[46, 29], [52, 37], [48, 39]], 3, deep(s));
      p.ell(33, 25, 15, 7, s).path([[24, 24], [17, 19]], 8, s); for (const [x, y, h] of [[24, 18, 7], [30, 18, 10], [37, 18, 9], [44, 20, 7], [51, 24, 6]]) p.poly([[x - 2.6, y + 3], [x + 1, y - h], [x + 3, y + 3]], C.blue).path([[x, y + 1], [x + 1, y - h + 2]], 1, '#ffffff');
      p.ell(13, 18, 9, 6, s).poly([[8, 14], [0, 19], [8, 23]], s).path([[1, 20], [12, 21]], 1, s[0]).rect(11, 14, 3, 4, INK).dots('#ffffff', 11, 14).dots(C.pink[2], 16, 20, 17, 20).path([[0, 20], [-3, 22]], 1, C.pink[1]);
      return p.outline(ink.cold).shadow(34, 40, 22);
    },
    /* The Deep Roots */
    spider(k) {
      const p = new Px(68, 54, k), b = C.grape, l = C.wood;
      for (const [a, m, e] of [[[28, 28], [12, 10], [4, 34]], [[29, 30], [14, 20], [9, 46]], [[33, 32], [24, 24], [19, 49]], [[40, 28], [56, 8], [64, 34]], [[40, 30], [56, 19], [58, 46]], [[37, 32], [46, 24], [48, 49]]]) p.path([a, m, e], 2.8, l);
      p.path([[45, 9], [45, 0]], 1, '#e8e0f0').ell(45, 23, 14, 13, b, 0.4).ell(45, 20, 5, 5, C.flame).ell(45, 20, 2.4, 2.6, '#fff2b0').path([[38, 31], [50, 33]], 1.4, C.moss[2]).ell(27, 29, 10, 9, b);
      for (const [x, y, r] of [[21, 26, 2.6], [28, 25, 2.6], [17, 30, 1.6], [24, 21, 1.4], [32, 29, 1.6]]) p.ell(x, y, r, r, '#ff9c86').dots(INK, x - 1, y).dots('#ffffff', x, y - 1);
      p.path([[21, 35], [19, 40]], 2.4, C.bone).path([[28, 36], [28, 41]], 2.4, C.bone).ell(53, 12, 4, 2, C.moss, 0.5);
      return p.outline(ink.dark).shadow(34, 51, 24);
    },
    bear(k) {
      const p = new Px(72, 58, k), f = ['#3a2c38', '#584452', '#7c6270', '#a88e94'];
      p.rect(30, 44, 8, 10, deep(f)).rect(56, 44, 8, 10, deep(f)).ell(45, 30, 24, 18, f, 0.3).rect(22, 40, 9, 14, f).rect(47, 42, 9, 12, f).ell(26, 53, 5.4, 2.4, f).ell(51, 53, 5.4, 2.4, f).dots(C.bone[3], 20, 54, 23, 55, 26, 55, 46, 54, 49, 55, 52, 55);
      p.ell(28, 9, 5, 5, f).ell(28, 9, 2.6, 2.6, C.pink[0]).ell(13, 10, 4.4, 4.4, f).ell(20, 22, 15, 13, f).ell(8, 27, 7, 5.4, [f[2], f[3], C.bone[1], C.bone[2]]).ell(3.4, 25, 2.6, 2.2, INK).path([[4, 31], [14, 32]], 1.4, INK).dots('#ffffff', 7, 32, 7, 33, 11, 32, 11, 33);
      p.path([[11, 19], [16, 20]], 1.6, '#e8dce4').path([[22, 19], [27, 18]], 1.6, '#e8dce4').path([[20, 14], [25, 23]], 1, C.pink[0]).ell(50, 13, 8, 2.6, C.moss, 0.6); shroom(p, 58, 14, 4, C.flame); shroom(p, 43, 11, 3, C.flame);
      return p.outline(ink.dark).shadow(42, 55, 28);
    },
    mole(k) {
      const p = new Px(62, 50, k), f = ['#30283c', '#4a4058', '#6a5e7a', '#948aa4'];
      p.ell(35, 30, 20, 15, f).poly([[24, 14], [46, 13], [55, 27], [50, 34], [22, 34]], C.steel); for (const x of [30, 37, 44]) p.path([[x, 14], [x + 3, 33]], 1, C.steel[0]); p.path([[23, 22], [54, 24]], 1, C.steel[3]).dots(C.gold[2], 27, 18, 34, 17, 41, 17, 48, 20, 27, 31, 48, 31);
      p.ell(16, 28, 11, 10, f).poly([[7, 19], [25, 15], [28, 23], [6, 25]], C.steel).path([[10, 18], [19, 6]], 2, C.red).ell(20, 6, 3, 3, C.red).ell(4, 31, 4.4, 3.4, C.pink).dots(C.pink[0], 2, 31, 5, 31).rect(12, 26, 2, 2, INK).rect(19, 26, 2, 2, INK).path([[6, 35], [1, 37]], 1, f[3]).path([[8, 36], [4, 40]], 1, f[3]);
      p.path([[20, 38], [14, 44]], 6, C.pink).path([[14, 44], [9, 47]], 1.8, C.bone).path([[15, 45], [12, 48]], 1.8, C.bone).path([[17, 45], [16, 49]], 1.8, C.bone).path([[44, 42], [40, 46]], 5, C.pink).path([[40, 46], [35, 48]], 1.8, C.bone).path([[41, 47], [38, 49]], 1.8, C.bone);
      return p.outline(ink.dark).shadow(34, 47, 22);
    },
    worm(k) {
      const p = new Px(66, 54, k), s = ['#744858', '#a46c74', '#d09c94', '#f4ccb4'];
      p.path([[60, 48], [58, 32], [48, 24], [42, 34], [40, 47]], 9, s).path([[30, 48], [32, 26], [24, 14], [14, 14]], 13, s); for (const [x, y] of [[29, 41], [31, 34], [31, 27], [28, 20], [58, 36], [53, 27], [43, 32], [41, 40]]) p.path([[x - 5, y + 1], [x + 4, y - 1]], 1, s[0]);
      p.ell(12, 15, 9, 9, s).ell(9, 16, 6.6, 7, INK).ell(9, 16, 3, 3.4, C.wine[1]); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.path([[9 + Math.cos(a) * 6.4, 16 + Math.sin(a) * 6.8], [9 + Math.cos(a) * 3.6, 16 + Math.sin(a) * 3.8]], 1.6, C.bone[3]); }
      for (const [x, r] of [[30, 11], [40, 7], [60, 7]]) p.ell(x, 49, r, 3.4, C.boar, 0.6); p.dots(C.moss[3], 35, 22, 27, 10, 56, 25);
      return p.outline(ink.dark).shadow(38, 51, 26);
    },
    gecko(k) {
      const p = new Px(66, 44, k), s = ['#4a3c6c', '#6c5c98', '#9888c4', '#d0c4ec'];
      p.path([[42, 25], [54, 24], [62, 30], [60, 39], [52, 39]], 5, s); for (const [a, m, e] of [[[24, 28], [18, 35], [12, 39]], [[42, 28], [46, 36], [40, 40]], [[28, 22], [30, 12], [24, 7]], [[44, 22], [50, 13], [46, 7]]]) { p.path([a, m, e], 3.4, e[1] < 20 ? deep(s) : s); for (const d of [-3, 0, 3]) p.ell(e[0] + d, e[1] + (d ? 0 : e[1] < 20 ? -2 : 2), 1.4, 1.4, C.gold); }
      p.ell(34, 25, 14, 6.6, s); for (const [x, y] of [[27, 23], [33, 21], [39, 23], [35, 27], [51, 24], [59, 27]]) p.ell(x, y, 1.6, 1.4, C.flame[2]); p.ell(14, 21, 10, 7.4, s).poly([[7, 17], [-1, 23], [8, 27]], s).path([[0, 24], [13, 25]], 1.2, s[0]).ell(12, 16, 4.4, 4.4, C.gold).rect(11, 13, 2, 7, INK).dots('#ffffff', 13, 14).path([[1, 25], [-2, 29]], 1.6, C.pink[1]);
      return p.outline(ink.dark).shadow(34, 42, 20);
    },
  };

  /* ---------- the Hydra: three big heads in front, six more behind them. The last ones fall first ---------- */
  const necks = [
    { pts: [[84, 70], [66, 70], [54, 60], [40, 54]], at: [28, 50], size: 1 }, { pts: [[90, 62], [86, 48], [74, 38], [68, 30]], at: [57, 26], size: 1 }, { pts: [[104, 62], [112, 47], [105, 34], [104, 26]], at: [95, 21], size: 1 },
    { pts: [[82, 64], [66, 54], [52, 38], [44, 28]], at: [33, 23], size: 0.74 }, { pts: [[94, 58], [92, 40], [86, 22], [82, 14]], at: [74, 10], size: 0.74 }, { pts: [[108, 58], [118, 40], [122, 22], [120, 16]], at: [113, 9], size: 0.74 },
    { pts: [[112, 62], [126, 52], [130, 38], [134, 32]], at: [131, 28], size: 0.74 }, { pts: [[78, 72], [56, 64], [36, 44], [22, 36]], at: [13, 33], size: 0.74 }, { pts: [[116, 68], [132, 64], [138, 56], [141, 54]], at: [137, 52], size: 0.74 },
  ];
  const HW = 148, HH = 90;
  function hydra(k = 1) {
    const heads = necks.map(({ pts, at: [x, y], size: z }) => {
      const p = new Px(HW, HH, k), r = z < 1 ? C.grape : C.plum, s = (n) => n * z;
      p.path(pts, s(9.5), r); if (z === 1) pts.slice(0, -1).forEach((a, i) => { const b = pts[i + 1]; p.ell((a[0] + b[0]) / 2 - 1, (a[1] + b[1]) / 2 + 2, 1.6, 1.6, C.pink[2]); });
      p.path([[x + s(5), y - s(5)], [x + s(11), y - s(10)]], s(2.8), C.bone).ell(x + s(9), y + 1, s(3), s(5), C.pink).ell(x, y, s(10), s(7.6), r).ell(x - s(9), y + s(2), s(7), s(5), r);
      p.rect(x - s(5), y - s(4), s(4), s(5), '#ffe898').rect(x - s(5), y - s(3), s(2), s(4), INK).path([[x - s(8), y - s(6)], [x - s(1), y - s(6)]], 1.4, r[0]);
      p.dots(INK, x - s(14), y + 1, x - s(11), y + 1).path([[x - s(14), y + s(5)], [x - s(4), y + s(5)]], 1, r[0]).rect(x - s(12), y + s(5), 2, s(3), C.bone[3]).rect(x - s(7), y + s(5), 2, s(3), C.bone[3]);
      return p.outline(z < 1 ? ink.dark : INK);
    });
    const body = new Px(HW, HH, k); body.path([[116, 74], [130, 68], [128, 60]], 7, C.plum).ell(98, 73, 29, 21, C.plum).ell(89, 77, 16, 14, C.pink); for (let i = 0; i < 4; i++) body.path([[77, 69 + i * 4], [89, 71 + i * 4], [101, 69 + i * 4]], 1, C.pink[1]);
    const cut = Math.round(82 * k); for (let y = cut; y < body.h; y++) for (let x = 0; x < body.w; x++) body.set(x, y, null); body.outline();
    const water = new Px(HW, HH, k); water.ell(96, 83, 42, 5, C.night[1]).ell(96, 82, 37, 3.4, C.night[2]); [[62, 83], [84, 85], [108, 84], [124, 82]].forEach(([x, y]) => water.path([[x, y], [x + 8, y]], 1, '#8c7aa8'));
    const stumps = new Px(HW, HH, k); [[82, 67], [91, 60], [106, 60], [114, 66]].forEach(([x, y]) => stumps.ell(x, y, 5.4, 4.6, C.plum).ell(x - 1, y - 2, 3.2, 2.2, C.pink[1])); stumps.outline();
    return { heads, body, water, stumps };
  }

  /* ---------- what blocks the longer road ---------- */
  const blocks = {
    cart(p) { p.path([[6, 45], [62, 45]], 5, C.boar).rect(12, 22, 42, 12, C.wood).path([[12, 26], [53, 26]], 1, C.wood[0]).path([[12, 30], [53, 30]], 1, C.wood[0]).path([[12, 30], [2, 38]], 3, C.wood).rect(17, 9, 12, 13, C.cloth).rect(17, 14, 12, 2, C.wood).rect(31, 7, 14, 15, C.gold).path([[31, 7], [44, 21]], 1.4, C.wood[0]).rect(47, 13, 6, 9, C.cloth).ell(22, 37, 8, 8, C.wood).ell(22, 37, 4.6, 4.6, C.boar[0]).ell(22, 37, 2, 2, C.gold).ell(45, 37, 8, 8, C.wood).ell(45, 37, 4.6, 4.6, C.boar[0]).ell(45, 37, 2, 2, C.gold).ell(22, 45, 12, 3, C.boar, 0.6).ell(46, 45, 12, 3, C.boar, 0.6); },
    gtri(p) { p.path([[14, 34], [14, 9]], 4, C.wood).path([[54, 34], [54, 9]], 4, C.wood).poly([[6, 14], [34, 0], [62, 14]], C.red).path([[14, 18], [54, 18]], 3, C.wood).ell(57, 18, 4, 4, C.steel).ell(57, 18, 1.6, 1.6, C.wood[1]).path([[33, 18], [33, 27]], 1, C.cloth[2]).rect(12, 32, 44, 14, C.stone).ell(34, 32, 22, 5, C.stone).ell(34, 32, 18, 3.4, C.night).poly([[14, 31], [46, 25], [50, 28], [18, 35]], C.wood); for (const [x, y] of [[14, 38], [26, 38], [38, 38], [20, 43], [32, 43], [44, 43]]) p.rect(x, y, 10, 1, C.stone[0]); shroom(p, 9, 43, 3); },
    sq2(p) { p.ell(34, 42, 33, 6, C.water).path([[3, 33], [18, 22], [34, 18], [50, 22], [65, 33]], 5, glass).path([[6, 28], [19, 18], [34, 14], [49, 18], [62, 28]], 1, '#ffffff'); for (const x of [12, 23, 34, 45, 56]) p.path([[x, 30 - (34 - Math.abs(x - 34)) * 0.36], [x, 19 - (34 - Math.abs(x - 34)) * 0.36]], 1.6, C.ice); p.path([[5, 23], [19, 12], [34, 7], [49, 12], [63, 23]], 1.6, C.ice).path([[16, 41], [28, 45], [40, 45], [52, 41]], 1.4, '#eefbe4').path([[27, 24], [31, 20], [35, 23]], 1, C.blue[0]); },
    cub(p) { p.path([[2, 44], [18, 40], [24, 20], [44, 14], [52, 30], [36, 38], [22, 28]], 9, C.wood).path([[66, 45], [50, 42], [30, 44], [18, 24], [34, 8], [50, 18]], 7, C.grape).path([[4, 14], [22, 12], [44, 30], [64, 24]], 6, C.wood).ell(35, 26, 8, 8, C.flame).ell(35, 26, 4, 4, '#fff2b0'); shroom(p, 14, 36, 4, C.flame); shroom(p, 58, 36, 3, C.flame); },
  };
  return { draw, hydra, blocks };
})();
