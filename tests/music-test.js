/* The tunes, read without any sound: every bar adds up, every part can be played, and every place and guardian has its music.
   Run with: node tests/music-test.js */
'use strict';
const X = require('../js/music.js'), D = require('../js/data.js');
let done = 0, bad = 0;
const ok = (yes, what) => { done++; if (!yes) { bad++; if (bad < 20) console.log('WRONG ' + what); } };

D.sections.forEach((s, i) => { for (const id of ['road' + i, 'camp' + i, 'fight' + i, s.big]) ok(X.TUNES[id], `${s.name} has ${id}`); });
for (const [id, t] of Object.entries(X.TUNES)) {
  let c; try { c = X.compile(t); } catch (e) { ok(false, `${id}: ${e.message}`); continue; }
  const chords = t.chords.split(' ').map(X.chord), used = new Set(t.rounds.flatMap((r) => r.split(' ')));
  ok(c.length === chords.length * t.bar && c.second > 0.1 && c.second < 0.7, `${id}: length ${c.length}, ${c.second} s for an eighth`);
  ok(X.LEVELS[id] > 0.1 && X.LEVELS[id] < 1, `${id}: has a loudness`);
  for (const p of used) ok(t.parts[p], `${id}: no part ${p}`);
  for (const [name, p] of Object.entries(t.parts)) {
    ok(used.has(name), `${id}: ${name} is never heard`); ok(X.INSTRUMENTS[p.play], `${id}: no instrument ${p.play}`); ok(p.vol > 0 && p.vol < 1.2 && p.calm >= 0 && p.calm <= 1.5, `${id}: loudness of ${name}`); ok(c.parts[name].length, `${id}: ${name} is empty`);
    for (const n of c.parts[name]) ok(n.at >= 0 && n.at < c.length && n.len > 0 && n.at + n.len <= c.length + 1e-9 && (n.note === 0 || (n.note >= 28 && n.note <= 98)) && n.loud > 0 && n.loud <= 1, `${id}: ${name} at ${n.at}`);
    // a long note on a strong beat belongs to its chord
    if (p.what === 'tune' || p.what === 'mirror') for (const n of c.parts[name]) if (n.at % t.bar === 0 && n.len >= 2) ok(chords[Math.floor(n.at / t.bar)].tones.includes(n.note % 12), `${id}: ${name} in bar ${Math.floor(n.at / t.bar) + 1} is beside the chord`);
  }
  ok(Object.values(t.parts).some((p) => p.calm > 0.3) && Object.values(t.parts).some((p) => p.calm === 0), `${id}: something stays while a problem is open, and something steps back`);
}
const heads = Object.values(X.TUNES.hydra.parts).filter((p) => p.head).map((p) => p.head); ok(heads.length === D.enemies.hydra.heads && new Set(heads).size === heads.length, 'a voice for every head');
console.log(`music: ${done} checks, ${bad} failed`); process.exitCode = bad ? 1 : 0;
