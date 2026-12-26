/* AlgeRPG: the game on the page. Screens, fights, dodging, camp and saving.
   Numbers live in data.js, gear in items.js, rules in rules.js, how a fight goes in fight.js, the questions for dodging in dodge.js,
   math in math.js, pictures in art.js. What helps when a problem is too hard: Rage in rage.js, the other classes in help.js. */
(function () {
  'use strict';
  const M = window.TU_Math, D = window.TU_Data, R = window.TU_Rules, A = window.TU_Art, Break = window.TU_Rage, H = window.TU_Help, P = window.TU_Plain, I = window.TU_Items, F = window.TU_Fight, Q = window.TU_Dodge, K = D.rules;
  const app = document.getElementById('app');
  const $ = (sel, el = app) => el.querySelector(sel);
  const $$ = (sel, el = app) => Array.from(el.querySelectorAll(sel));
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  // Still the first working title: a new name here would lose saved journeys
  const SAVE = 'theunknown.save.2', PREFS = 'theunknown.prefs.1';

  let hero = null;
  let prefs = { sound: true };
  let mode = 'title';   // title, story, map, camp, road, fight
  let run = 0;          // goes up when a screen is left, so late animations know to stop
  let B = null;         // the fight, from fight.js. show: what is on the screen while something plays
  let T = null;         // the problem being solved
  let phase = '';       // turn (choose a skill or a normal attack), choose (a math move), answer, wait, dodge, rage
  let stoodAt = 0;      // where the hero last stood on the map
  let E = null;         // an endless run: {section, beaten, xp, gold, best, next}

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
    R.settle(hero);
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
    if (T && !T.timed) { box.dataset.state = 'off'; $('.swiftly', box).textContent = R.timed(hero) ? 'Stopped Time: no clock on this one' : 'Leisure Run: no timer'; $('.secs', box).textContent = ''; return; }
    const windowPart = canBeSwift() ? R.stats(hero).window : 0, swift = windowPart && c.part() >= 1 - windowPart;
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
  // Follow the Trail holds the clock until the problem is solved
  const frozen = () => !!T && T.timed && T.help === 'track';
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
    if (kinds[id]) { shelf = id; leaf = 0; }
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
  // How the power fills up, and what a skill does. Without a timer there is nothing Swift.
  const getsLine = () => { const p = classOf().power; return `You start every fight with ${R.stats(hero).start} ${p.name} and can hold ${R.stats(hero).most}. A normal attack brings ${K.earnNormal}, a skill ${K.earnSkill}, and you get 1 more ${(!R.timed(hero) && p.free) || p.more}.`; };
  const moveLine = (m) => (hero && !R.timed(hero) && m.free) || m.line;
  const hudHTML = () => dress(hero.cls) || `<header class="hud">
      <div class="who"><b>${nameOf(hero)}</b><span class="lvl"></span></div>
      <div class="bars"><div class="bar hp"><i></i><span></span></div><div class="bar xp"><i></i><span></span></div><div class="bar fury" title="${getsLine()} It pays for your skills and for ${classOf().help.name}."><i></i><span></span></div></div>
      <div class="purse" title="Gold">${A.icon('coin')}<span></span></div>
      <nav><button data-do="bag">Bag</button><button data-do="book">Skills</button><button data-do="menu">Menu</button>${fullButton()}</nav>
    </header>`;
  function paintHud() {
    const hud = $('.hud'); if (!hud) return;
    const s = R.stats(hero), need = R.xpNeeded(hero.level), hp = Math.max(0, B && B.show ? B.show.me : hero.hp);
    $('.lvl', hud).innerHTML = `Level ${hero.level}${hero.name ? `<span class="cls"> ${D.classes[hero.cls].name}</span>` : ''}`;
    $('.hp i', hud).style.width = `${Math.min(1, hp / s.hp) * 100}%`;
    $('.hp span', hud).textContent = `${hp} / ${s.hp} health`;
    $('.xp i', hud).style.width = `${(hero.xp / need) * 100}%`;
    $('.xp span', hud).textContent = `${hero.xp} / ${need} XP`;
    $('.purse span', hud).textContent = hero.gold;
    const busy = mode === 'fight' || mode === 'road';
    $('.bar.xp', hud).hidden = busy; $('.bar.fury', hud).hidden = !busy;
    $('.fury i', hud).style.width = `${(hero.fury / s.most) * 100}%`;
    $('.fury span', hud).textContent = `${hero.fury} / ${s.most} ${classOf().power.name}`;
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
  const whereIs = (h) => { const w = R.isOld(h) ? R.newWay(h.step) : h.way; return w >= R.STEPS ? 'Factor Forest is whole again' : `Step ${w + 1} of ${R.STEPS}, ${D.sections[R.sectionOf(w)].name}`; };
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
    const early = R.isOld(old); // from before the longer road
    hero = R.revive(old);
    if (!hero) { showTitle(); return; }
    if (early) { shelf = 'main'; save(); await grown(); }
    if (!hero.name) { // a journey from before heroes had names
      hero.name = await ask(`<h2>What is your Barbarian called?</h2><form class="person">${nameField()}<div class="row"><button class="main">That's the name</button></div></form>`, { form: readName });
      save();
    }
    stoodAt = placeOf();
    if (hero.free) await levelUps(0);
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
  // The five stats as short bars
  const pointsHTML = (points, most = 6) => `<dl class="points">${Object.entries(D.stats).map(([id, s]) => `<div title="${s.line}"><dt>${s.name}</dt><dd><i style="width:${Math.min(1, points[id] / most) * 100}%"></i></dd><b>${points[id]}</b></div>`).join('')}</dl>`;
  const starter = (cls, look) => ({ cls, look, gear: {}, wear: { main: D.classes[cls].first } }); // for the pictures: what a new hero holds
  const skillsOf = (cls) => Object.entries(D.attacks).filter(([, a]) => a.cls === cls);
  function showClasses(cls = 'barbarian') {
    run++; mode = 'title'; hero = null;
    const looks = { barbarian: 'him', magician: 'her', ranger: 'him', thief: 'her', tinkerer: 'him' };
    app.innerHTML = `<main class="page classes">${fullButton('corner')}<h1>Choose your class</h1>
        <div class="five" role="group" aria-label="Class">${Object.entries(D.classes).map(([id, c]) => `<button type="button" class="card class" data-class="${id}">${A.hero(starter(id, looks[id]))}<h3>${c.name}</h3></button>`).join('')}</div>
        <section class="card pages">${Object.entries(D.classes).map(([id, c]) => `<section class="about" data-about="${id}"><div><p>${c.line}</p>${pointsHTML(c.points)}<p><b>${c.trait.name}:</b> ${c.trait.line}.</p><p class="small">${K.baseHP + c.points.fort * K.perFort} health. Skills cost ${c.power.name}. Every hit brings some, and you get 1 more ${c.power.more}.</p></div>
          <div>${moveRow(helpIcon(c.help), c.help, '')}${skillsOf(id).map(([id2, a]) => moveRow(id2, a, `level ${a.level}`)).join('')}</div></section>`).join('')}</section>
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
          <div class="looks" role="group" aria-labelledby="gender">${[['him', 'Male'], ['her', 'Female']].map(([id, word]) => `<button type="button" class="card class ${id === look ? 'on' : ''}" data-look="${id}" aria-pressed="${id === look}">${A.hero(starter(cls, id))}<h3>${word}</h3></button>`).join('')}</div>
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
      stoodAt = 0; save(); showStory();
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

  /* ---------- the map ----------
     Every place has 10 spots: the camp, 4 steps, the campfire, 4 more steps. */
  const spotOf = (step) => Math.floor(step / 8) * 10 + (step % 8) + (step % 8 < 4 ? 1 : 2);
  const placeOf = () => {
    const w = hero.way;
    if (w >= R.STEPS && !hero.atCamp) return spotOf(R.STEPS - 1);
    if (hero.atCamp || w % 8 === 0) return R.sectionOf(w) * 10;
    return R.atFire(w) ? R.sectionOf(w) * 10 + 5 : spotOf(w - 1);
  };
  const marks = D.steps.map((s) => s.enemy || (s.kind === 'beast' ? 'beast' : 'road'));
  // The names of its effects, with what they do
  const fxLine = (k) => D.effects[k].line.replace('{power}', classOf().power.name);
  const fxHelps = (k) => D.effects[k].helps.replace('{power}', classOf().power.name);
  function nextUp() {
    const step = D.steps[hero.way]; if (!step) return null;
    if (step.kind === 'road') return { name: step.name, text: step.scene, button: 'Go on' };
    if (step.kind === 'fight') return { name: step.name, text: D.enemies[step.enemy].trait, button: 'Fight' };
    const w = R.waiting(hero), foe = R.foe(w.id, hero, w.fx), known = R.stats(hero).does.map;
    save();
    return { name: known ? foe.name : foe.plain, text: `Something is in your way. ${known && foe.fx.length ? foe.fx.map(fxLine).join('. ') + '.' : foe.intro}`, button: 'Fight' };
  }
  function showMap() {
    setTimeout(quietMoment, 500);
    run++; mode = 'map'; clock.stop(); quickClock.stop(); B = null; T = null; E = null;
    const at = placeOf(), section = R.sectionOf(hero.way), up = nextUp(), camp = D.sections[section].camp;
    app.innerHTML = hudHTML() + `<main class="mapscreen"><div class="mapwrap">${A.map(hero.way, stoodAt, A.hero(hero, 0.5), marks)}</div>
      <div class="next"><div><h1>${up ? up.name : 'Factor Forest is whole again'}</h1>
        <p>${up ? `Step ${hero.way + 1} of ${R.STEPS}. ${up.text}` : 'Every step of the road is restored. The road on to the Root Caverns is not built yet.'}</p></div>
        <div class="row">${up ? `<button class="main" data-do="go">${up.button}</button>` : '<button class="main" data-do="ending">See your journey</button>'}
          <button data-do="camp">${hero.atCamp ? `Enter ${camp}` : `Back to ${camp}`}</button><button data-do="endless">Endless mode</button></div></div></main>`;
    paintHud();
    const walker = $('.walker'), [x, y] = A.stand(at);
    fit();
    if (at !== stoodAt) requestAnimationFrame(() => requestAnimationFrame(() => { walker.style.left = `${x}%`; walker.style.top = `${y}%`; }));
    stoodAt = at;
    $('.next .main').focus({ preventScroll: true });
  }
  async function goOn() {
    const step = D.steps[hero.way];
    if (!step) return;
    const fresh = Object.entries(D.spells).find(([id, s]) => s.section === R.sectionOf(hero.way) && !hero.seen['spell_' + id]);
    if (fresh) { await ask(lessonHTML(fresh[0], true)); hero.seen['spell_' + fresh[0]] = true; }
    hero.atCamp = false;
    if (step.kind === 'road') startRoad(step); else startFight();
  }

  /* ---------- math moves and skills ---------- */
  function lessonHTML(id, isNew) {
    const s = D.spells[id];
    return `<h2>${isNew ? 'New math move: ' : ''}${s.name}</h2><p class="mathname">${s.math}</p><p>Use it when: ${s.use}</p>
      <div class="lesson"><div class="eq">${s.lesson[0]}</div><p>${s.lesson[1]}</p><div class="eq">${s.lesson[2]}</div></div>
      ${isNew && id === 'uproot' ? `<div class="thing">${A.icon(helpIcon(classOf().help))}<div><b>${classOf().help.name}</b><p>${classOf().help.how}</p></div></div><div class="thing"><kbd>?</kbd><div><b>Plain words</b><p>Not sure what a problem wants? Rest your mouse on it, or tap it, and it says so in everyday words.${R.timed(hero) ? ' The clock waits while you read.' : ''}</p></div></div>` : ''}
      ${isNew ? '<div class="row"><button class="main" data-pick="ok" autofocus>Got it</button></div>' : ''}`;
  }
  const showBook = () => ask(tabbed([['fury', 'Your skills', `<h2>${classOf().power.name}</h2><p>${getsLine()}</p>${skillsOf(hero.cls).map(([id, a]) => moveRow(id, a, a.level > hero.level ? `level ${a.level}` : `${a.cost} ${classOf().power.name}`)).join('')}${moveRow(helpIcon(classOf().help), classOf().help, `${classOf().help.cost} ${classOf().power.name}`)}`],
      ...R.spellsKnown(hero).map((id) => [id, D.spells[id].name, lessonHTML(id)]),
      ['roots', 'Finding x', `<h2>Finding <i>x</i></h2><p>Once the left side is a product, it is zero when any part of it is zero. From (<i>x</i> − 2)(<i>x</i> + 5) = 0 you get <i>x</i> = 2 or <i>x</i> = −5.</p>`]], 'fury')
      + '<div class="row"><button class="main" data-pick="ok">Close</button></div>', { cls: 'wide book', cancel: true });

  /* ---------- bag and shop ---------- */
  const slots = { main: 'Main hand', off: 'Off-hand', chest: 'Chest', head: 'Head', feet: 'Feet', charm: 'Charm' };
  const kinds = Object.assign({ shop: 'For sale' }, slots, { potions: 'Potions', you: 'Stats' });
  let shelf = 'main', leaf = 0; // the one that is open, and which page of it
  const LEAF = 6, rarityName = (it) => I.rarities[it.rarity];
  const typeName = { one: 'one hand', two: 'both hands', off: 'second weapon', comp: 'component', shield: 'shield', chest: 'chest', head: 'head', feet: 'feet', charm: 'charm' };
  const say2 = (s) => (s.off ? `${s.attack}, then ${s.off.attack}` : `${s.attack}`), secs = (n) => `${n.toFixed(2).replace(/\.?0+$/, '')} s`;
  // What would be different with this on: only the numbers that change
  function change(id) {
    const it = I.byId[id]; if (hero.wear[it.slot] === id || R.cantWear(hero, id)) return '';
    const wear = Object.assign({}, hero.wear, { [it.slot]: id }); if (it.type === 'two') wear.off = null;
    const a = R.stats(hero), b = R.stats(hero, { wear }), out = [];
    if (say2(a) !== say2(b)) out.push(`Attack ${say2(a)} → ${say2(b)}`);
    if (a.hp !== b.hp) out.push(`Health ${a.hp} → ${b.hp}`);
    if (a.shield !== b.shield) out.push(`Shield ${a.shield} → ${b.shield}`);
    if (R.timed(hero) && Math.abs(a.dodge - b.dodge) > 0.001) out.push(`Time to dodge +${secs(a.dodge)} → +${secs(b.dodge)}`);
    return out.join(', ');
  }
  const gearLine = (it) => `<span class="rare r${it.rarity}">${rarityName(it)}</span> ${typeName[it.type]}: ${it.words.join(', ').replace(/\benergy\b/g, classOf().power.name) || 'plain'}`;
  const nowLine = (id) => { const c = change(id), no = R.cantWear(hero, id); return no ? `<p class="then">${no}</p>` : c ? `<p class="then">${c}</p>` : ''; };
  const gearRow = (id, side, cls = '') => { const it = I.byId[id]; return `<div class="thing gear ${cls}">${A.gearIcon(hero, id)}<div><b class="r${it.rarity}">${it.name}</b><p>${gearLine(it)}</p>${nowLine(id)}</div>${side}</div>`; };
  const examples = ['', '5 + 3', '8 + 7', '6 × 3', '7 × 6', '3 × 6 + 4', '4 × 7 − 9', '? × 6 + 3 = 45'];
  function numsHTML() {
    const s = R.stats(hero), rows = [['Attack', say2(s)], ['Health', s.hp]];
    if (s.shield) rows.push(['Shield', `−${s.shield} per blow`]);
    rows.push(['Lucky hits', `${Math.round(s.lucky * 100)}%`]);
    if (s.gold > 1) rows.push(['Gold', `+${Math.round((s.gold - 1) * 100)}%`]);
    if (s.thrift) rows.push(['Shop prices', `−${Math.round(s.thrift * 100)}%`]);
    rows.push(R.timed(hero) ? ['Time to solve', `${Math.round(s.time * 100)}%${hero.pace === 'relaxed' ? ', twice' : ''}`] : ['Timer', 'none']);
    if (R.timed(hero) && s.dodge) rows.push(['Time to dodge', `+${secs(s.dodge)}`]);
    rows.push(['Dodge questions', `like ${examples[R.dodgeStep(s.nimble, R.sectionOf(hero.way))]}`]);
    return `<dl class="stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  }
  function youHTML() {
    const s = R.stats(hero), c = classOf();
    return `<div class="list you">${Object.entries(D.stats).map(([id, x]) => `<div class="thing"><strong>${s[id]}</strong><div><b>${x.name}</b><p>1 point: ${x.line}</p></div></div>`).join('')}<div class="thing"><strong>★</strong><div><b>${c.trait.name}</b><p>${c.trait.line}</p></div></div></div>`;
  }
  // What you own of each kind and, in a camp, what the peddler sells. Your numbers stay in view beside it.
  function shelves(selling) {
    const sale = selling ? R.shop(hero) : [], mine = R.owned(hero).map((id) => I.byId[id]);
    const buyB = (attr, id, thing) => `<button ${attr}="${id}" ${hero.gold < R.price(hero, thing) ? 'disabled' : ''} aria-label="Buy ${thing.name} for ${R.price(hero, thing)} gold">${R.price(hero, thing)} gold</button>`;
    const leaves = (id, rows, empty) => {
      const n = Math.max(1, Math.ceil(rows.length / LEAF)), at = id === shelf ? Math.min(leaf, n - 1) : 0;
      return `<div class="list two">${rows.slice(at * LEAF, at * LEAF + LEAF).join('') || `<p class="small">${empty}</p>`}</div>${n > 1 ? `<div class="leaves"><button type="button" data-leaf="${at - 1}" ${at ? '' : 'disabled'} aria-label="Previous page">‹</button><span>${at + 1} of ${n}</span><button type="button" data-leaf="${at + 1}" ${at < n - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div>` : ''}`;
    };
    const page = (slot) => {
      const all = mine.filter((it) => it.slot === slot).sort((a, b) => (hero.wear[slot] === b.id) - (hero.wear[slot] === a.id) || b.price - a.price);
      return leaves(slot, all.map((it) => gearRow(it.id, hero.wear[slot] === it.id ? (slot === 'main' ? '<span class="tag">Worn</span>' : `<button data-off="${slot}">Take off</button>`) : `<button data-wear="${it.id}" ${R.cantWear(hero, it.id) ? 'disabled' : ''}>Wear</button>`, hero.wear[slot] === it.id ? 'worn' : '')), slot === 'off' && hero.wear.main && I.byId[hero.wear.main].type === 'two' ? 'Nothing yet, and your weapon needs both hands.' : 'Nothing yet.');
    };
    const potions = `<div class="list two">${R.potionsFor(hero).map((id) => [id, D.potions[id]]).map(([id, p]) => `<div class="thing">${A.icon(id)}<div><b>${p.name}</b><p>${p.line}</p><p class="then">You have ${hero.potions[id]}</p></div>${selling ? buyB('data-potion', id, p) : ''}</div>`).join('')}</div>`;
    const shop = selling ? leaves('shop', sale.map((id) => gearRow(id, buyB('data-buy', id, I.byId[id]))), 'Everything is sold. New things come after 4 more creatures, and after the guardian.') : '';
    const list = Object.entries(kinds).filter(([id]) => selling || id !== 'shop'), open = selling || shelf !== 'shop' ? shelf : 'main';
    return `<div class="shelves">${tabbed(list.map(([id, name]) => [id, name, id === 'shop' ? shop : id === 'potions' ? potions : id === 'you' ? youHTML() : page(id)]), open)}<div class="nums">${numsHTML()}</div></div>`;
  }
  // Wearing, taking off and turning pages work the same in the bag and in a camp
  function dressUp(d, after) {
    if (d.leaf !== undefined) leaf = Math.max(0, +d.leaf); else if (d.wear) { if (!R.equip(hero, d.wear)) return; sounds.gold(); } else if (d.off) { R.takeOff(hero, d.off); sounds.crack(); } else return;
    if (d.leaf === undefined) save();
    after();
  }
  async function showBag() {
    if (shelf === 'shop') { shelf = 'main'; leaf = 0; }
    const press = (e) => {
      const b = e.target.closest('.sheet [data-wear], .sheet [data-off], .sheet [data-leaf]'); if (!b || b.disabled) return;
      const box = b.closest('dialog');
      dressUp(b.dataset, () => { box.querySelector('.bag').innerHTML = shelves(false); fitSheet(box); paintHud(); if (mode === 'map' && $('.walker')) $('.walker').innerHTML = A.hero(hero, 0.5); });
    };
    document.addEventListener('click', press);
    await ask(`<h2>Bag</h2><div class="bag">${shelves(false)}</div><div class="row"><button class="main" data-pick="ok">Close</button></div>`, { cls: 'wide bagsheet', cancel: true });
    document.removeEventListener('click', press);
  }
  // A new piece of gear: worn right away when the place is free, otherwise you choose
  async function gain(id) {
    const it = I.byId[id], now = I.byId[hero.wear[it.slot]], no = R.cantWear(hero, id);
    R.own(hero, id);
    if (no) { await ask(`<h2>${it.name}</h2><p>It is in your bag. ${no}, so you can't use it right now.</p><div class="row"><button class="main" data-pick="ok" autofocus>Got it</button></div>`); return; }
    const off = it.type === 'two' && hero.wear.off ? I.byId[hero.wear.off] : null;
    if (!now && !off) { R.equip(hero, id); return; }
    const card = (x, tag) => `<div class="card gearcard">${A.gearIcon(hero, x.id)}<h3 class="r${x.rarity}">${x.name}</h3><p>${gearLine(x)}</p>${tag}</div>`;
    const pick = await ask(`<h2>Wear the ${it.name} now?</h2><div class="cards ${now && off ? 'three' : 'two-up'}">${card(it, nowLine(id))}${now ? card(now, '<p class="then">Worn now</p>') : ''}${off ? card(off, '<p class="then">Worn now. There would be no hand left for it</p>') : ''}</div>
      <div class="row"><button class="main" data-pick="yes" autofocus>Wear ${it.name}</button><button data-pick="no">Not now</button></div>`, { cls: 'wide' });
    if (pick === 'yes') R.equip(hero, id);
  }

  /* ---------- camp ---------- */
  function showCamp() {
    setTimeout(quietMoment, 500);
    run++; mode = 'camp'; clock.stop(); quickClock.stop(); B = null; T = null; E = null; hero.atCamp = true; R.rest(hero); shelf = 'shop'; leaf = 0;
    R.shop(hero); save();
    const section = R.sectionOf(hero.way), left = R.extraLeft(hero, section);
    app.innerHTML = hudHTML() + `<main class="page camp"><div class="campview">${A.scene(section, 11)}<div class="actor tentspot">${A.tent()}</div><div class="actor camper">${A.hero(hero)}</div><div class="actor firespot">${A.fire()}</div>
        <div class="camptext"><h1>${D.sections[section].camp}</h1><p>You rested by the fire. Your health is full.</p></div></div>
      <div class="row"><button class="main" data-do="map">Back to the road</button><button data-do="hunt">Hunt a wisp</button><button data-do="endless">Endless mode</button><span class="small">${left.none ? 'No more XP to earn here in hunts and endless mode, but gold.' : `Hunts and endless mode: ${left.xp} XP left here, and gold without end.`} Wisps bring what you missed.</span></div>
      <section class="shop"></section></main>`;
    paintCamp(); fit();
  }
  function paintCamp() {
    $('.shop').innerHTML = shelves(true);
    $('.camper').innerHTML = A.hero(hero);
    paintHud(); refit();
  }
  async function buy(id, potion) {
    const thing = potion ? D.potions[id] : I.byId[id];
    if (hero.gold < R.price(hero, thing)) return;
    hero.gold -= R.price(hero, thing); sounds.gold();
    if (potion) hero.potions[id]++; else await gain(id);
    save(); paintCamp();
    const again = $(potion ? `[data-potion="${id}"]` : '[data-buy]:not([disabled])'); if (again && !again.disabled) again.focus({ preventScroll: true });
  }

  /* ---------- the stage: scenery, hero, and what stands in the way ---------- */
  const stageHTML = (seed, other, plate = '') => `<div class="stage">${A.scene(E ? E.section : R.sectionOf(hero.way), seed)}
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

  const panelHTML = () => `<section class="panel"><div class="plain" role="status" hidden></div><div class="turn" hidden></div><div class="solve">
      <div class="clock" data-state="calm"><div class="track"><div class="fill"></div><div class="zone"></div></div><div class="clockrow"><span class="swiftly"></span><span class="secs"></span></div></div>
      <div class="problem"><p class="task"></p><div class="eq"></div>${whatButton}</div><p class="found"></p>
      <div class="spells"></div><div class="visions picks words" hidden></div>
      <form class="answer" autocomplete="off"><span class="given" hidden></span><input aria-label="Your answer" spellcheck="false" autocapitalize="off" autocomplete="off"><button class="main">Strike</button></form><p class="bench" hidden></p>
      <div class="keys"></div><div class="note" role="status" aria-live="polite"></div></div>
      <div class="quick" hidden></div><div class="tools"><div class="moves"></div><div class="pots"></div></div></section>`;
  // Which part of the panel is there: choosing, solving, or quick questions
  const part = (name) => { for (const x of ['turn', 'solve', 'quick']) { const el = $('.' + x); if (el) el.hidden = x !== name; } };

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

  /* ---------- a problem: the same panel on the road and in a fight ----------
     One clock for all of it. solve() resolves when it is over, to { how: 'solved', 'late', 'shown' or 'fell', ... }.
     After 'late' the same problem can go on with again(). */
  const stageNow = () => (T.p.stages ? T.p.stages[T.stage] : null);
  const allOf = (p) => (p.numbers ? 1 : p.stages.length + (mode === 'fight' ? p.roots.reduce((n, k) => n + (k.double ? 2 : 1), 0) : 0));
  // two: the problem of a second weapon, with the math move given
  function solve(p, { seconds, timed = R.timed(hero), two = false }) {
    return new Promise((done) => {
      T = { p, two, timed, seconds, stage: 0, left: mode === 'fight' ? (p.roots || []).slice() : [], found: [], slips: 0, n: 0, late: false, help: null, rage: 0, over: false, done };
      beginTask(); startClock(seconds);
    });
  }
  function again() {
    return new Promise((done) => { T.done = done; phase = T.phase; T.why = ''; part('solve'); paintProblem(false); startClock(T.seconds); });
  }
  function finish(how) {
    const swift = how === 'solved' && swiftNow();
    clock.stop(); T.phase = phase; phase = 'wait'; T.over = how !== 'late'; tip.pin = false; paintPots();
    if (how === 'solved') { hero.tally.right++; if (swift) hero.tally.swift++; if (!T.slips) R.noteClean(hero, T.p.type); }
    T.done({ how, swift, n: T.n, all: allOf(T.p), roots: T.p.roots ? T.p.roots.length : 0, clean: !T.slips && !T.help && !T.late, left: clock.left, rage: T.rage });
  }
  function beginTask() {
    const st = stageNow(), known = R.spellsKnown(hero);
    Object.assign(T, { tries: 0, hint: 0, weak: false, spell: null, why: '', kind: '', read: 0, easy: null, out: [] });
    tip.pin = false;
    if (mode === 'fight' && st && known.length > 1 && !T.help && !T.two) {
      phase = 'choose';
      const no = known.filter((id) => M.spellFits(id, st).fit === 'no'); // a hood or a charm crosses some out
      for (let n = R.stats(hero).does.cross || 0; n > 0 && no.length; n--) T.out.push(no.splice(Math.floor(Math.random() * no.length), 1)[0]);
    } else { phase = 'answer'; T.spell = st ? st.spell : null; }
    layHelp(); part('solve'); paintProblem(true); fit(false);
  }
  function startClock(seconds) { if (T.timed) clock.start(seconds, timeUp); else { clock.stop(); clock.paint(); } }
  function paintProblem(fresh) {
    const st = stageNow(), box = $('.solve'); if (!box) return;
    const zero = mode === 'fight' ? ' = 0' : '';
    let task, eq, button;
    if (T.p.numbers) { task = T.p.ask; eq = ''; button = 'Answer'; }
    else {
      eq = (T.stage ? T.p.stages[T.stage - 1].answer : M.polyHTML(T.p.poly)) + zero;
      if (st) {
        const more = T.p.stages.length > 1 && T.stage === 0 && mode === 'road';
        task = phase === 'choose' ? 'Which math move fits?' : mode === 'road' ? (more ? 'First layer: take out what every part shares' : T.stage ? 'Second layer: now split up the brackets' : 'Turn this into a multiplication')
          : 'Make the left side a multiplication';
        button = mode === 'road' ? 'Answer' : `${D.spells[T.spell || st.spell].name}!`;
      } else {
        const n = T.left.length;
        task = T.found.length ? 'Which other <i>x</i> makes it zero?' : n > 1 ? `Which <i>x</i> makes it zero? There are ${n}.` : 'Which <i>x</i> makes it zero?';
        button = 'Answer';
      }
    }
    $('.task').innerHTML = task;
    $('.problem .eq').innerHTML = eq; $('.problem .eq').hidden = !eq;
    $('.found').innerHTML = T.found.map((k) => `<span><i>x</i> = ${M.num(k.value)}</span>`).join('');
    const choose = phase === 'choose', see = !choose && !!T.visions;
    $('.spells').hidden = !choose; $('.answer').hidden = choose || see; $('.keys').hidden = choose || see; $('.visions').hidden = !see;
    $('.given').hidden = !T.trail; if (T.trail) $('.given').innerHTML = T.trail.given;
    paintVisions();
    if (choose) $('.spells').innerHTML = R.spellsKnown(hero).map((id, i) => `<button data-cast="${id}" ${T.out.includes(id) ? 'disabled class="wrong"' : ''}><kbd>${i + 1}</kbd><span><b>${D.spells[id].name}</b><small>${D.spells[id].plain.replace(/x/g, '<i>x</i>')}</small></span></button>`).join('');
    $('.answer button').textContent = button;
    const input = $('.answer input');
    if (fresh) { input.value = ''; input.placeholder = T.p.numbers ? '3, 4' : st ? '( … )( … )' : 'x = …'; if (st && st.spell === 'uproot') input.placeholder = '…( … )'; if (T.trail) input.placeholder = T.trail.holder; }
    input.disabled = false;
    if (!choose && !see) input.focus({ preventScroll: true });
    paintBench(); paintNote(); paintPots(); paintPlate(); paintHud(); clock.paint();
  }
  function paintNote() {
    const hints = T.p.hints || (stageNow() ? stageNow().hints : M.rootHints(T.left));
    $('.note').innerHTML = (T.why ? `<p class="${T.kind || ''}">${T.why}</p>` : '')
      + (T.hint ? `<p class="hint"><b>Hint</b> ${hints[Math.min(T.hint, hints.length) - 1]}</p>` : '')
      + (T.tries >= 2 || T.late ? '<button data-do="showme">Show me how, then a new one</button>' : '');
    refit();
  }
  const say = (why, kind = '') => { T.why = why; T.kind = kind; paintNote(); };
  // Swift: the whole problem, without a mistake and without help
  const canBeSwift = () => !!T && T.timed && !T.slips && !T.help && !T.late && !T.two && !(B && !F.canSwift(B));
  const swiftNow = () => canBeSwift() && clock.part() >= 1 - R.stats(hero).window;
  // A right step: straight on to the next one, on the same clock
  async function stepOn() {
    const t = run;
    if (!stageNow() && !T.left.length) { finish('solved'); return; }
    phase = 'wait'; const on = clock.on; clock.on = false; $('.answer input').disabled = true;
    sounds.crack(); act('foe', 'shake'); act2($('.problem .eq'), 'pop', 300);
    await sleep(260); if (t !== run) return;
    beginTask(); clock.on = on;
  }

  function cast(id) {
    if (phase !== 'choose' || T.out.includes(id)) return;
    const { fit, why } = M.spellFits(id, stageNow());
    if (fit === 'no') {
      const twist = B.foe.wrong ? ` And ${B.foe.wrong}.` : '';
      T.out.push(id); sounds.fizzle(); act('me', 'fizz');
      mistake(`${D.spells[id].name} doesn't fit. ${why}${twist}`, true);
      if (phase === 'choose') paintProblem(false);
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
    if (res.status === 'wrong') { T.hint = Math.min(2, T.tries + 1); mistake(res.note); if (phase === 'answer') $('.answer input').select(); return; }
    if (T.p.numbers) { T.n++; finish('solved'); return; }
    if (st) { const done = res.status === 'full' ? T.p.stages.length - T.stage : 1; T.n += done * (T.weak ? K.weakSpell : 1); T.stage += done; }
    else for (const k of res.hit) { T.n += k.double ? K.doubleRoot : 1; T.left = T.left.filter((x) => x !== k); T.found.push(k); }
    stepOn();
  }

  // A wrong answer or a wrong math move costs health and the clock runs on, but there is always time left to read why
  async function mistake(why, move = false) {
    const t = run;
    T.tries++; T.slips++; hero.tally.wrong++;
    if (T.slips === 1) R.noteMiss(hero, T.p.type);
    clock.left = Math.max(clock.left, Math.min(clock.total, K.leastTime)); clock.paint();
    say(why, 'bad');
    if (mode === 'fight') { F.slip(B, { move }).forEach(show); paintPlate(); paintHud(); } else hurt(K.roadHurt);
    if (hero.hp <= 0) {
      phase = 'wait'; clock.stop(); paintPots(); $('.task').textContent = 'That took the last of your health.';
      await reading($('.note'), 'Go on'); if (t === run) finish('fell');
    }
  }
  function hurt(n) { // on the road
    hero.hp = Math.max(0, hero.hp - n);
    float('me', `−${n}`, 'hurt'); act('me', 'shake'); sounds.hurt(); paintHud(); paintPots();
  }

  function timeUp() {
    const s = B && F.st(B);
    if (s && s.does.moreTime && !B.once.moreTime) { B.once.moreTime = true; clock.start(s.does.moreTime, timeUp); float('me', `+${s.does.moreTime} s`, 'heal'); return; }
    T.tries++; T.hint = Math.min(2, T.hint + 1); T.late = true;
    if (!T.slips) R.noteMiss(hero, T.p.type);
    finish('late');
  }

  async function showMe() {
    const p = T.p;
    if (!['choose', 'answer'].includes(phase)) return;
    const was = clock.on; clock.on = false;
    const lines = M.solution(p).map((l) => `<div class="eq">${l}</div>`).join('');
    const st = p.stages && p.stages[p.stages.length - 1];
    const end = mode === 'fight' && p.roots ? `<p>So <i>x</i> = ${p.roots.map((k) => M.num(k.value)).join(' or <i>x</i> = ')}.</p>` : '';
    const pick = await ask(`<h2>See how this one goes?</h2><p>${mode === 'fight' ? 'Then this hit misses, and you get a new problem afterwards.' : 'Then you get a new problem of the same kind.'}</p><div class="row"><button class="main" data-pick="yes" autofocus>Show me</button><button data-pick="no">I'll try once more</button></div>`, { cancel: true });
    if (pick !== 'yes') { clock.on = was; return; }
    await ask(`<h2>How this one goes</h2>${lines}${st ? `<p>${st.hints.join('</p><p>')}</p>` : ''}${end}<div class="row"><button class="main" data-pick="ok" autofocus>Go on</button></div>`);
    finish('shown');
  }

  /* ---------- potions ---------- */
  const potionReady = (id) => hero.potions[id] > 0 && (['choose', 'answer'].includes(phase) || (phase === 'turn' && !D.potions[id].solving));
  function paintPots() {
    const box = $('.pots'); if (!box) return;
    paintMoves();
    const list = R.potionsFor(hero).filter((id) => mode === 'fight' || ['draught', 'sand', 'feather'].includes(id));
    box.innerHTML = list.map((id) => `<button data-drink="${id}" ${potionReady(id) ? '' : 'disabled'} title="${D.potions[id].line}">${A.icon(id)}<span>${D.potions[id].name}</span><b>${hero.potions[id]}</b></button>`).join('');
  }
  function drink(id) {
    if (!potionReady(id)) return;
    const s = R.stats(hero), tell = (t) => { if (phase === 'turn') $('.turn .tell').textContent = t; else say(t, 'nudge'); };
    if (id === 'draught') {
      if (hero.hp >= s.hp) return tell('Your health is already full.');
      const got = Math.min(30 + (s.does.draught || 0), s.hp - hero.hp); hero.hp += got; float('me', `+${got}`, 'heal');
    }
    if (id === 'sand') { if (!T.timed) return tell('There is no clock on this problem.'); clock.add(30); float('me', '+30 s', 'heal'); }
    if (id === 'fire') { if (B.fire) return tell('Fire Root is already at work.'); B.fire = true; }
    if (id === 'stone') { if (B.stone) return tell('Your skin is already stone.'); B.stone = true; }
    if (id === 'feather') { if (T.hint >= 2) return tell('There is no better hint for this one.'); T.hint++; paintNote(); }
    hero.potions[id]--; sounds.gold(); paintPlate(); paintHud(); if (phase === 'turn') paintTurn(); paintPots();
    if (phase === 'answer' && !T.visions) $('.answer input').focus({ preventScroll: true });
  }

  /* ---------- too hard? Every class has its own way out ---------- */
  function paintMoves() {
    const box = $('.moves'); if (!box) return;
    const h = classOf().help, word = classOf().power.name, free = ['choose', 'answer'].includes(phase), on = !!T && T.help === h.id;
    box.hidden = phase === 'turn';
    box.innerHTML = `<button data-do="help" class="help${on ? ' armed' : T && T.tries > 0 ? ' stuck' : ''}" ${free && !on && hero.fury >= h.cost ? '' : 'disabled'} title="${moveLine(h)}" aria-label="${h.name}, ${h.cost} ${word}. ${moveLine(h)}">${A.icon(helpIcon(h))}<span><b>${h.name}</b><small>${h.cost} ${word}</small></span></button>`;
  }
  function callHelp() {
    const h = classOf().help;
    if (!['choose', 'answer'].includes(phase) || hero.fury < h.cost || T.help) return;
    if (h.id === 'rage') { rage(); return; }
    if (h.id === 'swap') {
      const s = H.swap(T.p, T.p.numbers ? null : T.left);
      if (!s) { say('These numbers are as small as they get.', 'nudge'); return; }
      T.p = s.p; if (!s.p.numbers && mode === 'fight') { T.left = s.left; T.found = s.found; }
    }
    R.addFury(hero, -h.cost); hero.tally.rages++;
    if (!T.slips) R.noteMiss(hero, T.p.type); // this kind comes back, to try without help
    const st = stageNow();
    Object.assign(T, { help: h.id, spell: st ? st.spell : null, weak: false, tries: 0, hint: 0, why: '', kind: '' });
    phase = 'answer'; tip.pin = false;
    if (h.id === 'bench' && T.timed) clock.add(D.rage.bench);
    if (h.id === 'swap') startClock(clock.total);
    layHelp();
    if (h.id === 'swap') T.why = 'Small numbers now. It is the same kind of problem, so the same way works.';
    float('me', `${h.name}!`, 'swift'); act('me', 'roar', 500); sounds.power();
    paintProblem(true);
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
    let done = 0;
    phase = 'rage'; clock.stop(); tip.pin = false; R.addFury(hero, -classOf().help.cost); hero.tally.rages++; T.help = 'rage';
    if (!T.slips) R.noteMiss(hero, T.p.type); // this kind comes back, to try without Rage
    paintPots(); paintHud(); paintPlate();
    $('.me').classList.add('raging'); act('me', 'roar', 500); float('me', 'RAGE!', 'hurt'); sounds.roar(); quake();
    part('quick');
    const zero = mode === 'fight' ? ' = 0' : '';
    let big = T.p.numbers ? T.p.ask : (T.stage ? T.p.stages[T.stage - 1].answer : M.polyHTML(T.p.poly)) + zero;
    box.innerHTML = `<div class="big ${T.p.numbers ? 'words' : ''}"></div><div class="rocks" aria-hidden="true">${'<i></i>'.repeat(total)}</div><div class="problem"><p class="easy"></p>${whatButton}</div><div class="track"><div class="fill"></div></div><div class="picks words"></div><div class="after" aria-live="polite"></div>`;
    refit();
    const put = (sel, html) => { $(sel, box).innerHTML = html; };
    put('.big', big);
    for (const piece of list) {
      for (const q of piece.asks) {
        const clean = await easyAsk(box, q);
        if (t !== run) return;
        if (clean) T.rage = Math.min(D.rage.max, T.rage + D.rage.step);
        $$('.rocks i', box)[done++].classList.add('broken'); sounds.crack(); paintPlate();
        if (q.note) { put('.after', `<p>${q.note}</p>`); await reading($('.after', box), 'Go on'); } else await sleep(450);
        if (t !== run) return;
        put('.after', '');
      }
      if (piece.kind !== 'root') { big = piece.done + (piece.kind === 'stage' ? zero : ''); put('.big', big); act2($('.big', box), 'pop', 400); } else { T.left = T.left.filter((k) => k !== piece.root); T.found.push(piece.root); }
      T.n += piece.root && piece.root.double ? K.doubleRoot : 1; if (piece.stage) T.stage++;
      await sleep(400); if (t !== run) return;
    }
    $('.me').classList.remove('raging');
    finish('solved');
  }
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
  async function startRoad(step) {
    const t = ++run; mode = 'road'; B = null; T = null; phase = 'wait';
    hero.fury = R.stats(hero).start; // the same as in a fight, so help is always there
    app.innerHTML = hudHTML() + `<main class="play road">${stageHTML(hero.way + 20, A.block(step.look || step.type), `<div class="plate scene-text"><h1>${step.name}</h1><p>${step.scene}</p></div>`)}${panelHTML()}</main>`;
    paintKeys(); part('solve'); fit();
    for (;;) {
      let r = await solve(M.make(step.type, Math.random, step.easy), { seconds: R.timeFor(hero, step.time) }); if (t !== run) return;
      while (r.how === 'late') {
        hurt(K.roadHurt);
        if (hero.hp <= 0) { T.hint = 0; say('Time is up, and that took the last of your health.', 'bad'); await reading($('.note'), 'Go on'); if (t === run) fall(); return; }
        say('Time is up. Here is a hint. You get a new clock when you go on.', 'bad');
        await reading($('.note'), 'Try again'); if (t !== run) return;
        r = await again(); if (t !== run) return;
      }
      if (r.how === 'fell') { fall(); return; }
      if (r.how === 'solved') { roadDone(r.swift); return; }
    }
  }
  async function roadDone(swift) {
    const t = run;
    float('foe', swift ? 'Swift!' : 'Yes!', swift ? 'swift' : ''); (swift ? sounds.swift : sounds.hit)(); act('me', 'lunge');
    $('.foe').classList.add('cleared');
    await sleep(700); if (t !== run) return;
    const more = swift ? 1.5 : 1, xp = Math.round(K.roadXP * more), gold = R.goldFor(hero, K.roadGold * more), lines = [`+${xp} XP`, `+${gold} gold`];
    hero.gold += gold; hero.way++;
    if (swift && Math.random() < K.findChance) {
      const id = R.pick(R.potionsFor(hero), Math.random);
      hero.potions[id]++; lines.push(`Found on the way: ${D.potions[id].name}`);
    }
    const ups = R.gainXP(hero, xp), fire = campfire();
    save(); sounds.win(); paintHud();
    await ask(`<h2>The road is open</h2><p class="mathline">${T.p.numbers ? T.p.answer : `${M.polyHTML(T.p.poly)} = ${T.p.answer}`}</p>
      ${swift ? '<p class="swiftnote">Swift: half as much XP and gold on top.</p>' : ''}<ul class="gains">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>${fire}
      <div class="row"><button class="main" data-pick="ok" autofocus>Step forward</button></div>`);
    if (t !== run) return;
    await levelUps(ups);
    showMap();
  }
  // Halfway through a place there is a fire: full health, but no shop
  function campfire() {
    if (!R.atFire(hero.way)) return '';
    R.rest(hero); return '<p>A campfire burns by the road. You rest, and your health is full again.</p>';
  }

  /* ---------- fights: one turn after another ----------
     Choose, solve, strike, then whatever fights beside you, then the enemy, then the end of the turn. The rules are in fight.js. */
  // What there is to know about an enemy before the fight and while you choose
  function traits(foe) {
    const list = [];
    if (foe.trait) list.push(foe.trait);
    if (foe.wrong) list.push(`Watch your math moves: ${foe.wrong}.`);
    for (const k of foe.fx) list.push(`<b>${D.effects[k].name}:</b> ${fxLine(k)}. <span class="small">Helps: ${fxHelps(k)}.</span>`);
    if (foe.flies) list.push(`<b>It flies:</b> melee weapons do ${K.flying} less with every right answer.`);
    return list;
  }
  const facts = (foe, after = F.oneBlow(hero, foe)) => `<ul class="gains">${traits(foe).map((x) => `<li>${x}</li>`).join('')}<li>${foe.max} health${foe.heads ? '' : `, ${foe.blows} ${foe.blows === 1 ? 'blow' : 'blows'} of ${foe.damage} in every attack${after < foe.damage ? `, and only ${after} after what protects you` : ''}`}. You hit for ${say2(R.stats(hero))} with every right answer.</li>${foe.worn ? `<li>Still tired from last time: ${foe.worn}% less health.</li>` : ''}</ul>`;
  // kind: '' on the road, 'hunt' for a wisp, 'endless' for the next creature of a run
  async function startFight(kind = '') {
    const t = ++run, step = D.steps[hero.way], w = !kind && step.kind === 'beast' ? R.waiting(hero) : null;
    const foe = kind === 'endless' ? R.endlessFoe(E.section, E.beaten, hero, E.next) : kind ? R.foe('wisp', hero) : w ? R.foe(w.id, hero, w.fx) : R.guardian(step.enemy, hero);
    const section = E ? E.section : R.sectionOf(hero.way), used = !!kind && R.extraLeft(hero, section).none;
    mode = 'fight'; phase = 'wait'; T = null; B = F.begin(hero, foe, { kind, used }); B.section = section; B.show = null;
    app.innerHTML = hudHTML() + `<main class="play fight">${stageHTML((E ? E.section * 3 : hero.way) + 40, A.enemy[foe.id](), `<div class="plate foe-plate"><h1>${foe.name}${E ? `<small>number ${E.beaten + 1}</small>` : ''}</h1><div class="bar foehp"><i></i><span></span></div><p class="intent"></p></div><div class="chips"></div>`)}${panelHTML()}</main>`;
    if (foe.heads) $('.foe').classList.add('huge');
    part(''); paintKeys(); paintPots(); paintPlate(); paintHud(); fit();
    if (!E || !E.beaten) { // later in a run the last dialog told who comes next
      for (;;) {
        const pick = await ask(`<h2>${foe.name}</h2><p>${foe.intro}</p>${facts(foe)}
      ${hero.seen.turn ? '' : `<p><b>Every turn:</b> first choose a normal attack or a skill, without any hurry. Then solve one problem${R.timed(hero) ? ' on one clock' : ''}. Every right answer in it makes your hit harder. Then it attacks, and you dodge with quick questions.</p><p>Skills cost ${classOf().power.name}. ${classOf().help.name} costs some too, and helps when a problem is too hard.</p>`}
      ${used ? `<p class="swiftnote">There is no more XP to earn here in ${D.sections[section].name}, only gold.</p>` : ''}
      <div class="row"><button class="main" data-pick="ok" autofocus>Fight</button><button data-pick="gear">Change gear</button></div>`, { cls: 'wide' });
        if (t !== run) return;
        if (pick !== 'gear') break;
        await showBag(); if (t !== run) return;
      }
      hero.seen.turn = true;
      startOver(kind);
    } else await sleep(500);
    if (t === run) turns(t);
  }
  // The gear may have changed, so the fight starts with what is worn now
  function startOver(kind) {
    const { section, foe, used } = B;
    B = F.begin(hero, foe, { kind, used }); B.section = section; B.show = null;
    $('.me').innerHTML = A.hero(hero); paintPlate(); paintHud();
  }

  async function turns(t) {
    for (;;) {
      if (!B.choice) { await chooseAttack(); if (t !== run) return; }
      const two = F.double(B), same = T && !T.over;
      const r = same ? await again() : await turnProblem(F.still(B));
      if (t !== run) return;
      if (r.how === 'fell') { fall(); return; }
      await play(F.strike(B, r.how === 'solved' ? r : { missed: true, all: r.all })); if (t !== run) return;
      if (two) {
        T.over = true; // with two hits, each problem counts only once
        if (!B.over) {
          await solvedPage(r.how, `Now your second hit. ${F.st(B).does.quickSecond ? 'One quick question.' : 'An easier problem, and the math move is given.'}`, 'Second hit'); if (t !== run) return;
          const r2 = await secondHit(t); if (t !== run) return;
          if (r2.how === 'fell') { fall(); return; }
          await play(F.strike(B, Object.assign(r2.how === 'solved' ? r2 : { missed: true, all: r2.all }, { two: true }))); if (t !== run) return;
          B.last = r2.how;
        }
        B.choice = null;
      } else { B.last = r.how; if (r.how === 'shown' && B.choice && !B.choice.length) B.choice = null; }
      if (!B.over) { await play(F.beside(B)); if (t !== run) return; }
      if (await finished(t)) return;
      // the enemy's turn
      const att = F.attack(B);
      await solvedPage(B.last, coming(att), att.kind === 'none' ? 'Next turn' : 'I\'m ready', att); if (t !== run) return;
      await enemyTurn(att, t); if (t !== run || await finished(t)) return;
      await play(F.end(B)); if (t !== run || await finished(t)) return;
      paintPlate(); paintPals(); paintHud(); save();
    }
  }
  // True when the fight is over, however it ended
  async function finished(t) {
    if (B.over === 'burst') {
      const att = F.burst(B);
      part('quick'); $('.quick').innerHTML = `<p class="warn">${B.foe.name} bursts!</p><p class="sum words">One last blast of fire: ${att.blows[0].damage}</p><p class="small">${sureHelp(att)}</p><div class="after"></div>`;
      await reading($('.quick .after'), 'I\'m ready'); if (t !== run) return true;
      await blows(att, t); if (t !== run) return true;
      if (hero.hp > 0) F.survived(B); else B.over = 'lost';
    }
    if (B.over === 'won' || B.over === 'fled') win(); else if (B.over === 'lost') fall();
    return !!B.over;
  }

  /* ---------- step 1: choose, without a clock ---------- */
  let chosen = []; // with the right weapon two skills at once
  let choiceMade = null;
  function chooseAttack() {
    phase = 'turn'; clock.stop(); chosen = []; part('turn'); paintTurn(); paintPots(); paintPlate(); paintHud(); fit(false);
    const first = $('.turn [data-choose]'); if (first && !touch.matches) first.focus({ preventScroll: true });
    return new Promise((done) => { choiceMade = done; });
  }
  const learned = () => R.attacksKnown(hero);
  function paintTurn() {
    const box = $('.turn'); if (!box || phase !== 'turn') return;
    const s = F.st(B), word = classOf().power.name, two = !!s.does.twoSkills;
    const it = F.intent(B), next = `<p class="next2 ${it.kind === 'sure' || dangerous(it) ? 'soon' : ''}">${ahead(it)}</p>`;
    const later = s.does.ahead ? `<p class="small">Turn after: ${ahead(F.intent(B, 1), '')} Then: ${ahead(F.intent(B, 2), '')}</p>` : '';
    const card = (n, id, name, side, line, off, cls = '') => `<button type="button" data-choose="${id}" class="choice ${cls}" ${off ? 'disabled' : ''} aria-pressed="${chosen.includes(id)}">${A.icon(id || kindIcon(s.kind))}<span><b>${n ? `<kbd>${n}</kbd> ` : ''}${name}</b><em>${side}</em><small>${line}</small></span></button>`;
    const plus = s.off ? `Then an easier problem for a second hit: ${s.off.attack} with every right answer. ` : '';
    box.innerHTML = `<h2>Your turn. Choose your attack</h2>${next}${later}<div class="choices">${card(1, '', 'Normal attack', `earns ${K.earnNormal} ${word}`, `${F.each(B)} with every right answer. ${plus}`, false, 'basic')}
      ${learned().map((id, i) => { const a = F.skill(B, id), no = F.cant(B, id); return card(i + 2, id, a.name, `${F.cost(B, id) || 'free'} ${F.cost(B, id) ? word : ''}`, `${no && !no.startsWith('Costs') ? `${no}. ` : ''}${a.line}. ${a.wait ? '' : `${F.each(B, [id])} with every right answer.`}`, !!no && !chosen.includes(id), chosen.includes(id) ? 'on' : ''); }).join('')}</div>
      <div class="row">${two && chosen.length ? `<button class="main" data-do="useboth">Use ${chosen.map((id) => D.attacks[id].name).join(' and ')}</button>` : ''}${s.does.blank && !B.once.blank ? '<button data-do="blank">The Blank Page: any skill</button>' : ''}</div>
      <p class="small tell" role="status">${traits(B.foe).join(' ')}</p>`;
    refit();
  }
  const kindIcon = (kind) => ({ melee: 'swords', ranged: 'bow', arcane: 'wand' }[kind]);
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const dangerous = (it) => it.kind === 'blows' && sum(it.list) >= hero.hp;
  const listed = (list) => (list.every((n) => n === list[0]) ? `${list.length} ${list.length === 1 ? 'blow' : 'blows'} of ${list[0]}` : `${list.length} blows of ${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
  // What it does next, in words
  function ahead(it, start = 'After your hit: ') {
    const cap = (t) => (start ? t : t[0].toUpperCase() + t.slice(1));
    if (it.kind === 'none') return `${start}${cap('no attack')}. ${it.why}.`;
    if (it.kind === 'sure') return `${start}<b>${it.name}</b>, which always hits, for ${it.list[0]}.`;
    return `${start}${cap(listed(it.list))}.${dangerous(it) ? ' <b>All of them together would knock you out.</b>' : ''}`;
  }
  function pickAttack(id) {
    if (phase !== 'turn') return;
    if (id && F.cant(B, id) && !chosen.includes(id)) return;
    if (id && F.st(B).does.twoSkills) { // tap one or two, then use them
      chosen = chosen.includes(id) ? chosen.filter((x) => x !== id) : chosen.concat(id).slice(-2);
      sounds.crack(); paintTurn(); return;
    }
    go(id ? [id] : []);
  }
  function go(ids) {
    if (phase !== 'turn' || !choiceMade) return;
    F.choose(B, ids); phase = 'wait';
    if (ids.length) { float('me', `${ids.map((id) => D.attacks[id].name).join(' + ')}!`, 'swift'); act('me', 'roar', 500); (hero.cls === 'barbarian' ? sounds.roar : sounds.power)(); }
    paintHud(); paintPlate(); const done = choiceMade; choiceMade = null; done();
  }
  // Once per fight, with the Blank Page: a skill of any class
  async function blank() {
    if (phase !== 'turn') return;
    const all = Object.entries(D.attacks).filter(([id, a]) => a.cls !== hero.cls && a.level <= hero.level && !F.cant(B, id));
    const pick = await ask(`<h2>The Blank Page</h2><p>Once per fight you can write any skill of any class on it. It costs as much as always.</p><div class="cards blanks">${all.map(([id, a]) => `<button class="card" data-pick="${id}"><h3>${a.name}</h3><p>${moveLine(a)}</p><span class="small">${F.cost(B, id)} ${classOf().power.name}, from the ${D.classes[a.cls].name}</span></button>`).join('') || '<p>You don\'t have enough for any of them yet.</p>'}</div><div class="row"><button data-pick="no">Not now</button></div>`, { cls: 'wide', cancel: true });
    if (pick && pick !== 'no' && !F.cant(B, pick)) go([pick]);
  }

  /* ---------- step 2: the problem ---------- */
  function turnProblem(still) {
    const p = F.problem(B), timed = R.timed(hero) && !still, wait = solve(p, { seconds: F.seconds(B, p), timed });
    if (p.small) say('Your Might at work: smaller numbers this time.', 'nudge');
    return wait;
  }
  async function secondHit(t) {
    const s = F.st(B);
    if (!s.does.quickSecond) { const p = F.second(B); return solve(p, { seconds: F.seconds(B, p, true), two: true }); }
    phase = 'dodge'; part('quick');
    const q = Q.question(R.dodgeStep(s.nimble, B.foe.place), null, 0), good = await quickSolve($('.quick'), q, R.timed(hero) ? (B.foe.quick + s.dodge) * R.pace(hero).dodge : 0, 'Your second hit');
    if (t !== run) return null;
    if (!good) await showRight(q, 'Go on');
    phase = 'wait';
    return good ? { how: 'solved', n: F.NORMAL, all: F.NORMAL, roots: 0, clean: true, swift: false, left: 0 } : { how: 'late', all: F.NORMAL };
  }
  // What the enemy's attack is going to be, once it is certain
  function coming(att) {
    if (att.kind === 'none') return `It doesn't attack this turn. ${att.why}.`;
    if (att.sure) return `Now its ${att.name.toLowerCase()}, which always hits, for ${att.blows[0].damage}. ${sureHelp(att)}`;
    const miss = att.blows.filter((b) => b.misses).length, left = att.blows.filter((b) => !b.misses).map((b) => b.damage);
    if (!left.length) return `Now it attacks, but nothing comes near you. ${att.blows[0].misses}.`;
    return `Now it attacks: ${miss ? `${miss} ${miss === 1 ? 'blow misses' : 'blows miss'}, and then ` : ''}${listed(left)}.`;
  }
  const sureHelp = (att) => { const s = F.st(B); return s.does.sureAsBlow ? 'With what you wear you can dodge it like a blow.' : att.shut ? 'What you wear protects you: a right answer, and it does nothing. A wrong one, and it does half.' : 'A right answer halves it.'; };
  // The whole way from the equation to the answer, why it works, and what comes now
  async function solvedPage(how, now, label, att = null) {
    phase = 'wait'; paintPots(); paintPlate(att); part('solve'); clock.paint();
    $('.answer').hidden = true; $('.keys').hidden = true; $('.spells').hidden = true; $('.visions').hidden = true; $('.bench').hidden = true; $('.found').innerHTML = '';
    if (how === 'solved' && T.p.stages) {
      const roots = T.p.roots;
      $('.task').textContent = 'Solved.';
      $('.problem .eq').hidden = false;
      $('.problem .eq').innerHTML = [M.polyHTML(T.p.poly), ...T.p.stages.map((s) => s.answer)].map((line) => `<div class="way">${line} = 0</div>`).join('') + `<div class="way so">${roots.map((k) => `<i>x</i> = ${M.num(k.value)}`).join(' or ')}</div>`;
      $('.note').innerHTML = `<p>${roots.length > 1 ? 'Each of these numbers makes one of the parts zero' : roots[0].double ? 'Both brackets are the same, so there is only one number. It makes them zero' : 'This number makes the bracket zero'}, and anything times zero is zero.</p><p class="now">${now}</p>`;
    } else {
      const same = how === 'late' && !T.over;
      $('.task').textContent = how === 'late' ? 'Time is up.' : 'On to the next one.'; $('.problem .eq').hidden = !same;
      $('.note').innerHTML = `${same ? `<p>${B.choice && B.choice.length ? `${B.choice.map((id) => D.attacks[id].name).join(' and ')} stays ready. ` : ''}You go on with this problem afterwards, with a hint and a new clock.</p>` : ''}<p class="now">${now}</p>`;
    }
    await reading($('.note'), label);
  }

  /* ---------- showing what happened, one thing after the other ---------- */
  async function play(list) {
    const t = run;
    for (const e of list) { const wait = show(e); paintPlate(); paintHud(); paintPals(); await sleep(wait); if (t !== run) return; }
    if (B) B.show = null;
    paintPlate(); paintHud(); paintPals();
  }
  // Returns how long to wait before the next thing
  function show(e) {
    const words = (e.words || []).join(', '), text = `${e.text}${words ? `<small>${words}</small>` : ''}`;
    B.show = e;
    if (e.what === 'hit' || (e.what === 'image' && e.kind)) {
      const id = e.skill, big = id && D.attacks[id] && D.attacks[id].cost >= 6, from = afar[e.kind];
      act('me', from ? 'cast' : id === 'whirl' ? 'whirl' : id ? 'smash' : 'lunge', id ? 560 : 420); (id ? sounds.smash : words.includes('Swift') ? sounds.swift : sounds.hit)();
      if (from) shoot(flies.includes(id) ? id : from);
      const at = run; setTimeout(() => { if (at !== run) return; act('foe', 'shake'); if (id) burst(id); if (big) quake(); }, from ? 260 : 120);
      float('foe', text, id || e.lucky || words.includes('Swift') ? 'swift' : '');
      return id ? 1050 : 850;
    }
    const soft = { dodge: [sounds.dodge, 'heal', 420], perfect: [sounds.power, 'swift', 650], heal: [sounds.gold, 'heal', 450], saved: [sounds.crack, 'heal', 600], gold: [sounds.gold, 'swift', 500], note: [sounds.fizzle, '', 600], miss: [sounds.fizzle, '', 700], heads: [sounds.alarm, 'heal', 800], fled: [sounds.dodge, '', 900], image: [sounds.crack, 'swift', 700] }[e.what];
    if (soft) { soft[0](); float(e.on, text, soft[1]); if (e.what === 'dodge') act('me', 'dodge'); if (e.what === 'fled') $('.foe').classList.add('gone'); return soft[2]; }
    if (e.what === 'hurt') { float('me', text, 'hurt'); act('me', 'shake'); sounds.hurt(); return 520; }
    // a wolf, a turret, fire that burns on, or a blow thrown back
    if (e.pal === 'turret') shoot('bolt', true); else if (e.pal === 'wolf') act2($('.pals'), 'leap', 420);
    act('foe', 'shake'); sounds.crack(); float('foe', text); return 620;
  }
  function paintPals() {
    const box = $('.pals'); if (!box || !B) return;
    const list = B.pals.map((p) => p.id).concat(B.doom ? 'doom' : []);
    if (box.dataset.key !== list.join()) { box.dataset.key = list.join(); box.innerHTML = list.map((id) => A.pal(id)).join(''); }
    $('.foe').classList.toggle('burning', B.burn > 0); $('.foe').classList.toggle('twin', !!B.image && B.foe.hp > 0);
  }
  function paintPlate(att = null) {
    if (!B || !$('.foe-plate')) return;
    const f = B.foe, now = B.show || { it: f.hp, heads: B.heads }, s = F.st(B), it = att ? null : F.intent(B);
    $('.foehp i').style.width = `${(Math.max(0, now.it) / f.max) * 100}%`;
    $('.foehp span').textContent = `${Math.max(0, now.it)} / ${f.max}`;
    $('.intent').innerHTML = phase === 'dodge' ? 'Attacking now' : att ? (att.kind === 'none' ? att.why : 'Attacks now') : it.kind === 'none' ? it.why : it.kind === 'sure' ? `Next: ${it.name}, always hits, ${it.list[0]}` : `Next: ${listed(it.list)}`;
    $('.intent').classList.toggle('soon', phase === 'dodge' || !!att || it.kind === 'sure' || dangerous(it));
    if (f.heads) $$('.hydra .head').forEach((h) => h.classList.toggle('cut', +h.dataset.head >= now.heads));
    const chips = [], g = B.guard, turnsLeft = (n) => `${n} more ${n === 1 ? 'turn' : 'turns'}`;
    if (f.heads) chips.push(`${now.heads} ${now.heads === 1 ? 'head' : 'heads'}, 2 more after turn ${Math.max(B.turn, B.growAt)}`);
    if (B.used) chips.push('No XP left here');
    if (B.choice && B.choice.length) chips.push(B.choice.map((id) => D.attacks[id].name).join(' + '));
    if (B.streak) chips.push(`Streak ${B.streak}: +${Math.round(s.streak * Math.min(K.streakMax, B.streak) * 100)}%`);
    if (B.counter) chips.push('Counter ready: +30%');
    if (T && T.rage) chips.push(`Rage: +${Math.round(T.rage * 100)}%`);
    if (g.skip) chips.push('Its attack won\'t come'); else { if (g.half) chips.push('Half its blows won\'t come'); if (g.miss) chips.push(g.miss === 1 ? 'Its first blow misses' : `Its first ${g.miss} blows miss`); if (g.soften < 1) chips.push('Its attack does half damage'); }
    if (B.dome) chips.push(`Tin Dome: ${B.dome} ${B.dome === 1 ? 'blow' : 'blows'}`);
    const beside = {}; B.pals.forEach((p) => { const b = beside[p.word] = beside[p.word] || { n: 0, turns: 0 }; b.n++; b.turns = Math.max(b.turns, p.turns); });
    for (const [word, b] of Object.entries(beside)) chips.push(b.turns === Infinity ? `${word}${b.n > 1 ? ` ×${b.n}` : ''}` : `${word}: ${turnsLeft(b.turns)}`);
    if (B.doom) chips.push('Doomsday Clock: ticking');
    if (B.burn) chips.push(`It burns: ${turnsLeft(B.burn)}`);
    if (B.spores) chips.push(`It is poisoned: ${turnsLeft(B.spores)}`);
    if (B.image) chips.push('A mirror image is in the way');
    if (B.crack) chips.push('Its shell is cracked');
    if (B.reflect) chips.push('Half of your next hit bounces off');
    if (B.fire) chips.push('Fire Root: +100%');
    if (B.stone) chips.push('Stone Skin');
    if (B.poison) chips.push(`You are poisoned: ${turnsLeft(B.poison)}`);
    if (B.burning) chips.push(`You burn: ${turnsLeft(B.burning)}`);
    if (F.tied(B)) chips.push('The web holds your off-hand');
    $('.chips').innerHTML = chips.map((c) => `<span>${c}</span>`).join('');
  }
  // How a hit looks: magic and arrows fly over from where you stand
  const afar = { arcane: 'spark', ranged: 'arrow' }, flies = ['fireball', 'star', 'chain', 'dragon'];
  function shoot(id, low = false) {
    const el = document.createElement('span'); el.className = 'shot' + (low ? ' low' : ''); el.innerHTML = A.icon(id);
    $('.floats').append(el); setTimeout(() => el.remove(), 320);
  }
  function burst(id) { // the picture of the skill, over the enemy
    const el = document.createElement('span'); el.className = 'burst'; el.innerHTML = A.icon(id);
    $('.foe').append(el); setTimeout(() => el.remove(), 700);
  }
  function act2(el, cls, ms) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
  const quake = () => act2($('.stage'), 'quake', 500);

  /* ---------- its turn: every blow is a quick question ---------- */
  async function enemyTurn(att, t) {
    if (att.kind !== 'none') {
      phase = 'dodge'; clock.stop(); paintPots(); paintPlate();
      const asked = att.blows.some((b) => !b.misses), key = att.sure ? 'sure' : 'dodge';
      if (asked && !hero.seen[key]) {
        await ask(att.sure ? `<h2>This one always hits</h2><p>There is no getting out of the way of ${att.name.toLowerCase()}. But a right answer still helps: it takes away half of the damage.</p><p>Head gear against ${att.el} does more. The question gets a little harder, but a right answer keeps all of it away, and even a wrong one halves it.</p><div class="row"><button class="main" data-pick="ok" autofocus>I'm ready</button></div>`
          : `<h2>Dodge!</h2><p>Every blow is a quick question with four answers. ${att.seconds ? `You have about ${att.seconds.toFixed(1)} seconds for each` : 'Take all the time you need'}.</p>
        <p>Tap the answer, or press its number, 1 to 4. If nothing hits you, that is a perfect dodge${F.st(B).kind === 'melee' ? ', and your next melee hit does 30% more' : ''}.</p><div class="row"><button class="main" data-pick="ok" autofocus>I'm ready</button></div>`);
        if (t !== run) return;
        hero.seen[key] = true;
      }
      part('quick'); $('.quick').innerHTML = `<p class="warn">${B.foe.name} attacks!</p><p class="sum">Get ready</p>`; sounds.alarm();
      await sleep(900); if (t !== run) return;
      await blows(att, t); if (t !== run || hero.hp <= 0) return;
    }
    await play(F.done(B, att));
    if (t === run) phase = 'wait';
  }
  async function blows(att, t) {
    const box = $('.quick'), n = att.blows.length; let first = true;
    for (let i = 0; i < n; i++) {
      const b = att.blows[i], head = att.sure ? `${att.name}: ${b.damage}` : `Blow ${i + 1} of ${n}: ${b.damage}`;
      if (b.misses) {
        box.innerHTML = `<p class="warn">Blow ${i + 1} of ${n}</p><p class="sum">It misses</p>`;
        act('foe', 'lunge'); float('me', b.misses, 'heal'); sounds.dodge();
        await sleep(650); if (t !== run) return;
        continue;
      }
      const q = Q.question(att.step, att.sure ? null : B.foe.place, att.gone + (first ? att.first : 0)); first = false;
      const good = await quickSolve(box, q, att.seconds + (q.words && att.seconds ? 0.6 : 0), head); if (t !== run) return;
      act('foe', 'lunge');
      await play(F.take(B, att, i, good)); if (t !== run) return;
      if (!good) await showRight(q, i + 1 < n && hero.hp > 0 && !B.over ? 'Next blow' : 'Go on');
      if (t !== run || hero.hp <= 0 || (B.over && B.over !== 'burst')) return;
    }
  }
  let quickAnswer = null;
  function quickSolve(box, q, seconds, head) {
    return new Promise((done) => {
      box.innerHTML = `<p class="warn">${head}</p><p class="sum ${q.words ? 'words' : ''}">${q.text}${q.text.includes('?') ? '' : ' = ?'}</p>
        <div class="track" ${seconds ? '' : 'hidden'}><div class="fill"></div></div><div class="picks n${q.choices.length}">${q.choices.map((c, i) => `<button data-quick="${i}"><kbd>${i + 1}</kbd>${c}</button>`).join('')}</div><div class="after"></div>`;
      const end = (i) => {
        if (!quickAnswer) return;
        quickAnswer = null; quickClock.stop();
        $$('[data-quick]').forEach((b) => { const v = +b.dataset.quick; b.disabled = true; if (q.choices[v] === q.answer) b.classList.add('right'); else if (v === i) b.classList.add('wrong'); });
        done(i !== null && q.choices[i] === q.answer);
      };
      quickAnswer = (i) => { if (i >= 0 && i < q.choices.length) end(i); };
      refit();
      if (seconds) quickClock.start(seconds, () => end(null));
    });
  }
  // What it would have been. It stays until you go on
  function showRight(q, label) {
    const box = $('.quick'), is = `<span class="is">${q.answer}</span>`;
    $('.sum', box).innerHTML = q.words ? `${q.text} ${is}` : q.text.includes('?') ? q.text.replace('?', is) : `${q.text} = ${is}`;
    return reading($('.after', box), label);
  }

  /* ---------- after a fight ---------- */
  async function win() {
    const t = run, { foe, kind, section } = B, fled = B.over === 'fled', p = F.purse(B), s = R.stats(hero);
    phase = 'wait'; clock.stop(); part(''); $('.foe').classList.add('gone'); if (fled) sounds.dodge(); else sounds.win();
    await sleep(1100); if (t !== run) return;
    const pay = kind ? R.payExtra(hero, section, D.endless[kind === 'hunt' ? 'wisp' : foe.big ? 'big' : 'small']) : { xp: foe.xp }, gold = p.gold + p.back + p.carried + p.each;
    const found = foe.guardian && !kind ? R.loot(hero, foe) : [];
    hero.gold += gold; hero.beaten++;
    if (s.does.after) hero.hp = Math.min(s.hp, hero.hp + s.does.after);
    const ups = R.gainXP(hero, pay.xp); let fire = '';
    if (!kind) {
      if (foe.guardian) delete (hero.worn || {})[foe.id];
      hero.way++; hero.next = null; hero.atCamp = hero.way % 8 === 0 && hero.way < R.STEPS; fire = campfire();
      if (hero.way >= R.STEPS) hero.won = true;
    }
    save(); paintHud();
    const place = D.sections[section].name, more = [p.back && `${p.back} of it was yours`, p.carried && `${p.carried} it still carried`].filter(Boolean);
    const gains = [pay.xp && `+${pay.xp} XP`, gold && `+${gold} gold${more.length ? ` (${more.join(', ')})` : ''}`, fled && 'It took its gold with it'].filter(Boolean);
    const head = `<h2>${foe.name} ${fled ? 'ran off' : foe.boss ? 'sinks into the black water' : kind === 'hunt' ? 'goes out' : 'is beaten'}</h2><ul class="gains">${gains.map((g) => `<li>${g}</li>`).join('')}</ul>
      ${pay.last ? `<div class="lesson used"><b>That was the last XP in ${place}</b><p>Hunts and endless mode here have given all the XP they had, a quarter on top of what the road gives. They still pay gold, and you can always beat your record.</p></div>` : ''}`;
    if (pay.last) sounds.alarm();
    if (kind === 'endless') { await nextInRun(head, pay, gold, ups); return; }
    if (!found.length) await ask(`${head}${fire}<div class="row"><button class="main" data-pick="ok" autofocus>${kind ? 'Back to camp' : 'Step forward'}</button></div>`);
    else {
      const pick = await ask(`${head}<p>Take one thing it was guarding:</p><div class="cards three">${found.map((f, i) => {
        const it = f.item ? I.byId[f.item] : D.potions[f.potion];
        return `<button class="card loot gearcard" data-pick="${i}">${f.item ? A.gearIcon(hero, f.item) : A.icon(f.potion)}<h3 class="${f.item ? `r${it.rarity}` : ''}">${f.count > 1 ? `${f.count} × ` : ''}${it.name}</h3><p>${f.item ? gearLine(it) : it.line}</p>${f.item ? nowLine(f.item) : '<p class="then">Potion</p>'}</button>`;
      }).join('')}</div>`, { cls: 'wide' });
      const f = found[+pick];
      if (f.item) await gain(f.item); else hero.potions[f.potion] += f.count;
    }
    await levelUps(ups);
    if (foe.guardian || kind) R.rest(hero); // a camp is next
    save();
    if (kind) showCamp(); else if (foe.boss) { showMap(); ending(); } else showMap();
  }

  /* ---------- endless mode: one creature after another in a place you have reached ---------- */
  const mathText = (t) => t.replace(/x/g, '<i>x</i>').replace(/²/g, '<sup>2</sup>');
  async function showEndless() {
    const now = R.sectionOf(hero.way);
    const pick = await ask(`<h2>Endless mode</h2><p>Pick a place and fight its creatures, one after another, for as long as you can stand. They get a little tougher each time, and you get some health back after each one. If you fall, you only lose the run.</p>
      <div class="cards four places">${D.sections.map((s, i) => {
        const left = R.extraLeft(hero, i), best = hero.extra[i].best;
        return `<button class="card" data-pick="${i}" ${i > now ? 'disabled' : ''}><span class="pair">${A.enemy[s.small]()}${i > now || s.big === 'hydra' ? '' : A.enemy[s.big]()}</span><h3>${s.name}</h3>${i > now ? '<p>Your road has not come this far yet.</p>' : `<p>Six kinds of creatures, and every fourth time ${D.enemies[s.big].name.replace('The ', 'the ')}</p><p>Problems like <span class="eqs">${mathText(s.like)}</span></p><p class="${left.none ? 'gone' : ''}">${left.none ? 'No more XP, but gold' : `Still to earn: ${left.xp} XP. Gold never runs out`}</p><p>${best ? `Your best run: ${best}` : 'No run yet'}</p>`}</button>`;
      }).join('')}</div><div class="row"><button data-pick="no">Not now</button></div>`, { cls: 'wide', cancel: true });
    if (!pick || pick === 'no') return;
    for (const [id, s] of Object.entries(D.spells)) if (s.section <= +pick && !hero.seen['spell_' + id]) { await ask(lessonHTML(id, true)); hero.seen['spell_' + id] = true; }
    R.rest(hero); save();
    E = { section: +pick, beaten: 0, xp: 0, gold: 0, best: hero.extra[+pick].best, next: R.meet(+pick, hero) };
    startFight('endless');
  }
  async function nextInRun(head, pay, gold, ups) {
    const t = run, book = hero.extra[E.section], max = R.stats(hero).hp;
    E.beaten++; E.xp += pay.xp; E.gold += gold; book.best = Math.max(book.best, E.beaten);
    const got = Math.min(max - hero.hp, Math.round(max * D.endless.heal)); hero.hp += got; E.next = R.meet(E.section, hero);
    save(); paintHud();
    const note = `<p>${E.beaten} beaten in this run${E.beaten > E.best ? `, ${E.best ? 'your best so far' : 'and counting'}` : `. Your best is ${E.best}`}.${got ? ` You catch your breath: +${got} health.` : ''}</p>`;
    if (ups || hero.free) { await ask(`${head}<div class="row"><button class="main" data-pick="ok" autofocus>Go on</button></div>`); await levelUps(ups); head = ''; }
    for (;;) {
      const next = R.endlessFoe(E.section, E.beaten, hero, E.next);
      const pick = await ask(`${head}${note}<div class="lesson"><b>Next: ${next.name}</b>${facts(next)}</div>
      <div class="row"><button class="main" data-pick="go" autofocus>Fight on</button><button data-pick="gear">Change gear</button><button data-pick="stop">Stop here</button></div>`, { cls: 'wide' });
      if (t !== run) return;
      if (pick === 'gear') { await showBag(); continue; }
      if (pick === 'go') { startFight('endless'); return; }
      break;
    }
    R.rest(hero); save(); showMap();
  }

  /* ---------- levels: every one brings a point ---------- */
  async function levelUps(n) {
    for (; n > 0; n--) {
      const level = hero.level - n + 1, fresh = skillsOf(hero.cls).filter(([, a]) => a.level === level);
      await givePoint(`<h2>Level ${level}</h2>${fresh.map(([id, a]) => `<div class="lesson new">${A.icon(id)}<div><b>New skill: ${a.name}</b><p>${moveLine(a)}. Costs ${a.cost} ${classOf().power.name}.</p></div></div>`).join('')}<p>+${K.levelHP} health and +${K.levelAttack} attack, and one point to put where you like.</p>`);
    }
    while (hero.free > 0) await givePoint(`<h2>${hero.free === 1 ? 'You have a point to give' : `You have ${hero.free} points to give`}</h2>`);
  }
  async function givePoint(head) {
    if (hero.free < 1) return;
    const s = R.stats(hero), pick = await ask(`${head}<div class="cards fivepoints">${Object.entries(D.stats).map(([id, x]) => `<button class="card" data-pick="${id}"><h3>${x.name}</h3><strong>${s[id]} → ${s[id] + 1}</strong><p>${x.line}</p></button>`).join('')}</div>`, { cls: 'wide' });
    R.givePoint(hero, pick); save(); paintHud();
  }

  async function fall() {
    const t = run, guard = B && !B.kind && B.foe.guardian ? B.foe : null;
    phase = 'wait'; clock.stop(); quickClock.stop(); hero.tally.falls++;
    if (guard) { hero.worn = hero.worn || {}; hero.worn[guard.id] = (hero.worn[guard.id] || 0) + 1; }
    R.rest(hero); hero.atCamp = true; save();
    const camp = D.sections[R.sectionOf(hero.way)].camp;
    if (E) await ask(`<h2>Your run ends here</h2><p>You beat ${E.beaten} ${E.beaten === 1 ? 'creature' : 'creatures'} in ${D.sections[E.section].name}${E.beaten > E.best ? ', and that is your best run there' : E.best ? `. Your best there is ${E.best}` : ''}.</p>${E.xp || E.gold ? `<ul class="gains"><li>+${E.xp} XP and +${E.gold} gold in all, and you keep it</li></ul>` : ''}<p>You wake up by the fire at ${camp}. Your journey stands where it was.</p><div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`);
    else await ask(`<h2>You wake up by the fire</h2><p>Someone carried you back to ${camp}. You keep your gold, your gear, your XP and every step of road you restored.</p>${guard ? `<p>${guard.name} is worn out as well. Next time it starts with ${R.guardian(guard.id, hero).worn}% less health.</p>` : ''}
      <p>The camp has a shop, and there are wisps to hunt and creatures to fight if you want to grow stronger first.</p><div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`);
    if (t === run) showCamp();
  }
  // What happened to a journey from before the longer road
  const grown = () => ask(`<h2>The forest has grown</h2><p>${nameOf(hero)}'s journey goes on at the same place, but the road is longer now: ${R.STEPS} steps, with a creature behind every other bend.</p>
    <ul class="gains"><li><b>Fights go in turns.</b> Choose a skill or a normal attack first, then solve one problem on one clock.</li><li><b>Your gear</b> became its nearest match, and there are 339 things to find now. Look into your bag.</li><li><b>What you trained</b> became points in your five stats, and every new level brings one more.</li></ul>
    <div class="row"><button class="main" data-pick="ok" autofocus>Go on</button></div>`, { cls: 'wide' });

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
        ${busy ? '<button data-pick="book">Skills and math moves</button>' : '<button data-pick="story">Read the story again</button>'}${canFull ? `<button data-pick="full">${fullWord()}</button>` : ''}<button data-pick="sound">Sound: ${prefs.sound ? 'on' : 'off'}</button><button data-pick="pace">Pace: ${R.pace(hero).name}</button>
        ${busy ? `<button data-pick="leave">${E ? 'End this run' : B && B.kind ? 'Leave the hunt' : 'Leave, and start this step over later'}</button>` : ''}<button data-pick="title">Save and go to the title</button></div>${busy ? '<p class="small">A new pace counts from the next problem.</p>' : ''}${net.on ? `<p class="small" data-online>${onlineText()}</p>` : ''}`, { cls: 'veil', cancel: true });
      if (pick === 'book') await showBook();
      else if (pick === 'sound') { prefs.sound = !prefs.sound; store.set(PREFS, prefs); sounds.gold(); }
      else if (pick === 'full') { await goFull(); }
      else if (pick === 'pace') { const all = Object.keys(D.paces); hero.pace = all[(all.indexOf(hero.pace) + 1) % all.length]; save(); if (mode === 'camp') paintCamp(); }
      else {
        if (busy && hero.hp <= 0 && (pick === 'leave' || pick === 'title')) { fall(); return; }
        if (pick === 'leave') { if (E) R.rest(hero); else hero.atCamp = hero.way % 8 === 0; save(); showMap(); }
        if (pick === 'story') { showStory(mode === 'camp' ? showCamp : showMap); return; }
        if (pick === 'title') { hero.atCamp = hero.atCamp || hero.way % 8 === 0; save(); showTitle(); }
        break;
      }
    }
    if (phase === 'answer' && $('.answer input')) $('.answer input').focus({ preventScroll: true });
  }

  /* ---------- clicks and keys ---------- */
  const doors = {
    title: showTitle, map: showMap, camp: showCamp, go: goOn, bag: showBag, book: showBook, menu: showMenu, ending, showme: showMe, help: callHelp,
    hunt: () => startFight('hunt'), endless: showEndless, blank, useboth: () => go(chosen),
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
    else if (d.choose !== undefined) pickAttack(d.choose);
    else if (d.vision) pickVision(+d.vision);
    else if (d.easy && easyAnswer) easyAnswer(+d.easy);
    else if (d.quick && quickAnswer) quickAnswer(+d.quick);
    else if (d.buy) buy(d.buy, false);
    else if (d.potion) buy(d.potion, true);
    else if (d.wear || d.off || d.leaf !== undefined) dressUp(d, paintCamp);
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
    if (quickAnswer) { e.preventDefault(); quickAnswer(+e.key - 1); }
    else if (phase === 'turn') { const b = $$('.turn [data-choose]')[+e.key - 1]; if (b && !b.disabled) { e.preventDefault(); pickAttack(b.dataset.choose); } }
    else if (phase === 'choose') { const id = R.spellsKnown(hero)[+e.key - 1]; if (id) { e.preventDefault(); cast(id); } }
  });

  const tiles = A.tiles();
  document.documentElement.style.setProperty('--wood', `url(${tiles.wood})`);
  document.documentElement.style.setProperty('--grass', `url(${tiles.grass})`);

  window.TU_Game = { get hero() { return hero; }, get fight() { return B; }, get problem() { return T; }, get phase() { return phase; }, get mode() { return mode; }, clock, quickClock, net, showTitle, showMap, showCamp, helpNow: callHelp, fit, save, repaint() { paintPals(); paintPlate(); paintHud(); paintTurn(); paintPots(); } };
  showTitle();
  if (net.on) net.sync();
})();
