/* AlgeRPG Arena on your own Wi-Fi: node tools/arena-server.js
   This computer shows the big screen, phones on the same Wi-Fi join with a code. Nothing goes over the internet.
   --only-here: only this computer can reach it, for trying things out.
   --open: opens the big screen in the browser once everything runs (start-arena.bat does this). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), PORT = Number(process.env.PORT) || 8123, HERE = process.argv.includes('--only-here');
// Only these files can be opened from outside, nothing else in this folder
const files = { '/': 'phone.html', '/tv': 'arena.html', '/arena.css': 'arena.css', '/fonts/unknown.ttf': 'fonts/unknown.ttf' };
for (const f of ['math', 'data', 'items', 'shop', 'rules', 'online', 'pixel', 'art', 'arena', 'arena-bots', 'arena-questions', 'arena-host', 'arena-phone', 'arena-tv', 'rooms', 'qr', 'arena-pics', 'arena-guide']) files[`/js/${f}.js`] = `js/${f}.js`;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.ttf': 'font/ttf' };
const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ', code = Array.from(crypto.randomBytes(4), (b) => letters[b % letters.length]).join('');

let tv = null; // the big screen
const phones = new Map(); // key -> { line, last, id }
const local = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const say = (line, d) => { if (line) line.write(`data: ${JSON.stringify(d)}\n\n`); };
const reply = (res, status, d) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
function listen(req, res) { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write(': hello\n\n'); const beat = setInterval(() => res.write(': still here\n\n'), 15000); req.on('close', () => clearInterval(beat)); }
function read(req, done) { let t = ''; req.on('data', (c) => { t += c; if (t.length > 200000) req.destroy(); }); req.on('end', () => { try { done(JSON.parse(t)); } catch { done(null); } }); }
const addresses = () => Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address).sort((a, b) => /^192\.168\./.test(b) - /^192\.168\./.test(a));

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  // Another web page must not talk to this
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return reply(res, 403, {});
  if (req.method === 'GET' && files[p]) {
    if (p === '/tv' && !local(req)) return reply(res, 403, { say: 'The big screen only opens on the computer that runs the arena.' });
    return fs.readFile(path.join(ROOT, files[p]), (e, d) => { if (e) return reply(res, 404, {}); res.writeHead(200, { 'Content-Type': types[path.extname(files[p])], 'Cache-Control': 'no-store' }); res.end(d); });
  }
  if (p === '/api/tv' && local(req)) { listen(req, res); if (tv) tv.end(); tv = res; req.on('close', () => { if (tv === res) tv = null; }); return say(res, { code, address: `${HERE ? 'localhost' : addresses()[0] || 'localhost'}:${PORT}`, phones: [...phones.keys()] }); }
  if (p === '/api/phone') { const f = phones.get(url.searchParams.get('key')); if (!f) return reply(res, 404, {}); listen(req, res); if (f.line) f.line.end(); f.line = res; req.on('close', () => { if (f.line === res) f.line = null; }); const key = url.searchParams.get('key'); if (f.bye) { say(res, f.last); phones.delete(key); } else if (tv) say(tv, { back: key }); else if (f.last) say(res, f.last); return; }
  if (p === '/api/known') { const f = phones.get(url.searchParams.get('key')); return reply(res, f ? 200 : 404, { known: !!f, open: !!(f && f.line) }); }
  if (req.method === 'POST' && p === '/api/join') return read(req, (d) => { if (!d || String(d.code).toUpperCase() !== code) return reply(res, 403, { say: 'That is not the code on the big screen.' }); if (!tv) return reply(res, 503, { say: 'The big screen is not open yet.' }); const key = crypto.randomBytes(12).toString('hex'); phones.set(key, { line: null, last: null }); say(tv, { join: key, hero: d.hero }); reply(res, 200, { key }); });
  if (req.method === 'POST' && p === '/api/from') return read(req, (d) => { if (!d || !phones.has(d.key) || !tv) return reply(res, 409, {}); say(tv, { from: d.key, msg: d.msg }); reply(res, 200, {}); });
  if (req.method === 'POST' && p === '/api/to' && local(req)) return read(req, (d) => { const f = d && phones.get(d.key); if (!f) return reply(res, 404, {}); f.last = d.view; say(f.line, d.view); if (d.gone) { if (f.line) phones.delete(d.key); else f.bye = true; } reply(res, 200, {}); });
  reply(res, 404, {});
});
server.on('error', (e) => { console.log(e.code === 'EADDRINUSE' ? `The arena is already running. Open http://localhost:${PORT}/tv` : e.message); process.exitCode = 1; });
server.listen(PORT, HERE ? '127.0.0.1' : '0.0.0.0', () => { console.log(`Big screen, on this computer:  http://localhost:${PORT}/tv`); if (!HERE) console.log(`Phones on the same Wi-Fi:      http://${addresses()[0] || 'no Wi-Fi found'}:${PORT}   code ${code}`); console.log('Close this window to stop the arena.'); if (process.argv.includes('--open') && process.platform === 'win32') require('child_process').exec(`start "" "http://localhost:${PORT}/tv"`); });
