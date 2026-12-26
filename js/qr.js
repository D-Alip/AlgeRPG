/* A QR code for a short text, such as a link: no more than the arena needs. Text as bytes, versions 1 to 6 (up to 106 letters),
   error correction M: it can still be read when about a seventh of it can not be seen. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TU_QR = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Per version: bytes for the text and its frame, bytes for error correction in every block, blocks
  const SIZES = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]];
  const exp = [], log = []; for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  const times = (a, b) => (a && b ? exp[(log[a] + log[b]) % 255] : 0);
  function correction(data, n) { // Reed-Solomon: the rest of a division
    let g = [1]; for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, k) => { h[k] ^= c; h[k + 1] ^= times(c, exp[i]); }); g = h; }
    const r = data.concat(Array(n).fill(0)); for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, k) => { r[i + k] ^= times(c, f); }); }
    return r.slice(data.length);
  }
  const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

  function words(text) {
    const bytes = Array.from(new TextEncoder().encode(text)), version = SIZES.findIndex((s) => s && s[0] >= bytes.length + 2); if (version < 0) return null;
    const [room, extra, blocks] = SIZES[version], bits = [0, 1, 0, 0]; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
    put(bytes.length, 8); bytes.forEach((b) => put(b, 8)); put(0, 4); // comes out at whole bytes: 4 + 8 + 4
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
    const k = room / blocks, parts = Array.from({ length: blocks }, (_, i) => data.slice(i * k, i * k + k)), more = parts.map((p) => correction(p, extra)), out = [];
    for (let i = 0; i < k; i++) for (const p of parts) out.push(p[i]); for (let i = 0; i < extra; i++) for (const p of more) out.push(p[i]);
    return { version, out };
  }
  function draw(version, out, mask) {
    const n = 17 + 4 * version, m = Array.from({ length: n }, () => Array(n).fill(null)), set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = v ? 1 : 0; };
    for (const [y, x] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); set(y + r, x + c, d < 2 || d === 3); } // the three big squares
    if (version > 1) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1); // the small one
    for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    let f = mask << 10; for (let i = 4; i >= 0; i--) if (f & (1 << (i + 10))) f ^= 0x537 << i; f = ((mask << 10) | f) ^ 0x5412; // which mask, with its own error correction (level M is 00)
    for (let i = 0; i < 15; i++) { const v = (f >> i) & 1; set(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, v); set(8, i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i, v); }
    set(n - 8, 8, 1);
    let k = 0; for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) { if (right === 6) right = 5; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const c of [right, right - 1]) if (m[r][c] === null) { const v = k < out.length * 8 ? (out[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; m[r][c] = v ^ (MASKS[mask](r, c) === 0 ? 1 : 0); } } }
    return m;
  }
  // How hard it is to read: long lines, blocks, patterns that look like a big square, and too much dark or light
  function trouble(m) {
    const n = m.length; let sum = 0, dark = 0;
    for (const at of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < n; a++) {
      let run = 1; for (let b = 1; b <= n; b++) { if (b < n && at(a, b) === at(a, b - 1)) run++; else { if (run > 4) sum += run - 2; run = 1; } }
      let line = ''; for (let b = 0; b < n; b++) line += at(a, b); for (let b = 0; b + 11 <= n; b++) { const s = line.slice(b, b + 11); if (s === '10111010000' || s === '00001011101') sum += 40; }
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { dark += m[r][c]; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) sum += 3; }
    return sum + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
  }
  // Rows of 0 and 1, or null when the text is too long
  function code(text, mask) {
    const w = words(text); if (!w) return null; if (mask !== undefined) return draw(w.version, w.out, mask);
    let best = null, least = Infinity; for (let i = 0; i < 8; i++) { const m = draw(w.version, w.out, i), t = trouble(m); if (t < least) { best = m; least = t; } } return best;
  }
  // As a picture, with the light edge around it that a camera needs
  function svg(text, title = '') {
    const m = code(text); if (!m) return ''; const n = m.length + 8; let d = ''; m.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c]) { let e = c; while (row[e + 1]) e++; d += `M${c + 4} ${r + 4}h${e - c + 1}v1h-${e - c + 1}z`; c = e; } });
    return `<svg class="qr" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${title}"><rect width="${n}" height="${n}" fill="#fffdf6"/><path d="${d}" fill="#24141f"/></svg>`;
  }
  return { code, svg };
});
