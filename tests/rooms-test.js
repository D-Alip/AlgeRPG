/* Online rooms: node tests/rooms-test.js
   Runs the real room service (rooms/worker.js) on this computer and connects to it like the pages do, with js/rooms.js. */
'use strict';
const net = require('net'), { serve } = require('./rooms-local.js'), H = require('../js/arena-host.js'), PAGE = 'https://pages.test';
let n = 0; const ok = (t, what) => { n++; if (!t) { console.log('WRONG: ' + what); process.exitCode = 1; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, what, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) { ok(false, 'waited in vain: ' + what); return false; } await wait(5); } ok(true); return true; };
class Socket extends WebSocket { constructor(url) { super(url, { headers: { Origin: PAGE } }); Socket.all.push(this); } } Socket.all = [];
const R = require('../js/rooms.js');

// A raw line, for things the game itself never sends
function raw(port, code, first) { const w = new Socket(`ws://127.0.0.1:${port}/room?code=${code}`), o = { w, got: [], shut: 0 }; w.onmessage = (e) => o.got.push(e.data === 'pong' ? 'pong' : JSON.parse(e.data)); w.onclose = (e) => { o.shut = e.code; }; o.open = new Promise((r) => { w.onopen = () => { if (first) w.send(JSON.stringify(first)); r(); }; w.onerror = () => r(); }); o.say = (d) => w.send(typeof d === 'string' ? d : JSON.stringify(d)); return o; }
const knock = (port, path, origin, upgrade = true) => new Promise((done) => { const s = net.connect(port, '127.0.0.1', () => s.write(`GET ${path} HTTP/1.1\r\nHost: x\r\n${origin ? `Origin: ${origin}\r\n` : ''}${upgrade ? 'Connection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' : ''}\r\n`)); s.once('data', (d) => { done(Number(String(d).split(' ')[1])); s.destroy(); }); s.on('error', () => done(0)); });

/* The big screen and a phone, as arena-tv.js and phone.html use them */
function screen(port, code, key, opt = {}) {
  const t = { ways: [], net: { key: new Map(), id: new Map() }, sent: 0, turns: 0 }; let bundle = null;
  const post = (k, view, out) => { if (!bundle) { bundle = { to: {}, out: [] }; queueMicrotask(() => { const b = bundle; bundle = null; t.sent++; t.line.send(b); }); } bundle.to[k] = view; if (out) bundle.out.push(k); };
  const known = (k) => { const id = t.net.id.get(k), v = id && t.host.view(id); if (v) post(k, v); else post(k, { gone: true }, true); };
  t.host = opt.host || H.Host({ phone: (id, v) => { if (t.net.key.has(id)) post(t.net.key.get(id), v); }, screen: () => {}, show: () => setTimeout(() => t.host.shown(), opt.show || 5) }, { tries: 2, fast: true, seconds: opt.seconds || 30 }); if (opt.host) t.net = opt.net;
  t.line = R.open(code, () => ({ screen: key }), { got(d) { if (d.room) t.ways.push('open'); if (d.phones) d.phones.forEach(known); else if (d.back) known(d.back); else if (d.join && t.net.id.has(d.join)) known(d.join); else if (d.join) { const id = t.host.join(d.hero); if (!id) { post(d.join, { full: true }, true); return; } t.net.key.set(id, d.join); t.net.id.set(d.join, id); t.host.tellAll(); } else if (d.from && t.net.id.has(d.from)) { t.turns++; t.host.from(t.net.id.get(d.from), d.msg); } }, down: () => t.ways.push('lost'), end: (w) => t.ways.push(w) }, { server: `ws://127.0.0.1:${port}`, Socket, pace: opt.pace || 0.05 });
  return t;
}
function phone(port, code, key, hero, soft, opt = {}) {
  const p = { v: null, ways: [], key, views: 0 };
  p.line = R.open(code, () => (p.v ? { phone: key } : { phone: key, hero, soft }), { got(d) { if (d.screen === false) p.ways.push('waits'); else if (d.screen === true) p.ways.push('back'); else if (d.full || d.gone) { p.ways.push(d.full ? 'full' : 'sent away'); p.line.close(); } else { p.v = d; p.views++; if (p.plays) p.play(); } }, down: () => p.ways.push('lost'), end: (w) => p.ways.push(w) }, { server: `ws://127.0.0.1:${port}`, Socket, pace: opt.pace || 0.05 });
  p.done = ''; p.play = () => { const v = p.v; let d = null, tag = ''; if (v.q) { tag = `a${v.turn}${v.q.note}`; d = { do: 'answer', turn: v.turn, values: Array(v.q.gaps).fill(3) }; } else if (v.options) { tag = `p${v.turn}`; const o = v.options[v.turn % v.options.length]; d = { do: 'pick', turn: v.turn, move: o.move, to: o.targets && o.targets.length ? o.targets[0] : -1 }; } else if (v.phase === 'wait' && v.players.find((x) => x.id === v.you).state !== 'ready') { tag = `r${v.turn}`; d = { do: 'ready' }; } if (d && tag !== p.done) { p.done = tag; if (!p.line.send({ msg: d })) p.done = ''; } };
  return p;
}
const hero = (i) => ({ name: `Hero ${i}`, cls: ['thief', 'ranger', 'magician', 'barbarian', 'tinkerer', 'thief'][i % 6], trinket: 'purse', level: 1 });

