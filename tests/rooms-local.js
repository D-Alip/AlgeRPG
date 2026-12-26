/* Runs the real room service (rooms/worker.js) on this computer, without Cloudflare: node tests/rooms-local.js
   Only what the service uses is imitated: rooms by name, live connections with a note on them, a small store, an alarm.
   Between two messages a room is thrown away and made anew, as Cloudflare does with a quiet room.
   Then open http://localhost:8123/tv?rooms=ws://localhost:8787 from the arena server (node tools/arena-server.js --only-here). */
'use strict';
const http = require('http'), crypto = require('crypto'), path = require('path'), { registerHooks } = require('module'), { pathToFileURL } = require('url');

registerHooks({ resolve: (name, ctx, next) => (name === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(name, ctx)) });

/* One end of a connection: the page's end is tied to a real socket, the service has the other */
class End {
  constructor() { this.readyState = 1; this.note = null; this.peer = null; this.room = null; this.wire = null; }
  accept() {}
  serializeAttachment(v) { const t = JSON.stringify(v); if (t.length > 16384) throw new Error('note too long'); this.note = t; }
  deserializeAttachment() { return this.note === null ? null : JSON.parse(this.note); }
  send(t) { if (this.readyState !== 1) throw new Error('not open'); this.peer.wire ? this.peer.wire.text(t) : this.peer.early.push(['text', t]); }
  close(code = 1000) { if (this.readyState > 1) return; this.readyState = 2; this.peer.wire ? this.peer.wire.close(code) : this.peer.early.push(['close', code]); }
}
globalThis.WebSocketPair = class { constructor() { const a = new End(), b = new End(); a.peer = b; b.peer = a; a.early = []; this[0] = a; this[1] = b; } };
globalThis.WebSocketRequestResponsePair = class { constructor(ask, answer) { this.ask = ask; this.answer = answer; } };
const RealResponse = globalThis.Response;
globalThis.Response = class { constructor(body, o = {}) { this.body = body; this.status = o.status || 200; this.webSocket = o.webSocket; } };

/* A WebSocket, only what is needed here: short control messages, texts in one or more pieces */
function wire(socket, on) {
  let buf = Buffer.alloc(0), parts = [], ended = false, bye = false;
  const frame = (op, data) => { const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); return h; })(); if (!socket.destroyed) socket.write(Buffer.concat([head, data])); };
  const end = (code) => { if (ended) return; ended = true; on.close(code); socket.end(); };
  socket.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return; let n = buf[1] & 127, at = 2; const op = buf[0] & 15, fin = buf[0] & 128;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (buf.length < at + 4 + n) return; const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3]; buf = buf.subarray(at + 4 + n);
      if (op === 8) { const code = n >= 2 ? data.readUInt16BE(0) : 1005; if (bye) end(code); else if (!ended) { ended = true; on.close(code); setTimeout(() => socket.destroy(), 500).unref(); } return; } // the service says goodbye back
      if (op === 9) frame(10, data); else if (op < 3) { parts.push(data); if (fin) { const t = Buffer.concat(parts).toString('utf8'); parts = []; on.text(t); } }
    }
  });
  socket.on('error', () => end(1006)); socket.on('close', () => end(1006));
  return { text: (t) => frame(1, Buffer.from(t)), close: (code) => { if (bye) { on.twice(); return; } bye = true; const b = Buffer.alloc(2); b.writeUInt16BE(code); frame(8, b); if (ended) socket.end(); setTimeout(() => socket.destroy(), 500).unref(); } };
}

async function serve({ port = 8787, pages = 'http://localhost:8123 http://127.0.0.1:8123', knocks = 0, speed = 1 } = {}) {
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'rooms', 'worker.js')).href), rooms = new Map(), counts = { messages: 0, woken: 0, twice: 0, errors: [] }, seen = new Map();
  function room(name) {
    if (!rooms.has(name)) {
      const kept = new Map(), ends = []; let alarm = null, auto = null, line = Promise.resolve();
      const storage = { get: async (k) => kept.get(k), put: async (k, v) => { kept.set(k, v); }, deleteAll: async () => { kept.clear(); }, setAlarm: async (t) => { clearTimeout(alarm); alarm = setTimeout(() => run((r) => r.alarm()), (t - Date.now()) / speed); alarm.unref(); }, deleteAlarm: async () => { clearTimeout(alarm); } };
      const ctx = { storage, setWebSocketAutoResponse: (p) => { auto = p; }, acceptWebSocket: (w) => { w.room = r; ends.push(w); }, getWebSockets: () => ends.filter((w) => w.readyState < 3) };
      // One after the other, and every time with a fresh room: nothing may live in its memory
      const run = (f) => { const p = line.then(() => { counts.woken++; return f(new mod.Room(ctx, {})); }); line = p.catch((e) => { counts.errors.push(e.stack); console.log(e); }); return p; };
      const r = { kept, ends, run, fetch: (q) => run((o) => o.fetch(q)), text: (w, t) => { if (auto && t === auto.ask) { if (w.readyState === 1) w.send(auto.answer); return; } counts.messages++; run((o) => (w.readyState > 2 ? null : o.webSocketMessage(w, t))); }, close: (w, code) => { run(async (o) => { await o.webSocketClose(w, code); }).finally(() => {}); if (code === 1006) w.readyState = 3; else setTimeout(() => { w.readyState = 3; }, 20).unref(); } };
      rooms.set(name, r);
    }
    return rooms.get(name);
  }
  const env = { PAGES: pages, ROOM: { idFromName: (n) => n, get: (n) => room(n) } };
  if (knocks) env.KNOCK = { limit: async ({ key }) => { const n = (seen.get(key) || 0) + 1; seen.set(key, n); return { success: n <= knocks }; } };
  const ask = (req) => mod.default.fetch({ url: `http://${req.headers.host}${req.url}`, headers: { get: (k) => (k === 'CF-Connecting-IP' ? req.socket.remoteAddress : req.headers[k.toLowerCase()] || null) } }, env);
  const server = http.createServer(async (req, res) => { const r = await ask(req); res.writeHead(r.status); res.end(r.body || ''); });
  server.on('upgrade', async (req, socket) => {
    const r = await ask(req); if (!r.webSocket) { socket.end(`HTTP/1.1 ${r.status} No\r\nConnection: close\r\n\r\n`); return; }
    const page = r.webSocket, here = page.peer; socket.setNoDelay(true);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
    page.wire = wire(socket, { twice: () => { counts.twice++; }, text: (t) => { if (here.room) here.room.text(here, t); }, close: (code) => { if (here.room) here.room.close(here, code); } });
    for (const [k, v] of page.early.splice(0)) page.wire[k](v);
  });
  await new Promise((ok, no) => { server.on('error', no); server.listen(port, '127.0.0.1', ok); });
  return { server, rooms, counts, port: server.address().port, stop: () => { server.closeAllConnections(); server.close(); for (const r of rooms.values()) for (const w of r.ends) if (w.peer.wire) w.peer.wire.close(1001); } };
}
module.exports = { serve, RealResponse };
if (require.main === module) serve({ port: Number(process.env.PORT) || 8787 }).then((s) => console.log(`Rooms on this computer only: ws://localhost:${s.port}`));
