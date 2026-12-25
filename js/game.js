/* AlgeRPG: the game on the page. Screens, fights, dodging, camp and saving.
   Numbers live in data.js, rules in rules.js, math in math.js, pictures in art.js. What helps when a problem is
   too hard: Rage in rage.js, the other classes in help.js. */
(function () {
  'use strict';
  const M = window.TU_Math, D = window.TU_Data, R = window.TU_Rules, A = window.TU_Art, Break = window.TU_Rage, H = window.TU_Help, P = window.TU_Plain, K = D.rules;
  const app = document.getElementById('app');
  const $ = (sel, el = app) => el.querySelector(sel);
  const $$ = (sel, el = app) => Array.from(el.querySelectorAll(sel));
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  // Still the first working title: a new name here would lose saved journeys
  const SAVE = 'theunknown.save.2', PREFS = 'theunknown.prefs.1';
  const foesByStep = D.steps.map((s) => s.enemy);

  let hero = null;
  let prefs = { sound: true };
  let mode = 'title';   // title, story, map, camp, road, fight
  let run = 0;          // goes up when a screen is left, so late animations know to stop
  let B = null;         // the fight: enemy, streak, moves until it attacks...
  let T = null;         // the problem being solved
  let phase = '';       // choose (an opening attack), answer, wait, dodge, rage
  let stoodAt = 0;      // where the hero last stood on the map
  let chain = 0;        // right answers in a row, also on the road
  let E = null;         // an endless run: {section, beaten, xp, gold, best}

  /* ---------- saving ---------- */
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: play without saving */ } },
    drop(key) { try { localStorage.removeItem(key); } catch { /* nothing to drop */ } },
  };
  /* Six journeys side by side. The first one keeps the key from when there was only one, so nobody loses theirs.
     slot: the one being played. Whatever happens in it is saved right away. */
  const SLOTS = 6, keyOf = (n) => (n === 1 ? SAVE : `${SAVE}.${n}`);
  let slot = 1;
  // Only a real change counts as played: otherwise a look at the map would seem newer than what another browser saved
  const sorted = (h) => JSON.stringify(h, (k, v) => (k === 'savedAt' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
  const save = () => {
    if (!hero) return;
    const old = store.get(keyOf(slot));
    if (old && old.savedAt && sorted(old) === sorted(hero)) return;
    hero.savedAt = Date.now(); store.set(keyOf(slot), hero); net.saved();
  };
  // null: empty. broken: there is something, but the game can't read it. It is never overwritten, only deleted by hand.
  function journey(n) {
    let raw = null;
    try { raw = localStorage.getItem(keyOf(n)); } catch { /* nothing can be saved here */ }
    if (raw === null || raw === 'null') return null;
    const h = store.get(keyOf(n));
    return h && D.classes[h.cls] && h.gear && h.level > 0 && h.step >= 0 ? h : { broken: true };
  }
  const journeys = () => Array.from({ length: SLOTS }, (_, i) => ({ n: i + 1, h: journey(i + 1) }));
  const emptySlot = () => (journeys().find((j) => !j.h) || {}).n;
  // The one to go on with: the last one played, or the newest of the others when that one is gone
  function lastPlayed() {
    const all = journeys().filter((j) => j.h && !j.h.broken);
    return all.find((j) => j.n === prefs.slot) || all.sort((a, b) => (b.h.savedAt || 0) - (a.h.savedAt || 0))[0];
  }
  function playSlot(n) { slot = n; prefs.slot = n; store.set(PREFS, prefs); }
  prefs = Object.assign(prefs, store.get(PREFS));
  // Copies in the maker's Google Sheet, for players who said yes (js/online.js)
  const net = TU_Online.connect({
    list: () => journeys().filter((j) => j.h && !j.h.broken),
    put: (n, h) => store.set(keyOf(n), h),
    drop: (n) => store.drop(keyOf(n)),
    playing: () => (hero && mode !== 'title' ? slot : null),
    changed: onlineChanged,
  });

  /* ---------- the hero's name: typed by the player, so never put on the page as it is ---------- */
  const classOf = (h = hero) => D.classes[h.cls];
  const NAME = 14;
  const cleanName = (t) => Array.from(String(t || '').replace(/\s+/g, ' ').trim()).slice(0, NAME).join('').trim();
  const nameOf = (h) => (h.name || D.classes[h.cls].name).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const nameField = (value = '') => `<label class="namefield"><b>Name</b><input name="hero" maxlength="${NAME}" autocomplete="off" spellcheck="false" value="${value}"></label><p class="bad" role="alert"></p>`;
  // Returns the name, or asks for one on the spot
  function readName(box) {
    const input = $('[name=hero]', box), name = cleanName(input.value);
    if (!name) { $('.bad', box).textContent = 'Give your hero a name first.'; input.focus(); }
    return name;
  }

  /* ---------- sound: short tones, nothing to load ---------- */
  let audio = null;
  function tone(notes, type = 'triangle', loud = 0.09) {
    if (!prefs.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      let t = audio.currentTime;
      for (const [freq, len] of notes) {
        const osc = audio.createOscillator(), vol = audio.createGain();
        osc.type = type; osc.frequency.value = freq;
        vol.gain.setValueAtTime(loud, t); vol.gain.exponentialRampToValueAtTime(0.0008, t + len);
        osc.connect(vol).connect(audio.destination); osc.start(t); osc.stop(t + len);
        t += len * 0.62;
      }
    } catch { /* no sound on this device */ }
  }
  const sounds = {
    hit: () => tone([[196, 0.1], [294, 0.14]]), swift: () => tone([[392, 0.08], [587, 0.08], [784, 0.2]]),
    hurt: () => tone([[130, 0.16], [92, 0.24]], 'sawtooth', 0.06), dodge: () => tone([[520, 0.05], [780, 0.09]], 'sine'),
    fizzle: () => tone([[220, 0.1], [170, 0.16]], 'square', 0.03), alarm: () => tone([[330, 0.09], [330, 0.09], [440, 0.16]], 'square', 0.035),
    win: () => tone([[392, 0.14], [494, 0.14], [587, 0.14], [784, 0.4]]), gold: () => tone([[880, 0.06], [1175, 0.14]], 'sine', 0.06),
    power: () => tone([[330, 0.07], [494, 0.08], [659, 0.08], [880, 0.2]], 'triangle', 0.07),
    roar: () => tone([[110, 0.12], [147, 0.14], [98, 0.34]], 'sawtooth', 0.07), smash: () => tone([[165, 0.07], [110, 0.12], [65, 0.34]], 'square', 0.06), crack: () => tone([[300, 0.04], [210, 0.08]], 'square', 0.03),
  };

  /* ---------- clocks: they stand still behind a dialog and in a hidden tab ---------- */
  const clocks = [];
  function Clock(paint) {
    const c = {
      total: 1, left: 1, on: false, end: null,
      start(total, end) { c.total = total; c.left = total; c.end = end; c.on = true; paint(c); },
      stop() { c.on = false; },
      add(s) { c.total += s; c.left += s; paint(c); },
      part: () => c.left / c.total, paint: () => paint(c),
    };
    clocks.push(c);
    return c;
  }
  let last = performance.now();
  requestAnimationFrame(function tick(now) {
    const dt = Math.min(250, Math.max(0, now - last)) / 1000;
    last = now;
    paintPlain();
    if (!document.hidden && !document.querySelector('dialog[open]')) {
      const reading = waits();
      if (reading) T.read += dt;
      for (const c of clocks) {
        if (!c.on) continue;
        if (reading || (c === clock && frozen())) { c.paint(); continue; }
        c.left = Math.max(0, c.left - dt);
        if (hero) hero.tally.seconds += dt;
        c.paint();
        if (c.left <= 0) { c.on = false; c.end(); }
      }
    }
    requestAnimationFrame(tick);
  });
  const clock = Clock((c) => {
    const box = $('.clock'); if (!box) return;
    if (T && !T.timed) { box.dataset.state = 'off'; $('.swiftly', box).textContent = 'Leisure Run: no timer'; return; }
    const windowPart = T && (T.tries || T.help) ? 0 : R.stats(hero).window, swift = windowPart && c.part() >= 1 - windowPart;
    $('.fill', box).style.transform = `scaleX(${c.part()})`;
    $('.zone', box).style.width = `${windowPart * 100}%`;
    box.dataset.state = swift ? 'swift' : c.part() < 0.15 ? 'low' : 'calm';
    $('.secs', box).textContent = `${Math.ceil(c.left)} s`;
    $('.swiftly', box).textContent = swift ? `Swift for ${Math.ceil(c.left - c.total * (1 - windowPart))} s` : 'Time left';
    if (frozen()) $('.swiftly', box).textContent = 'The clock stands still';
    else if (waits()) $('.swiftly', box).textContent = 'The clock waits while you read';
  });
  const quickClock = Clock((c) => { const f = $('.quick .fill'); if (f) f.style.transform = `scaleX(${c.part()})`; });

  /* ---------- something to read: it stays until you move on ----------
     Wherever the game explains something and asks nothing, no clock runs. A click anywhere, Enter or Space goes on. */
  let page = null;
  const unread = () => (page && page.run === run ? page : null);
  function reading(spot, label) {
    return new Promise((done) => {
      const panel = $('.panel'), b = document.createElement('button');
      clock.stop(); quickClock.stop(); tip.pin = false;
      b.type = 'button'; b.className = 'main onward'; b.textContent = label;
      spot.append(b); panel.classList.add('reading');
      const me = page = { run, open: false, on() { if (!me.open) return; page = null; panel.classList.remove('reading'); b.remove(); done(); } };
      setTimeout(() => { me.open = true; }, 350); // the click that answered must not turn the page as well
      refit(); b.focus({ preventScroll: true });
    });
  }

  /* ---------- in plain words: rest the mouse on a problem, tap it, or press ? ---------- */
  const tip = { over: false, hover: false, pin: false, shown: false, key: '' };
  function plainNow() {
    if (!T || !(tip.hover || tip.pin)) return null;
    if (phase === 'rage') return T.easy ? { story: T.easy.plain } : null;
    if (phase !== 'choose' && phase !== 'answer') return null;
    const st = stageNow();
    if (T.p.numbers) return P.numbers(T.p);
    if (!st) return P.roots(T.left);
    return phase === 'choose' ? P.choice(st, T.stage, R.spellsKnown(hero).map((id) => D.spells[id])) : P.stage(st, T.stage);
  }
  // Runs with every tick, but only touches the page when something changed
  function paintPlain() {
    const box = $('.plain'), e = box && plainNow(), key = e ? e.story + (e.goal || '') : '';
    tip.shown = !!e;
    if (!box || box.dataset.key === key) return;
    box.dataset.key = key; box.hidden = !e;
    $$('.what').forEach((b) => b.setAttribute('aria-expanded', !!e));
    box.style.fontSize = '';
    if (e) box.innerHTML = `<p>${e.story}</p>${e.goal ? `<p class="goal">${e.goal}</p>` : ''}${e.steps ? `<ol>${e.steps.map((s) => `<li>${s}</li>`).join('')}</ol>` : ''}${e.like ? `<p class="like">Write it like this: <span>${e.like}</span></p>` : ''}`;
    for (let size = 18; e && size > 11 && box.getBoundingClientRect().top < 4; size--) box.style.fontSize = `${size}px`;
  }
  // Stopped Time holds the clock until your next hit, Follow the Trail until the problem is solved
  const frozen = () => !!T && T.timed && (T.help === 'track' || !!(B && B.armed && D.attacks[B.armed.id].still));
  const waits = () => tip.shown && !!T && T.timed && T.read < K.readTime;
  function pinPlain() {
    if (tip.pin) { tip.pin = false; tip.hover = false; } else tip.pin = true;
    paintPlain();
  }
  const whatButton = '<button type="button" class="what" data-do="what" aria-expanded="false" aria-label="Say it in plain words"><kbd>?</kbd><span>Plain words</span></button>';

  /* ---------- everything fits on the screen, nothing scrolls ----------
     The pages are laid out for about 1280 by 660. A bigger screen shows them bigger, and when something
     needs more room than there is, all of it gets a little smaller. */
  let scale = 1;
  const roomy = () => (innerWidth <= 720 ? 1 : Math.max(1, Math.min(2.5, innerWidth / 1280, innerHeight / 660)));
  // Tries sizes until set(size) says how much too big it is: 1 or less means it fits
  function shrink(size, set) {
    for (let i = 0; i < 16; i++) { const over = set(size); if (over <= 1.001 || size <= 0.3) break; size = Math.max(0.3, size / Math.sqrt(over) - 0.004); }
    return size;
  }
  // fresh: a new screen or a new window size. Otherwise something was added, and the page never grows back while you read it.
  function fit(fresh = true) {
    const w = innerWidth, h = innerHeight;
    scale = shrink(fresh ? roomy() : scale, (z) => {
      app.style.cssText = `width:${w / z}px;height:${h / z}px;transform:scale(${z});--vh:${h / z / 100}px`;
      app.classList.toggle('short', w > 720 && h / z < 820);
      return Math.max(app.scrollHeight / app.clientHeight, app.scrollWidth / app.clientWidth);
    });
    app.scrollTop = 0; app.scrollLeft = 0;
    // One pixel of a picture is a whole number of screen pixels, chosen by the room there is
    const dots = scale * (window.devicePixelRatio || 1), whole = (s) => Math.max(1, Math.round(s * dots)) / dots;
    $$('.stage, .campview, .title').forEach((el) => {
      const s = el.matches('.title') ? Math.min(el.clientHeight / 150, el.clientWidth / 140) : el.clientHeight / 92;
      el.style.setProperty('--s', whole(Math.max(el.matches('.title') ? 1.6 : 2, s)));
    });
    const map = $('.mapwrap'); if (map) map.style.setProperty('--m', Math.min((map.clientWidth - 36) / A.MW, (map.clientHeight - 36) / A.MH));
  }
  let waiting = false;
  // Once, as soon as everything that is being changed right now is in place, and before the browser draws it
  const refit = () => { if (!waiting) { waiting = true; Promise.resolve().then(() => { waiting = false; fit(false); }); } };
  function fitSheet(box) {
    const sheet = box.querySelector('.sheet'), w = innerWidth - 24, h = innerHeight - 24;
    shrink(roomy(), (z) => { sheet.style.setProperty('--z', z); sheet.style.setProperty('--room', `${w / z}px`); return Math.max((sheet.offsetHeight * z) / h, (sheet.offsetWidth * z) / w, sheet.scrollWidth / sheet.clientWidth); });
  }
  window.addEventListener('resize', () => { fit(); document.querySelectorAll('dialog').forEach(fitSheet); });

  /* ---------- full screen ---------- */
  const canFull = document.fullscreenEnabled, isFull = () => !!document.fullscreenElement;
  const fullWord = () => (isFull() ? 'Leave full screen' : 'Full screen');
  const fullButton = (cls = '') => (canFull ? `<button type="button" class="full ${cls}" data-do="full" aria-label="${fullWord()}">${A.icon('full')}<span>${fullWord()}</span></button>` : '');
  async function goFull(on = !isFull()) {
    try { if (on) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); } catch { /* the browser said no: play on in the window */ }
  }
  document.addEventListener('fullscreenchange', () => {
    prefs.full = isFull(); store.set(PREFS, prefs);
    document.querySelectorAll('.full').forEach((b) => { b.setAttribute('aria-label', fullWord()); b.querySelector('span').textContent = fullWord(); });
    fit();
  });
  // Someone who played in full screen last time gets it back with the first click: a browser never allows it without one
  const backToFull = () => { if (prefs.full && canFull && !isFull()) goFull(true); };

  /* ---------- tabs: every page of them is as big as the biggest, so nothing jumps ---------- */
  const tabbed = (pages, at) => `<div class="tabbed"><div class="tabs">${pages.map(([id, name]) => `<button type="button" data-tab="${id}" aria-pressed="${id === at}">${name}</button>`).join('')}</div>
      <div class="pages">${pages.map(([id, , html]) => `<section data-page="${id}" class="${id === at ? '' : 'off'}">${html}</section>`).join('')}</div></div>`;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    const box = b.closest('.tabbed'), id = b.dataset.tab;
    if (kinds[id]) shelf = id;
    box.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    box.querySelectorAll('[data-page]').forEach((x) => x.classList.toggle('off', x.dataset.page !== id));
  });

  /* ---------- dialogs ---------- */
  // work: {pick: async (box) => value}: that button waits for something outside the game. Without a value the dialog stays.
  function ask(html, { cls = '', cancel = false, form = null, work = {} } = {}) {
    return new Promise((done) => {
      const box = document.createElement('dialog');
      let open = true;
      box.className = 'frame ' + cls;
      box.innerHTML = `<div class="sheet ${cls}">${html}</div>`;
      const finish = (value) => { open = false; box.close(); box.remove(); done(value); };
      let busy = false;
      const wait = async (b, job) => {
        if (busy) return;
        busy = true; b.classList.add('busy'); const off = [...box.querySelectorAll('button, input')].filter((x) => !x.disabled); off.forEach((x) => { x.disabled = true; });
        const v = await job;
        busy = false; b.classList.remove('busy'); off.forEach((x) => { x.disabled = false; });
        if (open && v) finish(v); else if (open) { fitSheet(box); (box.querySelector('input') || b).focus({ preventScroll: true }); }
      };
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b && !busy) { if (work[b.dataset.pick]) wait(b, work[b.dataset.pick](box)); else finish(b.dataset.pick); } });
      box.addEventListener('submit', (e) => { e.preventDefault(); if (busy) return; const v = form && form(box); if (v && v.then) wait(box.querySelector('form button.main'), v); else if (v) finish(v); });
      box.addEventListener('cancel', (e) => { e.preventDefault(); if (cancel && !busy) finish(null); });
      box.addEventListener('close', () => { if (open) box.showModal(); });
      document.body.append(box);
      box.showModal(); fitSheet(box);
      const first = box.querySelector('[autofocus]'); if (first) first.focus({ preventScroll: true });
      box.scrollTop = 0;
    });
  }

  /* ---------- the bar at the top ---------- */
  // The colors of the class: its power bar and its help
  const dress = (cls) => D.classes[cls].colors.forEach((c, i) => document.documentElement.style.setProperty(['--power', '--power-lit', '--power-dark'][i], c));
  // How the power fills up, and what an attack does. Without a timer there is nothing Swift.
  const getsLine = () => (R.timed(hero) ? classOf().gets : classOf().gets.replace(', a Swift one 2', ''));
  const moveLine = (m) => (hero && !R.timed(hero) && m.free) || m.line;
  const hudHTML = () => dress(hero.cls) || `<header class="hud">
      <div class="who"><b>${nameOf(hero)}</b><span class="lvl"></span></div>
      <div class="bars"><div class="bar hp"><i></i><span></span></div><div class="bar xp"><i></i><span></span></div><div class="bar fury" title="${getsLine()} It pays for ${classOf().help.name} and your attacks."><i></i><span></span></div></div>
      <div class="purse" title="Gold">${A.icon('coin')}<span></span></div>
      <nav><button data-do="bag">Bag</button><button data-do="book">Attacks</button><button data-do="menu">Menu</button>${fullButton()}</nav>
    </header>`;
  function paintHud() {
    const hud = $('.hud'); if (!hud) return;
    const s = R.stats(hero), need = R.xpNeeded(hero.level);
    $('.lvl', hud).innerHTML = `Level ${hero.level}${hero.name ? `<span class="cls"> ${D.classes[hero.cls].name}</span>` : ''}`;
    $('.hp i', hud).style.width = `${Math.max(0, hero.hp / s.hp) * 100}%`;
    $('.hp span', hud).textContent = `${Math.max(0, hero.hp)} / ${s.hp} health`;
    $('.xp i', hud).style.width = `${(hero.xp / need) * 100}%`;
    $('.xp span', hud).textContent = `${hero.xp} / ${need} XP`;
    $('.purse span', hud).textContent = hero.gold;
    const busy = mode === 'fight' || mode === 'road';
    $('.bar.xp', hud).hidden = busy; $('.bar.fury', hud).hidden = !busy;
    $('.fury i', hud).style.width = `${(hero.fury / K.furyMax) * 100}%`;
    $('.fury span', hud).textContent = `${hero.fury} / ${K.furyMax} ${classOf().power.name}`;
    $('[data-do="bag"]', hud).disabled = busy; $('[data-do="book"]', hud).disabled = busy;
  }

  /* ---------- title and class ---------- */
  function showTitle() {
    run++; mode = 'title'; clock.stop(); quickClock.stop();
    const now = lastPlayed(), old = now && now.h, count = journeys().filter((j) => j.h).length;
    app.innerHTML = `<main class="title">${A.scene(0, 3)}${fullButton('corner')}
      <div class="title-text"><h1>AlgeRPG</h1><p class="sub">Factor Forest</p>
        <p>Something stole the numbers that held the kingdom's roads together. Every problem you solve brings one piece back, and you move one step forward.</p>
        <div class="row">${old ? `<button class="main" data-do="continue">Continue: ${nameOf(old)}, level ${old.level}</button>` : ''}<button class="${old ? '' : 'main'}" data-do="new">${count ? 'New journey' : 'Start the journey'}</button>${count ? `<button data-do="journeys">Your journeys: ${count} of ${SLOTS}</button>` : net.ready ? '<button data-do="join">I have a save code</button>' : ''}</div>
      </div><div class="actor me">${A.hero(old || { cls: 'barbarian', look: 'him', gear: { weapon: 'axe' } })}</div><div class="actor foe">${A.enemy.boar()}</div></main>`;
    fit();
  }

  /* ---------- all the saved journeys ---------- */
  const whereIs = (h) => (h.step >= 12 ? 'Factor Forest is whole again' : `Step ${h.step + 1} of 12, ${D.sections[R.sectionOf(h.step)].name}`);
  function whenWas(time) {
    const then = new Date(time), at = then.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), day = (d) => d.toDateString(), before = new Date(); before.setDate(before.getDate() - 1);
    return `Played ${day(then) === day(new Date()) ? 'today' : day(then) === day(before) ? 'yesterday' : `on ${then.toLocaleDateString('en', { day: 'numeric', month: 'long', year: then.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })}`}, ${at}`;
  }
  function showJourneys(note = '') {
    run++; mode = 'title'; clock.stop(); quickClock.stop(); hero = null;
    app.innerHTML = `<main class="page journeys">${fullButton('corner')}<h1>Your journeys</h1><div class="cards slots"></div>
        <div class="row"><button data-do="title">Back</button>${net.ready ? '<button data-do="online">Online saving</button>' : ''}<span class="small" role="status"></span></div></main>`;
    paintJourneys(note); fit();
    const first = $('.slots button'); if (first) first.focus({ preventScroll: true });
  }
  function paintJourneys(note) {
    const last = lastPlayed();
    $('.slots').innerHTML = journeys().map(({ n, h }) => (!h ? `<section class="card slot empty"><p>Empty</p><button data-fresh="${n}">New journey</button></section>`
      : h.broken ? `<section class="card slot"><div><h2>Journey ${n}</h2><p>The game can't read this one.</p></div><div class="row"><button data-erase="${n}">Delete</button></div></section>`
        : `<section class="card slot ${last && last.n === n ? 'last' : ''}">${A.hero(h)}<div><h2>${nameOf(h)}</h2><p>Level ${h.level} ${D.classes[h.cls].name}</p><p>${whereIs(h)}</p><p class="small">${h.savedAt ? whenWas(h.savedAt) : (D.paces[h.pace] || D.paces.standard).name + ' pace'}</p></div>
          <div class="row"><button class="main" data-open="${n}" aria-label="Play ${nameOf(h)}">Play</button><button data-erase="${n}" aria-label="Delete ${nameOf(h)}">Delete</button></div></section>`)).join('');
    const line = $('.journeys > .row .small'); line.textContent = note || onlineText(); line.toggleAttribute('data-online', !note);
  }
  async function eraseJourney(n) {
    const h = journey(n); if (!h) return;
    const pick = await ask(`<h2>Delete ${h.broken ? 'this journey' : `${nameOf(h)}'s journey`}?</h2><p>${h.broken ? 'The game can\'t read it.' : `Level ${h.level} ${D.classes[h.cls].name}. ${whereIs(h)}.`} It can't be brought back${net.on ? ', and it is deleted online too' : ''}.</p><div class="row"><button data-pick="yes">Delete it</button><button class="main" data-pick="no" autofocus>Keep it</button></div>`, { cancel: true });
    if (pick !== 'yes') return;
    store.drop(keyOf(n)); net.erased(h);
    paintJourneys(`${h.broken ? 'The journey' : `${h.name || D.classes[h.cls].name}'s journey`} is deleted.`); refit();
    $(`[data-fresh="${n}"]`).focus({ preventScroll: true });
  }
  // b: the button that was pressed. It shows that the game looks online for newer progress first
  async function openJourney(n, b = null) {
    backToFull();
    if (!(await tellOnline()) || !(await lookFirst(b)) || !(await settle(n))) return;
    const old = journey(n); if (!old || old.broken) { showTitle(); return; }
    playSlot(n);
    if (!old.id) { old.id = TU_Online.word(10); store.set(keyOf(n), old); }
    hero = Object.assign(R.newHero(old.cls), old); chain = 0;
    if (!old.pace) hero.pace = old.relaxed ? 'relaxed' : 'standard'; // from before there were three
    delete hero.relaxed;
    if (!hero.name) { // a journey from before heroes had names
      hero.name = await ask(`<h2>What is your Barbarian called?</h2><form class="person">${nameField()}<div class="row"><button class="main">That's the name</button></div></form>`, { form: readName });
      save();
    }
    stoodAt = placeOf();
    if (hero.seen.story) showMap(); else showStory();
  }
  let fresh = null; // where the journey that is being set up will be saved
  async function newJourney(n = emptySlot()) {
    backToFull();
    if (!(await tellOnline())) return;
    n = n && !journey(n) ? n : emptySlot(); // a save code may have filled it meanwhile
    if (!n) { showJourneys(`All ${SLOTS} places are taken. Delete a journey to make room for a new one.`); return; }
    fresh = n; showClasses();
  }

  /* ---------- online saving: what the player is told, and the save code ---------- */
  const whatIsSaved = 'your hero\'s name, class, level, gear and steps, your right and wrong answers, how long you played and when';
  function onlineText() {
    if (!net.ready || (!net.on && net.state !== 'lost')) return 'The game saves by itself, in this browser only.';
    if (net.state === 'lost') return 'That save code doesn\'t exist anymore. Your journeys are still in this browser.';
    if (net.state === 'waiting') return 'No connection right now. Saved in this browser, and online as soon as it works.';
    if (net.state === 'working') return 'Saving online…';
    return net.full.length || net.stuck.size ? 'Saved in this browser. One journey doesn\'t fit online: there is room for six.' : 'Saved online, and in this browser.';
  }
  let looking = false; // a button is waiting, so the page stays as it is
  function onlineChanged(what) {
    document.querySelectorAll('[data-online]').forEach((el) => { el.textContent = onlineText(); });
    if (what === 'journeys' && mode === 'title' && !looking && !document.querySelector('dialog[open]')) { if ($('.slots')) { paintJourneys(); refit(); } else if ($('main.title')) showTitle(); }
    if (what === 'saved' && net.clash.length) setTimeout(quietMoment, 60);
  }
  // Told once, before the first journey. Returns false when the player closed it: then nothing starts
  async function tellOnline() {
    if (!net.ready || net.asked) return true;
    const pick = await ask(`<h2>Where should your progress be saved?</h2>
      <div class="cards two-up where"><section class="card"><h3>Online</h3><p>Go on in any other browser with a save code. No email, no password.</p><button class="main" data-pick="yes" autofocus>Save online</button></section>
      <section class="card"><h3>Only in this browser</h3><p>Nothing leaves this computer, and you can't go on anywhere else.</p><button data-pick="no">Only here</button></section></div>
      <p><b>If you save online,</b> your save progress and info go into a Google Sheet. It belongs to the maker of this game, who can read it. Saved there: ${whatIsSaved}.</p>
      <p class="small">Give your hero a made-up name, not your own full name. Under Your journeys you can stop at any time and delete the online copy.</p><p class="bad" role="alert"></p>
      <div class="row"><button data-pick="join">I have a save code</button></div>`, { cancel: true, cls: 'wide', work: { yes: startOnline } });
    if (pick === 'no') { net.no(); return true; }
    if (pick === 'join') { await joinOnline(); return false; }
    if (pick) await showCode(pick);
    return !!pick;
  }
  const trouble = { offline: 'Can\'t reach the sheet right now. Check your connection and try again.', busy: 'The sheet is busy. Try again in a moment.', slow: 'Too many tries at once. Wait a minute, then try again.', full: 'The sheet is full. Tell the maker of this game.' };
  async function startOnline(box) {
    const r = await net.begin(); if (r.ok) return r.code;
    $('.bad', box).textContent = trouble[r.why] || 'That didn\'t work. Try again in a moment.';
    return null;
  }
  const codeHTML = (code) => `<div class="codeline"><span class="code">${code}</span><button data-copy="${code}">Copy</button></div>`;
  const showCode = (code) => ask(`<h2>Your save code</h2>${codeHTML(code)}<p>Write it down or take a picture. In another browser, choose <b>I have a save code</b> and type it in: your journeys come along.</p>
      <p>Keep it to yourself. Whoever has it can play your journeys and delete them. You find it again under Your journeys.</p><div class="row"><button class="main" data-pick="ok" autofocus>I have it</button></div>`);
  async function joinOnline() {
    const mine = net.on ? net.code : '', here = journeys().filter((j) => j.h && !j.h.broken).length;
    const r = await ask(`<h2>I have a save code</h2><form class="join"><label class="namefield"><b>Save code</b><input name="code" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="7K2P-QX4D-MW9A" autofocus></label><p class="bad" role="alert"></p>
      ${mine ? `<p>The journeys that are here now stay safe under your present code, ${mine}, and leave this browser. Write that code down first.</p>` : here ? `<p>${here === 1 ? 'The journey' : `The ${here} journeys`} in this browser ${here === 1 ? 'is' : 'are'} added to it.</p>` : ''}
      <p class="small">Your save progress and info are kept in a Google Sheet of the maker of this game, who can read it: ${whatIsSaved}.</p>
      <div class="row"><button class="main">Bring my journeys</button><button type="button" data-pick="no">Back</button></div></form>`, { cancel: true, form: async (box) => {
      const a = await net.join($('[name=code]', box).value); if (a.ok) return a;
      $('.bad', box).textContent = { typo: 'A save code has 12 letters and numbers, like 7K2P-QX4D-MW9A.', code: 'Nothing is saved under this code. Check it letter by letter.', room: `There is room for six journeys. Here ${a.here === 1 ? 'is 1' : `are ${a.here}`}, and online ${a.there === 1 ? 'is 1' : `are ${a.there}`} more. Delete some here first.`,
        unsaved: 'The journeys here aren\'t all saved online yet. Try again when there is a connection.', clash: 'One of your journeys was played in two browsers. Open it first, and choose which one to keep.' }[a.why] || trouble[a.why] || 'That didn\'t work. Try again in a moment.';
      return null;
    } });
    if (r && r.ok) showJourneys(r.came === 1 ? '1 journey came along.' : r.came ? `${r.came} journeys came along.` : 'This code works. There is no journey under it yet.');
    return !!(r && r.ok);
  }
  async function showOnline() {
    if (!net.on) {
      const pick = await ask(`<h2>Online saving is off</h2><p>Your journeys are in this browser only. Saved online, you can go on in any other browser with a save code.</p>
        <p>Your save progress and info then go into a Google Sheet. It belongs to the maker of this game, who can read it. Saved there: ${whatIsSaved}.</p><p class="bad" role="alert"></p>
        <div class="row"><button class="main" data-pick="yes">Save online</button><button data-pick="join">I have a save code</button><button data-pick="no" autofocus>Leave it off</button></div>`, { cancel: true, work: { yes: startOnline } });
      if (pick === 'join') await joinOnline();
      else if (pick && pick !== 'no') { await showCode(pick); if ($('.slots')) paintJourneys(); }
      return;
    }
    const pick = await ask(`<h2>Online saving</h2>${codeHTML(net.code)}<p>Type this save code into another browser to go on there. Whoever has it can play your journeys and delete them.</p>
      <p>Your save progress and info are in a Google Sheet that belongs to the maker of this game, who can read it: ${whatIsSaved}.</p><p class="small" data-online>${onlineText()}</p>
      <div class="row"><button class="main" data-pick="ok" autofocus>Close</button><button data-pick="join">Use another save code</button><button data-pick="stop">Stop saving online</button></div>`, { cancel: true });
    if (pick === 'join') await joinOnline();
    if (pick === 'stop') {
      const how = await ask(`<h2>Stop saving online?</h2><p>Your journeys stay in this browser. What should happen to the online copy?</p><p class="small">If you keep it, your code goes on working: ${net.code}. If you delete it, other browsers with this code stop saving online too.</p><p class="bad" role="alert"></p>
        <div class="stack"><button class="main" data-pick="no" autofocus>Go on saving online</button><button data-pick="keep">Stop, and keep the online copy</button><button data-pick="wipe">Stop, and delete the online copy</button></div>`, { cancel: true, work: {
        wipe: async (box) => { const r = await net.end(true); if (r.ok) return 'wiped'; $('.bad', box).textContent = trouble[r.why] || 'That didn\'t work. Try again in a moment.'; return null; } } });
      if (how === 'keep') await net.end(false);
      if ((how === 'keep' || how === 'wiped') && $('.slots')) { paintJourneys(how === 'keep' ? 'Not saving online anymore. The online copy stays.' : 'Not saving online anymore. The online copy is deleted.'); refit(); }
    }
  }
  // Newer progress from another browser comes in before a journey opens. After 9 seconds the game goes on without
  async function lookFirst(b) {
    if (!net.on || net.seen) return true;
    const t = run; looking = true;
    if (b) { b.classList.add('busy'); b.disabled = true; }
    await Promise.race([net.sync(), sleep(9000)]);
    looking = false; if (b) { b.classList.remove('busy'); b.disabled = false; }
    return t === run;
  }
  // A journey that was played in two browsers: the player chooses. Returns false when they closed the question
  async function settle(n) {
    const c = net.clash.find((x) => x.n === n), mine = c && journey(n); if (!c || !mine) return true;
    if (net.idle(c, mine)) { net.settle(c.id, true); return true; } // nothing happened here since: the newer one just comes in
    const card = (h, title, pick) => `<section class="card slot">${A.hero(h)}<div><h3>${title}</h3><p>${nameOf(h)}, level ${h.level}</p><p>${whereIs(h)}</p><p class="small">${h.savedAt ? whenWas(h.savedAt) : ''}</p></div><button ${pick === 'here' ? 'autofocus' : ''} data-pick="${pick}">Go on with this one</button></section>`;
    const pick = await ask(`<h2>Played in two browsers</h2><p>This journey went on here and somewhere else. Which one do you want to keep? The other one is then gone.</p><div class="cards two-up two">${card(mine, 'In this browser', 'here')}${card(c.h, 'From the other browser', 'there')}</div>`, { cancel: true, cls: 'wide' });
    if (!pick) return false;
    net.settle(c.id, pick === 'there');
    return true;
  }
  // The same question for the journey that is open: only on the map or in a camp, never in a fight
  async function quietMoment() {
    if (!hero || !['map', 'camp'].includes(mode) || document.querySelector('dialog[open]') || !net.clash.some((c) => c.n === slot)) return;
    const was = JSON.stringify(journey(slot));
    if (await settle(slot) && JSON.stringify(journey(slot)) !== was) openJourney(slot);
  }
  async function copy(b) {
    const text = b.dataset.copy; let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { // older browsers, and the game opened as a file
      const i = document.createElement('input'); i.value = text; b.after(i); i.select(); try { ok = document.execCommand('copy'); } catch { /* then by hand */ } i.remove(); b.focus();
    }
    b.textContent = ok ? 'Copied' : 'Please copy it by hand';
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-copy]'); if (b) copy(b); });

  const helpIcon = (h) => (h.id === 'rage' ? 'fury' : h.id);
  const moveRow = (icon, m, side) => `<div class="thing">${A.icon(icon)}<div><b>${m.name}</b><p>${moveLine(m)}</p></div><span class="count">${side}</span></div>`;
  function showClasses(cls = 'barbarian') {
    run++; mode = 'title'; hero = null;
    const looks = { barbarian: 'him', magician: 'her', ranger: 'him', thief: 'her', tinkerer: 'him' }, since = (a) => `level ${a.level}`;
    app.innerHTML = `<main class="page classes">${fullButton('corner')}<h1>Choose your class</h1>
        <div class="five" role="group" aria-label="Class">${Object.entries(D.classes).map(([id, c]) => `<button type="button" class="card class" data-class="${id}">${A.hero({ cls: id, look: looks[id], gear: { weapon: 'club' } })}<h3>${c.name}</h3></button>`).join('')}</div>
        <section class="card pages">${Object.entries(D.classes).map(([id, c]) => `<section class="about" data-about="${id}"><div><p>${c.line}</p><p>${c.gets}</p><p class="small">Starts with ${c.hp} health and ${c.attack} attack.</p>${moveRow(helpIcon(c.help), c.help, '')}</div>
          <div>${Object.entries(D.attacks).filter(([, a]) => a.cls === id).map(([id2, a]) => moveRow(id2, a, since(a))).join('')}</div></section>`).join('')}</section>
        <div class="row"><button class="main" data-next></button><button type="button" data-do="title">Back</button></div></main>`;
    const choose = (id) => {
      cls = id;
      $$('[data-class]').forEach((b) => { b.classList.toggle('on', b.dataset.class === id); b.setAttribute('aria-pressed', b.dataset.class === id); });
      $$('[data-about]').forEach((s) => s.classList.toggle('off', s.dataset.about !== id));
      $('[data-next]').textContent = `Play the ${D.classes[id].name}`;
    };
    $$('[data-class]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.class)));
    $('[data-next]').addEventListener('click', () => showPerson(cls));
    choose(cls); fit();
    $(`[data-class="${cls}"]`).focus({ preventScroll: true });
  }
  function showPerson(cls) {
    run++;
    let look = 'him';
    app.innerHTML = `<main class="page classes">${fullButton('corner')}<h1>Your ${D.classes[cls].name}</h1>
        <form class="setup" autocomplete="off"><section class="card person"><h2 id="gender">Gender</h2>
          <div class="looks" role="group" aria-labelledby="gender">${[['him', 'Male'], ['her', 'Female']].map(([id, word]) => `<button type="button" class="card class ${id === look ? 'on' : ''}" data-look="${id}" aria-pressed="${id === look}">${A.hero({ cls, look: id, gear: { weapon: 'club' } })}<h3>${word}</h3></button>`).join('')}</div>
          ${nameField()}</section>
        <fieldset class="pace"><legend>Pace</legend>
          ${Object.entries(D.paces).map(([id, p], i) => `<label><input type="radio" name="pace" value="${id}" ${i ? '' : 'checked'}><span><b>${p.name}</b>: ${p.line}</span></label>`).join('')}<p class="small">You can change it in the Menu at any time.</p></fieldset>
        <div class="row"><button class="main" data-start>Begin</button><button type="button" data-back>Back</button></div></form></main>`;
    $$('[data-look]').forEach((b) => b.addEventListener('click', () => {
      look = b.dataset.look;
      $$('[data-look]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    }));
    $('[data-back]').addEventListener('click', () => showClasses(cls));
    $('.setup').addEventListener('submit', () => {
      const name = readName($('.person')); if (!name) return;
      // never on top of another one, even if it was started in a second window meanwhile
      const place = fresh && !journey(fresh) ? fresh : emptySlot();
      if (!place) { newJourney(); return; }
      playSlot(place);
      hero = R.newHero(cls, look, name); hero.id = TU_Online.word(10); hero.pace = $('[name=pace]:checked').value;
      stoodAt = 0; chain = 0; save(); showStory();
    });
    fit();
    if (!touch.matches) $('[name=hero]').focus({ preventScroll: true });
  }

  /* ---------- the story: a few pages, once per journey, and again from the menu ---------- */
  function showStory(then = showMap) {
    run++; mode = 'story'; clock.stop(); quickClock.stop();
    let at = 0;
    const fill = (t) => t.replace('{origin}', classOf().origin).replace('{name}', nameOf(hero)).replace('{child}', hero.look === 'her' ? 'daughter' : 'son');
    const done = () => { hero.seen.story = true; save(); then(); };
    const paint = () => {
      const s = D.story[at], last = at === D.story.length - 1;
      app.innerHTML = `<main class="title story">${A.scene(...s.scene)}${fullButton('corner')}
        <div class="title-text"><h1>${fill(s.title)}</h1><p>${fill(s.text)}</p>
          <div class="row"><button class="main" data-turn="1">${last ? 'Set out' : 'Go on'}</button>${at ? '<button data-turn="-1">Back</button>' : ''}${last ? '' : '<button data-turn="0">Skip the story</button>'}<span class="small">${at + 1} of ${D.story.length}</span></div></div>
        ${s.hero ? `<div class="actor me">${A.hero(hero)}</div>` : ''}${s.foe ? `<div class="actor foe">${A.enemy[s.foe]()}</div>` : ''}
        ${s.stone ? `<div class="stone ${s.hero ? 'side' : ''}">${s.stone.replace('x', '<i>x</i>')}</div>` : ''}</main>`;
      fit();
      $$('[data-turn]').forEach((b) => b.addEventListener('click', () => {
        const by = +b.dataset.turn; sounds.crack();
        if (!by || at + by >= D.story.length) done(); else { at += by; paint(); }
      }));
      $('[data-turn="1"]').focus({ preventScroll: true });
    };
    paint();
  }

  /* ---------- the map ---------- */
  const placeOf = () => {
    if (hero.step >= 12 && !hero.atCamp) return 15;
    if (hero.atCamp || !hero.step) return Math.min(3, Math.floor(hero.step / 3)) * 4;
    const s = hero.step - 1;
    return Math.floor(s / 3) * 4 + 1 + (s % 3);
  };
  function showMap() {
    setTimeout(quietMoment, 500);
    run++; mode = 'map'; clock.stop(); quickClock.stop(); B = null; T = null; E = null;
    const at = placeOf(), section = R.sectionOf(hero.step), step = D.steps[hero.step];
    const camp = D.sections[section].camp;
    app.innerHTML = hudHTML() + `<main class="mapscreen"><div class="mapwrap">${A.map(hero.step, stoodAt, A.hero(hero, 0.5), foesByStep)}</div>
      <div class="next"><div><h1>${step ? step.name : 'Factor Forest is whole again'}</h1>
        <p>${step ? (step.kind === 'fight' ? `Step ${hero.step + 1} of 12. ${D.enemies[step.enemy].trait}` : `Step ${hero.step + 1} of 12. ${step.scene}`) : 'Every step of the road is restored. The road on to the Root Caverns is not built yet.'}</p></div>
        <div class="row">${step ? `<button class="main" data-do="go">${step.kind === 'fight' ? 'Fight' : 'Go on'}</button>` : '<button class="main" data-do="ending">See your journey</button>'}
          <button data-do="camp">${hero.atCamp ? `Enter ${camp}` : `Back to ${camp}`}</button><button data-do="endless">Endless mode</button></div></div></main>`;
    paintHud();
    const walker = $('.walker'), [x, y] = A.stand(at);
    fit();
    if (at !== stoodAt) requestAnimationFrame(() => requestAnimationFrame(() => { walker.style.left = `${x}%`; walker.style.top = `${y}%`; }));
    stoodAt = at;
    $('.next .main').focus({ preventScroll: true });
  }
  async function goOn() {
    const step = D.steps[hero.step];
    if (!step) return;
    const fresh = Object.entries(D.spells).find(([id, s]) => s.section === R.sectionOf(hero.step) && !hero.seen['spell_' + id]);
    if (fresh) { await ask(lessonHTML(fresh[0], true)); hero.seen['spell_' + fresh[0]] = true; }
    hero.atCamp = false;
    if (step.kind === 'road') startRoad(step); else startFight(step.enemy);
  }

  /* ---------- spells ---------- */
  function lessonHTML(id, isNew) {
    const s = D.spells[id];
    return `<h2>${isNew ? 'New opening attack: ' : ''}${s.name}</h2><p class="mathname">${s.math}</p><p>Use it when: ${s.use}</p>
      <div class="lesson"><div class="eq">${s.lesson[0]}</div><p>${s.lesson[1]}</p><div class="eq">${s.lesson[2]}</div></div>
      ${isNew && id === 'uproot' ? `<div class="thing">${A.icon(helpIcon(classOf().help))}<div><b>${classOf().help.name}</b><p>${classOf().help.how}</p></div></div><div class="thing"><kbd>?</kbd><div><b>Plain words</b><p>Not sure what a problem wants? Rest your mouse on it, or tap it, and it says so in everyday words.${R.timed(hero) ? ' The clock waits while you read.' : ''}</p></div></div>` : ''}
      ${isNew ? '<div class="row"><button class="main" data-pick="ok" autofocus>Got it</button></div>' : ''}`;
  }
  const showBook = () => ask(tabbed([['fury', 'Your attacks', `<h2>${classOf().power.name}</h2><p>${getsLine()}</p>${moveRow(helpIcon(classOf().help), classOf().help, `${classOf().help.cost} ${classOf().power.name}`)}${R.attacksKnown(hero).map((id) => moveRow(id, D.attacks[id], `${D.attacks[id].cost} ${classOf().power.name}`)).join('')}`],
      ...R.spellsKnown(hero).map((id) => [id, D.spells[id].name, lessonHTML(id)]),
      ['roots', 'Root strikes', `<h2>Root strikes</h2><p>Once the left side is a product, it is zero when any part of it is zero. From (<i>x</i> − 2)(<i>x</i> + 5) = 0 you get <i>x</i> = 2 or <i>x</i> = −5.</p>`]], 'fury')
      + '<div class="row"><button class="main" data-pick="ok">Close</button></div>', { cls: 'wide book', cancel: true });

  /* ---------- bag ---------- */
  const slots = { weapon: 'Weapon', armor: 'Armor', boots: 'Boots', charm: 'Charm' };
  const kinds = { weapon: 'Weapons', armor: 'Armor', boots: 'Boots', charm: 'Charms', potions: 'Potions', you: 'You' };
  let shelf = 'weapon'; // the one that is open
  function statsHTML() {
    const s = R.stats(hero);
    const rows = [
      ['Attack', s.attack], ['Health', s.hp], ['Damage taken', s.armor ? `−${s.armor} per blow` : 'full'],
      ['Streak', `+${Math.round(s.streak * 100)}% per right answer, up to ${K.streakMax}`],
    ];
    if (R.timed(hero)) rows.push(['Time on problems', `${Math.round(s.time * 100)}%${hero.pace === 'relaxed' ? ', doubled by Relaxed' : ''}`], ['Time to dodge', s.dodge ? `+${s.dodge.toFixed(2).replace(/0$/, '')} s` : 'normal'], ['Swift hits', `×${s.swift}, in the first ${Math.round(s.window * 100)}% of the time`]);
    else rows.push(['Timer', 'none']);
    if (s.root > 1) rows.push(['Root strikes', `+${Math.round((s.root - 1) * 100)}%`]);
    if (s.forgive) rows.push(['Blows that miss you', `the first ${s.forgive > 1 ? `${s.forgive} ` : ''}each fight`]);
    if (s.thrift) rows.push(['Shop prices', `−${Math.round(s.thrift * 100)}%`]);
    if (s.gold > 1) rows.push(['Gold', `+${Math.round((s.gold - 1) * 100)}%`]);
    return `<dl class="stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  }
  // What you own of each kind and, in a camp, what the peddler sells. Your numbers stay in view beside it.
  function shelves(selling) {
    const sale = selling ? R.shop(hero) : [];
    const row = (icon, name, line, side, cls = '') => `<div class="thing ${cls}">${A.gearIcon(hero, icon)}<div><b>${name}</b><p>${line}</p></div>${side}</div>`;
    const buy = (attr, id, thing) => `<button ${attr}="${id}" ${hero.gold < R.price(hero, thing) ? 'disabled' : ''} aria-label="Buy ${thing.name} for ${R.price(hero, thing)} gold">${R.price(hero, thing)} gold</button>`;
    const page = (slot) => {
      const all = hero.owned.filter((id) => D.items[id].slot === slot).map((id) => row(id, R.itemFor(hero, id).name, R.itemFor(hero, id).line + (R.useful(hero, D.items[id]) ? '' : '. Little use without a timer'), hero.gear[slot] === id ? '<span class="tag">Worn</span>' : `<button data-wear="${id}">Wear</button>`, 'mine'))
        .concat(sale.filter((id) => D.items[id].slot === slot).map((id) => row(id, R.itemFor(hero, id).name, R.itemFor(hero, id).line, buy('data-buy', id, R.itemFor(hero, id)))));
      return `<div class="list">${all.join('') || '<p class="small">Nothing yet.</p>'}</div>`;
    };
    const potions = `<div class="list">${R.potionsFor(hero).map((id) => [id, D.potions[id]]).map(([id, p]) => row(id, `${p.name} <span class="count">${selling ? `you have ${hero.potions[id]}` : ''}</span>`, p.line, selling ? buy('data-potion', id, p) : `<span class="count">${hero.potions[id]}</span>`)).join('')}</div>`;
    return `<div class="shelves">${tabbed(Object.entries(kinds).map(([id, name]) => [id, name, id === 'potions' ? potions : id === 'you' ? statsHTML() : page(id)]), shelf)}<div class="nums">${statsHTML()}</div></div>`;
  }
  async function showBag() {
    const wear = (e) => {
      const b = e.target.closest('.sheet [data-wear]'); if (!b) return;
      R.equip(hero, b.dataset.wear); save(); paintHud(); sounds.gold();
      const box = b.closest('dialog'); box.querySelector('.bag').innerHTML = shelves(false); fitSheet(box);
      if (mode === 'map') $('.walker').innerHTML = A.hero(hero, 0.5);
    };
    document.addEventListener('click', wear);
    await ask(`<h2>Bag</h2><div class="bag">${shelves(false)}</div><div class="row"><button class="main" data-pick="ok">Close</button></div>`, { cls: 'wide', cancel: true });
    document.removeEventListener('click', wear);
  }
  // A new piece of gear: worn right away when the place is free, otherwise you choose
  async function gain(id) {
    const it = R.itemFor(hero, id), now = hero.gear[it.slot], old = now && R.itemFor(hero, now);
    hero.owned.push(id);
    if (!now || now === 'club') { R.equip(hero, id); return; }
    const pick = await ask(`<h2>Wear the ${it.name} now?</h2><div class="cards two-up"><div class="card"><h3>${it.name}</h3><p>${it.line}</p></div><div class="card"><h3>${old.name}, worn now</h3><p>${old.line}</p></div></div>
      <div class="row"><button class="main" data-pick="yes" autofocus>Wear ${it.name}</button><button data-pick="no">Keep ${old.name} on</button></div>`);
    if (pick === 'yes') R.equip(hero, id);
  }

  /* ---------- camp ---------- */
  function showCamp() {
    setTimeout(quietMoment, 500);
    run++; mode = 'camp'; clock.stop(); quickClock.stop(); E = null; hero.atCamp = true; R.rest(hero); save();
    const section = R.sectionOf(hero.step), left = R.extraLeft(hero, section);
    app.innerHTML = hudHTML() + `<main class="page camp"><div class="campview">${A.scene(section, 11)}<div class="actor tentspot">${A.tent()}</div><div class="actor camper">${A.hero(hero)}</div><div class="actor firespot">${A.fire()}</div>
        <div class="camptext"><h1>${D.sections[section].camp}</h1><p>You rested by the fire. Your health is full.</p></div></div>
      <div class="row"><button class="main" data-do="map">Back to the road</button><button data-do="hunt">Hunt a wisp</button><button data-do="endless">Endless mode</button><span class="small">${left.none ? 'No more XP or gold to earn here.' : `Still to earn here: ${left.xp} XP, ${left.gold} gold.`} Wisps bring what you missed.</span></div>
      <section class="shop"></section></main>`;
    paintCamp(); fit();
  }
  function paintCamp() {
    $('.shop').innerHTML = shelves(true);
    $('.camper').innerHTML = A.hero(hero);
    paintHud(); refit();
  }
  async function buy(id, potion) {
    const thing = potion ? D.potions[id] : D.items[id];
    if (hero.gold < R.price(hero, thing)) return;
    hero.gold -= R.price(hero, thing); sounds.gold();
    if (potion) hero.potions[id]++; else await gain(id);
    save(); paintCamp();
    const again = $(potion ? `[data-potion="${id}"]` : '[data-buy]'); if (again && !again.disabled) again.focus({ preventScroll: true });
  }

  /* ---------- the stage: scenery, hero, and what stands in the way ---------- */
  const stageHTML = (seed, other, plate = '') => `<div class="stage">${A.scene(E ? E.section : R.sectionOf(hero.step), seed)}
      <div class="actor me">${A.hero(hero)}</div><div class="pals"></div><div class="actor foe">${other}</div>${plate}<div class="floats" aria-hidden="true"></div></div>`;
  function float(side, text, cls = '') {
    const box = $('.floats'); if (!box) return;
    const el = document.createElement('span');
    el.className = `float ${side} ${cls}`; el.innerHTML = text;
    box.append(el); setTimeout(() => el.remove(), 1500);
  }
  function act(side, cls, ms = 420) {
    const el = $(side === 'me' ? '.me' : '.foe'); if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  const panelHTML = () => `<section class="panel"><div class="plain" role="status" hidden></div><div class="solve">
      <div class="clock" data-state="calm"><div class="track"><div class="fill"></div><div class="zone"></div></div><div class="clockrow"><span class="swiftly"></span><span class="secs"></span></div></div>
      <div class="problem"><p class="task"></p><div class="eq"></div>${whatButton}</div><p class="found"></p>
      <div class="spells"></div><div class="visions picks words" hidden></div>
      <form class="answer" autocomplete="off"><span class="given" hidden></span><input aria-label="Your answer" spellcheck="false" autocapitalize="off" autocomplete="off"><button class="main">Strike</button></form><p class="bench" hidden></p>
      <div class="keys"></div><div class="note" role="status" aria-live="polite"></div></div>
      <div class="quick" hidden></div><div class="tools"><div class="moves"></div><div class="pots"></div></div></section>`;

  const touch = window.matchMedia('(pointer: coarse)');
  function paintKeys() {
    const keys = touch.matches ? ['7', '8', '9', '(', ')', '4', '5', '6', 'x', '²', '1', '2', '3', '+', '−', '0', ',', '/', '⌫'] : ['(', ')', 'x', '²', '+', '−'];
    $('.keys').className = 'keys ' + (touch.matches ? 'pad' : 'few');
    $('.keys').innerHTML = keys.map((k) => `<button type="button" data-key="${k}" tabindex="-1" ${k === '⌫' ? 'aria-label="Delete"' : ''}>${k}</button>`).join('') + (touch.matches ? '' : '<span class="small">or type x^2 for <i>x</i>²</span>');
    if (touch.matches) $('.answer input').setAttribute('inputmode', 'none');
  }
  function press(key) {
    const input = $('.answer input'); if (input.disabled) return;
    const a = input.selectionStart, b = input.selectionEnd, v = input.value;
    if (key === '⌫') { const from = a === b ? Math.max(0, a - 1) : a; input.value = v.slice(0, from) + v.slice(b); input.setSelectionRange(from, from); }
    else { input.value = v.slice(0, a) + key + v.slice(b); input.setSelectionRange(a + 1, a + 1); }
    input.focus({ preventScroll: true });
  }
  function tidy(input) { // shows ² and a real minus while typing; a ? asks for plain words
    if (input.value.includes('?')) { input.value = input.value.replace(/\?/g, ''); pinPlain(); return; }
    const at = input.selectionStart, fix = (t) => t.replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/-/g, '−').replace(/\*/g, '·');
    const before = fix(input.value.slice(0, at)), after = fix(input.value.slice(at));
    if (before + after !== input.value) { input.value = before + after; input.setSelectionRange(before.length, before.length); }
    paintBench();
  }

  /* ---------- a problem: the same panel on the road and in a fight ---------- */
  const stageNow = () => (T.p.stages ? T.p.stages[T.stage] : null);
  function newProblem(p) {
    if (B) B.raging = 0;
    T = { p, stage: 0, left: (p.roots || []).slice(), found: [], slips: 0, swift: true };
    if (B && B.foe.id === 'hydra') growHeads(T.left.length);
    beginTask();
  }
  function beginTask() {
    const st = stageNow();
    Object.assign(T, { tries: 0, hint: 0, weak: false, spell: null, why: '', read: 0, easy: null });
    tip.pin = false;
    const known = R.spellsKnown(hero);
    if (mode === 'fight' && st && known.length > 1 && !T.help) phase = 'choose';
    else { phase = 'answer'; T.spell = st ? st.spell : null; }
    layHelp();
    const base = T.p.numbers ? T.p.time : st ? (mode === 'road' && T.p.stages.length === 1 ? D.steps[hero.step].time : st.time) : K.rootTime;
    T.timed = R.timed(hero);
    paintProblem(true);
    startClock(R.timeFor(hero, base));
    fit(false);
  }
  function startClock(seconds) { if (T.timed) clock.start(seconds, timeUp); else { clock.stop(); clock.paint(); } }
  function paintProblem(fresh) {
    const st = stageNow(), solve = $('.solve'); if (!solve) return;
    solve.hidden = false; $('.quick').hidden = true;
    const zero = mode === 'fight' ? ' = 0' : '';
    let task, eq, button;
    if (T.p.numbers) { task = T.p.ask; eq = ''; button = 'Answer'; }
    else {
      eq = (T.stage ? T.p.stages[T.stage - 1].answer : M.polyHTML(T.p.poly)) + zero;
      if (st) {
        const more = T.p.stages.length > 1 && T.stage === 0 && mode === 'road';
        task = phase === 'choose' ? 'Which attack breaks this open?' : mode === 'road' ? (more ? 'First layer: take out what every part shares' : T.stage ? 'Second layer: now split up the brackets' : 'Turn this into a multiplication')
          : 'Make the left side a multiplication';
        button = mode === 'road' ? 'Answer' : `${D.spells[T.spell || st.spell].name}!`;
      } else {
        const n = T.left.length;
        task = T.found.length ? 'Which other <i>x</i> makes it zero?' : n > 1 ? `Which <i>x</i> makes it zero? There are ${n}.` : 'Which <i>x</i> makes it zero?';
        button = 'Strike';
      }
    }
    $('.task').innerHTML = task;
    $('.problem .eq').innerHTML = eq; $('.problem .eq').hidden = !eq;
    $('.found').innerHTML = T.found.map((k) => `<span><i>x</i> = ${M.num(k.value)}</span>`).join('');
    const choose = phase === 'choose';
    const see = !choose && !!T.visions;
    $('.spells').hidden = !choose; $('.answer').hidden = choose || see; $('.keys').hidden = choose || see; $('.visions').hidden = !see;
    $('.given').hidden = !T.trail; if (T.trail) $('.given').innerHTML = T.trail.given;
    paintVisions();
    if (choose) $('.spells').innerHTML = R.spellsKnown(hero).map((id, i) => `<button data-cast="${id}"><kbd>${i + 1}</kbd><span><b>${D.spells[id].name}</b><small>${D.spells[id].plain.replace(/x/g, '<i>x</i>')}</small></span></button>`).join('');
    $('.answer button').textContent = button;
    const input = $('.answer input');
    if (fresh) { input.value = ''; input.placeholder = T.p.numbers ? '3, 4' : st ? '( … )( … )' : 'x = …'; if (st && st.spell === 'uproot') input.placeholder = '…( … )'; if (T.trail) input.placeholder = T.trail.holder; }
    input.disabled = false;
    if (!choose && !see) input.focus({ preventScroll: true });
    paintBench(); paintNote(); paintPots(); paintPlate(); paintHud();
  }
  function paintNote() {
    const hints = T.p.hints || (stageNow() ? stageNow().hints : M.rootHints(T.left));
    $('.note').innerHTML = (T.why ? `<p class="${T.kind || ''}">${T.why}</p>` : '')
      + (T.hint ? `<p class="hint"><b>Hint</b> ${hints[Math.min(T.hint, hints.length) - 1]}</p>` : '')
      + (T.tries >= 2 ? '<button data-do="showme">Show me how, then a new one</button>' : '');
    refit();
  }
  const say = (why, kind = '') => { T.why = why; T.kind = kind; paintNote(); };
  const swiftNow = () => T.timed && !T.help && T.tries === 0 && clock.part() >= 1 - R.stats(hero).window;

  async function cast(id) {
    if (phase !== 'choose') return;
    const t = run;
    const { fit, why } = M.spellFits(id, stageNow());
    if (fit === 'no') {
      B.streak = 0; chain = 0; B.moves--; sounds.fizzle(); act('me', 'fizz');
      say(`${D.spells[id].name} bounces off. ${why}`, 'bad');
      paintPlate();
      if (B.moves > 0) return;
      const said = T.why;
      phase = 'wait'; paintPots(); paintPlate(); say(`${said} Now it attacks.`, 'bad');
      await reading($('.note'), 'I\'m ready'); if (t !== run) return;
      T.why = said;
      attackThen(() => { paintProblem(false); clock.on = T.timed; });
      return;
    }
    T.spell = id; T.weak = fit === 'weak'; phase = 'answer';
    T.why = T.weak ? why : ''; T.kind = '';
    paintProblem(true);
  }

  // seen: the answer picked in a vision. Otherwise it is the typed one
  function submit(seen = null) {
    if (phase !== 'answer') return;
    const typed = seen || $('.answer input').value, text = T.trail ? T.trail.join(typed) : typed, st = stageNow();
    const res = T.p.numbers ? M.checkPair(T.p, text) : st ? M.checkStage(st, text, T.stage < T.p.stages.length - 1) : M.checkRoots(T.p, T.left, text);
    if (res.status === 'nudge') { say(res.note, 'nudge'); $('.answer input').focus(); return; }
    if (res.status === 'wrong') { slip(res.note); return; }
    if (mode === 'fight') hit(res); else roadStep(res);
  }

  async function slip(why) {
    const t = run;
    T.tries++; T.slips++; hero.tally.wrong++;
    if (T.slips === 1) R.noteMiss(hero, T.p.type);
    T.hint = Math.min(2, T.tries);
    const input = $('.answer input');
    const cost = mode === 'fight' ? R.slipDamage(hero, B.foe) : K.roadHurt;
    if (B) B.streak = 0;
    chain = 0; R.gain(hero, 'slip');
    clock.left = Math.max(clock.left, clock.total * 0.5); clock.paint();
    say(why, 'bad'); paintPlate();
    input.select();
    hurt(cost);
    if (hero.hp <= 0) {
      phase = 'wait'; paintPots(); $('.task').textContent = 'That took the last of your health.';
      await reading($('.note'), 'Go on'); if (t === run) fall();
    }
  }
  function hurt(n) {
    hero.hp = Math.max(0, hero.hp - n);
    float('me', `−${n}`, 'hurt'); act('me', 'shake'); sounds.hurt(); paintHud(); paintPots();
  }

  async function timeUp() {
    const t = run;
    T.tries++; T.hint = Math.min(2, T.hint + 1); T.swift = false;
    if (T.slips === 0) { T.slips = 1; R.noteMiss(hero, T.p.type); }
    chain = 0; R.gain(hero, 'slip');
    phase = 'wait'; if (mode === 'fight') B.moves = 0; else hurt(K.roadHurt);
    paintPots(); paintPlate();
    if (hero.hp <= 0) { T.hint = 0; say('Time is up.', 'bad'); await sleep(700); if (t === run) fall(); return; }
    say(mode === 'fight' ? 'Time is up, and now it attacks. This hint will still be here afterwards.' : 'Time is up. Here is a hint. You get a new clock when you go on.', 'bad');
    await reading($('.note'), mode === 'fight' ? 'I\'m ready' : 'Try again'); if (t !== run) return;
    T.why = '';
    const again = () => { paintProblem(false); clock.start(clock.total, timeUp); };
    if (mode === 'fight') attackThen(again); else { phase = 'answer'; again(); }
  }

  async function showMe() {
    const p = T.p;
    if (!['choose', 'answer'].includes(phase)) return;
    clock.stop();
    const lines = M.solution(p).map((l) => `<div class="eq">${l}</div>`).join('');
    const st = p.stages && p.stages[p.stages.length - 1];
    const end = mode === 'fight' && p.roots ? `<p>So <i>x</i> = ${p.roots.map((k) => M.num(k.value)).join(' or <i>x</i> = ')}.</p>` : '';
    await ask(`<h2>How this one goes</h2>${lines}${st ? `<p>${st.hints.join('</p><p>')}</p>` : ''}${end}<div class="row"><button class="main" data-pick="ok" autofocus>Try a new one</button></div>`);
    T.why = '';
    const again = () => newProblem(M.make(p.type, Math.random, mode === 'road' && D.steps[hero.step].easy));
    if (mode === 'fight') attackThen(again); else again();
  }

  /* ---------- potions ---------- */
  function paintPots() {
    const box = $('.pots'); if (!box) return;
    paintMoves();
    const list = R.potionsFor(hero).filter((id) => mode === 'fight' || ['draught', 'sand', 'feather'].includes(id));
    box.innerHTML = list.map((id) => `<button data-drink="${id}" ${!hero.potions[id] || !['choose', 'answer'].includes(phase) ? 'disabled' : ''} title="${D.potions[id].line}">${A.icon(id)}<span>${D.potions[id].name}</span><b>${hero.potions[id]}</b></button>`).join('');
  }
  function drink(id) {
    if (!hero.potions[id] || !['choose', 'answer'].includes(phase)) return;
    const max = R.stats(hero).hp;
    if (id === 'draught') {
      if (hero.hp >= max) return say('Your health is already full.', 'nudge');
      const got = Math.min(30, max - hero.hp); hero.hp += got; float('me', `+${got}`, 'heal');
    }
    if (id === 'sand') { clock.add(30); float('me', '+30 s', 'heal'); }
    if (id === 'fire') { if (B.fire) return say('Fire Root is already at work.', 'nudge'); B.fire = true; }
    if (id === 'stone') { if (B.stone) return say('Your skin is already stone.', 'nudge'); B.stone = true; }
    if (id === 'feather') { if (T.hint >= 2) return say('There is no better hint for this one.', 'nudge'); T.hint++; paintNote(); }
    hero.potions[id]--; sounds.gold(); paintPots(); paintPlate(); paintHud();
    if (phase === 'answer') $('.answer input').focus({ preventScroll: true });
  }

  /* ---------- the attacks that Fury, Mana, Focus, Cunning or Scrap pays for ---------- */
  const working = (id) => !!B && ((B.armed && B.armed.id === id) || B.guard === id || (B.shield > 0 && !!D.attacks[id].shield) || B.pals.some((p) => p.id === id && !p.burn));
  function paintMoves() {
    const box = $('.moves'); if (!box) return;
    const free = ['choose', 'answer'].includes(phase), stuck = T && T.tries > 0, h = classOf().help, word = classOf().power.name, on = !!T && T.help === h.id;
    const button = (attr, icon, m, cls = '', off = false) => `<button ${attr} class="${cls}" ${free && !off && hero.fury >= m.cost ? '' : 'disabled'} title="${moveLine(m)}" aria-label="${m.name}, ${m.cost} ${word}. ${moveLine(m)}">${A.icon(icon)}<span><b>${m.name}</b><small>${m.cost} ${word}</small></span></button>`;
    box.innerHTML = button('data-do="help"', helpIcon(h), h, 'help' + (on ? ' armed' : stuck ? ' stuck' : ''), on)
      + (mode === 'fight' ? R.attacksKnown(hero).map((id) => button(`data-attack="${id}"`, id, D.attacks[id], working(id) ? 'armed' : '')).join('') : '');
  }
  function useAttack(id) {
    const a = D.attacks[id];
    if (mode !== 'fight' || !['choose', 'answer'].includes(phase) || hero.fury < a.cost) return;
    if (a.bonus) {
      if (B.armed) return say(`${D.attacks[B.armed.id].name} is still waiting for your next hit.`, 'nudge');
      B.armed = { id, n: 0 };
    } else if (a.pal) {
      if (B.pals.filter((p) => p.id === id).length >= a.pal.most) return say(a.pal.most > 1 ? `You have built ${a.pal.most} already, and that is as many as you can look after.` : `Your ${a.pal.word} is still at it.`, 'nudge');
      B.pals.push(Object.assign({ id }, a.pal));
    } else if (a.shield) {
      if (B.shield > 0) return say(`Your ${a.name} still holds.`, 'nudge');
      B.shield = a.shield;
    } else {
      if (B.guard) return say(`${D.attacks[B.guard].name} is still waiting for the next attack.`, 'nudge');
      B.guard = id; act('foe', 'shake');
    }
    if (!a.bonus) B.moves += a.later || 0;
    R.addFury(hero, -a.cost); float('me', `${a.name}!`, 'swift'); act('me', 'roar', 500); (hero.cls === 'barbarian' ? sounds.roar : sounds.power)();
    paintPals(); paintPots(); paintPlate(); paintHud(); clock.paint();
    if (phase === 'answer' && !T.visions) $('.answer input').focus({ preventScroll: true });
  }

  /* ---------- whatever fights beside you, and fires that burn on: they act after every right answer ---------- */
  function paintPals() {
    const box = $('.pals'); if (!box || !B) return;
    const list = B.pals.filter((p) => !p.burn).map((p) => p.id);
    if (box.dataset.key !== list.join()) { box.dataset.key = list.join(); box.innerHTML = list.map((id) => A.pal(id)).join(''); }
    $('.foe').classList.toggle('burning', B.pals.some((p) => p.burn));
  }
  // Returns true when the fight is over or was left
  async function palsAct() {
    const t = run, foe = B.foe, groups = {};
    for (const p of B.pals.slice()) {
      if (p.fresh) { p.fresh = false; continue; } // a fire burns from the answer after the hit
      p.moves--;
      if (!p.wait || p.moves <= 0) {
        const g = groups[p.word] = groups[p.word] || { word: p.word, id: p.id, burn: p.burn, wait: p.wait, damage: 0, n: 0 };
        g.damage += R.palDamage(hero, p.part); g.n++;
      }
      if (p.moves <= 0) B.pals.splice(B.pals.indexOf(p), 1);
    }
    for (const g of Object.values(groups)) {
      if (g.id === 'turret') shoot('bolt', true); else if (g.id === 'wolf') act2($('.pals'), 'leap', 420);
      if (!g.burn) { await sleep(230); if (t !== run) return true; }
      foe.hp = Math.max(0, foe.hp - g.damage);
      act('foe', 'shake'); if (g.wait) { burst(g.id); quake(); sounds.smash(); } else sounds.crack();
      float('foe', `${g.damage}<small>${g.word}${g.n > 1 ? ` ×${g.n}` : ''}</small>`, g.wait ? 'swift' : ''); paintPlate();
      await sleep(g.wait ? 700 : 480); if (t !== run) return true;
      if (foe.hp <= 0) { win(); return true; }
    }
    paintPals(); paintPlate();
    return false;
  }

  /* ---------- too hard? Every class has its own way out ---------- */
  function callHelp() {
    const h = classOf().help;
    if (!['choose', 'answer'].includes(phase) || hero.fury < h.cost || T.help) return;
    if (h.id === 'rage') { rage(); return; }
    if (h.id === 'swap') {
      const s = H.swap(T.p, T.p.numbers ? null : T.left);
      if (!s) { say('These numbers are as small as they get.', 'nudge'); return; }
      T.p = s.p; if (!s.p.numbers) { T.left = s.left; T.found = s.found; }
    }
    R.addFury(hero, -h.cost); hero.tally.rages++;
    if (!T.slips) { T.slips = 1; R.noteMiss(hero, T.p.type); } // this kind comes back, to try without help
    const st = stageNow();
    Object.assign(T, { help: h.id, swift: false, spell: st ? st.spell : null, weak: false, tries: 0, hint: 0, why: '', kind: '' });
    phase = 'answer'; tip.pin = false;
    if (h.id === 'bench' && T.timed) clock.add(D.rage.bench);
    if (h.id === 'swap') startClock(clock.total);
    layHelp();
    if (h.id === 'swap') T.why = 'Small numbers now. It is the same kind of problem, so the same way works.';
    float('me', `${h.name}!`, 'swift'); act('me', 'roar', 500); sounds.power();
    paintProblem(true); clock.paint();
  }
  // What the help shows at this step of the problem
  function layHelp() {
    const st = stageNow(), way = T.p.numbers ? 'Multiply and add' : st ? 'Multiply it out' : 'Put it in for <i>x</i>';
    T.visions = T.help === 'sight' ? H.visions(T.p, T.stage, T.left) : null;
    T.trail = T.help === 'track' ? H.trail(T.p, T.stage, T.left) : null;
    if (T.visions) T.why = `One of these four is right. ${way} to find out which.`;
    if (T.trail) T.why = `${T.p.numbers || st ? 'Half of the answer is found. Type the rest.' : 'The trail leads to this part. Which <i>x</i> makes it zero?'}${T.timed ? ' The clock stands still.' : ''}`;
  }
  function paintVisions() {
    if (!T.visions) return;
    const long = T.visions.some((v) => v.text.length > 11);
    $('.visions').classList.toggle('long', long);
    $('.visions').innerHTML = T.visions.map((v, i) => `<button type="button" data-vision="${i}" ${v.gone ? 'disabled class="wrong"' : ''}><kbd>${'ABCD'[i]}</kbd><span>${v.html}</span></button>`).join('');
  }
  function pickVision(i) {
    const v = T.visions && T.visions[i]; if (!v || v.gone || phase !== 'answer') return;
    if (!v.right) v.gone = true;
    submit(v.text);
    if (v.right) $$('[data-vision]').forEach((b, k) => { b.disabled = true; if (k === i) b.classList.add('right'); }); else paintVisions();
  }
  function paintBench() {
    const box = $('.bench'); if (!box) return;
    box.hidden = !T || T.help !== 'bench' || phase !== 'answer';
    if (box.hidden) return;
    const b = H.bench(T.p, T.stage, T.left, $('.answer input').value);
    box.innerHTML = `${A.icon('bench')}<span>${b.note}</span>`; box.classList.toggle('fits', b.good);
  }

  /* ---------- Rage: one hard problem becomes a run of easy questions ---------- */
  async function rage() {
    const t = run, box = $('.quick'), list = Break.pieces(T.p, T.stage, mode === 'fight' ? T.left : []);
    const total = list.reduce((n, x) => n + x.asks.length, 0);
    let done = 0, power = 0;
    phase = 'rage'; clock.stop(); tip.pin = false; R.addFury(hero, -classOf().help.cost); hero.tally.rages++;
    if (!T.slips) { T.slips = 1; R.noteMiss(hero, T.p.type); } // this kind comes back, to try without Rage
    T.swift = false;
    paintPots(); paintHud(); paintPlate();
    $('.me').classList.add('raging'); act('me', 'roar', 500); float('me', 'RAGE!', 'hurt'); sounds.roar(); quake();
    $('.solve').hidden = true; box.hidden = false;
    const zero = mode === 'fight' ? ' = 0' : '';
    let big = T.p.numbers ? T.p.ask : (T.stage ? T.p.stages[T.stage - 1].answer : M.polyHTML(T.p.poly)) + zero;
    box.innerHTML = `<div class="big ${T.p.numbers ? 'words' : ''}"></div><div class="rocks" aria-hidden="true">${'<i></i>'.repeat(total)}</div><div class="problem"><p class="easy"></p>${whatButton}</div><div class="track"><div class="fill"></div></div><div class="picks words"></div><div class="after" aria-live="polite"></div>`;
    refit();
    const show = (sel, html) => { $(sel, box).innerHTML = html; };
    show('.big', big);
    for (const piece of list) {
      for (const q of piece.asks) {
        const clean = await easyAsk(box, q);
        if (t !== run) return;
        if (clean) power = Math.min(D.rage.max, power + D.rage.step);
        $$('.rocks i', box)[done++].classList.add('broken'); sounds.crack(); paintRage(power);
        if (q.note) { show('.after', `<p>${q.note}</p>`); await reading($('.after', box), 'Go on'); } else await sleep(450);
        if (t !== run) return;
        show('.after', '');
      }
      if (piece.kind !== 'root') { big = piece.done + (piece.kind === 'stage' ? zero : ''); show('.big', big); act2($('.big', box), 'pop', 400); }
      if (mode === 'road') { await sleep(500); if (t !== run) return; continue; }
      const st = piece.stage, k = piece.root;
      if (st) T.stage++;
      hero.tally.right++;
      show('.easy', st ? `${D.spells[st.spell].name}!` : piece.done); show('.picks', '');
      if (await land([st ? { power: D.spells[st.spell].power } : { power: K.rootPower, root: true, double: k.double, k }], false, power)) return;
      B.moves--;
    }
    $('.me').classList.remove('raging');
    box.hidden = true;
    if (mode === 'road') { hero.tally.right++; T.stage = 9; roadDone(); return; }
    await solvedPage(); if (t !== run) return;
    const go = () => newProblem(M.make(R.nextType(hero, B.foe)));
    if (B.moves <= 0) attackThen(go); else go();
  }
  const paintRage = (power) => { const c = $('.chips'); if (B) { B.raging = power; paintPlate(); } else if (c) c.innerHTML = ''; };
  let easyAnswer = null;
  // Resolves to true when the first pick was right and in time. A wrong pick only costs the extra damage.
  function easyAsk(box, q) {
    return new Promise((done) => {
      let clean = true;
      T.easy = q; T.read = 0;
      $('.easy', box).innerHTML = q.text;
      $('.track', box).classList.remove('late');
      $('.picks', box).innerHTML = q.choices.map((c, i) => `<button data-easy="${i}"><kbd>${'ABCD'[i]}</kbd><span>${c}</span></button>`).join('');
      refit();
      easyAnswer = (i) => {
        const b = $(`[data-easy="${i}"]`, box); if (!b || b.disabled) return;
        if (q.choices[i] !== q.right) { clean = false; b.disabled = true; b.classList.add('wrong'); sounds.fizzle(); return; }
        easyAnswer = null; T.easy = null; quickClock.stop();
        $$('[data-easy]', box).forEach((x) => { x.disabled = true; }); b.classList.add('right');
        done(clean);
      };
      $('.track', box).hidden = !R.timed(hero);
      if (R.timed(hero)) quickClock.start(D.rage.time * R.pace(hero).dodge, () => { clean = false; $('.track', box).classList.add('late'); });
    });
  }

  /* ---------- the road ---------- */
  function startRoad(step) {
    run++; mode = 'road'; B = null;
    app.innerHTML = hudHTML() + `<main class="play road">${stageHTML(hero.step + 20, A.block(step.type), `<div class="plate scene-text"><h1>${step.name}</h1><p>${step.scene}</p></div>`)}${panelHTML()}</main>`;
    paintKeys(); fit();
    newProblem(M.make(step.type, Math.random, step.easy));
  }
  async function roadStep(res) {
    const t = run;
    phase = 'wait'; clock.stop();
    const swift = swiftNow(); T.swift = T.swift && swift;
    hero.tally.right++; if (swift) hero.tally.swift++;
    R.gain(hero, 'right', { swift, streak: chain++ }); paintHud();
    float('foe', swift ? 'Swift!' : 'Yes!', swift ? 'swift' : ''); (swift ? sounds.swift : sounds.hit)(); act('me', 'lunge');
    if (T.p.stages) {
      T.stage = res.status === 'full' ? T.p.stages.length : T.stage + 1;
      if (T.stage < T.p.stages.length) { act('foe', 'shake'); await sleep(650); if (t === run) beginTask(); return; }
    }
    if (!T.slips) R.noteClean(hero, T.p.type);
    roadDone();
  }
  async function roadDone() {
    const t = run;
    phase = 'wait'; paintPots();
    $('.foe').classList.add('cleared');
    await sleep(700); if (t !== run) return;
    const more = T.swift ? 1.5 : 1, xp = Math.round(K.roadXP * more), gold = R.goldFor(hero, K.roadGold * more);
    const lines = [`+${xp} XP`, `+${gold} gold`];
    hero.gold += gold; hero.step++;
    if (T.swift && Math.random() < K.findChance) {
      const names = R.potionsFor(hero), id = names[Math.floor(Math.random() * names.length)];
      hero.potions[id]++; lines.push(`Found on the way: ${D.potions[id].name}`);
    }
    const ups = R.gainXP(hero, xp);
    save(); sounds.win(); paintHud();
    await ask(`<h2>The road is open</h2><p class="mathline">${T.p.numbers ? T.p.answer : `${M.polyHTML(T.p.poly)} = ${T.p.answer}`}</p>
      ${T.swift ? '<p class="swiftnote">Swift: half as much XP and gold on top.</p>' : ''}<ul class="gains">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      <div class="row"><button class="main" data-pick="ok" autofocus>Step forward</button></div>`);
    if (t !== run) return;
    await levelUps(ups);
    showMap();
  }

  /* ---------- fights ---------- */
  // kind: '' on the road, 'hunt' for a wisp, 'endless' for the next creature of a run
  async function startFight(id, kind = '') {
    const t = ++run, foe = kind === 'endless' ? R.endlessFoe(E.section, E.beaten, hero) : kind ? R.enemyFor(id, hero) : R.guardian(id, hero);
    const section = E ? E.section : R.sectionOf(hero.step), used = kind && R.extraLeft(hero, section).none;
    mode = 'fight'; phase = 'wait'; T = null;
    B = { foe, kind, section, used, tips: 0, streak: 0, moves: foe.moves, counter: false, fire: false, stone: false, armed: null, guard: null, shield: 0, pals: [], stolen: false, raging: 0, forgive: R.stats(hero).forgive };
    app.innerHTML = hudHTML() + `<main class="play fight">${stageHTML((E ? E.section * 3 : hero.step) + 40, A.enemy[foe.id](), `<div class="plate foe-plate"><h1>${foe.name}${E ? `<small>number ${E.beaten + 1}</small>` : ''}</h1><div class="bar foehp"><i></i><span></span></div><p class="intent"></p></div><div class="chips"></div>`)}${panelHTML()}</main>`;
    if (foe.id === 'hydra') { $('.foe').classList.add('huge'); growHeads(2); }
    fit(); paintKeys(); paintPlate(); paintHud(); paintPots(); $('.solve').hidden = true;
    if (E && E.beaten) { await sleep(500); if (t === run) newProblem(M.make(R.nextType(hero, foe))); return; } // the last dialog told who comes next
    await ask(`<h2>${foe.name}</h2><p>${foe.intro}</p><ul class="gains"><li>${foe.trait}</li><li>Attacks after every ${foe.moves} of your moves</li><li>Your attack is ${R.stats(hero).attack}, its health is ${foe.max}</li>${foe.worn ? `<li>Still tired from last time: ${foe.worn}% less health</li>` : ''}</ul>
      ${hero.seen.fight ? '' : `<p>The equation is its armor. Break it into a product, then strike with each number that makes it zero. A streak of right answers hits harder, ${R.timed(hero) ? 'and so does answering in the gold part of the clock' : 'and there is no hurry'}.</p><p>Your ${classOf().power.name} pays for ${D.attacks[R.attacksKnown(hero)[0]].name} and, when a problem is too hard, for ${classOf().help.name}.</p>`}
      ${used ? `<p class="swiftnote">There is no more XP or gold to earn in ${D.sections[section].name}. This one is for practice.</p>` : ''}
      <div class="row"><button class="main" data-pick="ok" autofocus>Fight</button></div>`);
    hero.seen.fight = true;
    if (t === run) newProblem(M.make(R.nextType(hero, foe)));
  }
  function paintPlate() {
    if (!B || !$('.foe-plate')) return;
    const f = B.foe, blows = f.id === 'hydra' ? (T ? T.left.length : 2) : f.blows, s = R.stats(hero);
    $('.foehp i').style.width = `${(Math.max(0, f.hp) / f.max) * 100}%`;
    $('.foehp span').textContent = `${Math.max(0, f.hp)} / ${f.max}`;
    $('.intent').textContent = phase === 'dodge' ? 'Attacking now' : (B.moves <= 0 ? 'Attacks next' : `Attacks after ${B.moves} ${B.moves === 1 ? 'move' : 'moves'}`) + (blows ? `: ${blows} ${blows === 1 ? 'blow' : 'blows'} of ${R.blowDamage(hero, f, softened())}` : '');
    $('.intent').classList.toggle('soon', B.moves <= 1 || phase === 'dodge');
    const chips = [];
    if (B.used) chips.push('No XP or gold left here');
    if (B.streak) chips.push(`Streak ${B.streak}: +${Math.round(s.streak * Math.min(K.streakMax, B.streak) * 100)}%`);
    if (B.counter) chips.push('Counter ready: +30%');
    if (B.raging) chips.push(`Rage: +${Math.round(B.raging * 100)}%`);
    if (B.armed) { const a = D.attacks[B.armed.id], more = a.hits - B.armed.n; chips.push(`${a.name}: +${Math.round((a.free && !R.timed(hero) ? 0.8 : armedBonus()) * 100)}%${more > 1 ? `, ${more} hits` : ''}`); }
    if (B.guard) { const a = D.attacks[B.guard]; chips.push(`${a.name}: ${[a.soften && 'half damage', a.miss && (a.miss >= blows ? 'every blow misses' : `the first ${a.miss} miss`)].filter(Boolean).join(', ')}`); }
    if (B.shield) chips.push(`Tin Dome: ${B.shield} ${B.shield === 1 ? 'blow' : 'blows'}`);
    const beside = {}; B.pals.forEach((p) => { const b = beside[p.word] = beside[p.word] || { n: 0, moves: 0 }; b.n++; b.moves = Math.max(b.moves, p.moves); });
    for (const [word, b] of Object.entries(beside)) chips.push(b.moves === Infinity ? `${word}${b.n > 1 ? ` ×${b.n}` : ''}` : `${word}: ${b.moves} more`);
    if (B.fire) chips.push('Fire Root: +100%');
    if (B.stone) chips.push('Stone Skin');
    $('.chips').innerHTML = chips.map((c) => `<span>${c}</span>`).join('');
  }
  const softened = () => !!(B.guard && D.attacks[B.guard].soften);
  // What the attack that is waiting would add to a hit right now
  const armedBonus = () => (B.armed ? R.hitBonus(D.attacks[B.armed.id], { n: B.armed.n, streak: B.streak, clean: !T.slips, low: B.foe.hp < B.foe.max / 2 }) : 0);
  function growHeads(n) {
    const show = n >= 3 ? [0, 1, 2] : n === 2 ? [0, 1] : [1];
    $$('.hydra .head').forEach((h) => h.classList.toggle('cut', !show.includes(+h.dataset.head)));
  }
  function cutHead() {
    const alive = $$('.hydra .head:not(.cut)').sort((a, b) => a.dataset.head - b.dataset.head)[0];
    if (alive) alive.classList.add('cut');
  }

  async function hit(res) {
    const t = run, st = stageNow(), foe = B.foe, swift = swiftNow() || (T.timed && !!B.armed && !!D.attacks[B.armed.id].swift);
    phase = 'wait'; clock.stop(); paintPots(); $('.answer input').disabled = true; $('.note').innerHTML = '';
    let blows;
    if (st) {
      const cleared = res.status === 'full' ? T.p.stages.slice(T.stage) : [st];
      blows = cleared.map((s) => ({ power: D.spells[s.spell].power, weak: T.weak }));
      T.stage += cleared.length;
    } else blows = res.hit.map((k) => ({ power: K.rootPower, root: true, double: k.double, k }));
    hero.tally.right++;
    if (swift) { hero.tally.swift++; B.tips += 2; }
    R.gain(hero, 'right', { swift, streak: chain++ });
    if (await land(blows, swift)) return;
    if (await palsAct()) return;
    B.moves--;
    const solved = !stageNow() && !T.left.length;
    if (solved && !T.slips) R.noteClean(hero, T.p.type);
    if (solved) { await solvedPage(); if (t !== run) return; }
    const go = () => (solved ? newProblem(M.make(R.nextType(hero, foe))) : beginTask());
    if (B.moves <= 0) attackThen(go); else go();
  }
  // The whole way from the equation to the answer, and why it works
  async function solvedPage() {
    const roots = T.p.roots, heads = B.foe.id === 'hydra', strikes = B.moves <= 0 && !heads;
    phase = 'wait'; B.raging = 0; paintPots(); paintPlate();
    $('.quick').hidden = true; $('.solve').hidden = false; $('.found').innerHTML = '';
    $('.task').textContent = heads ? 'Every head is off. They are growing back.' : strikes ? 'Solved. But now it attacks.' : 'Solved. It raises a new guard.';
    $('.problem .eq').hidden = false;
    $('.problem .eq').innerHTML = [M.polyHTML(T.p.poly), ...T.p.stages.map((s) => s.answer)].map((line) => `<div class="way">${line} = 0</div>`).join('') + `<div class="way so">${roots.map((k) => `<i>x</i> = ${M.num(k.value)}`).join(' or ')}</div>`;
    $('.note').innerHTML = `<p>${roots.length > 1 ? 'Each of these numbers makes one of the parts zero' : roots[0].double ? 'Both brackets are the same, so there is only one number. It makes them zero' : 'This number makes the bracket zero'}, and anything times zero is zero.</p>`;
    await reading($('.note'), strikes ? 'I\'m ready' : 'Next problem');
  }

  // The hits themselves. extra: what Rage adds. Returns true when the fight is over or was left.
  async function land(blows, swift, extra = 0) {
    const t = run, foe = B.foe;
    for (const b of blows) {
      const id = B.armed && B.armed.id, arm = id && D.attacks[id], far = afar[hero.cls];
      const dmg = R.damage(hero, Object.assign({ swift: swift || !!(arm && arm.swift), streak: B.streak, fire: B.fire, counter: B.counter, fury: armedBonus() + extra }, b));
      const said = [arm && arm.name, swift && 'Swift', B.fire && 'Fire Root', B.counter && 'Counter', b.double && 'Double root'].filter(Boolean).join(', ');
      B.fire = false; B.counter = false; B.streak++;
      if (arm && ++B.armed.n >= arm.hits) B.armed = null;
      hero.tally.bestStreak = Math.max(hero.tally.bestStreak, B.streak);
      act('me', far ? 'cast' : id === 'whirl' ? 'whirl' : id ? 'smash' : 'lunge', id ? 560 : 420); (id ? sounds.smash : swift ? sounds.swift : sounds.hit)();
      if (far) shoot(flies.includes(id) ? id : far);
      await sleep(id || far ? 300 : 180); if (t !== run) return true;
      act('foe', 'shake'); if (id) { burst(id); if (arm.cost >= 6) quake(); }
      float('foe', `${dmg}${said ? `<small>${said}</small>` : ''}`, swift || id ? 'swift' : '');
      foe.hp = Math.max(0, foe.hp - dmg);
      if (arm && arm.heal) { const got = Math.min(R.stats(hero).hp - hero.hp, Math.round(dmg * arm.heal)); if (got > 0) { hero.hp += got; float('me', `+${got}`, 'heal'); } }
      if (arm && arm.later) { B.moves += arm.later; float('me', 'Pushed back', 'heal'); }
      if (arm && arm.burn) { B.pals.push(Object.assign({ id, word: 'Fire', burn: true, fresh: true }, arm.burn)); paintPals(); }
      if (arm && arm.steal && !B.stolen) { // one potion per fight, and none where there is nothing left to earn
        B.stolen = true;
        if (B.used) float('me', 'Empty pockets', 'heal');
        else { const names = R.potionsFor(hero), got = names[Math.floor(Math.random() * names.length)]; hero.potions[got]++; float('me', `+1 ${D.potions[got].name}`, 'heal'); sounds.gold(); }
      }
      if (b.k) { T.left = T.left.filter((k) => k !== b.k); T.found.push(b.k); if (foe.id === 'hydra') cutHead(); }
      paintPlate(); paintHud(); paintMoves();
      await sleep(620); if (t !== run) return true;
      if (foe.hp <= 0) { win(); return true; }
    }
    return false;
  }
  // A Magician and a Ranger strike from where they stand
  const afar = { magician: 'spark', ranger: 'arrow' }, flies = ['fireball', 'star', 'chain', 'dragon'];
  function shoot(id, low = false) {
    const el = document.createElement('span'); el.className = 'shot' + (low ? ' low' : ''); el.innerHTML = A.icon(id);
    $('.floats').append(el); setTimeout(() => el.remove(), 320);
  }
  function burst(id) { // the picture of the attack, over the enemy
    const el = document.createElement('span'); el.className = 'burst'; el.innerHTML = A.icon(id);
    $('.foe').append(el); setTimeout(() => el.remove(), 700);
  }
  function act2(el, cls, ms) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
  const quake = () => act2($('.stage'), 'quake', 500);

  // Runs the attack, then carries on, unless someone fell
  async function attackThen(next) {
    const t = run;
    phase = 'dodge'; B.raging = 0; clock.stop(); paintPots(); paintPlate();
    const over = await enemyAttack(t);
    if (B) B.guard = null;
    if (!over && t === run) { phase = stageNow() && !T.spell && mode === 'fight' ? 'choose' : 'answer'; next(); }
  }
  async function enemyAttack(t) {
    const foe = B.foe, s = R.stats(hero), blows = foe.id === 'hydra' ? T.left.length : foe.blows;
    const miss = B.guard ? Math.min(blows, D.attacks[B.guard].miss || 0) : 0; // the first ones that don't even come near you
    B.moves = foe.moves;
    if (!blows) { float('foe', 'No head left to strike'); await sleep(1100); return t !== run; }
    R.gain(hero, 'attacked'); paintHud();
    if (B.stone) { B.stone = false; act('foe', 'lunge'); float('me', 'Stone Skin holds', 'heal'); sounds.dodge(); paintPlate(); await sleep(1100); return t !== run; }
    const seconds = R.timed(hero) ? R.dodgeTime(hero, foe) : 0; // 0: no timer
    if (!hero.seen.dodge && miss < blows) {
      await sleep(350); if (t !== run) return true;
      await ask(`<h2>Dodge!</h2><p>When an enemy attacks, every blow is a quick solve: an easy sum with four answers. ${seconds ? `You have about ${seconds.toFixed(1)} seconds for each` : 'Take all the time you need'}.</p>
        <p>Tap the answer, or press its number key. Dodge every blow and your next hit is a counter: 30% stronger.</p><div class="row"><button class="main" data-pick="ok" autofocus>I'm ready</button></div>`);
      hero.seen.dodge = true;
    }
    $('.solve').hidden = true;
    const box = $('.quick'); box.hidden = false;
    box.innerHTML = `<p class="warn">${foe.name} attacks!</p><p class="sum">Get ready: ${blows} ${blows === 1 ? 'blow' : 'blows'}</p>`;
    sounds.alarm();
    await sleep(1300); if (t !== run) return true;
    let clean = true;
    for (let i = 0; i < blows; i++) {
      if (i < miss) {
        box.innerHTML = `<p class="warn">Blow ${i + 1} of ${blows}</p><p class="sum">It misses</p>`;
        act('foe', 'lunge'); float('me', D.attacks[B.guard].name, 'heal'); sounds.dodge();
        await sleep(650); if (t !== run) return true;
        continue;
      }
      const q = M.quick(foe.level), good = await quickSolve(box, q, seconds, i, blows);
      if (t !== run) return true;
      hero.tally.blows++;
      act('foe', 'lunge');
      if (good) { hero.tally.dodged++; act('me', 'dodge'); float('me', 'Dodged', 'heal'); sounds.dodge(); }
      else {
        clean = false;
        if (B.shield > 0) { B.shield--; float('me', 'Tin Dome holds', 'heal'); sounds.crack(); }
        else if (B.forgive > 0) { B.forgive--; float('me', hero.gear.boots === 'fox' && B.forgive === 0 ? 'Fox Boots save you' : 'You slip away', 'heal'); sounds.dodge(); }
        else { R.gain(hero, 'hurt'); hurt(R.blowDamage(hero, foe, softened())); }
        if (foe.regrow && foe.hp < foe.max) { foe.hp = Math.min(foe.max, foe.hp + foe.regrow); float('foe', `+${foe.regrow}`, 'heal'); }
        paintPlate();
      }
      if (good) await sleep(420);
      else {
        const is = `<span class="is">${q.answer}</span>`;
        $('.sum', box).innerHTML = q.text.includes('?') ? q.text.replace('?', is) : `${q.text} = ${is}`;
        await reading($('.after', box), i + 1 < blows && hero.hp > 0 ? 'Next blow' : 'Go on');
      }
      if (t !== run) return true;
      if (hero.hp <= 0) { fall(); return true; }
    }
    if (clean) {
      B.counter = true; R.gain(hero, 'dodge'); paintHud(); float('me', 'Perfect dodge', 'swift');
      if (s.reflect) { foe.hp = Math.max(0, foe.hp - s.reflect); act('foe', 'shake'); float('foe', `${s.reflect}<small>Briar Mail</small>`); }
      paintPlate(); await sleep(700); if (t !== run) return true;
      if (foe.hp <= 0) { win(); return true; }
    }
    box.hidden = true;
    return false;
  }
  let quickAnswer = null;
  function quickSolve(box, q, seconds, i, n) {
    return new Promise((done) => {
      box.innerHTML = `<p class="warn">Blow ${i + 1} of ${n}</p><p class="sum">${q.text}${q.text.includes('?') ? '' : ' = ?'}</p>
        <div class="track" ${seconds ? '' : 'hidden'}><div class="fill"></div></div><div class="picks">${q.choices.map((c) => `<button data-quick="${c}">${c}</button>`).join('')}</div><div class="after"></div>`;
      const finish = (v) => {
        if (!quickAnswer) return;
        quickAnswer = null; quickClock.stop();
        $$('[data-quick]').forEach((b) => { b.disabled = true; if (+b.dataset.quick === q.answer) b.classList.add('right'); else if (+b.dataset.quick === v) b.classList.add('wrong'); });
        done(v === q.answer);
      };
      quickAnswer = (v) => { if (q.choices.includes(v)) finish(v); };
      refit();
      if (seconds) quickClock.start(seconds, () => finish(null));
    });
  }

  async function win() {
    const t = run, { foe, kind, section, tips } = B;
    phase = 'wait'; clock.stop(); $('.solve').hidden = true; $('.quick').hidden = true;
    $('.foe').classList.add('gone'); sounds.win();
    await sleep(1100); if (t !== run) return;
    const pay = kind ? R.payExtra(hero, section, D.endless[kind === 'hunt' ? 'wisp' : foe.big ? 'big' : 'small']) : { xp: foe.xp, gold: R.goldFor(hero, foe.gold) + tips };
    const found = kind ? [] : R.loot(hero, foe);
    hero.gold += pay.gold;
    const ups = R.gainXP(hero, pay.xp);
    if (!kind) { delete (hero.worn || {})[foe.id]; hero.step++; hero.atCamp = hero.step < 12; }
    if (hero.step >= 12 && !kind) hero.won = true;
    save(); paintHud();
    const place = D.sections[section].name, gains = [pay.xp && `+${pay.xp} XP`, pay.gold && `+${pay.gold} gold`].filter(Boolean);
    const head = `<h2>${foe.name} ${foe.boss ? 'sinks into the black water' : kind === 'hunt' ? 'goes out' : 'is beaten'}</h2>${gains.length ? `<ul class="gains">${gains.map((g) => `<li>${g}</li>`).join('')}</ul>` : `<p class="small">No XP or gold: there is none left in ${place}.</p>`}
      ${pay.last ? `<div class="lesson used"><b>That was the last XP and gold in ${place}</b><p>You have earned everything its road gives, and 25% on top. You can keep fighting here for practice and for your record, but it won't earn you any more XP or gold.</p></div>` : ''}`;
    if (pay.last) sounds.alarm();
    if (kind === 'endless') { await nextInRun(head, pay, ups); return; }
    if (kind) await ask(`${head}<div class="row"><button class="main" data-pick="ok" autofocus>Back to camp</button></div>`);
    else {
      const pick = await ask(`${head}<p>Take one thing it was guarding:</p><div class="cards">${found.map((f, i) => {
        const it = f.item ? R.itemFor(hero, f.item) : D.potions[f.potion];
        return `<button class="card loot" data-pick="${i}">${A.gearIcon(hero, f.item || f.potion)}<h3>${f.count > 1 ? `${f.count} × ` : ''}${it.name}</h3><p>${it.line}</p><span class="small">${f.item ? slots[it.slot] : 'Potion'}</span></button>`;
      }).join('')}</div>`, { cls: 'wide' });
      const f = found[+pick];
      if (f.item) await gain(f.item); else hero.potions[f.potion] += f.count;
    }
    await levelUps(ups);
    R.rest(hero); // a camp is always next
    save();
    if (kind) showCamp(); else if (foe.boss) { showMap(); ending(); } else showMap();
  }

  /* ---------- endless mode: one creature after another in a place you have reached ---------- */
  const mathText = (t) => t.replace(/x/g, '<i>x</i>').replace(/²/g, '<sup>2</sup>');
  async function showEndless() {
    const now = R.sectionOf(hero.step);
    const pick = await ask(`<h2>Endless mode</h2><p>Pick a place and fight its creatures, one after another, for as long as you can stand. They get a little tougher each time, and you get some health back after each one. If you fall, you only lose the run.</p>
      <div class="cards four places">${D.sections.map((s, i) => {
        const left = R.extraLeft(hero, i), best = hero.extra[i].best;
        return `<button class="card" data-pick="${i}" ${i > now ? 'disabled' : ''}><span class="pair">${A.enemy[s.small]()}${i > now || s.big === 'hydra' ? '' : A.enemy[s.big]()}</span><h3>${s.name}</h3>${i > now ? '<p>Your road has not come this far yet.</p>' : `<p>${D.enemies[s.small].name} and ${D.enemies[s.big].name.replace('The ', 'the ')}</p><p>Problems like <span class="eqs">${mathText(s.like)}</span></p><p class="${left.none ? 'gone' : ''}">${left.none ? 'No more XP or gold here' : `Still to earn: ${left.xp} XP, ${left.gold} gold`}</p><p>${best ? `Your best run: ${best}` : 'No run yet'}</p>`}</button>`;
      }).join('')}</div><div class="row"><button data-pick="no">Not now</button></div>`, { cls: 'wide', cancel: true });
    if (!pick || pick === 'no') return;
    for (const [id, s] of Object.entries(D.spells)) if (s.section <= +pick && !hero.seen['spell_' + id]) { await ask(lessonHTML(id, true)); hero.seen['spell_' + id] = true; }
    R.rest(hero); save();
    E = { section: +pick, beaten: 0, xp: 0, gold: 0, best: hero.extra[+pick].best };
    startFight(null, 'endless');
  }
  async function nextInRun(head, pay, ups) {
    const book = hero.extra[E.section], max = R.stats(hero).hp;
    E.beaten++; E.xp += pay.xp; E.gold += pay.gold; book.best = Math.max(book.best, E.beaten);
    const got = Math.min(max - hero.hp, Math.round(max * D.endless.heal)); hero.hp += got;
    save(); paintHud();
    const pick = await ask(`${head}<p>${E.beaten} beaten in this run${E.beaten > E.best ? `, ${E.best ? 'your best so far' : 'and counting'}` : `. Your best is ${E.best}`}.${got ? ` You catch your breath: +${got} health.` : ''}</p>
      <div class="row"><button class="main" data-pick="go" autofocus>Next: ${R.endlessFoe(E.section, E.beaten, hero).name}</button><button data-pick="stop">Stop here</button></div>`);
    await levelUps(ups);
    if (pick === 'go') { startFight(null, 'endless'); return; }
    R.rest(hero); save(); showMap();
  }

  async function levelUps(n) {
    for (; n > 0; n--) {
      const level = hero.level - n + 1, fresh = Object.entries(D.attacks).filter(([, a]) => a.cls === hero.cls && a.level === level);
      const pick = await ask(`<h2>Level ${level}</h2>${fresh.map(([id, a]) => `<div class="lesson new">${A.icon(id)}<div><b>New attack: ${a.name}</b><p>${moveLine(a)}. Costs ${a.cost} ${classOf().power.name}.</p></div></div>`).join('')}<p>+${K.levelHP} health and +${K.levelAttack} attack. What else do you train?</p><div class="cards ${R.timed(hero) ? 'four' : 'two-up'}">${R.trainingFor(hero).map((id) => [id, D.training[id]]).map(([id, x]) => `<button class="card" data-pick="${id}"><h3>${x.name}</h3><p>${x.line}</p>${hero.trained[id] ? `<span class="small">Trained ${hero.trained[id]}×</span>` : ''}</button>`).join('')}</div>`, { cls: 'wide' });
      R.train(hero, pick); save(); paintHud();
    }
  }

  async function fall() {
    const t = run, guard = B && !B.kind ? B.foe : null;
    phase = 'wait'; clock.stop(); quickClock.stop(); hero.tally.falls++;
    if (guard) { hero.worn = hero.worn || {}; hero.worn[guard.id] = (hero.worn[guard.id] || 0) + 1; }
    R.rest(hero); hero.hp = R.stats(hero).hp; hero.atCamp = true; save();
    if (E) await ask(`<h2>Your run ends here</h2><p>You beat ${E.beaten} ${E.beaten === 1 ? 'creature' : 'creatures'} in ${D.sections[E.section].name}${E.beaten > E.best ? ', and that is your best run there' : E.best ? `. Your best there is ${E.best}` : ''}.</p>${E.xp || E.gold ? `<ul class="gains"><li>+${E.xp} XP and +${E.gold} gold in all, and you keep it</li></ul>` : ''}<p>You wake up by the fire at ${D.sections[R.sectionOf(hero.step)].camp}. Your journey stands where it was.</p><div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`);
    else await ask(`<h2>You wake up by the fire</h2><p>Someone carried you back to ${D.sections[R.sectionOf(hero.step)].camp}. You keep your gold, your gear, your XP and every step of road you restored.</p>${guard ? `<p>${guard.name} is worn out as well. Next time it starts with ${R.guardian(guard.id, hero).worn}% less health.</p>` : ''}
      <p>The camp has a shop, and wisps to hunt if you want to grow stronger first.</p><div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`);
    if (t === run) showCamp();
  }

  function ending() {
    const y = hero.tally, all = y.right + y.wrong, part = (a, b) => (b ? Math.round((a / b) * 100) : 0) + '%';
    const rows = [['Answers right', `${y.right} of ${all}, ${part(y.right, all)}`], y.swift && ['Swift answers', `${y.swift}, ${part(y.swift, y.right)}`], ['Blows dodged', `${y.dodged} of ${y.blows}, ${part(y.dodged, y.blows)}`],
      ['Longest streak', y.bestStreak], [classOf().help.name, `used ${y.rages}×`], ['Falls', y.falls], y.seconds >= 30 && ['Time on the clock', `${Math.round(y.seconds / 60)} min`], ['Level', hero.level]].filter(Boolean);
    return ask(`<h2>Factor Forest is whole again</h2><p>The Hydra is gone and the road runs clear to the far side. ${nameOf(hero)} did what the scholars and the soldiers could not. But the Unknown still sits in its tower with the rest of the numbers, and something large shifts in the Root Caverns ahead.</p>
      <dl class="stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p>The Root Caverns are not built yet. Until then there is endless mode: every place in the forest is open to you.</p><div class="row"><button class="main" data-pick="ok">Close</button></div>`, { cancel: true });
  }

  /* ---------- menu ---------- */
  async function showMenu() {
    const busy = mode === 'fight' || mode === 'road';
    for (;;) {
      const pick = await ask(`<h2>${busy ? 'Paused' : 'Menu'}</h2><div class="stack"><button class="main" data-pick="close" autofocus>${busy ? 'Go on' : 'Close'}</button>
        ${busy ? '<button data-pick="book">Attacks</button>' : '<button data-pick="story">Read the story again</button>'}${canFull ? `<button data-pick="full">${fullWord()}</button>` : ''}<button data-pick="sound">Sound: ${prefs.sound ? 'on' : 'off'}</button><button data-pick="pace">Pace: ${R.pace(hero).name}</button>
        ${busy ? `<button data-pick="leave">${E ? 'End this run' : B && B.kind ? 'Leave the hunt' : 'Leave, and start this step over later'}</button>` : ''}<button data-pick="title">Save and go to the title</button></div>${busy ? '<p class="small">A new pace counts from the next problem.</p>' : ''}${net.on ? `<p class="small" data-online>${onlineText()}</p>` : ''}`, { cls: 'veil', cancel: true });
      if (pick === 'book') await showBook();
      else if (pick === 'sound') { prefs.sound = !prefs.sound; store.set(PREFS, prefs); sounds.gold(); }
      else if (pick === 'full') { await goFull(); }
      else if (pick === 'pace') { const all = Object.keys(D.paces); hero.pace = all[(all.indexOf(hero.pace) + 1) % all.length]; save(); if (mode === 'camp') paintCamp(); }
      else {
        if (busy && hero.hp <= 0 && (pick === 'leave' || pick === 'title')) { fall(); return; }
        if (pick === 'leave') { if (E) R.rest(hero); else hero.atCamp = hero.step % 3 === 0; save(); showMap(); }
        if (pick === 'story') { showStory(mode === 'camp' ? showCamp : showMap); return; }
        if (pick === 'title') { hero.atCamp = hero.atCamp || hero.step % 3 === 0; save(); showTitle(); }
        break;
      }
    }
    if (phase === 'answer' && $('.answer input')) $('.answer input').focus({ preventScroll: true });
  }

  /* ---------- clicks and keys ---------- */
  const doors = {
    title: showTitle, map: showMap, camp: showCamp, go: goOn, bag: showBag, book: showBook, menu: showMenu, ending, showme: showMe, help: callHelp,
    hunt: () => startFight('wisp', 'hunt'), endless: showEndless,
    new: () => newJourney(), journeys: () => showJourneys(),
    continue(b) { const last = lastPlayed(); if (last) openJourney(last.n, b); else showTitle(); },
    join: joinOnline, online: showOnline,
    what: pinPlain,
    full: () => goFull(),
  };
  app.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const over = !!e.target.closest('.problem');
    if (over !== tip.over) { tip.over = over; tip.hover = over; }
  });
  document.documentElement.addEventListener('mouseleave', () => { tip.over = false; tip.hover = false; });
  app.addEventListener('click', (e) => {
    if (unread() && !e.target.closest('button:not(.onward)')) { unread().on(); return; }
    if (e.target.closest('.problem')) { // the button in it, or anywhere on the problem
      pinPlain();
      if (e.detail && phase === 'answer' && !T.visions) $('.answer input').focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.do) doors[d.do](b);
    else if (d.open) openJourney(+d.open, b);
    else if (d.erase) eraseJourney(+d.erase);
    else if (d.fresh) newJourney(+d.fresh);
    else if (d.cast) cast(d.cast);
    else if (d.key) press(d.key);
    else if (d.drink) drink(d.drink);
    else if (d.attack) useAttack(d.attack);
    else if (d.vision) pickVision(+d.vision);
    else if (d.easy && easyAnswer) easyAnswer(+d.easy);
    else if (d.quick && quickAnswer) quickAnswer(+d.quick);
    else if (d.buy) buy(d.buy, false);
    else if (d.potion) buy(d.potion, true);
    else if (d.wear) { R.equip(hero, d.wear); sounds.gold(); save(); paintCamp(); }
  });
  app.addEventListener('mousedown', (e) => { if (e.target.closest('[data-key]')) e.preventDefault(); });
  app.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.matches('.answer')) submit(); });
  app.addEventListener('input', (e) => { if (e.target.matches('.answer input')) tidy(e.target); });
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return;
    if (unread() && e.key !== 'Escape') {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button:not(.onward)')) { e.preventDefault(); if (!e.repeat) unread().on(); }
      return;
    }
    if (e.key === '?' && T && ['choose', 'answer', 'rage'].includes(phase) && $('.plain')) { e.preventDefault(); pinPlain(); return; }
    if (e.key === 'Escape' && tip.pin && tip.shown) { e.preventDefault(); pinPlain(); return; }
    if (e.key === 'Escape' && (mode === 'fight' || mode === 'road')) { e.preventDefault(); showMenu(); return; }
    if (easyAnswer && /^[a-d]$/i.test(e.key) && !e.repeat) { e.preventDefault(); easyAnswer('abcd'.indexOf(e.key.toLowerCase())); return; }
    if (T && T.visions && phase === 'answer' && /^[a-d]$/i.test(e.key) && !e.repeat) { e.preventDefault(); pickVision('abcd'.indexOf(e.key.toLowerCase())); return; }
    if (!/^\d$/.test(e.key) || e.repeat) return;
    if (quickAnswer) { e.preventDefault(); quickAnswer(+e.key); }
    else if (phase === 'choose') { const id = R.spellsKnown(hero)[+e.key - 1]; if (id) { e.preventDefault(); cast(id); } }
  });

  const tiles = A.tiles();
  document.documentElement.style.setProperty('--wood', `url(${tiles.wood})`);
  document.documentElement.style.setProperty('--grass', `url(${tiles.grass})`);

  window.TU_Game = { get hero() { return hero; }, get fight() { return B; }, get problem() { return T; }, get phase() { return phase; }, get mode() { return mode; }, clock, quickClock, net, showTitle, showMap, showCamp, helpNow: callHelp, fit, repaint() { paintPals(); paintPlate(); paintPots(); } };
  showTitle();
  if (net.on) net.sync();
})();
