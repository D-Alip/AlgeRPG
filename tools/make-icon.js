/* Draws icon.ico from the game's own pixel art. Run with:  node tools\make-icon.js */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..');

// The art is made for a browser. This is just enough of one to catch the pixels.
let caught = null;
global.window = global;
global.document = { createElement: () => ({
  getContext: () => ({ createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData: (img) => { caught = img; } }),
  toDataURL: () => 'data:,',
}) };
for (const f of ['pixel.js', 'art.js']) (0, eval)(fs.readFileSync(path.join(root, 'js', f), 'utf8'));
const { Px, ramps: C, INK } = window.TU_Pixel;
window.TU_Art.hero('him', { weapon: 'club' });
const hero = caught;

// A forest tile of 48 by 48 with the Barbarian's head and shoulders on it
const N = 48, tile = new Px(N, N);
tile.rect(0, 0, N, N, INK).rect(2, 2, N - 4, N - 4, C.leaf[2]).rect(2, 2, N - 4, 2, C.leaf[3]).rect(2, N - 4, N - 4, 2, C.leaf[0]);
tile.ell(8, 40, 11, 9, C.pine).ell(41, 41, 11, 9, C.pine).ell(24, 46, 18, 6, C.pine);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) tile.set(x, y, INK);
[[0, 0], [1, 0], [0, 1]].forEach(([x, y]) => [[x, y], [N - 1 - x, y], [x, N - 1 - y], [N - 1 - x, N - 1 - y]].forEach(([a, b]) => tile.set(a, b, null)));
tile.url();
const base = Buffer.from(caught.data);
const dx = 5, dy = 5, wide = 38; // the club, further right, stays out of the picture
for (let y = 0; y + dy < N - 2; y++) for (let x = 0; x < wide; x++) {
  const from = (y * hero.width + x) * 4, to = ((y + dy) * N + x + dx) * 4;
  if (hero.data[from + 3] === 255) for (let i = 0; i < 4; i++) base[to + i] = hero.data[from + i];
}

function sized(size) {
  const out = Buffer.alloc(size * size * 4), k = Math.floor(size / N);
  if (k >= 1 && size !== 64) { // whole pixels, centered
    const pad = (size - N * k) >> 1;
    for (let y = 0; y < N * k; y++) for (let x = 0; x < N * k; x++) base.copy(out, ((y + pad) * size + x + pad) * 4, (Math.floor(y / k) * N + Math.floor(x / k)) * 4, (Math.floor(y / k) * N + Math.floor(x / k)) * 4 + 4);
    return out;
  }
  const S = 8, step = N / size; // sizes in between: averaged
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const p = (Math.floor((y + (j + 0.5) / S) * step) * N + Math.floor((x + (i + 0.5) / S) * step)) * 4, a = base[p + 3];
      sum[0] += base[p] * a; sum[1] += base[p + 1] * a; sum[2] += base[p + 2] * a; sum[3] += a;
    }
    const q = (y * size + x) * 4;
    if (sum[3]) { for (let i = 0; i < 3; i++) out[q + i] = Math.round(sum[i] / sum[3]); out[q + 3] = Math.round(sum[3] / (S * S)); }
  }
  return out;
}
const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (buf) => { let c = 0xFFFFFFFF; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(name, data) { const b = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out; }
function png(rgba, size) {
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  const rows = Buffer.alloc(size * (size * 4 + 1)); for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const sizes = [16, 24, 32, 48, 64, 96, 256], pics = sizes.map((s) => png(sized(s), s));
const dir = Buffer.alloc(6 + 16 * sizes.length); dir.writeUInt16LE(1, 2); dir.writeUInt16LE(sizes.length, 4);
let at = dir.length;
sizes.forEach((s, i) => { const o = 6 + i * 16; dir[o] = s & 255; dir[o + 1] = s & 255; dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6); dir.writeUInt32LE(pics[i].length, o + 8); dir.writeUInt32LE(at, o + 12); at += pics[i].length; });
fs.writeFileSync(path.join(root, 'icon.ico'), Buffer.concat([dir, ...pics]));
if (process.argv[2]) fs.writeFileSync(process.argv[2], pics[pics.length - 1]);
console.log('icon.ico written, ' + at + ' bytes');
