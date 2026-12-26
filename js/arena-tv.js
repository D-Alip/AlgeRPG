/* AlgeRPG Arena: the big screen. Seats everyone, shows what happens in a round, and holds the connection to the phones.
   On the web, phones join an online room with a code. From the arena server they join on the same Wi-Fi. Opened as a file, you play on this computer against computer players. */
(function () {
  'use strict';
  const A = window.TU_Arena, H = window.TU_ArenaHost, P = window.TU_ArenaPhone, R = window.TU_Rooms, Art = window.TU_Art, { Px, ramps: C } = window.TU_Pixel, esc = P.esc;
  const app = document.getElementById('app'), phoneBox = document.createElement('aside'), stage = document.createElement('main');
  const tiles = Art.tiles(); document.documentElement.style.setProperty('--wood', `url(${tiles.wood})`); document.documentElement.style.setProperty('--grass', `url(${tiles.grass})`);
  phoneBox.className = 'side'; phoneBox.hidden = true; app.append(stage, phoneBox);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms * pace)); let pace = 1;

  /* ---------- small pictures ---------- */
  const draw = {
    arrow: (p) => p.path([[2, 7], [18, 7]], 1.6, C.wood).poly([[17, 3], [23, 7], [17, 11]], C.steel).dots(C.red[2], 2, 5, 3, 5, 2, 9, 3, 9, 4, 6, 4, 8),
    dragon: (p) => p.path([[1, 7], [17, 7]], 3, C.flame).poly([[16, 1], [24, 7], [16, 13]], C.flame).dots(C.red[1], 4, 3, 8, 11, 12, 3),
    orb: (p) => p.ell(11, 7, 6, 6, C.blue).ell(10, 6, 3, 3, C.ice).dots('#ffffff', 9, 4, 8, 5),
    frost: (p) => p.path([[4, 7], [20, 7]], 2, C.ice).path([[12, 1], [12, 13]], 2, C.ice).path([[7, 2], [17, 12]], 1.6, C.pale).path([[17, 2], [7, 12]], 1.6, C.pale),
    ghost: (p) => p.ell(12, 7, 8, 6, C.plum).ell(10, 6, 5, 4, C.pink).dots('#ffffff', 9, 5, 14, 5),
    earth: (p) => p.poly([[3, 13], [7, 3], [11, 9], [15, 1], [21, 13]], C.stone).path([[4, 13], [20, 13]], 2, C.moss),
    gear: (p) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.rect(11 + Math.cos(a) * 6 - 1, 7 + Math.sin(a) * 6 - 1, 3, 3, C.gold); } p.ell(12, 7, 5, 5, C.gold).ell(12, 7, 2, 2, C.wood); },
    wrench: (p) => p.path([[4, 12], [17, 4]], 3, C.steel).ell(18, 3.6, 4, 3.6, C.steel).rect(18, 0, 3, 3, '#000000'),
    mark: (p) => { p.ell(12, 7, 7, 7, C.red).ell(12, 7, 5, 5, C.bone).ell(12, 7, 2.6, 2.6, C.red); },
    purse: (p) => p.ell(12, 9, 6, 5, C.wood).rect(9, 2, 7, 3, C.wood).rect(8, 4, 9, 1, C.gold[2]).dots(C.gold[3], 11, 8, 12, 9, 11, 10),
    cry: (p) => p.path([[4, 4], [8, 7], [4, 10]], 2, C.red).path([[11, 2], [16, 7], [11, 12]], 2, C.flame),
    boot: (p) => p.rect(6, 1, 6, 9, C.wood).ell(13, 10, 6, 3, C.wood).rect(6, 12, 13, 1, C.boar[0]).dots(C.moss[1], 9, 11, 15, 10, 17, 11),
    bottle: (p) => p.rect(9, 5, 7, 8, C.green).rect(11, 1, 3, 4, C.green).rect(11, 0, 3, 1, C.wood[2]).dots('#ffffff', 10, 6, 10, 7),
    star: (p) => p.poly([[12, 0], [14, 5], [20, 5], [15, 8], [17, 13], [12, 10], [7, 13], [9, 8], [4, 5], [10, 5]], C.flame).dots('#ffffff', 11, 5, 12, 4),
    shield: (p) => p.poly([[4, 1], [20, 1], [19, 8], [12, 13], [5, 8]], C.steel).path([[12, 2], [12, 11]], 1.4, C.gold).path([[6, 5], [18, 5]], 1.4, C.gold),
    broken: (p) => p.poly([[4, 1], [11, 1], [9, 5], [12, 7], [10, 12], [5, 8]], C.steel).poly([[14, 1], [20, 1], [19, 8], [13, 12], [15, 7], [12, 5]], C.steel),
    eye: (p) => p.ell(12, 7, 10, 6, C.bone).ell(12, 7, 4.4, 4.4, C.blue).ell(12, 7, 2, 2, '#1c1430').dots('#ffffff', 11, 5),
    trap: (p) => p.path([[2, 11], [22, 11]], 2, C.steel).poly([[3, 10], [5, 4], [7, 10]], C.steel).poly([[8, 10], [10, 3], [12, 10]], C.steel).poly([[13, 10], [15, 3], [17, 10]], C.steel).poly([[18, 10], [20, 4], [22, 10]], C.steel),
  };
  const kept = {}; const pic = (n) => kept[n] || (kept[n] = (() => { const p = new Px(26, 16); draw[n](p); p.d = p.d.map((c) => (c === '#000000' ? null : c)); return p.outline().url(); })());
  const trickPic = { cry: 'cry', frost: 'frost', strike: 'ghost', earth: 'earth', seer: 'frost', mark: 'mark', pocket: 'purse', wrench: 'wrench' };
  const hitPic = { ranger: 'arrow', magician: 'orb', tinkerer: 'gear' };

  /* ---------- the connection to the phones ---------- */
  // On the same Wi-Fi through the arena server of this computer, or through an online room
  const net = { on: false, code: '', address: '', way: '', key: new Map(), id: new Map() }; // key of a phone <-> player. way, only for a room: opening, open, lost, failed or moved
  const post = (d) => (R.on ? toRoom(d) : fetch('/api/to', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).catch(() => {}));
  function hear(d) {
    const send = (key, view) => post({ key, view, gone: !!(view.gone || view.full) }), known = (key) => { const id = net.id.get(key), v = id && host.view(id); if (v) post({ key, id, view: v }); else send(key, { gone: true }); };
    if (d.phones) for (const key of d.phones) known(key);
    else if (d.back) known(d.back);
    else if (d.join && net.id.has(d.join)) known(d.join);
    else if (d.join) { const id = host.join(d.hero || {}); if (!id) { send(d.join, { full: true }); return; } net.key.set(id, d.join); net.id.set(d.join, id); host.tellAll(); }
    else if (d.from && net.id.has(d.from)) host.from(net.id.get(d.from), d.msg);
  }
  function connect() {
    if (R.on) { openRoom(); return; }
    if (!/^http/.test(location.protocol) || !['localhost', '127.0.0.1'].includes(location.hostname)) return; // only the arena server on this computer
    const line = new EventSource('/api/tv');
    line.onmessage = (e) => {
      const d = JSON.parse(e.data);
      if (d.code) { net.on = true; net.code = d.code; net.address = d.address; paint(); }
      hear(d);
    };
    line.onerror = () => { net.on = false; };
  }

  // The room on the internet. What happens at the same moment goes out in one message for all phones together
  const SEAT = 'theunknown.arena.room'; let room = null, bundle = null;
  function toRoom(d) {
    if (!bundle) { bundle = { to: {}, out: [] }; queueMicrotask(() => { const b = bundle; bundle = null; if (room) room.send(b); }); }
    bundle.to[d.key] = d.view; if (d.gone) bundle.out.push(d.key);
  }
  function openRoom(left = 5) {
    let seat = null; try { seat = JSON.parse(sessionStorage.getItem(SEAT)); } catch { /* none yet */ }
    if (!seat || !seat.code || !seat.key) seat = { code: R.code(), key: R.key() };
    const way = (w) => { if (net.way === w) return; net.way = w; door(); };
    if (room) room.close(); way('opening');
    room = R.open(seat.code, () => ({ screen: seat.key }), {
      got(d) { if (d.room) { sessionStorage.setItem(SEAT, JSON.stringify(seat)); net.on = true; net.code = seat.code; net.address = R.address(); way('open'); } hear(d); },
      down(n) { if (net.on) way('lost'); else if (n > 2) { room.close(); way('failed'); } },
      end(why) { net.on = false; if (why !== 'replaced') sessionStorage.removeItem(SEAT); if (why === 'taken' && left) openRoom(left - 1); else way(why === 'replaced' ? 'moved' : 'failed'); },
    });
  }
  // What the big screen says about joining: in the lobby in full, during a match in a corner
  function howTo() {
    if (net.way === 'opening') return 'Opening a room for the phones...';
    if (net.way === 'lost') return `No internet right now. Looking for room <b class="code">${net.code}</b> again...`;
    if (net.way === 'failed' || net.way === 'moved') return `${net.way === 'moved' ? 'This room is open in another window now.' : 'There is no room for phones right now. You can still play on this computer.'} <button data-do="room">${net.way === 'moved' ? 'Open a new room' : 'Try again'}</button>`;
    // The QR code opens the phone page with the room code filled in
    if (net.on) return `${!window.TU_QR ? '' : window.TU_QR.svg(`${R.on ? location.protocol : 'http:'}//${net.address}${R.on ? '' : '/'}#${net.code}`, 'QR code for joining with a phone')}<div>Join with your phone${R.on ? '' : ', on the same Wi-Fi'}: ${window.TU_QR ? 'scan this code,<br>or ' : ''}open <b class="addr">${esc(net.address)}</b><br>and type <b class="code">${net.code}</b></div>`;
    return 'Every right answer makes your move count. Two players fight a duel, three to six play for stars.';
  }
  const corner = () => (net.way === 'lost' ? 'No internet. Looking for the room...' : net.way === 'moved' ? 'The phones moved to another window' : net.on ? `${esc(net.address)} code ${net.code}` : '');
  function door() { const a = stage.querySelector('.howto'), b = stage.querySelector('.corner'); if (a) a.innerHTML = howTo(); if (b) b.innerHTML = corner(); const c = stage.querySelector('.hint'); if (c) c.textContent = hint(); }
  const hint = () => (R.on ? (net.way === 'open' ? 'The phones can be anywhere. In different homes? Share this screen in a video call.' : '') : net.on ? '' : `To play with phones, ${/^http/.test(location.protocol) ? 'download the game and open start-arena.bat' : 'open start-arena.bat in the game folder instead'}.`);

  /* ---------- the match ---------- */
  let state = null, mine = null, phone = null, busy = false, spots = [], hp = [], last = '', since = 0, slow = '';
  const host = H.Host({
    phone: (id, v) => { if (id === mine) phone.update(v); else if (net.key.has(id)) post({ key: net.key.get(id), id, view: v }); },
    screen: (s) => { const k = `${s.phase}${s.turn}${s.players.map((p) => p.state).join()}`; if (k !== slow) { slow = k; since = Date.now(); } state = s; if (!busy) paint(); else marks(); },
    show: (before, log, after, lines) => { play(before, log).then(() => { busy = false; host.shown(); }); busy = true; },
  }, { grace: R.on ? 1200 : 400 });

  function fit() {
    const side = !phoneBox.hidden, w = side ? 1690 : 1280, h = 720, k = Math.min(innerWidth / w, innerHeight / h);
    app.style.width = `${w}px`; app.style.height = `${h}px`; app.style.transform = `translate(${(innerWidth - w * k) / 2}px, ${(innerHeight - h * k) / 2}px) scale(${k})`;
  }
  addEventListener('resize', fit);

  function openPhone() {
    phoneBox.hidden = false; fit();
    P.form(phoneBox, async (hero) => { phoneBox.onclick = null; phone = P.mount(phoneBox, (d) => host.from(mine, d)); const id = nextId(hero); if (!id) return 'The arena is full.'; return undefined; }, 'Play on this computer');
  }
  function nextId(hero) { const seen = new Set(host.screen().players.map((p) => p.id)); const id = host.join(hero); if (!id) return null; mine = id; if (!seen.has(id)) host.tellAll(); return id; }
  addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT' && phone && mine) phone.press(e); });

  /* ---------- the screens ---------- */
  function lobby() {
    const seats = Array.from({ length: H.MOST }, (_, i) => state.players[i]);
    return `<section class="lobby">${Art.scene(0, 5)}<div class="sheet"><h1>AlgeRPG Arena</h1>
      <div class="howto">${howTo()}</div>
      <div class="seats">${seats.map((p) => (p ? `<div class="seat">${Art.hero(p)}<b>${esc(p.name)}</b><span>${A.classes[p.cls].name}${p.bot ? ', computer' : ''}</span>${p.id === mine ? '' : `<button data-out="${p.id}" title="Send away">✕</button>`}</div>` : '<div class="seat empty"><span>Free seat</span></div>')).join('')}</div>
      <div class="row">${mine ? '' : '<button data-do="me">Play on this computer</button>'}<button data-do="bot" ${state.players.length >= H.MOST ? 'disabled' : ''}>Add a computer player</button><button class="main" data-do="start" ${state.players.length < 2 ? 'disabled' : ''}>${state.players.length < 2 ? 'Two players or more' : state.players.length === 2 ? 'Start the duel' : `Start with ${state.players.length}`}</button></div>
      <p class="small hint">${hint()}</p></div></section>`;
  }
  // Where everyone stands: half on the left, half on the right
  function places(n) {
    const L = Math.ceil(n / 2), rows = { 1: [330], 2: [235, 450], 3: [160, 315, 470] };
    return Array.from({ length: n }, (_, i) => { if (n === 2) return { right: i > 0, x: i ? 860 : 420, y: 400 }; const right = i >= L, k = right ? n - L : L, r = right ? i - L : i, y = rows[k][r], inn = k === 3 && r === 1 ? 70 : k === 2 && r === 1 ? 30 : 0; return { right, x: right ? 1280 - 330 - inn : 330 + inn, y }; });
  }
  function fighter(p, i) {
    const s = spots[i], big = state.players.length <= 4;
    return `<div class="fighter ${s.right ? 'right' : ''} ${state.players.length === 2 ? 'duo' : big ? '' : 'little'}" data-i="${i}" style="left:${s.x}px;top:${s.y}px"><div class="body ${p.signs.some((z) => z[0] === 'hidden') ? 'hidden' : ''} ${p.signs.some((z) => z[0] === 'suit') ? 'suited' : ''}">${Art.hero(p)}</div>
      <div class="plate"><div class="row1"><b>${esc(p.name)}</b><span class="stars">${state.group ? P.stars(p.stars) : ''}</span></div><div class="bar"><i style="width:${(hp[i] / A.HP) * 100}%"></i><span>${Math.ceil(hp[i])}</span></div>
      <div class="pips">${Array.from({ length: p.bar }, (_, k) => `<i class="${k < p.focus ? 'full' : ''}"></i>`).join('')}${p.timing ? `<span>Rampage: ${p.timing}</span>` : ''}</div><div class="signs">${p.signs.map((z) => `<span class="sign">${z[0]}</span>`).join('')}</div><div class="row1"><div class="doing"></div>${p.falls ? `<span class="falls">knocked out ${H.times(p.falls)}</span>` : ''}</div></div></div>`;
  }
  const doing = { solving: 'solving...', choosing: 'choosing a move...', ready: 'ready', reading: 'reading...', answered: 'answered' };
  function marks() { state.players.forEach((p, i) => { const d = stage.querySelector(`.fighter[data-i="${i}"] .doing`); if (d) { d.textContent = busy ? '' : doing[p.state] || ''; d.className = `doing ${p.state}`; } }); }
  function field() {
    const n = state.players.length; spots = places(n); if (!busy) hp = state.players.map((p) => p.hp);
    const head = state.phase === 'last' ? 'Last question: the first right answer wins' : state.group ? `Round ${Math.min(state.round, state.rounds)} of ${state.rounds}` : `Duel, round ${state.round}`;
    return `<section class="field">${Art.scene(1, 7)}<div class="floor"></div><header><b>${head}</b><span class="corner">${corner()}</span></header>${state.players.map(fighter).join('')}<div class="fx"></div><div class="caption"></div><div class="late"></div></section>`;
  }
  function paint() {
    // While a round is played the plates still show how it was before; the news comes when it is over
    if (!state) return; const key = `${{ solve: 'round', show: 'round' }[state.phase] || state.phase}${state.turn}`;
    if (state.phase === 'lobby') { stage.innerHTML = lobby(); fit(); last = key; return; }
    if (key !== last || !stage.querySelector('.field')) { stage.innerHTML = field(); last = key; fit(); }
    marks(); const cap = stage.querySelector('.caption');
    if (state.phase === 'wait') cap.innerHTML = `<div class="story"><h2>What happened</h2><div class="lines ${state.lines.length > 12 ? 'many' : ''}">${state.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>`;
    else if (state.phase === 'end') { const w = state.players.filter((p) => state.winners.includes(p.id)); cap.innerHTML = `<div class="story end">${w.map((p) => Art.hero(p)).join('')}<h1>${w.map((p) => esc(p.name)).join(' and ')} wins!</h1>${state.why ? `<p>${esc(state.why)}</p>` : ''}${state.group ? `<p class="scores">${state.players.slice().sort((a, b) => state.winners.includes(b.id) - state.winners.includes(a.id) || b.stars - a.stars || a.falls - b.falls).map((p) => `<b>${esc(p.name)}</b><span>${p.stars} ★</span><span>${p.falls ? `knocked out ${H.times(p.falls)}` : 'never knocked out'}</span>`).join('')}</p>` : ''}<div class="row"><button class="main" data-do="again">Back to the lobby</button></div></div>`; }
    else cap.innerHTML = '';
  }
  stage.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.away) { host.leave(b.dataset.away); late(); }
    else if (b.dataset.out) { const k = net.key.get(b.dataset.out); host.leave(b.dataset.out); if (k) { post({ key: k, view: { gone: true }, gone: true }); net.key.delete(b.dataset.out); net.id.delete(k); } }
    else if (b.dataset.do === 'room') { sessionStorage.removeItem(SEAT); openRoom(); }
    else if (b.dataset.do === 'me') { openPhone(); b.disabled = true; } else if (b.dataset.do === 'bot') host.addBot(); else if (b.dataset.do === 'start') host.start(); else if (b.dataset.do === 'again') host.again();
  };

  // Someone keeps everyone waiting: maybe they had to leave. The computer can play for them until they are back
  function late() {
    const box = stage.querySelector('.late'); if (!box) return;
    const who = !busy && ['solve', 'wait', 'last'].includes(state.phase) && Date.now() - since > 45000 ? state.players.filter((p) => !p.bot && ['solving', 'choosing', 'reading'].includes(p.state)) : [], html = who.map((p) => `<button data-away="${p.id}">${esc(p.name)} had to go? Let the computer play for them</button>`).join('');
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  setInterval(late, 1000);

  /* ---------- showing a round ---------- */
  const el = (i) => stage.querySelector(`.fighter[data-i="${i}"]`), mid = (i) => { const s = spots[i]; return { x: s.x, y: s.y }; };
  // A hidden or minimized window doesn't draw: then the round goes on without waiting for the picture
  const anim = (node, frames, ms, more = {}) => Promise.race([node.animate(frames, Object.assign({ duration: ms * pace, easing: 'steps(12)', fill: 'forwards' }, more)).finished.catch(() => {}), wait(ms + 250)]);
  function sprite(name, x, y, cls = '') { const i = document.createElement('img'); i.src = pic(name); i.className = `shot ${cls}`; i.style.left = `${x}px`; i.style.top = `${y}px`; stage.querySelector('.fx').append(i); return i; }
  async function fly(name, from, to, ms = 420, spin = 0, arc = 0) {
    const n = sprite(name, from.x, from.y), dx = to.x - from.x, dy = to.y - from.y, a = spin ? 0 : (Math.atan2(dy, dx) * 180) / Math.PI;
    await anim(n, [{ transform: `translate(-50%,-50%) rotate(${a}deg)` }, { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - arc}px)) rotate(${a + spin / 2}deg)`, offset: 0.5 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${a + spin}deg)` }], ms, { easing: 'linear' }); n.remove();
  }
  function pop(i, text, cls = '') { const m = mid(i), n = document.createElement('div'); n.className = `pop ${cls}`; n.textContent = text; n.style.left = `${m.x}px`; n.style.top = `${m.y - 70}px`; stage.querySelector('.fx').append(n); anim(n, [{ transform: 'translate(-50%, 10px)', opacity: 1 }, { transform: 'translate(-50%, -34px)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, -40px)', opacity: 0 }], 1300).then(() => n.remove()); }
  function icon(i, name) { const m = mid(i), n = sprite(name, m.x, m.y - 6, 'sign'); anim(n, [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }], 900).then(() => n.remove()); }
  const health = (i) => { const b = el(i).querySelector('.bar'); b.firstChild.style.width = `${Math.max(0, hp[i] / A.HP) * 100}%`; b.lastChild.textContent = Math.max(0, Math.ceil(hp[i])); };
  function hurt(i, d) { if (d > 0) { hp[i] = Math.max(0, hp[i] - d); health(i); pop(i, `−${H.plain(d)}`); const b = el(i).querySelector('.body'); b.classList.remove('hurt'); void b.offsetWidth; b.classList.add('hurt'); } }
  async function dash(i, j, then) { const n = el(i), a = mid(i), b = mid(j), dx = (b.x - a.x) * 0.8, dy = (b.y - a.y) * 0.8; n.style.zIndex = 5; await anim(n.querySelector('.body'), [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px)` }], 260); then(); await anim(n.querySelector('.body'), [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], 300, { fill: 'none' }); n.querySelector('.body').getAnimations().forEach((z) => z.id !== 'x' && z.cancel()); n.style.zIndex = ''; }
  const effectIcon = { chilled: 'frost', staggered: 'earth', robbed: 'purse', broken: 'broken', trapped: 'trap' };

  async function act(m, e) {
    const cls = (i) => m.players[i].cls, a = e.from >= 0 ? mid(e.from) : null, b = e.to >= 0 ? mid(e.to) : null, land = () => { hurt(e.to, e.damage); if (e.held) icon(e.to, e.kind === 'outsmart' || e.special === 'rampage' ? 'eye' : 'shield'); (e.effects || []).forEach((x, k) => setTimeout(() => { icon(e.to, x.startsWith('hunted') ? 'mark' : effectIcon[x]); }, 250 * (k + 1) * pace)); };
    switch (e.kind) {
      case 'protect': icon(e.from, e.broken ? 'broken' : 'shield'); if (e.heal) { hp[e.from] += e.heal; health(e.from); pop(e.from, `+${H.plain(e.heal)}`, 'heal'); } return;
      case 'observe': icon(e.from, 'eye'); return;
      case 'hide': el(e.from).querySelector('.body').classList.add('hidden'); return wait(300);
      case 'suit': el(e.from).querySelector('.body').classList.add('suited'); icon(e.from, 'gear'); return wait(300);
      case 'hit': if (e.stab) el(e.from).querySelector('.body').classList.remove('hidden'); return A.classes[cls(e.from)].melee ? dash(e.from, e.to, land) : fly(hitPic[cls(e.from)], a, b, 380, cls(e.from) === 'tinkerer' ? 720 : 0).then(land);
      case 'parry': pop(e.to, 'parry', 'word'); hurt(e.to, e.damage); return;
      case 'outsmart': if (e.trick === 'cry') { icon(e.from, 'cry'); await wait(200); } return fly(trickPic[e.trick], a, b, 460, e.trick === 'wrench' ? 720 : 0, 60).then(land);
      case 'miss': if (b && !e.special && !e.trick && A.classes[cls(e.from)].melee) return dash(e.from, e.to, () => pop(e.to, 'nobody there', 'word')); pop(e.from, 'misses', 'word'); return wait(300);
      case 'special': if (e.special === 'rampage') { stage.querySelector('.field').classList.add('shake'); await dash(e.from, e.to, land); stage.querySelector('.field').classList.remove('shake'); return; } if (e.special === 'arrow') return fly('dragon', a, b, 330).then(land); return fly('star', { x: b.x + 160, y: -40 }, b, 520, 180).then(land);
      case 'burst': return fly('gear', a, b, 380, 720).then(land);
      case 'trap': icon(e.to, 'trap'); hurt(e.to, e.damage); return wait(350);
      case 'crowd': { const h = H.crowdHow(m, e); if (h.what !== 'rain') return fly(h.what, mid(h.from), b, 480, 900, 90).then(() => hurt(e.to, e.damage)); const t = mid(e.from), top = { x: t.x, y: t.y - 130 }; await Promise.all(h.all.map((n, k) => fly(n, { x: top.x + (k - 1) * 14, y: top.y }, { x: b.x + (k - 1) * 22, y: b.y }, 520 + k * 60, 540, 60))); hurt(e.to, e.damage); return; }
      case 'down': el(e.to).querySelector('.body').classList.add('down'); pop(e.to, 'knocked out', 'word'); e.who.forEach((i) => { if (e.stars) { pop(i, '★'.repeat(e.stars), 'gold'); } }); return wait(700);
      default: return;
    }
  }
  async function play(m, log) {
    paint(); hp = m.players.map((p) => p.hp); m.players.forEach((p, i) => health(i)); const cap = stage.querySelector('.caption');
    // What belongs together is shown together: everyone's shields, a Falling Star, a burst, a crowd
    const sets = []; for (const e of log) { if (e.kind === 'focus') continue; const l = sets[sets.length - 1], f = l && l[0], one = (k) => f && f.kind === k && e.kind === k; if (one('protect') || one('observe') || (one('special') && e.special === 'star' && f.special === 'star' && f.from === e.from) || (one('burst') && f.from === e.from) || (one('crowd') && f.from === e.from)) l.push(e); else sets.push([e]); }
    // before a crowd gets in its own way, the attacks of a crowd without a melee fighter meet above the target
    for (const s of sets) {
      cap.innerHTML = `<p class="now">${s.slice(0, 3).map((e) => esc(H.tell(m, e))).join('<br>')}${s.length > 3 ? '<br>...' : ''}</p>`;
      if (s[0].kind === 'crowd' && H.crowdHow(m, s[0]).what === 'rain') { const t = mid(s[0].from); await Promise.all(s[0].crowd.map((i) => fly(hitPic[m.players[i].cls], mid(i), { x: t.x, y: t.y - 130 }, 380))); stage.querySelector('.field').classList.add('shake'); await wait(160); stage.querySelector('.field').classList.remove('shake'); }
      await Promise.all(s.map((e) => act(m, e))); await wait(700);
    }
    await wait(300);
  }

  addEventListener('beforeunload', (e) => { if (state && !['lobby', 'end'].includes(state.phase)) e.preventDefault(); });
  window.TU_ArenaScreen = { host, setPace: (x) => { pace = x; }, play: (m, log) => play(m, log), get state() { return state; } };
  state = host.screen(); connect(); paint();
})();
