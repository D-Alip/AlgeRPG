/* Makes fonts\unknown.ttf, the lettering of the game, from the little drawings below.
   Run with:  node tools\make-font.js
   Every # is one pixel. 7 rows stand on the line, up to 2 more hang below it. Ten pixels make one em,
   so font sizes of 20, 30 and 40 px give whole pixels. */
'use strict';
const fs = require('fs'), path = require('path');
const art = `
A .###. #...# #...# ##### #...# #...# #...#
B ####. #...# #...# ####. #...# #...# ####.
C .###. #...# #.... #.... #.... #...# .###.
D ####. #...# #...# #...# #...# #...# ####.
E ##### #.... #.... ####. #.... #.... #####
F ##### #.... #.... ####. #.... #.... #....
G .###. #...# #.... #.### #...# #...# .###.
H #...# #...# #...# ##### #...# #...# #...#
I ### .#. .#. .#. .#. .#. ###
J ..### ...#. ...#. ...#. ...#. #..#. .##..
K #...# #..#. #.#.. ##... #.#.. #..#. #...#
L #.... #.... #.... #.... #.... #.... #####
M #...# ##.## #.#.# #.#.# #...# #...# #...#
N #...# ##..# #.#.# #..## #...# #...# #...#
O .###. #...# #...# #...# #...# #...# .###.
P ####. #...# #...# ####. #.... #.... #....
Q .###. #...# #...# #...# #.#.# #..#. .##.#
R ####. #...# #...# ####. #.#.. #..#. #...#
S .#### #.... #.... .###. ....# ....# ####.
T ##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..
U #...# #...# #...# #...# #...# #...# .###.
V #...# #...# #...# #...# #...# .#.#. ..#..
W #...# #...# #...# #.#.# #.#.# ##.## #...#
X #...# #...# .#.#. ..#.. .#.#. #...# #...#
Y #...# #...# .#.#. ..#.. ..#.. ..#.. ..#..
Z ##### ....# ...#. ..#.. .#... #.... #####
a .... .... .##. ...# .### #..# .###
b #... #... ###. #..# #..# #..# ###.
c .... .... .### #... #... #... .###
d ...# ...# .### #..# #..# #..# .###
e .... .... .##. #..# #### #... .###
f .## .#. ### .#. .#. .#. .#.
g .... .... .### #..# #..# #..# .### ...# ###.
h #... #... ###. #..# #..# #..# #..#
i # . # # # # #
j .# .. .# .# .# .# .# .# #.
k #... #... #..# #.#. ##.. #.#. #..#
l # # # # # # #
m ..... ..... ####. #.#.# #.#.# #.#.# #.#.#
n .... .... ###. #..# #..# #..# #..#
o .... .... .##. #..# #..# #..# .##.
p .... .... ###. #..# #..# #..# ###. #... #...
q .... .... .### #..# #..# #..# .### ...# ...#
r ... ... #.# ##. #.. #.. #..
s .... .... .### #... .##. ...# ###.
t .#. .#. ### .#. .#. .#. .##
u .... .... #..# #..# #..# #..# .###
v ..... ..... #...# #...# #...# .#.#. ..#..
w ..... ..... #...# #.#.# #.#.# #.#.# .#.#.
x ..... ..... #...# .#.#. ..#.. .#.#. #...#
y .... .... #..# #..# #..# #..# .### ...# ###.
z .... .... #### ...# .##. #... ####
0 .##. #..# #..# #..# #..# #..# .##.
1 ..#. .##. ..#. ..#. ..#. ..#. .###
2 .##. #..# ...# ..#. .#.. #... ####
3 ###. ...# ...# .##. ...# ...# ###.
4 #..# #..# #..# #### ...# ...# ...#
5 #### #... ###. ...# ...# #..# .##.
6 .##. #... #... ###. #..# #..# .##.
7 #### ...# ...# ..#. ..#. .#.. .#..
8 .##. #..# #..# .##. #..# #..# .##.
9 .##. #..# #..# .### ...# ...# .##.
. . . . . . . #
, .. .. .. .. .. .. .# #.
! # # # # # . #
? .##. #..# ...# ..#. .#.. .... .#..
: . . # . . . #
; .. .. .# .. .. .. .# #.
' # # . . . . .
’ # # . . . . .
" #.# #.# ... ... ... ... ...
- ... ... ... ### ... ... ...
− .... .... .... #### .... .... ....
+ ..... ..... ..#.. ..#.. ##### ..#.. ..#..
× ... ... #.# #.# .#. #.# #.#
/ ..# ..# .#. .#. .#. #.. #..
( .# #. #. #. #. #. .#
) #. .# .# .# .# .# #.
% ##..# ##..# ...#. ..#.. .#... #..## #..##
= .... .... #### .... #### .... ....
… ..... ..... ..... ..... ..... ..... #.#.#
· . . . # . . .
& .##.. #..#. #..#. .##.. #..## #..#. .##.#
² ##. ..# .#. ### ... ... ...
> #... .#.. ..#. ...# ..#. .#.. #...
< ...# ..#. .#.. #... .#.. ..#. ...#
`.trim().split('\n').map((l) => { const [ch, ...rows] = l.trim().split(' '); return [ch, rows]; });

