/* AlgeRPG: a tiny pixel art engine. Shapes are set pixel by pixel, without smoothing,
   in ramps of four colors (dark to light) with the light from the upper left. */
window.TU_Pixel = (function () {
  'use strict';
  const INK = '#3b2434';
  const ramps = {
    skinA: ['#c07a58', '#e8a67a', '#f8c79a', '#ffe0b8'], skinB: ['#9c6044', '#c98a62', '#e2ab7e', '#f3c89c'], skinC: ['#5e3830', '#8a5842', '#a87454', '#c4926c'],
    red: ['#8a2f3c', '#c04c4a', '#e0755c', '#f7a57c'], blue: ['#354a80', '#4f72aa', '#7a9fcc', '#b5cfe6'], green: ['#3a5a3c', '#5b8a48', '#86b656', '#bcd977'],
    wine: ['#5a2440', '#84374c', '#a9525a', '#cf7a6c'], navy: ['#2c2f5c', '#434a84', '#6470aa', '#94a2cc'], pine: ['#2b4438', '#3f6646', '#5c8c50', '#8ab662'],
    steel: ['#626a80', '#97a4b0', '#c6d2d0', '#f2f7e8'], gold: ['#a8612a', '#dc9434', '#f6c14c', '#ffe898'], wood: ['#5c3430', '#8a5240', '#b47a50', '#d8a66c'],
    bone: ['#b89a7c', '#dcc6a0', '#f6e8c6', '#fffbe8'], leaf: ['#3f6b40', '#64984a', '#93c257', '#cfe482'], moss: ['#4a6644', '#6c8f50', '#96b85e', '#c8da84'],
    boar: ['#54343a', '#7c4e46', '#a26c54', '#c69070'], pink: ['#a85464', '#d67c80', '#f2a69a', '#ffd0ba'], ice: ['#4a6e96', '#78a4bc', '#aed2d6', '#ecfaee'],
    pale: ['#7088a8', '#a0bccc', '#cde2e0', '#fbfff0'], plum: ['#502c58', '#7c4a80', '#a670a0', '#d49cbc'], grape: ['#3c2248', '#5c3666', '#82527e', '#ae7a9a'],
    stone: ['#5e5c6a', '#8b8a90', '#b4b4ac', '#dad8c4'], water: ['#3c6a86', '#5a94a4', '#8cc4bc', '#d0ecd2'], flame: ['#d4583c', '#f08c3c', '#fcc44c', '#fff2b0'],
    wisp: ['#4a9c8c', '#7ccca0', '#b8f0be', '#f6ffe4'], cloth: ['#b08858', '#d8b478', '#f0d89c', '#fff0c4'], night: ['#1c1430', '#2c2044', '#40305a', '#5c4874'],
  };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dither = (x, y) => (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const hash = (x, y, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const tone = (ramp, light) => (typeof ramp === 'string' ? ramp : ramp[light > 0.52 ? 3 : light > 0.02 ? 2 : light > -0.52 ? 1 : 0]);
  const rgb = new Map();
  const bytes = (hex) => { if (!rgb.has(hex)) rgb.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))); return rgb.get(hex); };

  class Px {
    // k draws the same picture smaller, on its own pixels, for the map
    constructor(w, h, k = 1) { this.w = Math.ceil(w * k); this.h = Math.ceil(h * k); this.k = k; this.d = new Array(this.w * this.h).fill(null); }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
    dots(c, ...list) { for (let i = 0; i < list.length; i += 2) this.set(list[i] * this.k, list[i + 1] * this.k, c); return this; }
    rect(x, y, w, h, c) {
      const k = this.k; x = Math.round(x * k); y = Math.round(y * k); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, typeof c === 'string' ? c : c[w > 2 && i === 0 ? 2 : i >= w - Math.max(1, w * 0.3) ? 0 : 1]);
      return this;
    }
    ell(cx, cy, rx, ry, ramp, rough = 0) {
      const k = this.k; cx *= k; cy *= k; rx = Math.max(0.7, rx * k); ry = Math.max(0.7, ry * k);
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(x, y, tone(ramp, -(nx * 0.6 + ny * 0.85) + (rough ? (hash(x >> 1, y >> 1) - 0.5) * rough : 0)));
      }
      return this;
    }
    poly(pts, ramp) {
      pts = pts.map((p) => [p[0] * this.k, p[1] * this.k]);
      const ys = pts.map((p) => p[1]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
        const cuts = [];
        pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)); });
        cuts.sort((a, b) => a - b);
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          const a = Math.round(cuts[k]), b = Math.round(cuts[k + 1]);
          for (let x = a; x <= b; x++) this.set(x, y, typeof ramp === 'string' ? ramp : ramp[(x - a) / (b - a + 1) < 0.24 ? 2 : (x - a) / (b - a + 1) > 0.68 ? 0 : 1]);
        }
      }
      return this;
    }
    // a thick stroke through points; with a ramp it is round and lit from the upper left
    path(pts, w, ramp) {
      pts = pts.map((p) => [p[0] * this.k, p[1] * this.k]); w = Math.max(1, w * this.k);
      const line = [];
      if (pts.length === 2) { const n = Math.ceil(Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) * 2) || 1; for (let i = 0; i <= n; i++) line.push([pts[0][0] + ((pts[1][0] - pts[0][0]) * i) / n, pts[0][1] + ((pts[1][1] - pts[0][1]) * i) / n]); }
      else for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        for (let t = 0; t <= 1; t += 0.03) { const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); line.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); }
      }
      const stamp = (dx, dy, width, c) => { const r = width / 2; for (const [x, y] of line) for (let j = Math.floor(-r); j <= Math.ceil(r); j++) for (let i = Math.floor(-r); i <= Math.ceil(r); i++) if (i * i + j * j <= r * r + 0.3) this.set(x + dx + i, y + dy + j, c); };
      if (typeof ramp === 'string') stamp(0, 0, w, ramp);
      else { stamp(0, 0, w, ramp[0]); if (w > 2) stamp(-0.6, -0.6, w - 1.6, ramp[1]); if (w > 4) stamp(-w * 0.2, -w * 0.22, w * 0.36, ramp[2]); }
      return this;
    }
    grid(rows, colors, x = 0, y = 0) { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (colors[ch]) this.set(x + i, y + j, colors[ch]); })); return this; }
    put(other, x, y) { for (let j = 0; j < other.h; j++) for (let i = 0; i < other.w; i++) { const c = other.d[j * other.w + i]; if (c) this.set(x + i, y + j, c); } return this; }
    outline(c = INK) {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) add.push([x, y]);
      add.forEach(([x, y]) => this.set(x, y, c));
      return this;
    }
    shadow(cx, y, r) { cx *= this.k; y = Math.min(this.h - 2, Math.round(y * this.k)); r *= this.k; for (let j = -1; j <= 1; j++) for (let x = Math.round(cx - r + Math.abs(j) * 2); x <= cx + r - Math.abs(j) * 2; x++) if (!this.get(x, y + j)) this.set(x, y + j, '#00000055'); return this; }
    // times: every pixel this many times bigger, for a picture that is shown at any size
    url(times = 1) {
      const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
      const g = cv.getContext('2d'), img = g.createImageData(this.w, this.h);
      this.d.forEach((c, i) => { if (!c) return; const [r, gr, b] = bytes(c); img.data[i * 4] = r; img.data[i * 4 + 1] = gr; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = c.length === 9 ? parseInt(c.slice(7), 16) : 255; });
      g.putImageData(img, 0, 0);
      if (times === 1) return cv.toDataURL();
      const big = document.createElement('canvas'); big.width = this.w * times; big.height = this.h * times;
      const b = big.getContext('2d'); b.imageSmoothingEnabled = false; b.drawImage(cv, 0, 0, big.width, big.height);
      return big.toDataURL();
    }
  }

  // The little digits on the map stones
  const nums = {
    0: ['###', '# #', '# #', '# #', '###'], 1: [' # ', '## ', ' # ', ' # ', '###'], 2: ['###', '  #', '###', '#  ', '###'], 3: ['###', '  #', ' ##', '  #', '###'], 4: ['# #', '# #', '###', '  #', '  #'],
    5: ['###', '#  ', '###', '  #', '###'], 6: ['###', '#  ', '###', '# #', '###'], 7: ['###', '  #', '  #', ' # ', ' # '], 8: ['###', '# #', '###', '# #', '###'], 9: ['###', '# #', '###', '  #', '###'],
  };
  function number(px, n, cx, y, c) { const s = String(n), w = s.length * 4 - 1; [...s].forEach((ch, i) => px.grid(nums[ch], { '#': c }, Math.round(cx - w / 2) + i * 4, y)); }

  return { Px, ramps, dither, hash, tone, number, INK };
})();
