/* AlgeRPG Arena: online rooms, a small service on Cloudflare.
   A room only passes messages on: from the phones to the big screen, and from the big screen to each phone.
   The match itself runs in the page of the big screen (js/arena-host.js). A room keeps nothing but the key of its big screen,
   and even that is gone ten minutes after the big screen has left. */
import { DurableObject } from 'cloudflare:workers';

const CODE = /^[BCDFGHJKLMNPRSTVWXZ]{4}$/, KEY = /^[0-9a-f]{32}$/;
const PHONES = 8, LINES = 24; // lines: everyone who is connected, also those who have not said yet who they are
const SIZE = { phone: 4000, screen: 120000 }, PACE = { phone: 80, screen: 600 }, WINDOW = 10000; // longest message, and most messages in ten seconds
const MINUTE = 60000, LATE = 10 * MINUTE, CHECK = 12 * 60 * MINUTE;
// Why a line is closed. js/rooms.js turns these numbers into words
const WHY = { replaced: 4000, taken: 4001, gone: 4003, none: 4004, away: 4005, open: 4008, full: 4009, wrong: 4013, often: 4029 };

const say = (ws, d) => { try { ws.send(JSON.stringify(d)); } catch { /* just left */ } };
const about = (ws) => ws.deserializeAttachment() || {};
const shut = (ws, why) => { try { ws.serializeAttachment({ ...about(ws), shut: true }); ws.close(why); } catch { /* already closed */ } };
const refuse = (why) => { const [page, here] = Object.values(new WebSocketPair()); here.accept(); here.close(why); return new Response(null, { status: 101, webSocket: page }); };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/room') return new Response('Rooms of the AlgeRPG Arena', { status: url.pathname === '/' ? 200 : 404 });
    if (String(request.headers.get('Upgrade')).toLowerCase() !== 'websocket') return new Response('Only for the game', { status: 426 });
    if (!String(env.PAGES).split(' ').includes(request.headers.get('Origin'))) return new Response('Only for the game', { status: 403 });
    const code = url.searchParams.get('code') || '';
    // Against trying out codes. The address of the visitor is only counted, never kept
    if (env.KNOCK && !(await env.KNOCK.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' })).success) return refuse(WHY.often);
    if (!CODE.test(code)) return refuse(WHY.none);
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(request);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // keeps lines open without waking the room
  }

  lines(role) { return this.ctx.getWebSockets().filter((w) => w.readyState === 1 && (role === undefined || about(w).role === role)); }

  async fetch() {
    const now = Date.now();
    for (const w of this.lines('')) if (now - about(w).since > WINDOW) shut(w, WHY.wrong);
    if (this.lines().length >= LINES) return refuse(WHY.full);
    const [page, here] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(here);
    here.serializeAttachment({ role: '', key: '', since: now, from: now, n: 0 });
    return new Response(null, { status: 101, webSocket: page });
  }

  async webSocketMessage(ws, text) {
    const a = about(ws), now = Date.now(), kind = a.role === 'screen' ? 'screen' : 'phone';
    if (now - a.from > WINDOW) { a.from = now; a.n = 0; }
    a.n++; ws.serializeAttachment(a);
    if (typeof text !== 'string' || text.length > SIZE[kind]) return shut(ws, WHY.wrong);
    if (a.n > PACE[kind]) return shut(ws, WHY.often);
    let d = null; try { d = JSON.parse(text); } catch { /* not from the game */ }
    if (!d || typeof d !== 'object') return shut(ws, WHY.wrong);
    if (a.role === 'screen') this.fromScreen(d); else if (a.role === 'phone') this.fromPhone(ws, a.key, d); else await this.hello(ws, a, d);
  }

  // The first message says who this is: {screen: key} or {phone: key, hero}. Someone who comes back leaves out the hero
  async hello(ws, a, d) {
    const store = this.ctx.storage, owner = await store.get('owner');
    if (typeof d.screen === 'string' && KEY.test(d.screen)) {
      if (owner && owner !== d.screen) return shut(ws, WHY.taken);
      if (!owner) await store.put('owner', d.screen);
      await store.setAlarm(Date.now() + CHECK);
      for (const w of this.lines('screen')) shut(w, WHY.replaced);
      ws.serializeAttachment({ ...a, role: 'screen' });
      const phones = this.lines('phone');
      say(ws, { room: true, phones: phones.map((w) => about(w).key) });
      for (const w of phones) say(w, { screen: true });
      return;
    }
    if (typeof d.phone !== 'string' || !KEY.test(d.phone)) return shut(ws, WHY.wrong);
    if (!owner) return shut(ws, WHY.none);
    const screen = this.lines('screen')[0], same = this.lines('phone').filter((w) => about(w).key === d.phone);
    if (same.length && d.soft) return shut(ws, WHY.open);
    if (d.hero && !screen) return shut(ws, WHY.away);
    for (const w of same) shut(w, WHY.replaced);
    if (this.lines('phone').length >= PHONES) return shut(ws, WHY.full);
    ws.serializeAttachment({ ...a, role: 'phone', key: d.phone });
    if (!screen) say(ws, { screen: false }); else say(screen, d.hero ? { join: d.phone, hero: d.hero } : { back: d.phone });
  }

  // {to: {key: what this phone shows}, out: [keys that lose their seat]}
  fromScreen(d) {
    const to = d.to && typeof d.to === 'object' ? d.to : {}, out = Array.isArray(d.out) ? d.out : [];
    for (const w of this.lines('phone')) { const { key } = about(w); if (Object.hasOwn(to, key)) say(w, to[key]); if (out.includes(key)) shut(w, WHY.gone); }
  }

  fromPhone(ws, key, d) {
    const screen = this.lines('screen')[0];
    if (!screen) say(ws, { screen: false }); else if (d.msg && typeof d.msg === 'object') say(screen, { from: key, msg: d.msg });
  }

  async webSocketClose(ws, code) {
    // Say goodbye back, but not twice: a browser takes a second one for an error
    if (!about(ws).shut) try { if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) ws.close(code); else ws.close(); } catch { /* gone already */ }
    await this.left(ws);
  }

  async webSocketError(ws) { await this.left(ws); }

  // Without a big screen the phones wait for it, for ten minutes
  async left(ws) {
    if (about(ws).role !== 'screen' || this.lines('screen').some((w) => w !== ws)) return;
    for (const w of this.lines('phone')) say(w, { screen: false });
    await this.ctx.storage.setAlarm(Date.now() + LATE);
  }

  async alarm() {
    if (this.lines('screen').length) { await this.ctx.storage.setAlarm(Date.now() + CHECK); return; }
    for (const w of this.lines()) shut(w, WHY.none);
    await this.ctx.storage.deleteAll();
  }
}