const P = 100, ASC = 800, DESC = 200;
const glyphs = [{ code: 0, rows: ['####', '#..#', '#..#', '#..#', '#..#', '#..#', '####'] }, { code: 32, rows: [], width: 3 }, { code: 160, rows: [], width: 3 }]
  .concat(art.map(([ch, rows]) => ({ code: ch.codePointAt(0), rows })));
const first = glyphs.shift();
glyphs.sort((a, b) => a.code - b.code).unshift(first);

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n & 0xffff); return b; };
const i16 = (n) => u16(n < 0 ? n + 65536 : n);
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const cat = (...a) => Buffer.concat(a.flat());

function outline(g) { // runs of pixels, joined downwards into boxes
  const boxes = [], open = new Map();
  for (let y = 0; y <= g.rows.length; y++) {
    const row = g.rows[y] || '', now = new Map();
    for (let x = 0; x < row.length; x++) if (row[x] === '#') { let e = x; while (row[e + 1] === '#') e++; now.set(x + ':' + e, [x, e]); x = e; }
    for (const [k, b] of open) if (!now.has(k)) { boxes.push(b); open.delete(k); }
    for (const [k, [x, e]] of now) if (open.has(k)) open.get(k)[3] = y; else open.set(k, [x, y, e, y]);
  }
  return boxes.map(([x1, y1, x2, y2]) => ({ x1: x1 * P, x2: (x2 + 1) * P, top: (7 - y1) * P, bottom: (7 - y2 - 1) * P }));
}
const all = { x1: 9999, y1: 9999, x2: -9999, y2: -9999 };
let points = 0, contours = 0;
const data = glyphs.map((g) => {
  const boxes = outline(g);
  g.advance = ((g.width || Math.max(0, ...g.rows.map((r) => r.length))) + 1) * P;
  if (!boxes.length) { g.left = 0; return Buffer.alloc(0); }
  const x1 = Math.min(...boxes.map((b) => b.x1)), x2 = Math.max(...boxes.map((b) => b.x2)), y1 = Math.min(...boxes.map((b) => b.bottom)), y2 = Math.max(...boxes.map((b) => b.top));
  g.left = x1; all.x1 = Math.min(all.x1, x1); all.x2 = Math.max(all.x2, x2); all.y1 = Math.min(all.y1, y1); all.y2 = Math.max(all.y2, y2);
  points = Math.max(points, boxes.length * 4); contours = Math.max(contours, boxes.length);
  const pts = boxes.flatMap((b) => [[b.x1, b.bottom], [b.x1, b.top], [b.x2, b.top], [b.x2, b.bottom]]);
  let px = 0, py = 0; const xs = [], ys = [];
  for (const [x, y] of pts) { xs.push(i16(x - px)); ys.push(i16(y - py)); px = x; py = y; }
  const out = cat(i16(boxes.length), i16(x1), i16(y1), i16(x2), i16(y2), boxes.map((_, i) => u16(i * 4 + 3)), u16(0), Buffer.alloc(pts.length, 1), xs, ys);
  return out.length % 4 ? cat(out, Buffer.alloc(4 - (out.length % 4))) : out;
});
let at = 0; const loca = [u32(0)]; data.forEach((d) => { at += d.length; loca.push(u32(at)); });
const mapped = glyphs.map((g, i) => [g.code, i]).slice(1);
const segs = mapped.map(([c, i]) => [c, c, (i - c) & 0xffff]).concat([[0xffff, 0xffff, 1]]);
const pow = Math.floor(Math.log2(segs.length));
const sub = cat(segs.map((s) => u16(s[1])), u16(0), segs.map((s) => u16(s[0])), segs.map((s) => u16(s[2])), segs.map(() => u16(0)));
const cmap4 = cat(u16(4), u16(14 + sub.length), u16(0), u16(segs.length * 2), u16(2 ** pow * 2), u16(pow), u16(segs.length * 2 - 2 ** pow * 2), sub);
const names = [[1, 'Unknown Pixel'], [2, 'Regular'], [3, 'Unknown Pixel 1'], [4, 'Unknown Pixel'], [5, 'Version 1.0'], [6, 'UnknownPixel']];
const text = names.map(([, t]) => Buffer.from(t, 'utf16le').swap16()); let off = 0;
const wide = Math.max(...glyphs.map((g) => g.advance));
const tables = {
  'OS/2': cat(u16(4), i16(500), u16(400), u16(5), u16(0), [650, 600, 0, 75, 650, 600, 0, 350, 50, 300].map(i16), i16(0), Buffer.alloc(10), u32(1), u32(0), u32(0), u32(0), Buffer.from('TUNK'), u16(0x40), u16(32), u16(0xffff), i16(ASC), i16(-DESC), i16(0), u16(ASC), u16(DESC), u32(1), u32(0), i16(500), i16(700), u16(0), u16(32), u16(1)),
  cmap: cat(u16(0), u16(1), u16(3), u16(1), u32(12), cmap4),
  glyf: cat(data),
  head: cat(u32(0x10000), u32(0x10000), u32(0), u32(0x5f0f3cf5), u16(3), u16(1000), Buffer.alloc(16), i16(all.x1), i16(all.y1), i16(all.x2), i16(all.y2), u16(0), u16(8), i16(2), i16(1), i16(0)),
  hhea: cat(u32(0x10000), i16(ASC), i16(-DESC), i16(0), u16(wide), i16(0), i16(0), i16(all.x2), i16(1), i16(0), i16(0), Buffer.alloc(8), i16(0), u16(glyphs.length)),
  hmtx: cat(glyphs.map((g) => cat(u16(g.advance), i16(g.left)))),
  loca: cat(loca),
  maxp: cat(u32(0x10000), u16(glyphs.length), u16(points), u16(contours), u16(0), u16(0), u16(2), Buffer.alloc(16)),
  name: cat(u16(0), u16(names.length), u16(6 + names.length * 12), names.map(([id], i) => { const b = cat(u16(3), u16(1), u16(0x409), u16(id), u16(text[i].length), u16(off)); off += text[i].length; return b; }), text),
  post: cat(u32(0x30000), u32(0), i16(-100), i16(100), Buffer.alloc(20)),
};
const tags = Object.keys(tables).sort((a, b) => (a < b ? -1 : 1)), n = tags.length, p2 = Math.floor(Math.log2(n));
const sum = (b) => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + (b.length - i >= 4 ? b.readUInt32BE(i) : cat(b.subarray(i), Buffer.alloc(4 - (b.length - i))).readUInt32BE(0))) >>> 0; return s; };
let pos = 12 + n * 16; const dir = [], body = [];
for (const t of tags) { const b = tables[t], pad = (4 - (b.length % 4)) % 4; dir.push(cat(Buffer.from(t.padEnd(4)), u32(sum(b)), u32(pos), u32(b.length))); body.push(b, Buffer.alloc(pad)); if (t === 'head') tables.headAt = pos; pos += b.length + pad; }
const font = cat(u32(0x10000), u16(n), u16(2 ** p2 * 16), u16(p2), u16(n * 16 - 2 ** p2 * 16), dir, body);
font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, tables.headAt + 8);
const file = path.join(__dirname, '..', 'fonts', 'unknown.ttf');
fs.writeFileSync(file, font);
console.log(`${glyphs.length} letters, ${font.length} bytes -> ${file}`);
