/* Online saving. The game always saves in the browser first; this carries copies to the maker's Google Sheet and back,
   so a journey can go on in another browser with a save code. Nothing here runs until the player has said yes.
   plan() is the whole decision of what goes where, and can be tested without a browser. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./rules.js'));
  else root.TU_Online = make(root.TU_Rules);
})(this, function (R) {
  const SERVER = 'https://script.google.com/macros/s/AKfycbyjqx1pcSiyyH9U7hB0JsfOJ4GQt22vIVpepdlGCwfu58udrxN58CKYNNA4NTJlshQ/exec';
  const KEY = 'theunknown.online.1', SLOTS = 6;
  const word = (n) => { const a = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return Array.from(b, (x) => a[x % 32]).join(''); };
  const stamp = (h) => h.savedAt || 1;

  /* Compares what is in this browser with what is online.
     local:  [{n, h}]                          journeys here, each with h.id
     online: [{id, n, rev, by, gone, data}]    what the sheet has
     state:  {by, known: {id: {rev, sent}}, gone: {id: rev}}   what this browser knows about the sheet
     Returns what to put here, what to take away here, what to send, and what the player has to decide. */
  function plan(local, online, state) {
    const out = { take: [], drop: [], send: [], tell: [], adopt: [], clash: [], full: [] }, here = new Map(local.map((l) => [l.h.id, l])), there = new Set();
    const used = new Set(local.map((l) => l.n)), later = [];
    for (const o of online) {
      there.add(o.id);
      const l = here.get(o.id), k = state.known[o.id], changed = l && (!k || k.sent !== stamp(l.h));
      if (o.gone) {
        if (!l) { if (o.id in state.gone) out.adopt.push({ id: o.id, gone: true }); continue; }
        if (changed) out.send.push({ id: l.h.id, base: o.rev }); // deleted elsewhere, but played here since, or never seen online: it stays
        else { out.drop.push(l.n); used.delete(l.n); }
        continue;
      }
      const h = R.revive(o.data);
      if (o.id in state.gone && !l) { // deleted here, and the sheet doesn't know yet
        if (state.gone[o.id] === o.rev || o.by === state.by) { out.tell.push({ id: o.id, base: o.rev }); continue; }
      }
      if (!h) continue; // from a newer game, or damaged: leave it alone
      h.id = o.id;
      if (!l) { later.push({ o, h }); continue; }
      if (k && k.rev === o.rev) { if (changed) out.send.push({ id: o.id, base: o.rev }); continue; }
      if (stamp(h) === stamp(l.h)) { out.adopt.push({ id: o.id, rev: o.rev, sent: stamp(l.h) }); continue; }
      if (k && !changed) { out.take.push({ n: l.n, h, rev: o.rev }); continue; }
      if (k && o.by === state.by) { out.send.push({ id: o.id, base: o.rev }); continue; } // its own older copy, the answer got lost
      out.clash.push({ id: o.id, n: l.n, rev: o.rev, h });
    }
    for (const { o, h } of later) {
      let n = o.n >= 1 && o.n <= SLOTS && !used.has(o.n) ? o.n : 0;
      for (let i = 1; !n && i <= SLOTS; i++) if (!used.has(i)) n = i;
      if (n) { used.add(n); out.take.push({ n, h, rev: o.rev }); } else out.full.push(h);
    }
    for (const l of local) if (!there.has(l.h.id)) out.send.push({ id: l.h.id, base: 0 });
    return out;
  }

  const tidy = (code) => { const s = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/S/g, '5').replace(/Z/g, '2').replace(/B/g, '8').replace(/U/g, 'V'); return s.length === 12 ? s.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3') : ''; };

  // For the arena: only looks at the journeys under a code. Nothing changes, not here and not online
  async function peek(typed) {
    const code = tidy(typed); if (!code) return { ok: false, why: 'typo' };
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await (await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, body: JSON.stringify({ do: 'load', code }) })).json();
      return r.ok ? { ok: true, heroes: r.journeys.filter((o) => !o.gone).map((o) => R.revive(o.data)).filter(Boolean) } : r;
    } catch { return { ok: false, why: 'offline' }; } finally { clearTimeout(t); }
  }

  /* box: how the game reads and writes its journeys
     {list(): [{n, h}], put(n, h), drop(n), changed(what)} */
  function connect(box) {
    const read = () => { try { return Object.assign({ on: null, code: '', by: '', known: {}, gone: {} }, JSON.parse(localStorage.getItem(KEY))); } catch { return { on: null, code: '', by: '', known: {}, gone: {} }; } };
    const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* nothing can be kept here */ } };
    const alter = (f) => { const s = read(); f(s); write(s); return s; };
    const api = { state: 'idle', at: 0, clash: [], full: [], stuck: new Set(), busy: null };   // state: idle, working, saved, waiting (no connection), lost (the code is gone)
    let looked = 0;
    const tell = (state) => { api.state = state; if (state === 'saved') api.at = Date.now(); box.changed(state); };
    let timer = 0, tries = 0;

    async function call(message, { quick = false } = {}) {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
      try {
        // plain text, so the browser asks no permission first; no cookies go along
        const r = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: quick, signal: stop.signal, body: JSON.stringify(message) });
        return await r.json();
      } catch { return { ok: false, why: 'offline' }; } finally { clearTimeout(t); }
    }
    const journeys = () => box.list().map((j) => { if (!j.h.id) { j.h.id = word(10); box.put(j.n, j.h); } return j; });

    // what is different from what the sheet had last
    function pending() {
      const s = read(), list = journeys(), out = [];
      for (const { n, h } of list) { const k = s.known[h.id]; if (api.stuck.has(h.id) || api.clash.some((c) => c.id === h.id)) continue; if (!k || k.sent !== stamp(h)) out.push({ id: h.id, n, base: k ? k.rev : 0, data: h }); }
      for (const [id, rev] of Object.entries(s.gone)) out.push({ id, n: 1, base: rev, data: null });
      return out.slice(0, 12);
    }
    function noteAnswer(sent, r) {
      alter((s) => {
        for (const d of r.done || []) {
          const c = sent.find((x) => x.id === d.id); if (!c) continue;
          if (c.data === null) delete s.gone[d.id]; else if (d.full) api.stuck.add(d.id); else s.known[d.id] = { rev: d.rev, sent: stamp(c.data) };
        }
        for (const o of r.clash || []) {
          const c = sent.find((x) => x.id === o.id);
          if (c && c.data === null) { delete s.gone[o.id]; continue; } // deleted here, played elsewhere since: it comes back with the next look
          if (o.gone) { s.known[o.id] = { rev: o.rev, sent: 0 }; continue; } // deleted elsewhere, played here since: it stays, with the next save
          const h = R.revive(o.data), j = journeys().find((x) => x.h.id === o.id);
          if (!h) api.stuck.add(o.id); // from a newer game: left alone
          if (h && j && !api.clash.some((x) => x.id === o.id)) { h.id = o.id; api.clash.push({ id: o.id, n: j.n, rev: o.rev, h }); }
        }
      });
    }
    async function push(quick = false) {
      const s = read(); if (!s.on || !s.code) return true;
      const changes = pending(); if (!changes.length) { if (api.state !== 'saved') tell('saved'); return true; }
      if (!quick) tell('working');
      const r = await call({ do: 'save', code: s.code, by: s.by, changes: changes.map((c) => (c.data ? Object.assign({}, c, { data: R.forSheet(c.data) }) : c)) }, { quick });
      if (read().code !== s.code) return false;
      if (!r.ok) { fail(r.why); return false; }
      noteAnswer(changes, r); tries = 0; tell('saved');
      return true;
    }
    function fail(why) {
      if (why === 'code') { alter((s) => { s.on = false; s.code = ''; s.known = {}; s.gone = {}; }); tell('lost'); return; }
      tell('waiting'); tries++;
      later([8, 20, 60, 180][Math.min(3, tries - 1)] * 1000);
    }
    const later = (ms) => { clearTimeout(timer); timer = setTimeout(sync, ms); };

    // Looks what is online and brings both sides together. One at a time.
    function sync() {
      if (api.busy) return api.busy;
      return api.busy = (async () => {
        clearTimeout(timer);
        const s = read(); if (!s.on || !s.code) return true;
        if (api.seen) { const ok = await push(); if (ok && pending().length) later(2500); return ok; }
        tell('working');
        const r = await call({ do: 'load', code: s.code });
        if (read().code !== s.code) return false;
        if (!r.ok) { fail(r.why); return false; }
        bring(r.journeys); api.seen = true; looked = Date.now();
        const ok = await push(); if (ok && pending().length) later(2500);
        return ok;
      })().finally(() => { api.busy = null; });
    }
    function bring(online) {
      const s = read(), p = plan(journeys(), online, s), playing = box.playing(), rev = (id) => online.find((o) => o.id === id).rev;
      // the journey that is being played is never changed under the player's hands: they are asked at the next quiet moment
      p.take = p.take.filter((t) => { if (t.n !== playing) return true; p.clash.push({ id: t.h.id, n: t.n, rev: t.rev, h: t.h }); return false; });
      if (p.drop.includes(playing)) { p.drop = p.drop.filter((n) => n !== playing); const id = journeys().find((j) => j.n === playing).h.id; p.send.push({ id, base: rev(id) }); }
      for (const n of p.drop) box.drop(n);
      for (const t of p.take) box.put(t.n, t.h);
      alter((x) => {
        for (const t of p.take) x.known[t.h.id] = { rev: t.rev, sent: stamp(t.h) };
        for (const a of p.adopt) if (a.gone) delete x.gone[a.id]; else x.known[a.id] = { rev: a.rev, sent: a.sent };
        for (const c of p.send) x.known[c.id] = { rev: c.base, sent: 0 };
        for (const c of p.tell) x.gone[c.id] = c.base;
        for (const o of online) if (!o.gone && o.id in x.gone && !p.tell.some((c) => c.id === o.id)) delete x.gone[o.id];
      });
      api.clash = p.clash; api.full = p.full;
      if (p.take.length || p.drop.length) box.changed('journeys');
      return p;
    }

    // as they are, so on, asked and code are looked up every time
    Object.defineProperties(api, Object.getOwnPropertyDescriptors({
      ready: /^https?:/.test(SERVER),
      get on() { return !!read().on; }, get asked() { return read().on !== null; }, get code() { return read().code; },
      sync, pending, tidy,
      // after every save of the game: a moment later, so quick changes go together
      saved() { if (read().on && read().code) later(tries ? 8000 : 1500); },
      erased(h) { if (!h || !h.id) return; const s = alter((x) => { const k = x.known[h.id]; if (x.on && k && k.rev) x.gone[h.id] = k.rev; delete x.known[h.id]; }); api.clash = api.clash.filter((c) => c.id !== h.id); api.stuck.clear(); if (s.on) later(300); },
      no() { alter((s) => { s.on = false; }); },
      // a new save code with everything that is in this browser
      async begin() {
        const r = await call({ do: 'start' }); if (!r.ok) return r;
        alter((s) => { s.on = true; s.code = r.code; s.by = s.by || word(12); s.known = {}; s.gone = {}; }); api.clash = []; api.full = []; api.seen = true;
        if (journeys().length) await sync(); else tell('saved');
        return { ok: true, code: r.code };
      },
      // a code from another browser. Journeys that are here already are added to it, unless they are safe under an older code
      async join(typed) {
        const code = tidy(typed); if (!code) return { ok: false, why: 'typo' };
        const was = read(); if (was.on && was.code === code) { api.seen = false; await sync(); return { ok: true, code, same: true }; }
        if (was.on && was.code) { while (api.busy) await api.busy; if (pending().length && !(await push())) return { ok: false, why: 'unsaved' }; if (api.clash.length) return { ok: false, why: 'clash' }; }
        const r = await call({ do: 'load', code }); if (!r.ok) return r;
        const leave = was.on && was.code ? journeys() : [], here = leave.length ? [] : journeys(), ids = new Set(here.map((j) => j.h.id)), live = r.journeys.filter((o) => !o.gone && !ids.has(o.id)).length;
        if (here.length + live > SLOTS) return { ok: false, why: 'room', here: here.length, there: live };
        for (const j of leave) box.drop(j.n);
        alter((s) => { s.on = true; s.code = code; s.by = s.by || word(12); s.known = {}; s.gone = {}; }); api.clash = []; api.full = []; tries = 0;
        const p = bring(r.journeys); api.seen = true; tell('saved'); later(100);
        return { ok: true, code, came: p.take.length, added: here.length, left: leave.length };
      },
      // stops saving online; the journeys stay in this browser. wipe: the online copy is deleted too
      async end(wipe) {
        const s = read();
        if (wipe) { while (api.busy) await api.busy; const r = await call({ do: 'forget', code: s.code }); if (!r.ok && r.why !== 'code') return r; }
        clearTimeout(timer); alter((x) => { x.on = false; x.code = ''; x.known = {}; x.gone = {}; }); api.clash = []; api.full = []; api.seen = false; api.state = 'idle';
        return { ok: true };
      },
      // true when nothing was played here since the last time both sides were the same
      idle(c, h) { const k = read().known[c.id]; return !!k && k.sent === stamp(h); },
      // the player's answer when a journey was played in two browsers
      settle(id, keepOnline) {
        const c = api.clash.find((x) => x.id === id); if (!c) return null;
        api.clash = api.clash.filter((x) => x !== c);
        if (keepOnline) box.put(c.n, c.h);
        alter((s) => { s.known[id] = { rev: c.rev, sent: keepOnline ? stamp(c.h) : 0 }; }); later(100);
        return c.n;
      },
    }));
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => { if (read().on) later(200); });
      // leaving the page: what is not online yet goes along at the last moment
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && read().on && !api.busy && api.seen && pending().length) api.busy = push(true).finally(() => { api.busy = null; });
        // back after a while: maybe another browser went on meanwhile
        else if (document.visibilityState === 'visible' && read().on && !api.busy && Date.now() - looked > 60000) { api.seen = false; sync(); } });
    }
    return api;
  }
  return { connect, peek, plan, tidy, word, SLOTS };
});
