/* AlgeRPG Arena: the phone in your hand. Draws what the host says (js\arena-host.js) and sends back what you tap.
   The same screen sits next to the big one when you play on the computer itself. */
window.TU_ArenaPhone = (function () {
  'use strict';
  const A = window.TU_Arena, Q = window.TU_ArenaQuestions, Art = window.TU_Art, D = window.TU_Data, G = window.TU_ArenaGuide, pages = G.pages();
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const stars = (n) => (n > 5 ? `${n} ★` : '★'.repeat(n)); // many stars would not fit next to a name
  const lines = {
    hit: (c) => `${A.classes[c].hit} damage${A.classes[c].magic ? ' of magic, from far away' : ''}`,
    protect: () => 'Stops Hits. A block gives 2 focus',
    observe: () => 'Stops Outsmarts, and finds a hidden Thief',
  };
  const trickLine = { cry: 'Your next attack does half as much again', frost: 'No focus for them next round, and weaker attacks', strike: '11 damage, always', earth: 'No focus for them next round, and you hurt them more', seer: 'Chills them and makes you aware. Costs 1 focus', mark: 'You do more damage to them. Mark again for even more', pocket: 'Steals 1 focus', wrench: 'Traps the move you made 2 rounds ago' };
  const specialLine = { barbarian: (t) => ({ early: 'Comes before everything, 14 damage', middle: 'Comes with the Outsmarts, 16 damage', late: 'Comes last, 20 damage' }[t] || ''), magician: (t, g) => `${g ? '10 damage to everyone' : '20 damage'}, a shield stops it`, ranger: () => '20 damage, only their Hit stops it', thief: () => 'Nobody can find you. A Hit from there does 30', tinkerer: () => 'Half damage for 3 rounds, then it bursts' };
  const beats = { hit: 'beats Observe', protect: 'beats Hit', outsmart: 'beats Protect', observe: 'beats Outsmart' };
  const names = { hit: 'Hit', protect: 'Protect', outsmart: 'Outsmart', observe: 'Observe', special: 'Special' };

  /* ---------- who are you? ---------- */
  const asHero = (h) => ({ name: String(h.name || D.classes[h.cls].name).slice(0, 12), cls: h.cls, look: h.look, gear: h.gear, level: h.step < 3 ? 2 : h.step < 5 ? 3 : h.step < 8 ? 4 : h.step < 10 ? 5 : 6 });
  function journeys() { // heroes saved by the game in this same browser; only read, never changed
    const out = [];
    for (const k of ['theunknown.save.2', '.2.2', '.2.3', '.2.4', '.2.5', '.2.6'].map((x, i) => (i ? 'theunknown.save' + x : x))) try { const h = JSON.parse(localStorage.getItem(k)); if (h && A.classes[h.cls] && h.gear) out.push(asHero(h)); } catch { /* nothing there */ }
    return out;
  }
  function form(root, done, title = 'Join the arena', askCode = false, first = '', scanned = '') {
    let saved = journeys(); const s = Object.assign({ name: '', cls: 'barbarian', look: 'him', trinket: 'scale', level: 1, gear: { weapon: 'club' } }, saved[0] || {}); let own = saved.length ? 0 : -1, step = 0, note = first, busy = false, code = scanned, key = '';
    const whyNot = { typo: 'A save code has 12 letters and numbers, like 7K2P-QX4D-MW9A.', code: 'Nobody has this save code. Check it once more.', offline: 'The saved journeys can not be reached. Is this phone on the internet?' };
    const draw = () => {
      const pick = (k, v, label, more = '') => `<button class="opt ${String(s[k]) === String(v) ? 'on' : ''}" data-k="${k}" data-v="${v}" ${more}>${label}</button>`;
      root.innerHTML = `<div class="ph join"><h2>${title}</h2>${step === 0 ? `
        ${askCode ? `<label>Code on the big screen <input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(code)}"></label>` : ''}
        ${saved.length ? `<p class="small">Your heroes</p><div class="heroes">${saved.map((h, i) => `<button class="opt ${own === i ? 'on' : ''}" data-own="${i}">${esc(h.name)}</button>`).join('')}<button class="opt ${own < 0 ? 'on' : ''}" data-own="-1">Someone new</button></div>` : ''}
        <label>Name <input id="name" maxlength="12" autocomplete="off" value="${esc(s.name)}"></label>
        ${own < 0 ? `<div class="five">${Object.keys(A.classes).map((c) => pick('cls', c, `${Art.hero({ cls: c, look: s.look, gear: { weapon: 'club' } })}<span>${A.classes[c].name}</span>`)).join('')}</div>
        <div class="heroes">${pick('look', 'him', 'Male')}${pick('look', 'her', 'Female')}</div>
        <p class="small">How well do you know factoring?</p><div class="heroes">${pick('level', 1, 'New to it')}${pick('level', 3, 'A little')}${pick('level', 5, 'Well')}</div>` : `<div class="one">${Art.hero(s)}</div>`}
        ${saved.length || !window.TU_Online ? '' : '<button data-go="key">Bring my hero with my save code</button>'}<p class="note">${note}</p><button class="main big" data-go="1">Choose a trinket</button>` : step === 'key' ? `
        <p>Type the save code from your game. You find it there under Your journeys, Online saving.</p>
        <input id="key" class="wide" maxlength="14" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX" value="${esc(key)}"><p class="small">Your hero only comes to visit: nothing changes in your saved journey.</p>
        <p class="note">${note}</p><div class="heroes"><button data-go="0" ${busy ? 'disabled' : ''}>Back</button><button class="main" data-go="get" ${busy ? 'disabled' : ''}>${busy ? 'Looking...' : 'Get my heroes'}</button></div>` : `
        <p class="small">You can switch it on and off during the match.</p>
        <div class="list">${Object.entries(Q.trinkets).map(([k, t]) => pick('trinket', k, `<b>${t.name}</b><span>${t.line}</span>`)).join('')}</div>
        <p class="note">${note}</p><div class="heroes"><button data-go="0">Back</button><button class="main" data-go="2" ${busy ? 'disabled' : ''}>${busy ? 'Joining...' : 'Join'}</button></div>`}</div>`;
    };
    const keep = () => { const n = root.querySelector('#name'), c = root.querySelector('#code'), k = root.querySelector('#key'); if (k) key = k.value.trim().toUpperCase(); if (n) s.name = n.value.trim(); if (c) code = c.value.trim().toUpperCase(); };
    root.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b || busy) return; keep(); note = '';
      if (b.dataset.k) s[b.dataset.k] = b.dataset.k === 'level' ? +b.dataset.v : b.dataset.v;
      else if (b.dataset.own) { own = +b.dataset.own; if (own >= 0) Object.assign(s, saved[own]); else Object.assign(s, { name: '', gear: { weapon: 'club' }, level: 1 }); }
      else if (b.dataset.go === '1') { if (askCode && code.length !== 4) note = 'Type the 4 letters from the big screen.'; else if (!s.name) note = 'What should we call you?'; else step = 1; }
      else if (b.dataset.go === '0') step = 0;
      else if (b.dataset.go === 'key') step = 'key';
      else if (b.dataset.go === 'get') { busy = true; draw(); const r = await window.TU_Online.peek(key); busy = false; if (!r.ok) note = whyNot[r.why] || whyNot.offline; else if (!r.heroes.length) note = 'There is no hero under this code yet.'; else { saved = r.heroes.map(asHero); own = 0; Object.assign(s, saved[0]); step = 0; } }
      else if (b.dataset.go === '2') { busy = true; draw(); const wrong = await done(Object.assign({}, s), code); busy = false; if (wrong === undefined) return; note = esc(wrong); if (/code/.test(wrong)) step = 0; }
      draw();
    };
    draw();
  }

  /* ---------- the match ---------- */
  function mount(root, send) {
    let v = null, got = 0, turn = -1, typed = ['', ''], gap = 0, picks = [], move = null, seen = false, sent = false, tip = '', page = -1;
    const me = () => v.players.find((p) => p.id === v.you), other = (i) => v.players.find((p) => p.i === i);
    // Two brackets don't fit next to the rest: they get their own line
    const eq = (parts, fill) => { const h = parts.map((p) => (typeof p === 'number' ? fill(p) : p)).join(''); return h.includes(')(') ? h.replace(' = ', '<br>= ') : h; };
    const left = () => Math.max(0, v.left - (performance.now() - got));

    function top() {
      const p = me();
      return `<div class="me"><div class="face">${Art.hero(p)}</div><div class="mine"><div class="row1"><b>${esc(p.name)}</b>${v.group ? `<span class="stars">${stars(p.stars) || 'no stars yet'}</span>` : ''}</div>
        <div class="bar"><i style="width:${(p.hp / A.HP) * 100}%"></i><span>${Math.ceil(p.hp)} health</span></div><div class="pips" title="Zone bar">${Array.from({ length: p.bar }, (_, i) => `<i class="${i < p.focus ? 'full' : ''}"></i>`).join('')}<span>${p.focus >= p.bar ? 'Special ready' : 'focus'}</span></div></div></div>
        ${p.signs.length ? `<div class="signs">${p.signs.map(([w, l], i) => `<button class="sign" data-tip="${i}">${w}</button>`).join('')}</div>` : ''}${tip ? `<p class="tip">${esc(tip)}</p>` : ''}`;
    }
    function ask() {
      const q = v.q, p = me(), t = Q.trinkets[p.trinket], small = v.trinketOn && p.trinket === 'purse', z = small ? q.small : q, stone = q.stone, lens = q.lens;
      const box = (g) => { const same = z.kind === 'squares' ? 0 : g; const fixed = q.fill !== null && g === 0; return `<span class="gap ${!stone && !lens && same === gap && !fixed ? 'now' : ''} ${fixed ? 'fixed' : ''}" data-gap="${same}">${fixed ? q.fill : typed[same] || '&nbsp;'}</span>`; };
      const calc = v.trinketOn && p.trinket === 'scale' ? Q.weigh({ kind: q.kind, parts: q.parts, plain: q.plain, answers: q.kind === 'share' ? [q.first] : Array(q.gaps).fill(0) }, typed.slice(0, q.gaps)) : null;
      const keys = `<div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-key="${n}">${n}</button>`).join('')}<button data-key="back">Erase</button><button data-key="0">0</button><button class="main" data-key="ok" ${sent ? 'disabled' : ''}>${sent ? '...' : gap + 1 < q.gaps && !typed[gap + 1] && q.fill === null ? 'Next' : 'Done'}</button></div>`;
      const easyNow = stone && stone[Math.min(picks.length, stone.length - 1)];
      return `<div class="clock"><i></i></div><p class="small">${v.phase === 'last' ? 'Last question! The first right answer wins' : `Step ${q.level} of ${Q.LEVELS}: ${q.name}`}</p>
        <div class="eq ${z.kind === 'pair' ? 'tall' : ''}">${eq(z.parts, box)}</div><p class="words">${z.plain}</p>${calc !== null ? `<p class="calc">Pocket Scale: ${calc || 'type your numbers'}</p>` : ''}${q.note ? `<p class="note">${q.note}</p>` : ''}
        ${stone ? `<div class="easy"><p class="small">Easy question ${Math.min(picks.length + 1, stone.length)} of ${stone.length}</p><p><b>${easyNow.text}</b></p><div class="heroes">${easyNow.choices.map((c) => `<button data-easy="${esc(c)}" ${sent ? 'disabled' : ''}>${c}</button>`).join('')}</div></div>` : lens ? `<div class="four">${lens.map((l, i) => `<button data-lens="${i}" ${sent ? 'disabled' : ''}>${l.join(' and ')}</button>`).join('')}</div>` : keys}
        <button class="trinket ${v.trinketOn ? 'on' : ''}" data-trinket="1"><b>${t.name}: ${v.trinketOn ? 'on' : 'off'}</b><span>${t.line}</span></button>`;
    }
    function answer() {
      const r = v.result;
      return `<div class="result ${r.right ? 'good' : 'bad'}"><h2>${r.right ? (r.quick ? 'Right, and quick!' : 'Right!') : r.late ? 'Time is up' : 'Not this time'}</h2><div class="eq done">${eq(r.parts, (g) => `<span class="gap fixed">${r.answers[g]}</span>`)}</div>${r.why.map((w) => `<p>${w}</p>`).join('')}
        <p class="small">${r.right ? 'Your move works fully this round.' : 'Your attack does half this round, and a defence only halves. A Special still works fully.'}</p></div>${v.phase === 'solve' ? '<button class="main big" data-seen="1">Choose your move</button>' : '<p class="small">Look at the big screen.</p>'}`;
    }
    function moves() {
      const p = me(), c = p.cls;
      if (move) { const o = v.options.find((x) => x.move === move); return `<h2>${label(move)}: at whom?</h2><div class="list">${o.targets.map((i) => { const q = other(i); return `<button class="aim" data-aim="${i}" ${sent ? 'disabled' : ''}>${Art.hero(q)}<span><b>${esc(q.name)}</b>${Math.ceil(q.hp)} health, ${q.focus} of ${q.bar} focus${v.group && q.stars ? `, ${q.stars} ★` : ''}${q.signs.length ? `<em>${q.signs.map((s) => s[0]).join(', ')}</em>` : ''}</span></button>`; }).join('')}</div><button data-back="1">Another move</button>`; }
      return `<h2>Your move ${v.result.right ? '' : '<span class="small">(wrong answer: half)</span>'}</h2><div class="list moves">${A.moves.map((k) => { const o = v.options.find((x) => x.move === k), dark = o && o.targets && !o.targets.length; const l = k === 'outsmart' ? trickLine[v.trick] : k === 'special' ? specialLine[c](p.timing, v.group) : lines[k](c); return `<button class="mv ${k}" data-move="${k}" ${o && !sent ? '' : 'disabled'}><b>${label(k)}</b><span>${k === 'special' && !o ? (p.focus < p.bar ? `Needs ${p.bar} focus, you have ${p.focus}` : 'Not while this one still works') : dark ? `Nobody to aim at. ${k === 'outsmart' && c === 'barbarian' ? 'It still pumps you up' : 'It goes into the dark'}` : l}</span>${beats[k] ? `<i>${beats[k]}</i>` : ''}</button>`; }).join('')}</div>`;
    }
    const label = (k) => (k === 'outsmart' ? `${A.tricks[v.trick].name}` : k === 'special' ? A.classes[me().cls].special.name : names[k]);
    const waiting = () => { const w = v.players.filter((p) => ['solving', 'choosing', 'reading'].includes(p.state)).map((p) => esc(p.name)); return w.length ? `Waiting for ${w.join(', ')}` : 'Here we go'; };

    const guide = () => `${G.html(pages[page])}<div class="heroes"><button data-page="${page ? page - 1 : -1}">Back</button><span class="count">${page + 1} of ${pages.length}</span>${page < pages.length - 1 ? `<button class="main" data-page="${page + 1}">Next</button>` : '<button class="main" data-page="-1">Got it!</button>'}</div>`, how = '<button data-page="0">How to play</button>';
    function draw() {
      if (!v) return; const p = me(); let body; if (page >= 0 && (v.away || !['lobby', 'wait'].includes(v.phase))) page = -1;
      if (v.away && v.phase !== 'end') body = '<h2>You were away</h2><p>The computer is playing for you until you are back.</p><button class="main big" data-home="1">I am back</button>';
      else if (page >= 0) body = guide();
      else if (v.phase === 'lobby') body = `<h2>You're in!</h2><p>Your trinket:</p><div class="list">${Object.entries(Q.trinkets).map(([k, t]) => `<button class="opt ${p.trinket === k ? 'on' : ''}" data-change="${k}"><b>${t.name}</b><span>${t.line}</span></button>`).join('')}</div>${how}<p class="small">The match starts on the big screen.</p>`;
      else if (v.q) body = ask();
      else if (v.phase === 'solve' && v.result && !seen && v.options) body = answer();
      else if (v.phase === 'solve' && v.options) body = moves();
      else if (v.phase === 'solve') { const t = v.picked && v.picked.to >= 0 ? other(v.picked.to) : null; body = `<h2>${v.picked ? `${label(v.picked.move)}${t ? ` at ${esc(t.name)}` : ''}` : ''}</h2><p>${waiting()}</p>`; }
      else if (v.phase === 'show') body = '<h2>Look at the big screen!</h2>';
      else if (v.phase === 'wait') body = p.state === 'ready' ? `<h2>Ready</h2><p>${waiting()}</p>` : `<h2>Round ${v.round} is over</h2><p>Take your time. Everything that happened is on the big screen.</p><button class="main big" data-ready="1" ${sent ? 'disabled' : ''}>${sent ? 'One moment...' : v.over ? (v.tie ? 'It is a tie: to the last question' : 'See who won') : 'Ready for the next round'}</button>${v.over ? '' : how}`;
      else if (v.phase === 'last') body = v.result ? answer() : '<h2>Last question</h2><p>The others are still equal. Look at the big screen.</p>';
      else if (v.phase === 'end') body = `<h2>${v.winners.includes(v.you) ? 'You win!' : `${esc(v.players.find((x) => x.id === v.winners[0]).name)} wins`}</h2><p>${v.group ? `You have ${p.stars} star${p.stars === 1 ? '' : 's'}.` : ''}</p>${v.why ? `<p>${esc(v.why)}</p>` : ''}<p class="small">A new match starts on the big screen.</p>`;
      root.innerHTML = `<div class="ph ${v.phase} ${page >= 0 ? 'guide' : ''}">${v.phase === 'lobby' || page >= 0 ? '' : top()}<div class="body">${body}</div></div>`;
      // Too much for a small phone? Then everything gets a little smaller, so nothing has to scroll
      const b = root.querySelector('.body'); for (let z = 0.96; z > 0.6 && b.scrollHeight > b.clientHeight + 1; z -= 0.04) b.style.zoom = z;
      tick();
    }
    function tick() { const c = root.querySelector('.clock i'); if (c && v) { const x = left() / (Q.SECONDS * 1000); c.style.transform = `scaleX(${Math.min(1, x)})`; c.classList.toggle('low', x < 0.25); } }
    setInterval(tick, 200);
    // A tap that got lost on the way: after 5 seconds the buttons work again
    let lost = 0; const out = (d) => { send(Object.assign({ turn: v.turn }, d)); clearTimeout(lost); lost = setTimeout(() => { if (sent) { sent = false; picks = []; draw(); } }, 5000); };
    function key(k) {
      if (!v || !v.q || v.q.lens || v.q.stone || sent) return;
      const n = v.q.gaps, fixed = v.q.fill !== null; if (fixed && gap === 0) gap = 1;
      if (k === 'back') { if (!typed[gap] && gap > (fixed ? 1 : 0)) gap--; else typed[gap] = typed[gap].slice(0, -1); } else if (k === 'ok') {
        const vals = Array.from({ length: n }, (_, i) => (fixed && i === 0 ? String(v.q.fill) : typed[i])), open = vals.findIndex((x) => !x);
        if (open >= 0) { gap = open; draw(); return; }
        sent = true; out({ do: 'answer', values: vals });
      } else if (typed[gap].length < 2) typed[gap] += k;
      draw();
    }
    root.onclick = (e) => {
      const b = e.target.closest('button, .gap'); if (!b || !v) return; const d = b.dataset;
      if (d.page) { page = +d.page; draw(); }
      else if (d.key) key(d.key);
      else if (d.gap && v.q) { gap = +d.gap; draw(); }
      else if (d.tip) { const l = me().signs[+d.tip][1]; tip = tip === l ? '' : l; draw(); }
      else if (d.trinket) { typed = ['', '']; gap = 0; picks = []; out({ do: 'trinket', on: !v.trinketOn }); }
      else if (d.lens) { sent = true; out({ do: 'answer', values: v.q.lens[+d.lens] }); draw(); }
      else if (d.easy !== undefined) { picks.push(d.easy); if (picks.length === v.q.stone.length) { sent = true; out({ do: 'answer', picks }); } draw(); }
      else if (d.seen) { seen = true; draw(); }
      else if (d.move) { const o = v.options.find((x) => x.move === d.move); if (o.targets && o.targets.length > 1) { move = d.move; draw(); } else { sent = true; out({ do: 'pick', move: d.move, to: o.targets && o.targets.length ? o.targets[0] : -1 }); draw(); } }
      else if (d.aim) { sent = true; out({ do: 'pick', move, to: +d.aim }); draw(); }
      else if (d.back) { move = null; draw(); }
      else if (d.home) out({ do: 'back' });
      else if (d.ready) { sent = true; out({ do: 'ready' }); draw(); }
      else if (d.change) out({ do: 'change', trinket: d.change });
    };
    function press(e) { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('back'); else if (e.key === 'Enter') { const b = root.querySelector('button.big'); if (b && !b.disabled) b.click(); else key('ok'); } else if (e.key === 'Tab' && v && v.q && v.q.gaps > 1) { gap = 1 - gap; draw(); } else return; e.preventDefault(); }
    function update(n) {
      const fresh = !v || n.turn !== turn || n.phase !== v.phase, note = v && v.q && n.q && n.q.note !== v.q.note, answered = v && v.q && !n.q, chosen = v && v.options && !n.options;
      if (n.turn !== turn) { turn = n.turn; typed = ['', '']; gap = 0; picks = []; move = null; seen = false; }
      if (fresh || note || answered || chosen) { sent = false; clearTimeout(lost); tip = ''; if (note) { typed = ['', '']; } }
      if (n.q && n.q.fill !== null && gap === 0) gap = 1;
      v = n; got = performance.now(); draw();
    }
    return { update, press };
  }
  return { form, mount, esc, stars };
})();