async function doors() { // who gets in
  const s = await serve({ port: 0, pages: PAGE }), p = s.port;
  ok(await knock(p, '/room?code=BCDF', 'https://elsewhere.test') === 403 && await knock(p, '/room?code=BCDF', '') === 403 && await knock(p, '/room?code=BCDF', PAGE + '.evil.test') === 403, 'other pages stay outside');
  ok(await knock(p, '/room?code=BCDF', PAGE, false) === 426 && await knock(p, '/other', PAGE) === 404 && await knock(p, '/', '', false) === 200, 'only rooms'); ok(s.rooms.size === 0, 'nothing of that made a room');
  for (const c of ['', 'abcd', 'AEIO', 'BCDFG', '../x', 'BCD%00']) { const w = raw(p, c); await until(() => w.shut === 4004, 'no room called ' + c); }
  const none = raw(p, 'BCDF', { phone: R.key(), hero: hero(0) }); await until(() => none.shut === 4004, 'a room without a big screen'); ok(s.rooms.get('BCDF').kept.size === 0, 'guessing keeps nothing');
  const key = R.key(), tv = raw(p, 'BCDF', { screen: key }); await until(() => tv.got.length, 'the room opens'); ok(tv.got[0].room && tv.got[0].phones.length === 0, 'an empty room');
  const thief = raw(p, 'BCDF', { screen: R.key() }); await until(() => thief.shut === 4001, 'a room can not be taken over'); ok(!tv.shut, 'and its big screen stays');
  const a = raw(p, 'BCDF', { phone: 'a'.repeat(32), hero: hero(0) }), b = raw(p, 'BCDF', { phone: 'b'.repeat(32), hero: hero(1) }); await until(() => tv.got.length === 3, 'two join');
  tv.say({ to: { ['a'.repeat(32)]: { for: 'a' }, ['b'.repeat(32)]: { for: 'b' }, __proto__: { x: 1 } } }); await until(() => a.got.length && b.got.length, 'both get something'); ok(a.got.length === 1 && a.got[0].for === 'a' && b.got.length === 1 && b.got[0].for === 'b', 'everyone only gets their own'); ok(!JSON.stringify([a.got, b.got]).includes('aaaa'), 'no phone learns the key of another');
  a.say({ msg: { do: 'x' }, from: 'b'.repeat(32), to: { ['b'.repeat(32)]: 1 }, out: ['b'.repeat(32)], screen: key }); await until(() => tv.got.length === 4, 'a message arrives'); ok(tv.got[3].from === 'a'.repeat(32) && Object.keys(tv.got[3]).join() === 'from,msg', 'nobody can speak for someone else'); await wait(30); ok(!b.shut && b.got.length === 1, 'or send someone away');
  const soft = raw(p, 'BCDF', { phone: 'a'.repeat(32), soft: true }); await until(() => soft.shut === 4008, 'a second tab leaves the first alone'); const again = raw(p, 'BCDF', { phone: 'a'.repeat(32) }); await until(() => a.shut === 4000, 'or takes over when asked to'); ok(tv.got.at(-1).back === 'a'.repeat(32), 'the big screen hears who is back');
  for (const j of ['no json', '5', 'null', '"x"', '[]', '{"phone":5}', '{"screen":"x"}', '{"phone":"' + 'g'.repeat(32) + '"}']) { const w = raw(p, 'BCDF'); await w.open; w.say(j); await until(() => w.shut === 4013, 'nonsense at the door: ' + j); }
  for (const j of ['no json', '7']) { const w = raw(p, 'BCDF', { phone: R.key(), hero: hero(0) }); await w.open; w.say(j); await until(() => w.shut === 4013, 'nonsense later: ' + j); }
  const long = raw(p, 'BCDF', { phone: R.key(), hero: { name: 'x'.repeat(5000) } }); await until(() => long.shut === 4013, 'too long'); const fast = raw(p, 'BCDF', { phone: R.key(), hero: hero(0) }); await fast.open; for (let i = 0; i < 100; i++) fast.say({ msg: { i } }); await until(() => fast.shut === 4029, 'too fast');
  again.say('ping'); await until(() => again.got.at(-1) === 'pong', 'an answer to a sign of life');
  const more = Array.from({ length: 7 }, () => raw(p, 'BCDF', { phone: R.key(), hero: hero(0) })); await until(() => more.filter((w) => w.shut === 4009).length === 1, 'eight phones at most'); const idle = Array.from({ length: 30 }, () => raw(p, 'BCDF')); await until(() => idle.filter((w) => w.shut === 4009).length >= 10, 'and no crowd at the door');
  ok(s.counts.errors.length === 0 && s.counts.twice === 0, 'no errors in the service, and no second goodbye'); s.stop();
}
async function guesses() { const s = await serve({ port: 0, pages: PAGE, knocks: 60 }), l = []; for (let i = 0; i < 70; i++) { const w = raw(s.port, R.code(), { phone: R.key(), hero: hero(0) }); l.push(w); } await until(() => l.every((w) => w.shut), 'all answered'); ok(l.filter((w) => w.shut === 4029).length === 10, 'guessing stops after 60 tries'); s.stop(); }
async function leaving() { // the big screen leaves for good: after the wait the room is gone
  const s = await serve({ port: 0, pages: PAGE, speed: 4000 }), key = R.key(), tv = raw(s.port, 'BCDG', { screen: key }); await until(() => tv.got.length, 'open'); const a = raw(s.port, 'BCDG', { phone: R.key(), hero: hero(0) }); await until(() => tv.got.length === 2, 'joined');
  tv.w.close(); await until(() => a.got.some((d) => d.screen === false), 'the phone hears that it waits'); const late = raw(s.port, 'BCDG', { phone: R.key(), hero: hero(1) }); await until(() => late.shut === 4005, 'nobody new meanwhile'); await until(() => a.shut === 4004, 'after the wait it is over'); ok(s.rooms.get('BCDG').kept.size === 0, 'and nothing is kept');
  const next = raw(s.port, 'BCDG', { screen: R.key() }); await until(() => next.got.length, 'the code is free again'); ok(s.counts.errors.length === 0 && s.counts.twice === 0, 'no errors in the service, and no second goodbye'); s.stop();
}
async function match(k, trouble) { // a whole match over the line, with lines breaking all the time if there is trouble
  const s = await serve({ port: 0, pages: PAGE }), code = R.code(), tv = screen(s.port, code, R.key(), { seconds: trouble ? 3 : 30 }), sockets = Socket.all.length; await until(() => tv.ways.includes('open'), 'open');
  const l = []; for (let i = 0; i < k; i++) { l.push(phone(s.port, code, R.key(), hero(i))); await until(() => l[i].v, 'joined'); } if (k < 3) tv.host.addBot();
  if (k === 6) { const x = phone(s.port, code, R.key(), hero(6)); await until(() => x.ways.includes('full'), 'the seventh hears that it is full'); }
  const names = l.map((p) => p.v.players.find((x) => x.id === p.v.you).name); ok(new Set(names).size === k, 'everyone has their own seat'); s.counts.messages = 0; tv.sent = 0; tv.host.start(); for (const p of l) { p.plays = true; p.play(); }
  let cuts = 0; const shears = trouble ? setInterval(() => { const live = Socket.all.slice(sockets - 1).filter((w) => w.readyState === 1); if (live.length) { cuts++; live[Math.floor(Math.random() * live.length)].close(); } for (const p of l) if (p.v && p.line.up) { p.done = ''; p.play(); } }, 15) : 0;
  await until(() => tv.host.phase === 'end' || (tv.host.phase === 'last' && tv.host.screen().turn > 15), 'the match comes to an end', 45000); clearInterval(shears); await wait(150);
  if (tv.host.phase === 'end') await until(() => l.every((p) => p.v.phase === 'end' && p.v.winners.join() === tv.host.screen().winners.join()), 'every phone knows who won');
  ok(l.every((p, i) => p.v.players.find((x) => x.id === p.v.you).name === names[i]), 'and still sits where it sat'); ok(s.counts.errors.length === 0 && s.counts.twice === 0, 'no errors in the service, and no second goodbye');
  const say = `${k} phones: ${tv.host.screen().round} rounds, ${s.counts.messages} messages to the room (${tv.sent} of them from the big screen)${trouble ? `, ${cuts} lines cut` : ''}`; tv.line.close(); l.forEach((p) => p.line.close()); s.stop(); return say;
}
async function reload() { // the page of the big screen is opened again: same code, but the old seats are gone
  const s = await serve({ port: 0, pages: PAGE }), code = R.code(), key = R.key(), one = screen(s.port, code, key); await until(() => one.ways.includes('open'), 'open'); const p = phone(s.port, code, R.key(), hero(0)); await until(() => p.v, 'joined');
  const two = screen(s.port, code, key); await until(() => one.ways.includes('replaced'), 'the old page lets go'); await until(() => p.ways.includes('sent away'), 'the phone can join anew'); const q = phone(s.port, code, R.key(), hero(1)); await until(() => q.v, 'and does'); await wait(80); ok(one.ways.filter((w) => w === 'open').length === 1 && two.ways.join() === 'open', 'the two pages do not fight over the room');
  two.line.close(); q.line.close(); s.stop();
}
async function silent() { // a line that is dead without anybody saying so
  const s = await serve({ port: 0, pages: PAGE }), code = R.code(), tv = screen(s.port, code, R.key()); await until(() => tv.ways.includes('open'), 'open'); const p = phone(s.port, code, R.key(), hero(0), false, { pace: 0.01 }); await until(() => p.v, 'joined');
  const w = Socket.all.at(-1), before = p.views; w.onmessage = () => {}; await until(() => p.ways.includes('lost') && p.views > before, 'noticed, and back in the same seat'); ok(tv.host.screen().players.length === 1, 'without a second seat'); tv.line.close(); p.line.close(); s.stop();
}
/* ---- the QR code: read back with a reader written the other way round ---- */
function readQR(m) {
  const n = m.length, v = (n - 17) / 4, mask = [0, 1, 2].reduce((a, i) => a | ((m[8][4 - i] ^ [1, 0, 1][i]) << i), 0); // the mask is in bits 10 to 12 of the format, turned over with 101
  const flip = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 6 === 0, (r, c) => ((r * c) % 6) < 3, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0][mask];
  const fixed = (r, c) => (r < 9 && c < 9) || (r < 9 && c > n - 9) || (r > n - 9 && c < 9) || r === 6 || c === 6 || (v > 1 && Math.abs(r - (n - 7)) < 3 && Math.abs(c - (n - 7)) < 3), bits = [];
  let c = n - 1, up = true; while (c > 0) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const x of [c, c - 1]) if (!fixed(r, x)) bits.push(m[r][x] ^ (flip(r, x) ? 1 : 0)); } up = !up; c -= 2; }
  const all = []; for (let i = 0; i + 8 <= bits.length; i += 8) all.push(parseInt(bits.slice(i, i + 8).join(''), 2)); const [room, blocks] = [[16, 1], [28, 1], [44, 1], [64, 2], [86, 2], [108, 4]][v - 1], k = room / blocks, data = []; for (let b = 0; b < blocks; b++) for (let i = 0; i < k; i++) data.push(all[i * blocks + b]);
  const len = ((data[0] & 15) << 4) | (data[1] >> 4); return data[0] >> 4 === 4 ? String.fromCharCode(...Array.from({ length: len }, (_, i) => ((data[i + 1] & 15) << 4) | (data[i + 2] >> 4))) : '';
}
function qr() {
  const Q = require('../js/qr.js'); for (const text of ['x', 'http://192.168.1.23:8123/#BCDF', 'https://d-alip.github.io/AlgeRPG/phone#DMJC', 'https://example.org/a/much/longer/way/to/the/game/phone#XWVT', 'y'.repeat(85), 'z'.repeat(106)]) for (const mask of [undefined, 0, 1, 2, 3, 4, 5, 6, 7]) ok(readQR(Q.code(text, mask)) === text, 'a QR code says ' + text);
  ok(Q.code('x'.repeat(107)) === null && Q.svg('x'.repeat(107)) === '', 'too long: no QR code instead of a wrong one'); ok(/^<svg[^]*viewBox="0 0 41 41"/.test(Q.svg('https://d-alip.github.io/AlgeRPG/phone#DMJC')), 'with a light edge of four');
}

