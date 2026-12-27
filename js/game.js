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
  // Journeys begun on a page for trying things out, which kept them apart, move in here as long as there is room
  try {
    for (const k of Object.keys(localStorage).filter((x) => /^theunknown\.[a-z]+\.save(\.\d)?$/.test(x)).sort()) {
      const h = store.get(k), n = emptySlot(); if (!n) break;
      if (R.revive(h)) { store.set(keyOf(n), h); if (journey(n)) store.drop(k); }
    }
  } catch { /* nothing can be saved here */ }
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
  const speaker = () => (audio = audio || new (window.AudioContext || window.webkitAudioContext)());
  function tone(notes, type = 'triangle', loud = 0.09) {
    if (!prefs.sound) return;
    try {
      speaker();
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

  /* ---------- music: every place has its tune, slower in camp and with drums in a fight; the guardians have their own (js/music.js) ---------- */
  const music = TU_Music.player(() => { try { return speaker(); } catch { return null; } });
  // Someone who had turned the sounds off before there was music gets none until they ask for it
  const musicOn = () => (prefs.music === undefined ? prefs.sound : prefs.music);
  const musicWord = () => `Music: ${musicOn() ? 'on' : 'off'}`;
  function switchMusic() { prefs.music = !musicOn(); store.set(PREFS, prefs); music.turn(prefs.music); }
  function tuneNow() {
    if (!hero || mode === 'title' || mode === 'story') return 'camp0';
    const camp = 'camp' + hero.camp, road = 'road' + (E ? E.section : R.sectionOf(hero.way));
    if (mode === 'camp') return camp;
    if (mode !== 'fight' || !B) return road;
    if (B.closed) return !E && hero.atCamp ? camp : road;
    return TU_Music.TUNES[B.foe.id] ? B.foe.id : 'fight' + B.section;
  }
  let calmTill = 0;
  let playTune = (now) => {
    // while a problem is open the music steps back, and a moment longer, so that it doesn't jump between two of them
    if ((mode === 'fight' || mode === 'road') && (['choose', 'answer', 'rage'].includes(phase) || (T && phase !== 'dodge' && unread()))) calmTill = now + 900;
    music.set({ calm: now < calmTill, heads: B && B.foe.heads ? (B.show ? B.show.heads : B.heads) : 9 });
    music.play(tuneNow());
  };
  music.turn(musicOn());
  for (const what of ['pointerup', 'click', 'keydown']) document.addEventListener(what, () => music.wake(), true);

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
    paintPlain(); try { playTune(now); } catch { playTune = () => {}; } // the game goes on without music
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
  let perfectFor = 0; // seconds of this question that still make a perfect dodge
  const quickClock = Clock((c) => {
    const f = $('.quick .fill'), bar = $('.timer .track'); if (f) f.style.transform = `scaleX(${c.part()})`;
    if (bar) { bar.dataset.perfect = +(perfectFor > 0 && c.total - c.left <= perfectFor); $('.timer .left').textContent = `${c.left.toFixed(1)} s`; }
  });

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
  function ask(html, { cls = '', cancel = false, form = null, work = {}, open: prepare = null } = {}) {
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
      document.body.append(box); if (prepare) prepare(box);
      box.showModal(); fitSheet(box);
      const first = box.querySelector('[autofocus]'); if (first) first.focus({ preventScroll: true });
      box.scrollTop = 0;
    });
  }

  /* ---------- the bar at the top ---------- */
  // The colors of the class: its power bar and its help
  const dress = (cls) => D.classes[cls].colors.forEach((c, i) => document.documentElement.style.setProperty(['--power', '--power-lit', '--power-dark'][i], c));
  // How the power fills up, and what a skill does. Without a timer there is nothing Swift.
  const getsLine = () => { const p = classOf().power, s = R.stats(hero); return `Rested from a bed you start with ${s.does.mantle ? s.most : Math.min(s.most, K.startBy[0] + (s.does.start || 0))} ${p.name}, and with less from fight to fight. Your next fight starts with ${half(s.start)}. You can hold ${s.most}. A normal attack brings ${K.earnNormal}, a skill ${K.earnSkill}, and you get ${p.when === 'dodge' ? 'more' : '1 more'} ${(!R.timed(hero) && p.free) || p.more}.`; };
  const half = (n) => (n ? F.half(n) : '0'); // energy can be a half
  const moveLine = (m) => (hero && !R.timed(hero) && m.free) || m.line;
  const hudHTML = () => dress(hero.cls) || `<header class="hud">
      <div class="who"><b>${nameOf(hero)}</b><span class="lvl"></span></div>
      <div class="bars"><div class="bar hp"><i></i><span></span></div><div class="bar xp"><i></i><span></span></div><div class="bar fury" title="${getsLine()} It pays for your skills and for ${classOf().help.name}."><i></i><span></span></div></div>
      <div class="purse" title="Gold">${A.icon('coin')}<span></span></div>
      <nav><button data-do="bag">Bag</button><button data-do="book">Skills</button><button data-do="beasts">Monsters</button><button data-do="menu">Menu</button>${fullButton()}</nav>
    </header>`;
  function paintHud() {
    const hud = $('.hud'); if (!hud) return;
    const s = R.stats(hero), need = R.xpNeeded(hero.level), hp = Math.max(0, B && B.show ? B.show.me : hero.hp);
    $('.lvl', hud).innerHTML = `Level ${hero.level}${hero.name ? `<span class="cls"> ${D.classes[hero.cls].name}</span>` : ''}`;
    $('.hp i', hud).style.width = `${Math.min(1, hp / s.hp) * 100}%`;
    $('.hp span', hud).textContent = `${hp} / ${s.hp} health`;
    $('.xp i', hud).style.width = `${(hero.xp / need) * 100}%`;
    $('.xp span', hud).textContent = `${hero.xp} / ${need} XP`;
    $('.purse span', hud).textContent = hero.gold < 0 ? `−${-hero.gold}` : hero.gold; $('.purse', hud).classList.toggle('debt', hero.gold < 0); $('.purse', hud).title = hero.gold < 0 ? `You owe ${-hero.gold} gold` : 'Gold';
    const busy = mode === 'fight' || mode === 'road';
    $('.bar.xp', hud).hidden = busy; $('.bar.fury', hud).hidden = !busy;
    $('.fury i', hud).style.width = `${(hero.fury / s.most) * 100}%`;
    $('.fury span', hud).textContent = `${half(hero.fury)} / ${s.most} ${classOf().power.name}`;
    $('[data-do="bag"]', hud).disabled = busy; $('[data-do="book"]', hud).disabled = busy;
  }

  /* ---------- title and class ---------- */
  function showTitle() {
    run++; mode = 'title'; clock.stop(); quickClock.stop();
    const now = lastPlayed(), old = now && now.h, count = journeys().filter((j) => j.h).length;
    app.innerHTML = `<main class="title">${A.scene(0, 3)}${fullButton('corner')}<button type="button" class="full corner left" data-do="music">${musicWord()}</button>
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
    const earlier = R.isEarlier(old), short = R.isOld(old); // from before wounds stayed and gear wore out; from before the longer road
    hero = R.revive(old);
    if (!hero) { showTitle(); return; }
    if (earlier) { const t = run; await changed(short); if (t !== run) return; save(); }
    if (!hero.name) { // a journey from before heroes had names
      hero.name = await ask(`<h2>What is your ${classOf().name} called?</h2><form class="person">${nameField()}<div class="row"><button class="main">That's the name</button></div></form>`, { form: readName });
      save();
    }
    const worn = R.settlePending(hero); if (worn) save(); // the page was closed in the middle of a fight
    stoodAt = placeOf();
    if (worn && (worn.broke.length || worn.weak.length)) await ask(`<h2>Your last fight was cut short</h2><p>You are back on the road, with the wounds you had. The wear on your gear counts too.</p>${gearHTML(worn)}<div class="row"><button class="main" data-pick="ok" autofocus>Go on</button></div>`, { cls: 'fightend' });
    if (hero.free) await levelUps(0);
    if (hero.seen.story) showMap(); else showStory(firstSteps);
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
  const whatIsSaved = 'your hero\'s name, class, level, gear and steps, your right and wrong answers, a short log of your last 40 fights, how long you played and when';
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
      <p><b>If you save online,</b> your save progress and info go into a Google Sheet. It belongs to the maker of this game, who can read it. Saved there: ${whatIsSaved}. The log helps to find out what is too hard or too easy.</p>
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
        <section class="card pages">${Object.entries(D.classes).map(([id, c]) => `<section class="about" data-about="${id}"><div><p>${c.line}</p>${pointsHTML(c.points)}<p><b>${c.trait.name}:</b> ${c.trait.line}.</p><p class="small">${K.baseHP + c.points.fort * K.perFort} health. Skills cost ${c.power.name}. Every hit brings some, and you get ${c.power.when === 'dodge' ? 'more' : '1 more'} ${c.power.more}.</p></div>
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
      stoodAt = 0; save(); showStory(firstSteps);
    });
    fit();
    if (!touch.matches) $('[name=hero]').focus({ preventScroll: true });
  }

  /* ---------- the story: a few pages, once per journey, and again from the menu ---------- */
  // Before the very first step: what is new, in short
  async function firstSteps() { await showRules('first'); showMap(); }
  // A hero from before these rules: what happened to them, and then the rules themselves
  async function changed(short) {
    await ask(`<h2>The forest has new rules</h2><p>${nameOf(hero)}'s journey goes on at the same place, with the same level, gold and gear. But the road is harder now.</p>
      <ul class="gains"><li><b>You start rested,</b> and everything you own is as good as new.</li><li><b>Wounds stay</b> until you pay for a bed, and gear wears out.</li>${R.timed(hero) ? '<li><b>Dodging</b> is different: only a quick right answer keeps everything away.</li>' : ''}${short ? `<li><b>The road is longer:</b> ${R.STEPS} steps. Your gear became its nearest match, and what you trained became points in your stats.</li>` : ''}${net.on ? '<li><b>Saved online too from now on:</b> a short log of your last 40 fights. It helps to find out what is too hard or too easy.</li>' : ''}</ul>
      <div class="row"><button class="main" data-pick="ok" autofocus>Show me the rules</button></div>`, { cls: 'wide' });
    await showRules('changed');
  }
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
    const w = R.spot(hero);
    if (w >= R.STEPS && !hero.atCamp) return spotOf(R.STEPS - 1);
    if (hero.atCamp || w % 8 === 0) return R.sectionOf(w) * 10;
    return R.atFire(w) ? R.sectionOf(w) * 10 + 5 : spotOf(w - 1);
  };
  const marks = D.steps.map((s) => s.enemy || (s.kind === 'beast' ? 'beast' : 'road'));
  const energy = () => classOf().power.name;
  // The names of its effects, with what they do
  const fxLine = (k) => D.effects[k].line.replace('{power}', energy());
  const fxHelps = (k) => D.effects[k].helps.replace('{power}', energy());
  // What is next: a creature that came back and is in the way, or the place where the road goes on
  function nextUp() {
    const back = R.ahead(hero)[0], at = back ? back.at : hero.way, step = D.steps[at]; if (!step) return null;
    if (!back && step.kind === 'road') return { at, name: step.name, text: step.scene, button: 'Go on' };
    if (!back && step.kind === 'fight') return { at, name: step.name, text: D.enemies[step.enemy].intro, button: 'Fight' };
    const w = back || R.waiting(hero), foe = R.foe(w.id, hero, w.fx), map = R.stats(hero).does.map;
    if (!back) save();
    return { at, name: map ? foe.name : foe.plain, text: `${back ? 'This one is back, and it is in your way.' : 'Something is in your way.'} ${map && foe.fx.length ? foe.fx.map(fxLine).join('. ') + '.' : foe.intro}`, button: 'Fight' };
  }
  const startLine = () => `Your next fight starts with ${half(R.stats(hero).start)} ${energy()}.`;
  function showMap() {
    setTimeout(quietMoment, 500);
    run++; mode = 'map'; clock.stop(); quickClock.stop(); B = null; T = null; E = null;
    const at = placeOf(), spot = R.spot(hero), up = nextUp(), here = D.sections[R.sectionOf(spot)].camp, fire = hero.atCamp ? 0 : R.bedPrice(hero);
    const again = R.returned(hero).map((b) => { const [x, y] = A.stand(spotOf(b.at)); return `<div class="again" style="left:${x}%;top:${y}%" title="${D.enemies[b.id].name}, back again">${A.enemy[b.id]()}</div>`; }).join('');
    app.innerHTML = hudHTML() + `<main class="mapscreen"><div class="mapwrap">${A.map(hero.way, stoodAt, A.hero(hero, 0.5), marks).replace(/<\/div>$/, `${again}</div>`)}</div>
      <div class="next"><div><h1>${up ? up.name : 'Factor Forest is whole again'}</h1>
        <p>${up ? `Step ${up.at + 1} of ${R.STEPS}. ${up.text}` : 'Every step of the road is restored. The road on to the Root Caverns is not built yet.'}</p><p class="small">${startLine()}${fire ? ' A campfire burns here.' : ''}</p></div>
        <div class="row">${up ? `<button class="main" data-do="go">${up.button}</button>` : '<button class="main" data-do="ending">See your journey</button>'}
          ${fire ? `<button data-do="sleep" ${rested() ? 'disabled' : ''}>${rested() ? 'You are rested' : `Sleep by the fire: ${fire} gold`}</button>` : ''}${hero.guest && !hero.atCamp ? `<button data-do="guest">Talk to the ${hero.guest.who === 'trader' ? 'trader' : 'adventurer'}</button>` : ''}
          <button data-do="camp">${hero.atCamp ? `Enter ${here}` : `Back to ${here}`}</button>${hero.way >= 8 ? '<button data-do="camps">Other camps</button>' : ''}<button data-do="endless">Endless mode</button></div></div></main>`;
    paintHud();
    const walker = $('.walker'), [x, y] = A.stand(at);
    fit();
    if (at !== stoodAt) requestAnimationFrame(() => requestAnimationFrame(() => { walker.style.left = `${x}%`; walker.style.top = `${y}%`; }));
    stoodAt = at;
    $('.next .main').focus({ preventScroll: true });
  }
  async function goOn() {
    const first = R.ahead(hero)[0], step = D.steps[first ? first.at : hero.way];
    if (!step) return;
    const fresh = Object.entries(D.spells).find(([id, s]) => s.section === R.sectionOf(hero.way) && !hero.seen['spell_' + id]);
    if (fresh) { await ask(lessonHTML(fresh[0], true)); hero.seen['spell_' + fresh[0]] = true; }
    R.setOut(hero);
    if (first) { startFight('back', first); return; }
    hero.guest = null; // whoever stood here goes their own way
    if (step.kind === 'road') startRoad(step); else startFight();
  }

  /* ---------- walking to a camp ---------- */
  const walkRule = 'Every creature you beat on that stretch may have returned: 15 in 100 for the first one, and after each one that did, the next is only half as likely. Guardians never come back.';
  async function toCamp(c = R.sectionOf(R.spot(hero))) {
    let came = 0;
    if (!hero.atCamp || c !== hero.camp) {
      if (c * 8 < R.spot(hero) && !hero.seen.back) {
        const pick = await ask(`<h2>Back to ${D.sections[c].camp}?</h2><p>${walkRule}</p><p>What is back stands in your way when you go on.</p><div class="row"><button class="main" data-pick="yes" autofocus>Walk back</button><button data-pick="no">Stay here</button></div>`, { cancel: true });
        if (pick !== 'yes') return;
        hero.seen.back = true;
      }
      came = R.walkTo(hero, c);
    }
    showCamp(came);
  }
  async function showCamps() {
    const can = R.camps(hero), mine = R.sectionOf(hero.way), first = R.ahead(hero)[0], jobs = R.fixes(hero);
    const pick = await ask(`<h2>Which camp?</h2><p>Every camp has beds and a smith. Things to buy, wisps to hunt: only in the last one. ${walkRule}</p>
      <div class="cards four camps">${D.sections.map((s, i) => {
        const wait = jobs.filter((f) => f.camp === i), ready = wait.filter((f) => f.ready).length, no = i > mine ? 'Your road has not come this far yet.' : !can.includes(i) ? `${D.enemies[first.id].name} stands in the way.` : '';
        return `<button class="card" data-pick="${i}" ${no ? 'disabled' : ''}><h3>${s.camp}</h3><p>${s.name}</p>${no ? `<p>${no}</p>` : `<p>A bed costs ${D.places[i].bed} gold</p>`}${wait.length ? `<p class="then">${ready ? `${ready} repaired ${ready === 1 ? 'thing waits' : 'things wait'} for you` : 'The smith is still at work for you'}</p>` : ''}${hero.atCamp && hero.camp === i ? '<p class="then">You are here</p>' : ''}</button>`;
      }).join('')}</div><div class="row"><button data-pick="no">Not now</button></div>`, { cls: 'wide', cancel: true });
    if (pick && pick !== 'no') { hero.seen.back = true; toCamp(+pick); }
  }
  // Nothing a bed could do for the hero
  const rested = () => hero.hp >= R.stats(hero).hp && !hero.tired && !R.fixes(hero).some((f) => !f.ready);
  const owes = () => (hero.gold < 0 ? ` You owe ${-hero.gold} gold now.` : '');
  async function sleepNow() {
    if (rested()) return;
    const cost = R.sleep(hero); if (!cost) return;
    sounds.power(); save();
    if (mode === 'camp') { campNote = `You slept in a bed, for ${cost} gold.`; paintCamp(); return; }
    await ask(`<h2>You slept by the fire</h2><p>It cost ${cost} gold.${owes()} Your health is full, and your next fight starts with ${half(R.stats(hero).start)} ${energy()}.</p><div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`);
    showMap();
  }

  /* ---------- math moves and skills ---------- */
  function lessonHTML(id, isNew) {
    const s = D.spells[id];
    return `<h2>${isNew ? 'New math move: ' : ''}${s.name}</h2><p class="mathname">${s.math}</p><p>Use it when: ${s.use}</p>
      <div class="lesson"><div class="eq">${s.lesson[0]}</div><p>${s.lesson[1]}</p><div class="eq">${s.lesson[2]}</div></div>
      ${isNew && id === 'uproot' ? `<div class="thing">${A.icon(helpIcon(classOf().help))}<div><b>${classOf().help.name}</b><p>${classOf().help.how}</p></div></div><div class="thing"><kbd>?</kbd><div><b>Plain words</b><p>Not sure what a problem wants? Rest your mouse on it, or tap it, and it says so in everyday words.${R.timed(hero) ? ' The clock waits while you read.' : ''}</p></div></div>` : ''}
      ${isNew ? '<div class="row"><button class="main" data-pick="ok" autofocus>Got it</button></div>' : ''}`;
  }
  const showBook = () => ask(tabbed([['fury', 'Your skills', `<h2>${energy()}</h2><p>${getsLine()}</p>${skillsOf(hero.cls).map(([id, a]) => moveRow(id, a, a.level > hero.level ? `level ${a.level}` : `${a.cost} ${energy()}`)).join('')}${moveRow(helpIcon(classOf().help), classOf().help, `${classOf().help.cost} ${energy()}`)}`],
      ...R.spellsKnown(hero).map((id) => [id, D.spells[id].name, lessonHTML(id)]),
      ['roots', 'Finding x', `<h2>Finding <i>x</i></h2><p>Once the left side is a product, it is zero when any part of it is zero. From (<i>x</i> − 2)(<i>x</i> + 5) = 0 you get <i>x</i> = 2 or <i>x</i> = −5.</p>`]], 'fury')
      + '<div class="row"><button class="main" data-pick="ok">Close</button></div>', { cls: 'wide book', cancel: true });

  /* ---------- how it works: told once, and always in the menu ---------- */
  function showRules(start = '') {
    const s = R.stats(hero), clocked = R.timed(hero), li = (list) => `<ul class="gains rules">${list.filter(Boolean).map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const pages = [
      ['r1', 'Dodging', li([`<b>Perfect:</b> the right answer ${clocked ? `in the first moment. The mark on the bar shows how long it lasts, ${secs(s.perfect)} and a bit for you now` : 'is always perfect for you, because you play without a timer'}. Nothing gets through.`, clocked && '<b>Right, but later:</b> half of the blow gets through. A shield takes some of that away as well.', '<b>Wrong or too late:</b> all of it. Your streak is gone, and your foot wear wears a little.',
        '<b>Armor</b> takes a little off every blow, whatever you answer.', '<b>More than half of an attack wrong:</b> you are staggered. In your next turn there is no Swift bonus, and every skill costs 1 more.', '<b>Some attacks always hit.</b> A right answer halves them, and the right head gear does more.'])],
      ['r2', 'Parrying', li(['Light weapons (daggers, knives, sickles and such) and light shields can parry any blow.', 'While you wear one, there is a second row of answers under the first: <b>the same answer, times a number</b>. That number is 6 with a common thing, 4 with an uncommon one, 3 with a rare one, and 2 from there on.', '<b>Parried:</b> the whole blow is blocked, and half of it hits the enemy. In the perfect moment it is 75%.', '<b>A missed parry</b> is a wrong dodge.', 'Every parry wears the thing you parry with a little.'])],
      ['r3', 'Wounds and beds', li(['<b>Wounds stay.</b> After a fight, a third of what it cost you comes back.', `Only a bed heals you: in a camp from ${D.places[0].bed} gold, and more by the campfire halfway through each place.`, 'You can walk back to a camp at any time, but creatures you have beaten may have returned meanwhile.', '<b>When you fall,</b> you wake up rested in a camp, and the bed has to be paid. If you don\'t have the gold, you owe it. Then you can still get beds and repairs, but nothing else.', `<b>${energy()}</b> runs down too: ${K.startBy[0]} at the start of the first fight after a bed, up to ${K.startBy[1]} in the second, up to ${K.startBy[2]} until the fifth, then none. Never more than you had left.`])],
      ['r4', 'Your gear', li(['<b>Everything wears out.</b> A weapon with every hit, armor and shields when an attack hurts you, foot wear with every wrong dodge, charms when they help you.', '<b>Below half,</b> its numbers count only three quarters. What it can do still works.', '<b>At nothing left it breaks,</b> but only when the fight is over.', 'A smith in any camp repairs things. From nearly broken to new costs 30% of the price. Something broken costs twice as much and takes until after your next fight or bed. Then you claim it in that camp.', 'You can sell things for up to 30% of their price.'])],
      ['r5', 'Hitting', li(['<b>All bonuses add up:</b> your skill, Swift 50%, your streak up to 30%, a counter 30%, a lucky hit 50%, Fire Root 100%.', clocked && `<b>Swift</b> is the first part of the time, ${Math.round(s.window * 100)}% for you now. Wits make it longer.`, 'After a perfect dodge or a parry, your next melee hit does 30% more.', 'A <b>second weapon</b> has damage of its own. It makes your first hit a little weaker, and counts only half for your streak.'])],
      ['r6', 'Creatures', li(['You find out what a creature can do by fighting it. The <b>Monsterpedia</b> keeps what you have seen, and hints at what you have not.', 'Some adventurers on the road know more than you.', '<b>Don\'t wait around:</b> after round 2, three turns in a row without even a try bring another one of its kind.', 'Hunts and endless mode pay until a place has nothing left to give. After that you are a <b>Tireless trainer</b> there: no health lost, no gear worn, nothing to earn.'])],
    ];
    return ask(`<h2>${start === 'changed' ? 'New rules' : 'How it works'}</h2>${start ? '<p>In short. You find all of it in the Menu, under How it works.</p>' : ''}${tabbed(pages, 'r1')}<div class="row"><button class="main" data-pick="ok">${start === 'first' ? 'Set out' : start ? 'Go on' : 'Close'}</button></div>`, { cls: 'wide book', cancel: true });
  }

  /* ---------- what the hero knows about creatures ----------
     Only what was seen, bit by bit. Where something is still to find out, there is a hint instead. */
  const knows = (id) => hero.book[id] || 0, W = R.KNOW;
  const blowsLine = (foe) => { const one = F.oneBlow(hero, foe); return foe.heads ? `Three heads bite together, for ${foe.damage} each.` : `${foe.blows} ${foe.blows === 1 ? 'blow' : 'blows'} of ${foe.damage} in every attack. With what you wear, a wrong dodge costs you ${one.wrong} and a right one ${one.right}.`; };
  function traits(foe) {
    const d = D.enemies[foe.id], b = knows(foe.id), list = [], deep = !!(d.sure || d.heals), special = foe.guardian && (deep ? b & W.special : b & W.attack);
    if (foe.wisp) list.push(d.trait); else if (special) list.push(d.trait);
    if (foe.guardian && b & W.helps) list.push(`<span class="small">Helps: ${d.helps}.</span>`); else if (foe.guardian && !R.full(hero, foe.id)) list.push(`<i>${d.clue}</i>`);
    if (foe.wrong && b & W.twist) list.push(`Watch your math moves: ${foe.wrong}.`);
    for (const k of foe.fx) { const n = hero.known[k] || 0; list.push(`${n > 1 || !(d.fx || []).includes(k) ? `<b>${D.effects[k].name}:</b> ` : ''}${n > 1 ? `${fxLine(k)}. ` : ''}${n > 2 ? `<span class="small">Helps: ${fxHelps(k)}.</span>` : `<i>${D.effects[k].clue}</i>`}`); }
    if (foe.flies) list.push(`<b>It flies:</b> melee weapons do ${K.flying} less with every right answer.`);
    return list;
  }
  function facts(foe) {
    const b = knows(foe.id), list = traits(foe);
    if (b & W.attack) list.unshift(blowsLine(foe));
    if (b & W.beaten) list.unshift(`${foe.max} health.`);
    if (!(b & W.attack)) list.unshift(foe.wisp ? 'Nobody knows how hard it hits.' : 'You don\'t know yet how it fights. You find out when you fight it.');
    if (foe.worn) list.push(`Still tired from last time: ${foe.worn}% less health.`);
    return `<ul class="gains">${list.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  }
  const bookOf = (place) => Object.keys(D.enemies).filter((id) => D.enemies[id].place === place && !D.enemies[id].wisp);
  let leafAt = { place: 0, id: null, page: 0 };
  // id: a creature to open right away
  async function showBeasts(id = null) {
    if (typeof id === 'string') leafAt = { place: D.enemies[id].place, id, page: 0 }; else if (leafAt.id === null) leafAt = { place: B ? B.foe.place : R.sectionOf(hero.way), id: B && !B.foe.wisp ? B.foe.id : null, page: 0 };
    const words = Object.keys(D.effects).filter((k) => hero.known[k]), PAGE = 8;
    const html = () => {
      const tabs = `<div class="tabs">${D.sections.map((s, i) => `<button type="button" data-book="${i}" aria-pressed="${leafAt.place === i}">${s.name}</button>`).join('')}<button type="button" data-book="4" aria-pressed="${leafAt.place === 4}">Words before a name</button></div>`;
      if (leafAt.place === 4) {
        const n = Math.max(1, Math.ceil(words.length / PAGE)), at = Math.min(leafAt.page, n - 1);
        return `${tabs}<div class="beasts words"><div class="list two">${words.slice(at * PAGE, at * PAGE + PAGE).map((k) => `<div class="thing"><div><b>${D.effects[k].name}</b><p>${hero.known[k] > 1 ? `${fxLine(k)}.` : ''} ${hero.known[k] > 2 ? `Helps: ${fxHelps(k)}.` : `<i>${D.effects[k].clue}</i>`}</p></div></div>`).join('') || '<p class="small">Some creatures have a word before their name, like Quick or Greedy. You have not met one yet.</p>'}</div>${n > 1 ? `<div class="leaves"><button type="button" data-bleaf="${at - 1}" ${at ? '' : 'disabled'} aria-label="Previous page">‹</button><span>${at + 1} of ${n}</span><button type="button" data-bleaf="${at + 1}" ${at < n - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div>` : ''}</div>`;
      }
      const ids = bookOf(leafAt.place), at = ids.includes(leafAt.id) ? leafAt.id : ids.find((x) => knows(x)) || ids[0], d = D.enemies[at], foe = d.guardian ? R.guardian(at, hero) : R.foe(at, hero), met = !!knows(at);
      return `${tabs}<div class="beasts"><div class="rack">${ids.map((x) => `<button type="button" class="${knows(x) ? '' : 'dark'}" data-beast="${x}" aria-pressed="${x === at}">${A.enemy[x]()}<span>${knows(x) ? D.enemies[x].name : '?'}</span></button>`).join('')}</div>
        <div class="entry"><h3>${met ? d.name : 'You have not met this one yet'}</h3>${met ? `<p>${d.intro}</p>${facts(foe)}${knows(at) & W.beaten ? `<p class="small">Its problems are like <span class="eqs">${mathText(D.sections[d.place].like)}</span></p>` : ''}<p class="then">${R.full(hero, at) ? 'You know everything about it.' : 'There is more to find out.'}</p>` : `<p>${d.guardian ? 'It guards the end of the place.' : 'It lives here somewhere.'}</p>`}</div></div>`;
    };
    const press = (e) => {
      const b = e.target.closest('.sheet [data-book], .sheet [data-beast], .sheet [data-bleaf]'); if (!b || b.disabled) return;
      if (b.dataset.book) leafAt = { place: +b.dataset.book, id: null, page: 0 }; else if (b.dataset.beast) leafAt.id = b.dataset.beast; else leafAt.page = +b.dataset.bleaf;
      const box = b.closest('dialog'); box.querySelector('.pedia').innerHTML = html(); fitSheet(box); sounds.crack();
    };
    document.addEventListener('click', press);
    await ask(`<h2>Monsterpedia</h2><div class="pedia">${html()}</div><div class="row"><button class="main" data-pick="ok">Close</button></div>`, { cls: `wide${mode === 'fight' || mode === 'road' ? ' veil' : ''}`, cancel: true });
    document.removeEventListener('click', press); leafAt.id = null;
  }

  /* ---------- the log of the fights: for whoever tests the rules ---------- */
  const endWord = { won: 'Won', fled: 'It ran off', lost: 'You fell', left: 'You left' }, kindWord = { '': '', back: 'came back', hunt: 'hunt', endless: 'endless', free: 'Tireless' };
  const logName = (x) => [...x.fx.filter((k) => !((D.enemies[x.foe] || {}).fx || []).includes(k)).map((k) => D.effects[k].name), D.enemies[x.foe] ? D.enemies[x.foe].name : '?'].join(' ');
  async function showLog() {
    const all = R.readLog(hero).reverse(), PAGE = 10; let at = 0;
    const text = ['Step\tKind\tCreature\tEnd\tRounds\tHealth before\tHealth after\tMost health\tPerfect\tRight\tWrong\tLate\tParried\tPerfect parries\tMissed parries\tSolved\tSwift\tMistakes\tEnergy at the start\tJoined\tHealth back\tGold\tLevel', ...all.slice().reverse().map((x) => [x.way + 1, kindWord[x.kind], logName(x), endWord[x.end], x.rounds, x.before, x.after, x.most, x.perfect, x.right, x.wrong, x.late, x.parry, x.sharp, x.missed, x.solved, x.swift, x.slips, x.energy, x.joined, x.back, x.gold, x.level].join('\t'))].join('\n');
    for (;;) {
      const rows = all.slice(at * PAGE, at * PAGE + PAGE), n = Math.max(1, Math.ceil(all.length / PAGE));
      const pick = await ask(`<h2>Your last ${all.length === 1 ? 'fight' : `${all.length || ''} fights`}</h2>${all.length ? `<table class="log"><tr><th>Step</th><th>Creature</th><th>Rounds</th><th>Health</th><th>Dodged perfectly, right, wrong</th><th>Parried</th><th>End</th></tr>${rows.map((x) => `<tr><td>${x.way + 1}</td><td>${logName(x)}${x.kind ? `, ${kindWord[x.kind]}` : ''}</td><td>${x.rounds}</td><td>${x.before} → ${x.after} of ${x.most}</td><td>${x.perfect}, ${x.right}, ${x.wrong + x.late + x.missed}</td><td>${x.parry + x.sharp || ''}</td><td>${endWord[x.end]}</td></tr>`).join('')}</table>` : '<p>No fights yet.</p>'}
        <p class="small">Your name is not in it. Copy it to send it along when something is too hard or too easy.</p><div class="row"><button class="main" data-pick="close" autofocus>Close</button>${all.length ? '<button data-copy-log>Copy all of it</button>' : ''}${n > 1 ? `<button data-pick="less" ${at ? '' : 'disabled'} aria-label="Newer">‹</button><span>${at + 1} of ${n}</span><button data-pick="more" ${at < n - 1 ? '' : 'disabled'} aria-label="Older">›</button>` : ''}</div>`, { cls: 'wide', cancel: true, open: (box) => { const b = box.querySelector('[data-copy-log]'); if (b) { b.dataset.copy = text; } } });
      if (pick === 'more') at++; else if (pick === 'less') at--; else return;
    }
  }

  /* ---------- bag and shop ---------- */
  const slots = { main: 'Main hand', off: 'Off-hand', chest: 'Chest', head: 'Head', feet: 'Feet', charm: 'Charm' };
  const kinds = Object.assign({ shop: 'For sale', repair: 'Repairs', sell: 'Sell' }, slots, { potions: 'Potions', you: 'Stats' });
  let shelf = 'main', leaf = 0; // the one that is open, and which page of it
  const LEAF = () => (innerWidth <= 720 ? 4 : 6), rarityName = (it) => I.rarities[it.rarity];
  const typeName = { one: 'one hand', two: 'both hands', off: 'second weapon', comp: 'component', shield: 'shield', chest: 'chest', head: 'head', feet: 'feet', charm: 'charm' };
  const say2 = (s) => (s.off ? `${s.attack}, then ${s.off.attack}` : `${s.attack}`), secs = (n) => `${n.toFixed(2).replace(/\.?0+$/, '')} s`, pct = (n) => `${Math.round(n * 100)}%`;
  const timesOf = (s) => { const it = R.parryWith(s); return it ? K.parry[it.rarity] : 0; };
  // How long a dodge may take, and how much of that is perfect, in the place the hero has come to
  const dodgeTime = (s) => (D.places[R.sectionOf(hero.way)].quick + s.dodge) * R.pace(hero).dodge, perfectTime = (s) => Math.min(dodgeTime(s), s.perfect * R.pace(hero).dodge + dodgeTime(s) * K.perfectPart);
  // What would be different with this on: only the numbers that change
  function change(id) {
    const it = I.byId[id]; if (hero.wear[it.slot] === id || R.cantWear(hero, id)) return '';
    const wear = Object.assign({}, hero.wear, { [it.slot]: id }); if (it.type === 'two') wear.off = null;
    const a = R.stats(hero), b = R.stats(hero, { wear }), out = [];
    if (say2(a) !== say2(b)) out.push(`Attack ${say2(a)} → ${say2(b)}`);
    if (a.hp !== b.hp) out.push(`Health ${a.hp} → ${b.hp}`);
    if (a.armor !== b.armor) out.push(`Armor ${a.armor} → ${b.armor}`);
    if (Math.abs(a.shield - b.shield) > 0.001) out.push(`Shield ${pct(a.shield)} → ${pct(b.shield)}`);
    if (R.timed(hero) && Math.abs(a.dodge - b.dodge) > 0.001) out.push(`Time to dodge ${secs(dodgeTime(a))} → ${secs(dodgeTime(b))}`);
    if (R.timed(hero) && Math.abs(perfectTime(a) - perfectTime(b)) > 0.01) out.push(`Perfect dodge ${secs(perfectTime(a))} → ${secs(perfectTime(b))}`);
    if (timesOf(a) !== timesOf(b)) out.push(timesOf(b) ? `Parry × ${timesOf(b)}` : 'No more parrying');
    return out.join(', ');
  }
  const gearLine = (it) => `<span class="rare r${it.rarity}">${rarityName(it)}</span> ${typeName[it.type]}: ${it.words.filter((w) => R.timed(hero) || !/perfect dodge$/.test(w) || /deals/.test(w)).join(', ').replace(/\benergy\b/g, energy()) || 'plain'}`;
  const nowLine = (id) => { const c = change(id), no = R.cantWear(hero, id); return no && no !== 'It is broken' ? `<p class="then">${no}</p>` : c ? `<p class="then">${c}</p>` : ''; };
  // How long something lasts, in what wears it out. share: how much of it is left when it isn't yours yet
  const unit = (it, n) => ({ main: ['attack', 'attacks'], off: it.type === 'comp' ? ['spell', 'spells'] : it.type === 'shield' ? ['hit', 'hits'] : ['attack', 'attacks'], chest: ['hit', 'hits'], head: ['hit', 'hits'], feet: ['wrong dodge', 'wrong dodges'], charm: F.wearsByUse(it) ? ['use', 'uses'] : ['fight', 'fights'] }[it.slot][n === 1 ? 0 : 1]);
  function lifeLine(id, share = 1) {
    const it = I.byId[id], t = R.lifeLeft(hero, id), [lo, hi] = R.lifeOf(it);
    if (!t) return `<p class="life">${share < 1 ? `Used: ${pct(share)} left of ${lo} to ${hi} ${unit(it, 2)}` : `Lasts ${lo} to ${hi} ${unit(it, 2)}`}</p>`;
    const p = t.now / t.most;
    return `<p class="life ${p < 0.5 ? 'low' : ''}"><i><i style="width:${Math.max(0, p) * 100}%"></i></i>${t.now ? `${t.now} of ${t.most} ${unit(it, t.most)} left${p < 0.5 ? ', numbers at three quarters' : ''}` : 'Broken'}</p>`;
  }
  const gearRow = (id, side, cls = '', share = 1) => { const it = I.byId[id]; return `<div class="thing gear ${cls}">${A.gearIcon(hero, id)}<div><b class="r${it.rarity}">${it.name}</b><p>${gearLine(it)}</p>${nowLine(id)}${lifeLine(id, share)}</div>${side}</div>`; };
  const examples = ['', '5 + 3', '8 + 7', '6 × 3', '7 × 6', '3 × 6 + 4', '4 × 7 − 9', '? × 6 + 3 = 45'];
  function numsHTML() {
    const s = R.stats(hero), place = R.sectionOf(hero.way), rows = [['Attack', say2(s)], ['Health', `${hero.hp} of ${s.hp}`]];
    if (s.armor) rows.push(['Armor', `−${s.armor} per blow`]);
    if (s.shield) rows.push(['Shield', `${pct(s.shield)} more`]);
    rows.push(['Lucky hits', pct(s.lucky)]);
    if (s.gold > 1) rows.push(['Gold', `+${pct(s.gold - 1)}`]);
    if (s.thrift) rows.push(['Shop prices', `−${pct(s.thrift)}`]);
    if (R.timed(hero)) {
      rows.push(['Time to solve', `${pct(s.time)}${hero.pace === 'relaxed' ? ', twice' : ''}`], ['Swift zone', pct(s.window)], ['Time to dodge', secs(dodgeTime(s))], ['Perfect dodge', `first ${secs(perfectTime(s))}`]);
    } else rows.push(['Timer', 'none']);
    rows.push(['Dodge questions', `like ${examples[R.dodgeStep(s.nimble, place)]}`]);
    if (timesOf(s)) rows.push(['Parry', `answer × ${timesOf(s)}`]);
    rows.push(['Next fight', `${half(s.start)} ${energy()}`]);
    return `<dl class="stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  }
  function youHTML() {
    const s = R.stats(hero), c = classOf();
    return `<div class="list you">${Object.entries(D.stats).map(([id, x]) => `<div class="thing"><strong>${s[id]}</strong><div><b>${x.name}</b><p>1 point: ${x.line}</p></div></div>`).join('')}<div class="thing"><strong>★</strong><div><b>${c.trait.name}</b><p>${c.trait.line}</p></div></div></div>`;
  }
  // What you own of each kind and, in a camp, what the peddler and the smith do. Your numbers stay in view beside it.
  function shelves(camp) {
    const home = camp && hero.camp === R.sectionOf(hero.way), sale = home ? R.shop(hero) : [], mine = R.owned(hero).map((id) => I.byId[id]), worn = Object.values(hero.wear);
    const buyB = (attr, id, thing) => `<button ${attr}="${id}" ${hero.gold < R.price(hero, thing) ? 'disabled' : ''} aria-label="Buy ${thing.name} for ${R.price(hero, thing)} gold">${R.price(hero, thing)} gold</button>`;
    const leaves = (id, rows, empty) => {
      const many = LEAF(), n = Math.max(1, Math.ceil(rows.length / many)), at = id === shelf ? Math.min(leaf, n - 1) : 0;
      return `<div class="list two">${rows.slice(at * many, at * many + many).join('') || `<p class="small">${empty}</p>`}</div>${n > 1 ? `<div class="leaves"><button type="button" data-leaf="${at - 1}" ${at ? '' : 'disabled'} aria-label="Previous page">‹</button><span>${at + 1} of ${n}</span><button type="button" data-leaf="${at + 1}" ${at < n - 1 ? '' : 'disabled'} aria-label="Next page">›</button></div>` : ''}`;
    };
    const page = (slot) => {
      const all = mine.filter((it) => it.slot === slot).sort((a, b) => (hero.wear[slot] === b.id) - (hero.wear[slot] === a.id) || b.price - a.price);
      return leaves(slot, all.map((it) => gearRow(it.id, hero.wear[slot] === it.id ? `<button data-off="${slot}">Take off</button>` : `<button data-wear="${it.id}" ${R.cantWear(hero, it.id) ? 'disabled' : ''}>Wear</button>`, hero.wear[slot] === it.id ? 'worn' : '')), slot === 'off' && hero.wear.main && I.byId[hero.wear.main].type === 'two' ? 'Nothing yet, and your weapon needs both hands.' : 'Nothing yet.');
    };
    // the smith: what waits here, then what you wear, then the rest. Repairs go on the tab when the gold is gone
    const smith = () => {
      const plain = (f, line, side) => { const it = I.byId[f.id]; return `<div class="thing gear">${A.gearIcon(hero, f.id)}<div><b class="r${it.rarity}">${it.name}</b><p>${line}</p></div>${side}</div>`; };
      const jobs = R.fixes(hero).sort((a, b) => (b.camp === hero.camp) - (a.camp === hero.camp) || b.ready - a.ready).map((f) => (f.camp !== hero.camp ? plain(f, `${f.ready ? 'Repaired. It waits' : 'It is being repaired'} at ${D.sections[f.camp].camp}.`, '') : f.ready ? plain(f, 'Repaired, as good as new.', `<button class="main" data-claim="${f.i}">Claim repaired item</button>`) : plain(f, 'It is being repaired. Come back after your next fight, or sleep here.', '')));
      const hurt = mine.filter((it) => R.repairPrice(hero, it.id)).sort((a, b) => worn.includes(b.id) - worn.includes(a.id) || R.part(hero, a.id) - R.part(hero, b.id)), onMe = hurt.filter((it) => worn.includes(it.id)), all = onMe.reduce((n, it) => n + R.repairPrice(hero, it.id), 0);
      if (onMe.length > 1) jobs.push(`<div class="thing gear"><div><b>Everything you wear</b><p>${onMe.length} things, repaired in one go</p></div><button data-fixall>${all} gold</button></div>`);
      return jobs.concat(hurt.map((it) => gearRow(it.id, `<button data-fix="${it.id}" aria-label="Repair ${it.name} for ${R.repairPrice(hero, it.id)} gold">${R.repairPrice(hero, it.id)} gold</button>`, worn.includes(it.id) ? 'worn' : '')));
    };
    const wares = () => mine.filter((it) => !worn.includes(it.id)).sort((a, b) => R.sellPrice(hero, b.id) - R.sellPrice(hero, a.id)).map((it) => gearRow(it.id, `<button data-sell="${it.id}" aria-label="Sell ${it.name} for ${R.sellPrice(hero, it.id)} gold">+${R.sellPrice(hero, it.id)} gold</button>`));
    const thirsty = !camp && ['map', 'camp'].includes(mode) && hero.hp < R.stats(hero).hp;
    const potions = `<div class="list two">${R.potionsFor(hero).map((id) => [id, D.potions[id]]).map(([id, p]) => `<div class="thing">${A.icon(id)}<div><b>${p.name}</b><p>${p.line}</p><p class="then">You have ${hero.potions[id]}</p></div>${home ? buyB('data-potion', id, p) : id === 'draught' && thirsty && hero.potions[id] ? '<button data-sip>Drink</button>' : ''}</div>`).join('')}</div>`;
    const list = Object.entries(kinds).filter(([id]) => (id === 'shop' ? home : id === 'repair' || id === 'sell' ? camp : true)), open = list.some(([id]) => id === shelf) ? shelf : list[0][0];
    const html = { shop: () => leaves('shop', sale.map((id) => gearRow(id, buyB('data-buy', id, I.byId[id]))), 'Everything is sold. New things come after 4 more creatures, and after the guardian.'), repair: () => leaves('repair', smith(), 'Nothing to repair. Everything you have is as good as new.'), sell: () => leaves('sell', wares(), 'Nothing to sell. What you wear has to come off first.'), potions: () => potions, you: youHTML };
    return `<div class="shelves ${camp ? 'incamp' : ''}">${tabbed(list.map(([id, name]) => [id, name, html[id] ? html[id]() : page(id)]), open)}<div class="nums">${numsHTML()}</div></div>`;
  }
  // Wearing, taking off, drinking and turning pages work the same in the bag and in a camp. The rest needs a camp
  function dressUp(d, after) {
    if (d.leaf !== undefined) leaf = Math.max(0, +d.leaf);
    else if (d.wear) { if (!R.equip(hero, d.wear)) return; sounds.gold(); } else if (d.off) { R.takeOff(hero, d.off); sounds.crack(); }
    else if (d.sip !== undefined) { const s = R.stats(hero); if (!hero.potions.draught || hero.hp >= s.hp) return; hero.potions.draught--; hero.hp = Math.min(s.hp, hero.hp + 30 + (s.does.draught || 0)); sounds.gold(); }
    else if (d.fix) { if (!R.repair(hero, d.fix)) return; sounds.smash(); } else if (d.fixall !== undefined) { for (const id of Object.values(hero.wear)) if (id) R.repair(hero, id); sounds.smash(); }
    else if (d.claim) { const id = R.claim(hero, +d.claim); if (!id) return; sounds.power(); if (!hero.wear[I.byId[id].slot] && !R.cantWear(hero, id)) R.equip(hero, id); }
    else if (d.sell) { if (!R.sell(hero, d.sell)) return; sounds.gold(); } else return;
    if (d.leaf === undefined) save();
    after();
  }
  async function showBag() {
    if (['shop', 'repair', 'sell'].includes(shelf)) { shelf = 'main'; leaf = 0; }
    const press = (e) => {
      const b = e.target.closest('.sheet [data-wear], .sheet [data-off], .sheet [data-leaf], .sheet [data-sip]'); if (!b || b.disabled) return;
      const box = b.closest('dialog');
      dressUp(b.dataset, () => { box.querySelector('.bag').innerHTML = shelves(false); fitSheet(box); paintHud(); if (mode === 'map' && $('.walker')) $('.walker').innerHTML = A.hero(hero, 0.5); });
    };
    document.addEventListener('click', press);
    await ask(`<h2>Bag</h2><div class="bag">${shelves(false)}</div><div class="row"><button class="main" data-pick="ok">Close</button></div>`, { cls: 'wide bagsheet', cancel: true });
    document.removeEventListener('click', press);
  }
  // A new piece of gear: worn right away when the place is free, otherwise you choose. share: how much of its life is left
  async function gain(id, share = 1) {
    const it = I.byId[id], now = I.byId[hero.wear[it.slot]], no = R.cantWear(hero, id);
    R.own(hero, id, { share });
    if (no) { await ask(`<h2>${it.name}</h2><p>It is in your bag. ${no}, so you can't use it right now.</p><div class="row"><button class="main" data-pick="ok" autofocus>Got it</button></div>`); return; }
    const off = it.type === 'two' && hero.wear.off ? I.byId[hero.wear.off] : null;
    if (!now && !off) { R.equip(hero, id); return; }
    const card = (x, tag) => `<div class="card gearcard">${A.gearIcon(hero, x.id)}<h3 class="r${x.rarity}">${x.name}</h3><p>${gearLine(x)}</p>${lifeLine(x.id)}${tag}</div>`;
    const pick = await ask(`<h2>Wear the ${it.name} now?</h2><div class="cards ${now && off ? 'three' : 'two-up'}">${card(it, nowLine(id))}${now ? card(now, '<p class="then">Worn now</p>') : ''}${off ? card(off, '<p class="then">Worn now. There would be no hand left for it</p>') : ''}</div>
      <div class="row"><button class="main" data-pick="yes" autofocus>Wear ${it.name}</button><button data-pick="no">Not now</button></div>`, { cls: 'wide' });
    if (pick === 'yes') R.equip(hero, id);
  }
  // After a fight: everything you wore, what the fight took from it, and what is left
  function gearHTML({ gear }) {
    if (!gear || !gear.length) return '';
    const broke = gear.some((g) => !g.now), weak = gear.some((g) => g.now && g.now / g.most < 0.5);
    return `<div class="report"><h3>Your gear</h3><ul>${gear.map((g) => { const it = I.byId[g.id], lost = g.was - g.now, bar = (n) => `${(n / g.most) * 100}%`;
      return `<li class="life ${g.now / g.most < 0.5 ? 'low' : ''}">${A.gearIcon(hero, g.id)}<div><b class="r${it.rarity}">${it.name}</b><p><i><i class="was" style="width:${bar(g.was)}"></i><i style="width:${bar(g.now)}"></i></i><span class="lost">${lost ? `−${lost}` : 'no wear'}</span> ${g.now ? `${g.now} of ${g.most} ${unit(it, g.most)} left` : 'broken'}</p></div></li>`; }).join('')}</ul>
      ${broke ? '<p class="risk"><b>Broken:</b> you no longer wear it. A smith can still save it, for twice the usual price.</p>' : ''}${weak ? '<p class="risk"><b>Less than half left:</b> its numbers count only three quarters until it is repaired.</p>' : ''}</div>`;
  }
  // Next to a lot of other text it gets a page of its own on a small screen, so that nothing has to shrink
  const cramped = () => innerWidth <= 720 || innerHeight <= 600;
  const gearPage = (end, head = '') => ask(`${head}${gearHTML(end)}<div class="row"><button class="main" data-pick="ok" autofocus>Go on</button></div>`, { cls: 'fightend' });
  const risky = { main: 12, off: 12, chest: 8, head: 8, feet: 3, charm: 2 };
  // Said before a fight: what may break in it
  function riskHTML() {
    const list = Object.values(hero.wear).filter((id) => id && R.lifeLeft(hero, id) && R.lifeLeft(hero, id).now <= risky[I.byId[id].slot]);
    const bare = hero.wear.main ? '' : `<p class="risk"><b>You have no weapon in hand.</b> ${R.owned(hero).some((id) => I.byId[id].slot === 'main' && !R.cantWear(hero, id)) ? 'There is one in your bag.' : 'Bare hands do very little.'}</p>`;
    return bare + (list.length ? `<p class="risk"><b>May break in this fight:</b> ${list.map((id) => { const n = R.lifeLeft(hero, id).now; return `${I.byId[id].name}, ${n} ${unit(I.byId[id], n)} left`; }).join('. ')}.</p>` : '');
  }

  /* ---------- camp ---------- */
  let campNote = '';
  function showCamp(came = 0) {
    setTimeout(quietMoment, 500);
    run++; mode = 'camp'; clock.stop(); quickClock.stop(); B = null; T = null; E = null;
    if (!hero.atCamp) { hero.camp = R.sectionOf(R.spot(hero)); hero.atCamp = true; hero.near = null; }
    const here = hero.camp, home = here === R.sectionOf(hero.way), left = R.extraLeft(hero, here);
    campNote = came > 0 ? `On your way here, ${came === 1 ? 'a creature' : `${came} creatures`} moved back onto the road behind you.` : '';
    if (home) R.shop(hero); shelf = R.fixes(hero).some((f) => f.ready && f.camp === here) || !home ? 'repair' : 'shop'; leaf = 0; save();
    app.innerHTML = hudHTML() + `<main class="page camp"><div class="campview">${A.scene(here, 11)}<div class="actor tentspot">${A.tent()}</div><div class="actor camper">${A.hero(hero)}</div><div class="actor firespot">${A.fire()}</div>
        <div class="camptext"><h1>${D.sections[here].camp}</h1><p class="state"></p></div></div>
      <div class="row"><button class="main" data-do="map">Back to the road</button><button data-do="sleep"></button>${home ? '<button data-do="hunt">Hunt a wisp</button>' : ''}<button data-do="endless">Endless mode</button>${hero.way >= 8 ? '<button data-do="camps">Other camps</button>' : ''}<span class="small">${!home ? 'The peddler has moved on. The smith and the beds are still here.' : left.none ? 'Nothing left to earn here in hunts and endless mode. You fight there as a Tireless trainer: no health lost, no gear worn.' : `Hunts and endless mode: ${left.xp} XP left here. Wisps bring what you missed.`}</span></div>
      <section class="shop"></section></main>`;
    paintCamp(); fit();
  }
  function paintCamp() {
    const bed = R.bedPrice(hero), b = $('.camp [data-do=sleep]');
    $('.shop').innerHTML = shelves(true);
    $('.camper').innerHTML = A.hero(hero);
    b.disabled = rested(); b.textContent = rested() ? 'You are rested' : `Sleep: ${bed} gold`;
    $('.state').textContent = `${campNote || (rested() ? 'You are rested.' : `A bed costs ${bed} gold${hero.gold < bed ? ', and it can go on your tab' : ''}: full health, and all of your ${energy()} again.`)} ${hero.gold < 0 ? `You owe ${-hero.gold} gold. Beds and repairs still go on your tab, nothing else.` : startLine()}`;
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

  /* ---------- somebody on the road ---------- */
  async function showGuest() {
    const g = hero.guest; if (!g) return;
    const talk = D.talk[g.who], seed = g.line, face = g.who === 'trader' ? { cls: 'tinkerer', look: seed % 2 ? 'him' : 'her' } : { cls: Object.keys(D.classes)[seed % 5], look: seed > 4 ? 'her' : 'him' };
    for (;;) {
      const list = R.offers(hero), said = g.page && D.enemies[g.page].name, name = g.page && (/^The /.test(said) ? said.replace('The', 'the') : `${D.enemies[g.page].guardian ? 'the' : /^[AEIOU]/.test(said) ? 'an' : 'a'} ${said}`), bottles = R.potionsFor(hero).filter((id) => hero.potions[id] > 0), tells = g.page && !R.full(hero, g.page);
      const pick = await ask(`<div class="guest">${A.hero(Object.assign(starter(face.cls, face.look)))}<div><h2>${talk.title}</h2><p>“${talk.lines[g.line % talk.lines.length]}”</p></div></div>
        <div class="cards ${list.length > 3 ? 'four' : ''} offers">${list.map((o) => { const it = I.byId[o.id]; return `<div class="card gearcard">${A.gearIcon(hero, o.id)}<h3 class="r${it.rarity}">${it.name}</h3><p>${gearLine(it)}</p>${lifeLine(o.id, o.share)}${nowLine(o.id)}<button data-pick="buy${o.i}" ${hero.gold < o.cost ? 'disabled' : ''}>${o.cost} gold</button></div>`; }).join('') || '<p>Everything is sold.</p>'}</div>
        ${tells ? `<div class="lesson tells"><p>“${talk.tells.replace('{foe}', name)}”</p>${bottles.length ? `<div class="row">${bottles.map((id) => `<button data-pick="give${id}" aria-label="Give a ${D.potions[id].name}">${A.icon(id)}<span>${D.potions[id].name}</span><b>${hero.potions[id]}</b></button>`).join('')}</div>` : '<p class="small">You have no potion to give.</p>'}</div>` : ''}
        <div class="row"><button class="main" data-pick="go" autofocus>Go on</button><span class="small">You ${hero.gold < 0 ? `owe ${-hero.gold}` : `have ${hero.gold}`} gold. They stay here until you take the next step.</span></div>`, { cls: 'wide', cancel: true });
      if (pick && pick.startsWith('buy')) { const id = R.buyFrom(hero, +pick.slice(3)); if (id) { sounds.gold(); save(); await gain(id); save(); paintHud(); } } else if (pick && pick.startsWith('give')) {
        const id = pick.slice(4); if (!hero.potions[id]) continue;
        hero.potions[id]--; R.complete(hero, g.page); const page = g.page; g.page = null; save(); sounds.power(); await showBeasts(page);
      } else { if (!R.offers(hero).length && !(g.page && !R.full(hero, g.page))) hero.guest = null; save(); return; }
    }
  }
  // After a step: is somebody there?
  async function meetSomebody() { if (R.lookAround(hero)) { save(); sounds.gold(); await showGuest(); } }

  /* ---------- the stage: scenery, hero, and what stands in the way ---------- */
  const stageHTML = (seed, other, plate = '', section = R.sectionOf(hero.way)) => `<div class="stage">${A.scene(section, seed)}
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
    tried = true;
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
    tried = true;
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
    if (s && s.does.moreTime && !B.once.moreTime) { B.once.moreTime = true; F.charm(B, 'moreTime'); clock.start(s.does.moreTime, timeUp); float('me', `+${s.does.moreTime} s`, 'heal'); return; }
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
        tried = true;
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
    hero.fury = K.furyStart; // on the road help is always there. It doesn't touch what the next fight starts with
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
    hero.gold += gold; hero.way++; hero.near = null;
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
    await levelUps(ups); if (t !== run) return;
    await meetSomebody(); if (t !== run) return;
    showMap();
  }
  // Halfway through a place there is a fire to sleep at, but no shop and no smith
  const campfire = () => (R.atFire(hero.way) ? `<p>A campfire burns by the road here. You can sleep at it for ${R.bedPrice(hero)} gold.</p>` : '');

  /* ---------- fights: one turn after another ----------
     Choose, solve, strike, then whatever fights beside you, then the enemy, then the end of the turn. The rules are in fight.js. */
  // kind: '' on the road, 'back' for a creature that returned, 'hunt' for a wisp, 'endless' for the next creature of a run
  let tried = false; // did the player try anything in this turn?
  const tireless = (section) => `<p class="swiftnote">There is nothing left to earn in ${D.sections[section].name}. You are a <b>Tireless trainer</b> here: you lose no health, and nothing wears out.</p>`;
  const formLine = (B) => (B.frozen ? '' : `<p>You have ${hero.hp} of ${R.stats(hero).hp} health, start with ${half(B.energy)} ${energy()}, and hit for ${say2(R.stats(hero))} with every right answer.</p>`);
  async function startFight(kind = '', back = null) {
    const t = ++run, step = D.steps[back ? back.at : hero.way], w = back || (!kind && step.kind === 'beast' ? R.waiting(hero) : null);
    const foe = kind === 'endless' ? R.endlessFoe(E.section, E.beaten, hero, E.next) : kind === 'hunt' ? R.foe('wisp', hero) : w ? R.foe(w.id, hero, w.fx) : R.guardian(step.enemy, hero);
    const section = E ? E.section : R.sectionOf(back ? back.at : hero.way), used = (kind === 'hunt' || kind === 'endless') && R.extraLeft(hero, section).none;
    mode = 'fight'; phase = 'wait'; T = null; B = Object.assign(F.begin(hero, foe, { kind, used }), { section, show: null, at: back ? back.at : hero.way });
    app.innerHTML = hudHTML() + `<main class="play fight">${stageHTML((E ? E.section * 3 : B.at) + 40, A.enemy[foe.id](), `<div class="plate foe-plate"><h1>${foe.name}${E ? `<small>number ${E.beaten + 1}</small>` : ''}</h1><div class="bar foehp"><i></i><span></span></div><p class="intent"></p></div><div class="chips"></div>`, section)}${panelHTML()}</main>`;
    if (foe.heads) $('.foe').classList.add('huge');
    part(''); paintKeys(); paintPots(); paintPlate(); paintHud(); fit();
    if (!E || !E.beaten) { // later in a run the last dialog told who comes next
      for (;;) {
        const pick = await ask(`<h2>${foe.name}</h2><p>${foe.intro}</p>${facts(foe)}
      ${hero.seen.turn ? '' : `<p><b>Every turn:</b> first choose a normal attack or a skill, without any hurry. Then solve one problem${R.timed(hero) ? ' on one clock' : ''}. Every right answer in it makes your hit harder. Then it attacks, and you dodge with quick questions.</p><p>Skills cost ${energy()}. ${classOf().help.name} costs some too, and helps when a problem is too hard.</p>`}
      ${used ? tireless(section) : ''}${formLine(B)}${used ? '' : riskHTML()}
      <div class="row"><button class="main" data-pick="ok" autofocus>Fight</button><button data-pick="gear">Change gear</button></div>`, { cls: 'wide' });
        if (t !== run) return;
        if (pick !== 'gear') break;
        await showBag(); if (t !== run) return; startOver();
      }
      hero.seen.turn = true;
    } else { await sleep(500); if (t !== run) return; }
    F.enter(B); F.keep(B); save(); // from here on it counts, even when the page is closed
    turns(t);
  }
  // The gear may have changed, so the fight starts with what is worn now
  function startOver() {
    const { section, foe, used, kind, at } = B;
    B = Object.assign(F.begin(hero, foe, { kind, used }), { section, show: null, at });
    $('.me').innerHTML = A.hero(hero); paintPlate(); paintHud();
  }

  async function turns(t) {
    for (;;) {
      tried = false;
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
      let end = await finished(t); if (end === 'next') continue; if (end) return;
      const asks = F.idle(B, tried); if (asks.length) { await play(asks); if (t !== run) return; await gotCompany(); if (t !== run) return; }
      // the enemy's turn
      const att = F.attack(B);
      await solvedPage(B.last, coming(att), att.kind === 'none' ? 'Next turn' : 'I\'m ready', att); if (t !== run) return;
      await enemyTurn(att, t); if (t !== run) return;
      end = await finished(t); if (end === 'next') continue; if (end) return;
      await play(F.end(B)); if (t !== run) return;
      end = await finished(t); if (end === 'next') continue; if (end) return;
      paintPlate(); paintPals(); paintHud(); F.keep(B); save();
    }
  }
  // True when the fight is over, however it ended. 'next' when another one steps up
  async function finished(t) {
    if (B.over === 'burst') {
      const att = F.burst(B);
      part('quick'); $('.quick').innerHTML = `<p class="warn">${B.foe.name} bursts!</p><p class="sum words">One last blast of fire: ${att.blows[0].damage}</p><p class="small">${sureHelp(att)}</p><div class="after"></div>`;
      await reading($('.quick .after'), 'I\'m ready'); if (t !== run) return true;
      await blows(att, t); if (t !== run) return true;
      if (hero.hp > 0) F.survived(B); else B.over = 'lost';
    }
    if ((B.over === 'won' || B.over === 'fled') && B.queue.length) { await stepUp(t); return t === run ? 'next' : true; }
    if (B.over === 'won' || B.over === 'fled') win(); else if (B.over === 'lost') fall();
    return !!B.over;
  }
  // Nobody tried anything for a while: first a warning, then another one is there. Both wait for a click
  async function gotCompany() {
    const came = !B.stall, last = B.queue[B.queue.length - 1]; phase = 'wait'; paintPlate(); part('quick');
    $('.quick').innerHTML = `<p class="warn">${came ? (last.id === B.foe.id ? `Another ${last.name} joins` : `${last.name} joins`) : `${B.foe.name} looks around for help`}</p><p class="small">${came ? 'It waits behind the first one and steps up when that one falls. It brings no XP and no gold.' : 'That was the second turn in a row without a try. One more, and another one joins.'} Any try stops this, even a wrong one.</p><div class="after"></div>`;
    await reading($('.quick .after'), 'Go on');
  }
  // Whoever came to help takes its place
  async function stepUp(t) {
    phase = 'wait'; clock.stop(); $('.foe').classList.add('gone'); sounds.alarm(); await sleep(900); if (t !== run) return;
    const foe = F.next(B), el = $('.foe'); if (T) T.over = true; B.show = null;
    el.innerHTML = A.enemy[foe.id](); el.classList.remove('gone', 'burning', 'twin'); el.classList.toggle('huge', !!foe.heads); $('.foe-plate h1').textContent = foe.name;
    paintPlate(); paintHud(); paintPals(); F.keep(B); save();
    part('quick'); $('.quick').innerHTML = `<p class="warn">${foe.name} steps up</p><p class="small">It came to help while nothing happened. It brings no XP and no gold.</p><div class="after"></div>`;
    await reading($('.quick .after'), 'Go on');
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
    const it = F.intent(B), next = `<p class="next2 ${(it.kind === 'sure' && foreseen(it)) || dangerous(it) ? 'soon' : ''}">${ahead(it)}</p>`;
    const later = s.does.ahead ? `<p class="small">Turn after: ${ahead(F.intent(B, 1), '')} Then: ${ahead(F.intent(B, 2), '')}</p>` : '';
    const card = (n, id, name, side, line, off, cls = '') => `<button type="button" data-choose="${id}" class="choice ${cls}" ${off ? 'disabled' : ''} aria-pressed="${chosen.includes(id)}">${A.icon(id || kindIcon(s.kind))}<span><b>${n ? `<kbd>${n}</kbd> ` : ''}${name}</b><em>${side}</em><small>${line}</small></span></button>`;
    const plus = s.off ? `Then an easier problem for a second hit: ${s.off.attack} with every right answer. ` : '';
    const extra = [B.stagger && 'You are staggered: no Swift bonus this turn, and every skill costs 1 more.', B.stall === K.stallMost - 1 && !B.frozen && 'It looks around for help. One more turn without a try, and another one joins.', B.queue.length && `${B.queue.length === 1 ? 'Another one waits' : `${B.queue.length} more wait`} behind it.`].filter(Boolean);
    box.innerHTML = `<h2>Your turn. Choose your attack</h2>${extra.length ? `<p class="next2 soon"><b>${extra.join(' ')}</b></p>` : ''}${next}${later}<div class="choices">${card(1, '', 'Normal attack', `earns ${K.earnNormal} ${word}`, `${F.each(B)} with every right answer. ${plus}`, false, 'basic')}
      ${learned().map((id, i) => { const a = F.skill(B, id), no = F.cant(B, id); return card(i + 2, id, a.name, `${F.cost(B, id) || 'free'} ${F.cost(B, id) ? word : ''}`, `${no && !no.startsWith('Costs') ? `${no}. ` : ''}${a.line}. ${a.wait ? '' : `${F.each(B, [id])} with every right answer.`}`, !!no && !chosen.includes(id), chosen.includes(id) ? 'on' : ''); }).join('')}</div>
      <div class="row">${two && chosen.length ? `<button class="main" data-do="useboth">Use ${chosen.map((id) => D.attacks[id].name).join(' and ')}</button>` : ''}${s.does.blank && !B.once.blank ? '<button data-do="blank">The Blank Page: any skill</button>' : ''}</div>
      <p class="small tell" role="status">${traits(B.foe).join(' ')}</p>`;
    refit();
  }
  const kindIcon = (kind) => ({ melee: 'swords', ranged: 'bow', arcane: 'wand' }[kind]);
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  // What it will do is only told once the hero has seen it do that, or with a charm that looks ahead
  function foreseen(it) {
    if (F.st(B).does.ahead) return true;
    if (it.kind === 'none') return it.why !== 'It is asleep' || hero.known.sleepy > 1;
    return !!(it.kind === 'sure' ? (B.foe.guardian ? knows(B.foe.id) & W.special : hero.known[it.el === 'fire' ? 'burning' : 'frosty'] > 1) : knows(B.foe.id) & W.attack);
  }
  const dangerous = (it) => it.kind === 'blows' && !B.frozen && foreseen(it) && sum(it.list) >= hero.hp;
  const listed = (list) => (list.every((n) => n === list[0]) ? `${list.length} ${list.length === 1 ? 'blow' : 'blows'} of ${list[0]}` : `${list.length} blows of ${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
  // What it does next, in words
  function ahead(it, start = 'After your hit: ') {
    const cap = (t) => (start ? t : t[0].toUpperCase() + t.slice(1));
    if (!foreseen(it)) return `${start}${cap('you can\'t tell yet')}. You find out when it happens.`;
    if (it.kind === 'none') return `${start}${cap('no attack')}. ${it.why}.`;
    if (it.kind === 'sure') return `${start}<b>${it.name}</b>, which always hits, for ${it.list[0]}.`;
    return `${start}${cap(listed(it.list))}.${dangerous(it) ? ' <b>If none of your dodges works, that knocks you out.</b>' : ''}`;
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
    const q = Q.question(R.dodgeStep(s.nimble, B.foe.place), null, 0), good = (await quickSolve($('.quick'), q, { head: 'Your second hit', seconds: R.timed(hero) ? (B.foe.quick + s.dodge) * R.pace(hero).dodge : 0, note: 'One quick question' })).good;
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
    $('.intent').innerHTML = phase === 'dodge' ? 'Attacking now' : att ? (att.kind === 'none' ? att.why : 'Attacks now') : !foreseen(it) ? 'Next: you can\'t tell yet' : it.kind === 'none' ? it.why : it.kind === 'sure' ? `Next: ${it.name}, always hits, ${it.list[0]}` : `Next: ${listed(it.list)}`;
    $('.intent').classList.toggle('soon', phase === 'dodge' || !!att || (it.kind === 'sure' && !!foreseen(it)) || dangerous(it));
    if (f.heads) $$('.hydra .head').forEach((h) => h.classList.toggle('cut', +h.dataset.head >= now.heads));
    const chips = [], g = B.guard, turnsLeft = (n) => `${n} more ${n === 1 ? 'turn' : 'turns'}`;
    if (f.heads) chips.push(`${now.heads} ${now.heads === 1 ? 'head' : 'heads'}${knows(f.id) & W.special ? `, 2 more after turn ${Math.max(B.turn, B.growAt)}` : ''}`);
    if (B.frozen) chips.push('Tireless trainer');
    if (B.stagger) chips.push('Staggered');
    if (B.queue.length) chips.push(`${B.queue.length} more behind it`);
    if (B.choice && B.choice.length) chips.push(B.choice.map((id) => D.attacks[id].name).join(' + '));
    if (B.streak) chips.push(`Streak ${half(B.streak)}: +${pct(s.streak * Math.min(K.streakMax, B.streak))}`);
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
      const asked = att.blows.some((b) => !b.misses), ready = '<div class="row"><button class="main" data-pick="ok" autofocus>I\'m ready</button></div>';
      const tell = async (key, html) => { if (!asked || hero.seen[key] || t !== run) return; await ask(html + ready); if (t === run) hero.seen[key] = true; };
      if (att.sure) await tell('sure', `<h2>This one always hits</h2><p>There is no getting out of the way of ${att.name.toLowerCase()}, and no perfect dodge. But a right answer still helps: it takes away half of the damage.</p><p>Head gear against ${att.el} does more. The question gets a little harder, but a right answer keeps all of it away, and even a wrong one halves it.</p>`);
      else {
        await tell('dodge', `<h2>Dodge!</h2><p>Every blow is a quick question with four answers. ${att.seconds ? `You have about ${att.seconds.toFixed(1)} seconds for each. Tap the answer, or press its number, 1 to 4.` : 'Take all the time you need.'}</p>
          <ul class="gains">${att.seconds ? `<li><b>Perfect,</b> in the first ${secs(att.perfect)}, up to the mark on the bar: nothing gets through.</li><li><b>Right, but later:</b> half of the blow gets through.</li>` : '<li><b>Right:</b> nothing gets through.</li>'}<li><b>Wrong${att.seconds ? ' or too late' : ''}:</b> all of it, and your streak is gone.</li></ul>${F.st(B).kind === 'melee' ? '<p>After a perfect dodge, your next melee hit does 30% more.</p>' : ''}`);
        if (att.parry) await tell('parry', `<h2>You can parry</h2><p>${I.byId[att.parry.id].name} is light enough. Under the four answers there is a second row now: <b>the same answer, times ${att.parry.times}</b>. If the question is 3 + 4, that is ${7 * att.parry.times}.</p><p>Get that one right, and the blow does nothing to you. Half of it hits the enemy instead, and in the perfect moment even 75%. Get it wrong, and it counts as a wrong dodge.</p><p>It is up to you, blow by blow. The keys for it are 5 to 8.</p>`);
      }
      if (t !== run) return;
      part('quick'); $('.quick').innerHTML = `<p class="warn">${B.foe.name} attacks!</p><p class="sum">Get ready</p>`; sounds.alarm();
      await sleep(900); if (t !== run) return;
      await blows(att, t); if (t !== run || hero.hp <= 0) return;
    }
    await play(F.done(B, att));
    if (t === run) phase = 'wait';
  }
  async function blows(att, t) {
    const box = $('.quick'), n = att.blows.length;
    for (let i = 0; i < n; i++) {
      const b = att.blows[i], head = att.sure ? `${att.name}: ${b.damage}` : `Blow ${i + 1} of ${n}: ${b.damage}`;
      if (b.misses) {
        box.innerHTML = `<p class="warn">Blow ${i + 1} of ${n}</p><p class="sum">It misses</p>`;
        act('foe', 'lunge'); float('me', b.misses, 'heal'); sounds.dodge();
        await sleep(650); if (t !== run) return;
        continue;
      }
      const q = Q.question(att.step, att.sure ? null : B.foe.place, att.gone), seconds = att.seconds ? att.seconds + (q.words ? att.words : 0) : 0;
      const r = await quickSolve(box, q, { head, seconds, limit: att.perfect ? Math.min(seconds, att.perfect + (q.words ? att.wordsPerfect : 0)) : 0, times: att.parry ? att.parry.times : 0, note: att.sure ? (att.plain ? 'You can dodge this one' : att.shut ? 'Your head gear can hold it off' : 'It always hits. A right answer helps') : '' }); if (t !== run) return;
      verdict(box, r, b, att);
      act('foe', 'lunge');
      await play(F.take(B, att, i, r.how)); if (t !== run) return;
      if (!r.good) await showRight(q, i + 1 < n && hero.hp > 0 && !B.over ? 'Next blow' : 'Go on');
      if (t !== run || hero.hp <= 0 || (B.over && B.over !== 'burst')) return;
    }
  }
  // Said under the answers, in the same words every time
  function verdict(box, r, b, att) {
    const free = !R.timed(hero) && att.plain, how = free ? { right: 'perfect', parry: 'sharp' }[r.how] || r.how : r.how, el = $('.verdict', box);
    const text = { perfect: 'Perfect! Nothing gets through', parry: 'Parried! Nothing gets through, and half of it hits the enemy', sharp: 'Perfect parry! Nothing gets through, and 75% of it hits the enemy', right: att.sure && !att.plain ? (att.shut ? 'Right. It does nothing' : 'Right. That takes away half of it') : 'Right. Part of the blow gets through', wrong: 'Wrong', missed: 'You missed the parry', late: 'Too late' }[how];
    el.className = `verdict ${how}`; el.textContent = text;
  }
  // The same answer, times a number: three of these four are real mistakes
  function parryRow(q, times) {
    const good = q.answer * times, list = [good], near = [...q.choices.filter((c) => c !== q.answer).slice(0, 2).map((c) => c * times), q.answer * (times + 1), good + times, good - times, good + 2 * times, good + 1];
    for (const v of near) if (list.length < 4 && v >= 0 && !list.includes(v)) list.push(v);
    return list.sort((a, b) => a - b);
  }
  let quickAnswer = null;
  /* One quick question. seconds: 0 without a clock. limit: so long it is perfect. times: for a parry, the answer times this number.
     Resolves to { how, good }: perfect, right, wrong, late, parry, sharp (a perfect parry) or missed (a wrong parry) */
  function quickSolve(box, q, { head, seconds = 0, limit = 0, times = 0, note = '' }) {
    return new Promise((done) => {
      const low = times ? parryRow(q, times) : [], tile = (c, i) => `<button type="button" data-quick="${i}"><kbd>${i + 1}</kbd>${c}</button>`;
      perfectFor = limit;
      box.innerHTML = `<p class="warn">${head}</p>
        <div class="timer" ${seconds ? '' : 'hidden'}><div class="track" data-perfect="${limit ? 1 : 0}"><div class="fill"></div>${limit ? `<div class="limit" style="left:calc(${100 - (limit / seconds) * 100}% - 2px)"></div>` : ''}</div><div class="zonetext"><span class="left"></span><span>${limit ? `Perfect in the first ${secs(limit)}` : note}</span></div></div>
        <div class="asked"><p class="sum ${q.words ? 'words' : ''}">${q.text}${q.text.includes('?') ? '' : ' = ?'}</p><div class="picks n${q.choices.length}">${q.choices.map(tile).join('')}</div>
        ${times ? `<div class="parryrow"><p>Parry: the answer × ${times}</p><div class="picks">${low.map((c, i) => tile(c, i + 4)).join('')}</div></div>` : ''}</div><p class="verdict"></p><div class="after"></div>`;
      const end = (i) => {
        if (!quickAnswer) return;
        quickAnswer = null; quickClock.stop();
        const spent = quickClock.total - quickClock.left, fast = !!limit && spent <= limit, parry = i !== null && i > 3, right = i !== null && (parry ? low[i - 4] === q.answer * times : q.choices[i] === q.answer);
        if (i !== null) tried = true;
        $$('[data-quick]').forEach((b) => { const v = +b.dataset.quick; b.disabled = true; if (v > 3 ? low[v - 4] === q.answer * times : q.choices[v] === q.answer) b.classList.add('right'); else if (v === i) b.classList.add('wrong'); });
        done({ how: i === null ? 'late' : parry ? (right ? (fast ? 'sharp' : 'parry') : 'missed') : right ? (fast ? 'perfect' : 'right') : 'wrong', good: right });
      };
      quickAnswer = (i) => { if ((i >= 0 && i < q.choices.length) || (i > 3 && i < 4 + low.length)) end(i); };
      refit();
      if (seconds) quickClock.start(seconds, () => end(null)); else quickClock.stop();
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
    const t = run, { kind, section, frozen: free, second } = B, foe = B.pure, fled = second ? B.ran : B.over === 'fled', p = F.purse(B), helped = !!R.stats(hero).does.half;
    phase = 'wait'; clock.stop(); part(''); $('.foe').classList.add('gone'); if (B.over === 'fled') sounds.dodge(); else sounds.win();
    await sleep(1100); if (t !== run) return;
    const end = F.close(B, fled && !second ? 'fled' : 'won'); B.show = null;
    const pay = free ? { xp: 0 } : kind ? R.payExtra(hero, section, D.endless[kind === 'hunt' ? 'wisp' : foe.big ? 'big' : 'small']) : { xp: foe.xp }, gold = p.gold + p.back + p.carried + p.each;
    const found = foe.guardian && !kind ? R.loot(hero, foe) : [];
    hero.gold += gold; if (!free) hero.beaten++;
    const ups = R.gainXP(hero, pay.xp); let fire = '';
    if (!kind) {
      if (foe.guardian) delete (hero.worn || {})[foe.id];
      hero.way++; hero.next = null; hero.near = null; hero.atCamp = hero.way % 8 === 0 && hero.way < R.STEPS; if (hero.atCamp) hero.camp = R.sectionOf(hero.way); fire = campfire();
      if (hero.way >= R.STEPS) hero.won = true;
    }
    if (kind === 'back') R.beatenAgain(hero, B.at);
    save(); paintHud();
    const place = D.sections[section].name, more = [p.back && `${p.back} of it was yours`, p.carried && `${p.carried} it still carried`].filter(Boolean);
    const gains = [pay.xp && `+${pay.xp} XP`, gold && `+${gold} gold${more.length ? ` (${more.join(', ')})` : ''}`, fled && 'It took its gold with it', end.back && `+${end.back} health: ${helped ? 'half' : 'a third'} of what this fight cost you comes back`, free && 'Good training. Nothing lost, and nothing earned'].filter(Boolean);
    const head = `<h2>${foe.name} ${fled ? 'ran off' : foe.boss ? 'sinks into the black water' : kind === 'hunt' ? 'goes out' : 'is beaten'}</h2><ul class="gains">${gains.map((g) => `<li>${g}</li>`).join('')}</ul>
      ${pay.last ? `<div class="lesson used"><b>That was the last XP in ${place}</b><p>Hunts and endless mode here have given all they had, a quarter on top of what the road gives. From now on you are a <b>Tireless trainer</b> in them: you lose no health and nothing wears out, but there is no gold either.</p></div>` : ''}`;
    if (pay.last) sounds.alarm();
    if (kind === 'endless') { await nextInRun(head, end, pay, gold, ups, free); return; }
    const alone = found.length && end.gear && cramped(); if (alone) { await gearPage(end, head); if (t !== run) return; }
    if (!found.length) await ask(`${head}${gearHTML(end)}${fire}<div class="row"><button class="main" data-pick="ok" autofocus>${kind === 'hunt' ? 'Back to camp' : kind ? 'Go on' : 'Step forward'}</button></div>`, { cls: 'fightend' });
    else {
      const pick = await ask(`${alone ? `<h2>${foe.name} was guarding something</h2><p>Take one thing:</p>` : `${head}${gearHTML(end)}<p>Take one thing it was guarding:</p>`}<div class="cards three">${found.map((f, i) => {
        const it = f.item ? I.byId[f.item] : D.potions[f.potion];
        return `<button class="card loot gearcard" data-pick="${i}">${f.item ? A.gearIcon(hero, f.item) : A.icon(f.potion)}<h3 class="${f.item ? `r${it.rarity}` : ''}">${f.count > 1 ? `${f.count} × ` : ''}${it.name}</h3><p>${f.item ? gearLine(it) : it.line}</p>${f.item ? lifeLine(f.item, f.share) + nowLine(f.item) : '<p class="then">Potion</p>'}</button>`;
      }).join('')}</div>`, { cls: 'wide' });
      const f = found[+pick];
      if (f.item) await gain(f.item, f.share); else hero.potions[f.potion] += f.count;
    }
    if (t !== run) return;
    await levelUps(ups); save(); if (t !== run) return;
    if (!kind && !foe.guardian) { await meetSomebody(); if (t !== run) return; }
    if (kind === 'hunt') showCamp(); else if (foe.boss) { showMap(); ending(); } else showMap();
  }

  /* ---------- endless mode: one creature after another in a place you have reached ---------- */
  const mathText = (t) => t.replace(/x/g, '<i>x</i>').replace(/²/g, '<sup>2</sup>');
  async function showEndless() {
    const now = R.sectionOf(hero.way);
    const pick = await ask(`<h2>Endless mode</h2><p>Pick a place and fight its creatures, one after another, for as long as you can stand. They get a little tougher each time. Wounds, energy and gear count as on the road: stop when you have had enough. If you fall, you wake up in a camp and owe the bed.</p>
      <div class="cards four places">${D.sections.map((s, i) => {
        const left = R.extraLeft(hero, i), best = hero.extra[i].best;
        return `<button class="card" data-pick="${i}" ${i > now ? 'disabled' : ''}><span class="pair">${A.enemy[s.small]()}${i > now || s.big === 'hydra' ? '' : A.enemy[s.big]()}</span><h3>${s.name}</h3>${i > now ? '<p>Your road has not come this far yet.</p>' : `<p>Six kinds of creatures, and every fourth time the ${D.enemies[s.big].name.replace('The ', '')}</p><p>Problems like <span class="eqs">${mathText(s.like)}</span></p><p class="${left.none ? 'gone' : ''}">${left.none ? 'Nothing left to earn. You are a Tireless trainer here: no health lost, no gear worn' : `Still to earn: ${left.xp} XP, and gold with it`}</p><p>${best ? `Your best run: ${best}` : 'No run yet'}</p>`}</button>`;
      }).join('')}</div><div class="row"><button data-pick="no">Not now</button></div>`, { cls: 'wide', cancel: true });
    if (!pick || pick === 'no') return;
    for (const [id, s] of Object.entries(D.spells)) if (s.section <= +pick && !hero.seen['spell_' + id]) { await ask(lessonHTML(id, true)); hero.seen['spell_' + id] = true; }
    save();
    E = { section: +pick, beaten: 0, xp: 0, gold: 0, best: hero.extra[+pick].best, next: R.meet(+pick, hero) };
    startFight('endless');
  }
  // free: nothing was at stake, so it doesn't count for the best run
  async function nextInRun(head, end, pay, gold, ups, free) {
    const t = run, book = hero.extra[E.section];
    E.beaten++; E.xp += pay.xp; E.gold += gold; if (!free) { E.counted = E.beaten; book.best = Math.max(book.best, E.beaten); }
    E.next = R.meet(E.section, hero);
    save(); paintHud();
    const note = `<p>${E.beaten} beaten in this run${free ? '. Training runs don\'t count for your best' : E.beaten > E.best ? `, ${E.best ? 'your best so far' : 'and counting'}` : `. Your best is ${E.best}`}.</p>`;
    if (ups || hero.free || (end.gear && cramped())) { await gearPage(end, head); await levelUps(ups); head = ''; } else head += gearHTML(end);
    for (;;) {
      if (t !== run) return;
      const next = R.endlessFoe(E.section, E.beaten, hero, E.next), used = R.extraLeft(hero, E.section).none, B2 = F.begin(Object.assign({}, hero), next, { kind: 'endless', used });
      const pick = await ask(`${head}${note}<div class="lesson next3"><b>Next: ${next.name}</b>${facts(next)}${used ? '' : formLine(B2) + riskHTML()}</div>
      <div class="row"><button class="main" data-pick="go" autofocus>Fight on</button><button data-pick="gear">Change gear</button><button data-pick="stop">Stop here</button></div>`, { cls: 'wide' });
      if (t !== run) return;
      if (pick === 'gear') { await showBag(); continue; }
      if (pick === 'go') { startFight('endless'); return; }
      break;
    }
    save(); showMap();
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
    const t = run, guard = B && !B.kind && B.foe.guardian ? B.foe : null, back = B && B.kind === 'back';
    phase = 'wait'; clock.stop(); quickClock.stop(); hero.tally.falls++;
    const end = B ? F.close(B, 'lost') : { broke: [], weak: [] };
    if (guard) { hero.worn = hero.worn || {}; hero.worn[guard.id] = (hero.worn[guard.id] || 0) + 1; }
    const cost = R.carried(hero, back ? R.sectionOf(B.at) : undefined); hero.guest = null; if (B) B.show = null; save(); paintHud();
    const apart = cramped(), camp = D.sections[hero.camp].camp, bed = `<p>You are rested, and the bed cost ${cost} gold.${hero.gold < 0 ? ` You owe ${-hero.gold} gold now. Until it is paid you can still get beds and repairs, but nothing else.` : ''}</p>`;
    if (E) await ask(`<h2>Your run ends here</h2><p>You beat ${E.beaten} ${E.beaten === 1 ? 'creature' : 'creatures'} in ${D.sections[E.section].name}${(E.counted || 0) > E.best ? ', and that is your best run there' : E.best ? `. Your best there is ${E.best}` : ''}.</p>${E.xp || E.gold ? `<ul class="gains"><li>+${E.xp} XP and +${E.gold} gold in all, and you keep it</li></ul>` : ''}<p>Someone carried you to ${camp}. Your journey stands where it was.</p>${bed}${apart ? '' : gearHTML(end)}<div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`, { cls: 'fightend' });
    else await ask(`<h2>You wake up in a bed</h2><p>Someone carried you back to ${camp}. You keep your gear, your XP and every step of road you restored.</p>${bed}${apart ? '' : gearHTML(end)}${guard ? `<p>${guard.name} is worn out as well. Next time it starts with ${R.guardian(guard.id, hero).worn}% less health.</p>` : ''}
      <p>There are ${hero.camp === R.sectionOf(hero.way) ? 'wisps to hunt and creatures to fight' : 'creatures to fight in endless mode'} if you want to grow stronger first. And the Monsterpedia keeps what you have seen of this one.</p><div class="row"><button class="main" data-pick="ok" autofocus>Get up</button></div>`, { cls: 'fightend' });
    if (apart && end.gear && t === run) await gearPage(end, '<h2>After the fight</h2>');
    if (t === run) showCamp();
  }
  function ending() {
    const y = hero.tally, all = y.right + y.wrong, part = (a, b) => (b ? Math.round((a / b) * 100) : 0) + '%';
    const rows = [['Answers right', `${y.right} of ${all}, ${part(y.right, all)}`], y.swift && ['Swift answers', `${y.swift}, ${part(y.swift, y.right)}`], ['Blows dodged', `${y.dodged} of ${y.blows}, ${part(y.dodged, y.blows)}`], ['Perfect dodges and parries', y.perfect], y.parried && ['Parried', y.parried],
      ['Longest streak', y.bestStreak], [classOf().help.name, `used ${y.rages}×`], ['Falls', y.falls], ['Nights paid for', y.beds], y.broken && ['Things broken', y.broken], y.seconds >= 30 && ['Time on the clock', `${Math.round(y.seconds / 60)} min`], ['Level', hero.level]].filter(Boolean);
    return ask(`<h2>Factor Forest is whole again</h2><p>The Hydra is gone and the road runs clear to the far side. ${nameOf(hero)} did what the scholars and the soldiers could not. But the Unknown still sits in its tower with the rest of the numbers, and something large shifts in the Root Caverns ahead.</p>
      <dl class="stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p>The Root Caverns are not built yet. Until then there is endless mode: every place in the forest is open to you.</p><div class="row"><button class="main" data-pick="ok">Close</button></div>`, { cancel: true });
  }

  /* ---------- menu ---------- */
  // Out of a fight or off a road step before it is done: wounds and wear stay, the enemy is fresh again next time
  function walkAway() {
    if (B && B.pure) F.close(B, 'left');
    const at = R.spot(hero); if (!hero.atCamp && at % 8 === 0 && at < R.STEPS) { hero.atCamp = true; hero.camp = R.sectionOf(at); hero.near = null; }
    save();
  }
  async function showMenu() {
    const busy = mode === 'fight' || mode === 'road';
    for (;;) {
      const pick = await ask(`<h2>${busy ? 'Paused' : 'Menu'}</h2><div class="stack"><button class="main" data-pick="close" autofocus>${busy ? 'Go on' : 'Close'}</button>
        ${busy ? '<button data-pick="book">Skills and math moves</button><button data-pick="beasts">Monsterpedia</button>' : '<button data-pick="log">Log of your fights</button><button data-pick="story">Read the story again</button>'}<button data-pick="rules">How it works</button>${canFull ? `<button data-pick="full">${fullWord()}</button>` : ''}<div class="side"><button data-pick="sound">Sounds: ${prefs.sound ? 'on' : 'off'}</button><button data-pick="music">${musicWord()}</button></div><button data-pick="pace">Pace: ${R.pace(hero).name}</button>
        ${busy ? `<button data-pick="leave">${E ? 'End this run' : B && B.kind ? 'Leave the hunt' : 'Leave, and start this step over later'}</button>` : ''}<button data-pick="title">Save and go to the title</button></div>${busy ? '<p class="small">A new pace counts from the next problem.</p>' : ''}${net.on ? `<p class="small" data-online>${onlineText()}</p>` : ''}`, { cls: 'veil', cancel: true });
      if (pick === 'book') await showBook();
      else if (pick === 'beasts') await showBeasts(); else if (pick === 'rules') await showRules(); else if (pick === 'log') await showLog();
      else if (pick === 'sound') { prefs.sound = !prefs.sound; store.set(PREFS, prefs); sounds.gold(); }
      else if (pick === 'music') switchMusic();
      else if (pick === 'full') { await goFull(); }
      else if (pick === 'pace') { const all = Object.keys(D.paces); hero.pace = all[(all.indexOf(hero.pace) + 1) % all.length]; save(); if (mode === 'camp') paintCamp(); }
      else {
        if (busy && hero.hp <= 0 && (pick === 'leave' || pick === 'title')) { fall(); return; }
        if (pick === 'leave') { walkAway(); showMap(); }
        if (pick === 'story') { showStory(mode === 'camp' ? showCamp : showMap); return; }
        if (pick === 'title') { if (busy) walkAway(); else save(); showTitle(); }
        break;
      }
    }
    if (phase === 'answer' && $('.answer input')) $('.answer input').focus({ preventScroll: true });
  }

  /* ---------- clicks and keys ---------- */
  const doors = {
    title: showTitle, map: showMap, camp: () => toCamp(), camps: showCamps, sleep: sleepNow, guest: async () => { await showGuest(); if (mode === 'map') showMap(); }, go: goOn, bag: showBag, book: showBook, beasts: () => showBeasts(), rules: () => showRules(), menu: showMenu, ending, showme: showMe, help: callHelp,
    hunt: () => startFight('hunt'), endless: showEndless, blank, useboth: () => go(chosen),
    new: () => newJourney(), journeys: () => showJourneys(),
    continue(b) { const last = lastPlayed(); if (last) openJourney(last.n, b); else showTitle(); },
    join: joinOnline, online: showOnline,
    what: pinPlain, music(b) { switchMusic(); b.textContent = musicWord(); },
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
    else if (mode === 'camp') dressUp(d, paintCamp);
  });
  // Quick questions count from the first touch, not when the finger comes off: half a second matters there
  app.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-quick]'); if (b && !b.disabled && quickAnswer && e.button === 0) { e.preventDefault(); quickAnswer(+b.dataset.quick); } });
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

  window.TU_Game = { music, get hero() { return hero; }, get fight() { return B; }, get problem() { return T; }, get phase() { return phase; }, get mode() { return mode; }, clock, quickClock, net, showTitle, showMap, showCamp, showGuest, showBeasts, startFight, helpNow: callHelp, fit, save, repaint() { paintPals(); paintPlate(); paintHud(); paintTurn(); paintPots(); } };
  showTitle();
  if (net.on) net.sync();
})();