// Every match in a process of its own, or they would keep each other waiting
const parts = { doors: async () => { ok(!require('../tools/stamp.js').old().length, 'the pages ask for the newest files (if not: node tools/stamp.js)'); qr(); await doors(); await guesses(); await leaving(); await reload(); await silent(); }, one: () => match(1), two: () => match(2), six: () => match(6), 'two, cut': () => match(2, true), 'four, cut': () => match(4, true), 'six, cut': () => match(6, true) };
(async () => {
  const t = Date.now(), part = process.argv[2];
  if (part) { const say = await parts[part](); if (say) console.log(say); console.log(`#${n}`); process.exit(); }
  const all = await Promise.all(Object.keys(parts).map((k) => new Promise((done) => require('child_process').execFile(process.execPath, [__filename, k], { timeout: 90000 }, (e, out) => done([k, e, out])))));
  let sum = 0; for (const [k, e, out] of all) { sum += Number((/#(\d+)/.exec(out) || [])[1] || 0); const text = out.replace(/#\d+\s*/, '').trim(); if (text) console.log(text); if (e) { console.log(`WRONG: ${k}`); process.exitCode = 1; } }
  console.log(`${process.exitCode ? 'Something is wrong, ' : 'All '}${sum} checks${process.exitCode ? '' : ' fine'}, ${((Date.now() - t) / 1000).toFixed(1)} s`);
})();
