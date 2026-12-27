/* AlgeRPG: the music. Every tune is written down here as notes, and the instruments are made by code, so there is nothing to load.
   Each place has one tune: on the road, slower in its camp, and with drums in a fight. The four guardians have their own.
   While a problem is open the music steps back: only the soft parts go on (see calm).
   Tests can read the tunes without any sound: compile() turns one into a list of notes. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TU_Music = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- the tunes ----------
     beat: quarter notes per minute. bar: eighths in a bar. chords: one per bar. tune: note:length in eighths, - is a rest.
     parts: who plays. play: the instrument. what: "tune", or a pattern for one bar (several take turns, bar by bar):
       digits are the notes of the chord from low to high, r f o are its root, fifth and octave in the bass, x and o are loud and soft hits,
       - holds the note, . is silence. A pattern may have any number of steps, they share the bar.
     at: around which note the chord lies. up: so many half steps higher. vol, pan (-1 left, 1 right), wet (room), echo.
     calm: how much of it is left while a problem is open. rounds: which parts play the first time through, the second time, and so on. */
  const EDGE = {
    chords: 'G C G D Em C D G C G Am D C G D G',
    tune: `B4:2 D5:2 G5:3 F#5:1 | E5:4 C5:2 E5:2 | D5:3 B4:1 G4:2 B4:2 | A4:6 -:2 | B4:2 E5:2 G5:3 F#5:1 | E5:2 G5:2 E5:2 C5:2 | D5:3 E5:1 F#5:2 A5:2 | G5:6 -:2 |
      E5:3 G5:1 C6:2 G5:2 | B5:2 G5:2 D5:4 | C5:2 E5:2 A5:3 G5:1 | F#5:4 A5:2 F#5:2 | G5:2 E5:2 C5:2 E5:2 | D5:2 B4:2 G4:4 | A4:2 B4:1 C5:1 D5:2 F#5:2 | G5:6 -:2`,
  };
  const MOSS = {
    chords: 'Dm C Bb F Gm Dm A Dm F C Bb F Gm Dm A Dm',
    tune: `A4:4 F4:2 | G4:3 E4:1 C4:2 | D4:2 F4:2 Bb4:2 | A4:6 | Bb4:3 A4:1 G4:2 | A4:2 F4:2 D4:2 | E4:2 C#4:2 E4:2 | D4:6 |
      C5:4 A4:2 | G4:4 E4:2 | F4:2 Bb4:2 D5:2 | C5:6 | D5:3 C5:1 Bb4:2 | A4:3 G4:1 F4:2 | E4:2 G4:2 E4:2 | D4:6`,
  };
  const GLADE = {
    chords: 'Fmaj7 C Fmaj7 Em7 Am7 Em7 Dm7 G Am G Fmaj7 C Dm7 Em7 Fmaj7 C',
    tune: `E5:3 C5:1 A4:4 | G4:2 C5:2 E5:4 | A5:3 G5:1 E5:4 | D5:2 B4:2 G4:4 | C5:3 E5:1 A5:4 | G5:2 E5:2 B4:4 | F5:3 E5:1 C5:2 A4:2 | B4:4 D5:4 |
      E5:2 A5:2 C6:4 | B5:3 G5:1 D5:4 | C5:2 F5:2 A5:4 | G5:3 E5:1 C5:4 | D5:2 F5:2 A5:2 C6:2 | B5:3 G5:1 E5:4 | A5:2 E5:2 C5:2 E5:2 | G5:4 C5:4`,
  };
  const DEEP = {
    chords: 'Cm Cm Ab Cm Fm Cm Db G Ab Eb Fm Cm Db Cm G Cm',
    tune: `G4:6 Eb4:2 | C4:6 -:2 | Eb4:4 C4:2 Ab3:2 | G3:6 -:2 | Ab4:6 F4:2 | Eb4:4 C4:4 | F4:4 Db4:2 Ab3:2 | B3:6 -:2 |
      C5:4 Ab4:4 | Bb4:4 G4:4 | Ab4:4 F4:2 C4:2 | G4:6 -:2 | Ab4:4 F4:4 | G4:2 Eb4:2 C4:4 | D4:4 B3:2 G3:2 | C4:6 -:2`,
  };
  const of = (song, more) => Object.assign({ bar: 8 }, song, more);
  const TUNES = {
    /* The Edge: warm and light */
    road0: of(EDGE, { beat: 98, parts: {
      strings: { play: 'pluck', what: '0.2.3.2. 0.2.4.2.', at: 55, vol: 0.32, pan: -0.25, wet: 0.2, calm: 0.75 },
      low: { play: 'bass', what: 'r---f---', vol: 0.5, calm: 0.6 },
      flute: { play: 'flute', what: 'tune', vol: 0.36, pan: 0.15, wet: 0.35, calm: 0 },
      lute: { play: 'pluck', what: 'tune', vol: 0.62, pan: 0.2, wet: 0.3, calm: 0 },
      air: { play: 'pad', what: '012', at: 62, vol: 0.2, wet: 0.4, calm: 0.7 },
    }, rounds: ['strings low lute', 'strings low air flute', 'strings low air', 'strings low lute flute'] }),
    camp0: of(EDGE, { beat: 70, parts: {
      strings: { play: 'pluck', what: '0.2.3... 0.2.4...', at: 55, vol: 0.38, pan: -0.2, wet: 0.35, calm: 0.8 },
      air: { play: 'pad', what: '012', at: 60, vol: 0.24, wet: 0.5, calm: 0.8 },
      flute: { play: 'flute', what: 'tune', up: -12, vol: 0.44, pan: 0.1, wet: 0.5, calm: 0 },
      lute: { play: 'pluck', what: 'tune', vol: 0.5, pan: 0.2, wet: 0.45, calm: 0 },
    }, rounds: ['strings air lute', 'strings air', 'strings air flute'] }),
    fight0: of(EDGE, { beat: 138, parts: {
      strings: { play: 'bow', what: '0121 0212', steps: 8, at: 57, vol: 0.4, pan: -0.3, wet: 0.15, calm: 0.4 },
      low: { play: 'bass', what: 'r.r.f.r. r.r.f.o.', vol: 0.62, calm: 0.5 },
      reed: { play: 'reed', what: 'tune', vol: 0.3, pan: 0.15, wet: 0.25, calm: 0 },
      flute: { play: 'flute', what: 'tune', up: 12, vol: 0.14, pan: 0.35, wet: 0.3, calm: 0 },
      air: { play: 'pad', what: '012', at: 62, vol: 0.18, wet: 0.3, calm: 1.1 },
      kick: { play: 'kick', what: 'x...x.x. x...x...', vol: 0.55, calm: 0 }, snare: { play: 'snare', what: '..x...x.', vol: 0.3, wet: 0.1, calm: 0 }, shaker: { play: 'shaker', what: 'xoxoxoxo', vol: 0.16, pan: 0.3, calm: 0 },
    }, rounds: ['strings low kick snare shaker air reed', 'strings low kick snare shaker air', 'strings low kick snare shaker air reed flute'] }),
    /* The Bramble Boar: stomp, stomp, clap */
    boar: of({ chords: 'Em Em Em D C D Em B G D C B Em C B Em',
      tune: `E4:1 E4:1 G4:1 E4:1 B4:2 A4:2 | G4:1 F#4:1 E4:2 -:2 B3:2 | E4:1 E4:1 G4:1 E4:1 B4:2 D5:2 | A4:4 F#4:2 D4:2 | E4:1 G4:1 C5:2 B4:1 A4:1 G4:2 | F#4:1 A4:1 D5:2 C5:1 B4:1 A4:2 | B4:2 G4:2 E4:2 G4:2 | F#4:2 D#4:2 B3:4 |
        G4:2 B4:2 D5:3 B4:1 | A4:2 F#4:2 D4:4 | E4:2 G4:2 C5:3 G4:1 | F#4:2 B4:2 D#5:4 | E5:1 D5:1 B4:2 G4:2 B4:2 | C5:1 B4:1 G4:2 E4:2 G4:2 | F#4:1 G4:1 A4:2 F#4:2 D#4:2 | E4:6 -:2` }, { beat: 126, parts: {
      horn: { play: 'horn', what: 'tune', vol: 0.42, pan: -0.1, wet: 0.2, calm: 0 },
      reed: { play: 'reed', what: 'tune', up: 12, vol: 0.2, pan: 0.25, wet: 0.2, calm: 0 },
      strings: { play: 'bow', what: '0.00.00. 0.00.0.0', at: 52, vol: 0.46, pan: 0.2, wet: 0.1, calm: 0.35 },
      low: { play: 'bass', what: 'rr..rr.. rr..rrfo', vol: 0.72, calm: 0.5 },
      air: { play: 'pad', what: '012', at: 59, vol: 0.14, wet: 0.3, calm: 1.3 },
      stomp: { play: 'stomp', what: 'xx..xx..', vol: 0.72, wet: 0.1, calm: 0 }, clap: { play: 'clap', what: '..x...x.', vol: 0.34, wet: 0.25, calm: 0 }, tom: { play: 'tom', what: '........|........|........|....xxxx', vol: 0.4, pan: 0.2, calm: 0 },
    }, rounds: ['horn low stomp clap strings air', 'reed horn low stomp clap strings tom air', 'low stomp clap tom strings air'] }),

    /* The Mosswood: slow and soft, in three */
    road1: of(MOSS, { bar: 6, beat: 82, parts: {
      harp: { play: 'pluck', what: '0.2.3. 0.2.4.', at: 50, vol: 0.36, pan: 0.2, wet: 0.35, calm: 0.75 },
      flute: { play: 'flute', what: 'tune', vol: 0.44, pan: -0.15, wet: 0.45, calm: 0 },
      low: { play: 'bass', what: 'r-----', vol: 0.42, calm: 0.6 },
      air: { play: 'pad', what: '012', at: 57, vol: 0.22, wet: 0.5, calm: 0.75 },
      drops: { play: 'bell', what: '......|....3.|......|.2....|......|......|...4..|......', at: 74, vol: 0.12, pan: 0.5, wet: 0.5, echo: 0.4, calm: 0.7 },
    }, rounds: ['harp low flute drops', 'harp low air drops', 'harp low air flute drops'] }),
    camp1: of(MOSS, { bar: 6, beat: 60, parts: {
      harp: { play: 'pluck', what: '0..2.. 0..3..', at: 50, vol: 0.4, pan: 0.15, wet: 0.45, calm: 0.8 },
      air: { play: 'pad', what: '012', at: 57, vol: 0.26, wet: 0.55, calm: 0.8 },
      flute: { play: 'flute', what: 'tune', vol: 0.3, pan: -0.1, wet: 0.6, calm: 0 },
      drops: { play: 'bell', what: '......|....3.|......|......|..2...|......|......|......', at: 74, vol: 0.1, pan: 0.5, wet: 0.5, echo: 0.4, calm: 0.7 },
    }, rounds: ['harp air flute drops', 'harp air drops'] }),
    fight1: of(MOSS, { bar: 6, beat: 168, parts: {
      strings: { play: 'bow', what: '012312 013210', at: 53, vol: 0.32, pan: -0.25, wet: 0.2, calm: 0.35 },
      low: { play: 'bass', what: 'r..f.. r..o..', vol: 0.66, calm: 0.5 },
      reed: { play: 'reed', what: 'tune', up: 12, vol: 0.27, pan: 0.15, wet: 0.3, calm: 0 },
      horn: { play: 'horn', what: 'tune', vol: 0.24, pan: -0.1, wet: 0.3, calm: 0 },
      air: { play: 'pad', what: '012', at: 57, vol: 0.2, wet: 0.35, calm: 1.1 },
      kick: { play: 'kick', what: 'x.....', vol: 0.55, calm: 0 }, tom: { play: 'tom', what: '...x.. ...x.o', vol: 0.34, pan: 0.25, wet: 0.1, calm: 0 }, shaker: { play: 'shaker', what: 'o.xo.x', vol: 0.15, pan: -0.3, calm: 0 },
    }, rounds: ['strings low air kick tom shaker reed', 'strings low air kick tom shaker', 'strings low air kick tom shaker reed horn'] }),
    /* The Moss Troll: big slow steps */
    troll: of({ chords: 'Dm Dm Bb A Gm Dm Eb A Dm C Bb A Gm Dm A Dm',
      tune: `D3:4 A3:3 G#3:1 | A3:4 F3:2 D3:2 | F3:4 D4:3 C4:1 | C#4:4 A3:4 | Bb3:4 D4:3 C4:1 | A3:4 F3:4 | G3:2 Bb3:2 Eb4:3 D4:1 | C#4:4 E4:2 A3:2 |
        D4:4 F4:3 E4:1 | E4:4 C4:2 G3:2 | D4:4 F4:2 D4:2 | E4:4 C#4:2 A3:2 | Bb3:2 A3:1 G3:1 D4:4 | A3:2 G3:1 F3:1 D4:4 | C#4:2 D4:1 E4:1 G4:2 E4:2 | D4:6 -:2` }, { beat: 84, parts: {
      horn: { play: 'horn', what: 'tune', vol: 0.6, wet: 0.35, calm: 0 },
      reed: { play: 'reed', what: 'tune', up: 12, vol: 0.18, pan: 0.2, wet: 0.35, calm: 0 },
      strings: { play: 'bow', what: '0.0.0.00 0.0.0.12', at: 50, vol: 0.48, pan: -0.2, wet: 0.15, calm: 0.35 },
      low: { play: 'bass', what: 'r---r--- r---f---', vol: 0.8, calm: 0.5 },
      air: { play: 'pad', what: '012', at: 55, vol: 0.2, wet: 0.4, calm: 1.1 },
      step: { play: 'stomp', what: 'x...x...', vol: 0.95, wet: 0.35, calm: 0.18 }, tom: { play: 'tom', what: '................|................|................|..........x.x.xx', vol: 0.42, pan: -0.2, wet: 0.2, calm: 0 }, shaker: { play: 'shaker', what: '..x...x.', vol: 0.16, pan: 0.3, calm: 0 },
    }, rounds: ['horn low step strings air', 'horn reed low step strings tom shaker air', 'low step strings tom shaker air'] }),

    /* The Glass Glade: clear bells with an echo */
    road2: of(GLADE, { beat: 78, parts: {
      bells: { play: 'bell', what: 'tune', vol: 0.46, pan: 0.1, wet: 0.35, echo: 0.45, calm: 0 },
      sparks: { play: 'bell', what: '0..2..3. ..1..3..', at: 72, vol: 0.13, pan: -0.45, wet: 0.4, echo: 0.3, calm: 0.7 },
      air: { play: 'pad', what: '0123', at: 64, vol: 0.2, wet: 0.6, calm: 0.75 },
      strings: { play: 'pluck', what: '0...2... 0...3...', at: 53, vol: 0.32, pan: 0.2, wet: 0.35, calm: 0.75 },
      low: { play: 'bass', what: 'r-------', vol: 0.36, calm: 0.6 },
    }, rounds: ['bells air strings low', 'sparks air strings low', 'bells sparks air strings low'] }),
    camp2: of(GLADE, { beat: 58, parts: {
      bells: { play: 'bell', what: 'tune', up: -12, vol: 0.56, pan: 0.1, wet: 0.5, echo: 0.4, calm: 0 },
      air: { play: 'pad', what: '0123', at: 62, vol: 0.24, wet: 0.6, calm: 0.8 },
      strings: { play: 'pluck', what: '0...2... 0...3...', at: 53, vol: 0.34, pan: -0.15, wet: 0.45, calm: 0.8 },
    }, rounds: ['bells air strings', 'air strings'] }),
    fight2: of(GLADE, { beat: 134, parts: {
      bells: { play: 'bell', what: 'tune', vol: 0.34, pan: 0.1, wet: 0.2, echo: 0.22, calm: 0 },
      reed: { play: 'reed', what: 'tune', vol: 0.2, pan: -0.1, wet: 0.25, calm: 0 },
      strings: { play: 'bow', what: '01230123 02130213', at: 57, vol: 0.27, pan: -0.3, wet: 0.2, calm: 0.35 },
      low: { play: 'bass', what: 'r..r..r. r..r..f.', vol: 0.62, calm: 0.5 },
      air: { play: 'pad', what: '0123', at: 64, vol: 0.18, wet: 0.45, calm: 1.1 },
      kick: { play: 'kick', what: 'x..x..x. x..x....', vol: 0.5, calm: 0 }, snare: { play: 'snare', what: '....x...', vol: 0.26, wet: 0.2, calm: 0 }, shaker: { play: 'shaker', what: 'xoxoxoxo', vol: 0.15, pan: 0.35, calm: 0 },
    }, rounds: ['bells strings low air kick snare shaker', 'strings low air kick snare shaker', 'bells reed strings low air kick snare shaker'] }),
    /* The Mirror Stag: two bars from the left, and from the right the same notes upside down. D is the mirror, and Dorian looks the same in it:
       what fits D minor fits G turned over, A minor fits C, E minor fits F */
    stag: of({ chords: 'Dm Dm G G Am Em C F Dm Am G C F Dm Em G', mirror: 74,
      tune: `D5:1 E5:1 F5:2 A5:2 F5:2 | D6:3 C6:1 A5:2 F5:2 | -:8 | -:8 | E5:2 A5:2 C6:3 B5:1 | G5:2 B5:2 E5:4 | -:8 | -:8 |
        F5:1 E5:1 D5:2 A5:2 D6:2 | C6:2 A5:1 C6:1 E5:4 | -:8 | -:8 | A5:2 C6:2 F5:2 A5:2 | D6:2 A5:2 F5:2 D5:2 | -:8 | -:8` }, { beat: 138, parts: {
      call: { play: 'bell', what: 'tune', vol: 0.42, pan: -0.65, wet: 0.25, echo: 0.12, calm: 0 },
      answer: { play: 'bell', what: 'mirror', vol: 0.46, pan: 0.65, wet: 0.25, echo: 0.12, calm: 0 },
      callReed: { play: 'reed', what: 'tune', vol: 0.18, pan: -0.5, wet: 0.2, calm: 0 }, answerReed: { play: 'reed', what: 'mirror', vol: 0.22, pan: 0.5, wet: 0.2, calm: 0 },
      strings: { play: 'bow', what: '01210121 02120212', at: 53, vol: 0.3, wet: 0.2, calm: 0.35 },
      low: { play: 'bass', what: 'r..r.r.. r..r.f..', vol: 0.64, calm: 0.5 },
      air: { play: 'pad', what: '012', at: 62, vol: 0.18, wet: 0.45, calm: 1.1 },
      hooves: { play: 'wood', what: 'x.oxx.oxx.oxx.ox', vol: 0.2, pan: 0.1, wet: 0.2, calm: 0 }, kick: { play: 'kick', what: 'x...x...', vol: 0.5, calm: 0 }, snare: { play: 'snare', what: '........|........|........|....x.x.', vol: 0.24, wet: 0.2, calm: 0 },
    }, rounds: ['call answer strings low hooves kick air', 'call answer callReed answerReed strings low hooves kick snare air', 'strings low hooves kick snare air'] }),

    /* The Deep Roots: low and sparse, with a heart beating somewhere */
    road3: of(DEEP, { beat: 66, parts: {
      heart: { play: 'heart', what: 'xo......xo......', vol: 0.85, wet: 0.1, calm: 0.6 },
      air: { play: 'pad', what: '012', at: 51, vol: 0.3, wet: 0.6, calm: 0.75 },
      flute: { play: 'flute', what: 'tune', vol: 0.36, pan: -0.1, wet: 0.7, echo: 0.2, calm: 0 },
      harp: { play: 'pluck', what: '0.....2.|....3...|0.......|..2...1.', at: 48, vol: 0.42, pan: 0.3, wet: 0.55, echo: 0.2, calm: 0.8 },
      low: { play: 'bass', what: 'r-------', vol: 0.46, calm: 0.6 },
    }, rounds: ['heart air low harp', 'heart air low harp flute', 'heart air low flute'] }),
    camp3: of(DEEP, { beat: 54, parts: {
      air: { play: 'pad', what: '012', at: 55, vol: 0.28, wet: 0.6, calm: 0.8 },
      harp: { play: 'pluck', what: '0..2..3. 0..2..1.', at: 51, vol: 0.46, pan: 0.15, wet: 0.5, calm: 0.8 },
      flute: { play: 'flute', what: 'tune', vol: 0.3, pan: -0.1, wet: 0.65, calm: 0 },
      bells: { play: 'bell', what: 'tune', up: 12, vol: 0.14, pan: 0.2, wet: 0.5, echo: 0.3, calm: 0 },
    }, rounds: ['air harp flute', 'air harp', 'air harp bells'] }),
    fight3: of(DEEP, { beat: 126, parts: {
      horn: { play: 'horn', what: 'tune', vol: 0.42, pan: -0.1, wet: 0.3, calm: 0 },
      reed: { play: 'reed', what: 'tune', up: 12, vol: 0.18, pan: 0.2, wet: 0.3, calm: 0 },
      strings: { play: 'bow', what: '00100200 00100210', at: 48, vol: 0.36, pan: 0.2, wet: 0.15, calm: 0.35 },
      low: { play: 'bass', what: 'r.r.r.rf', vol: 0.68, calm: 0.5 },
      air: { play: 'pad', what: '012', at: 55, vol: 0.2, wet: 0.45, calm: 1.1 },
      heart: { play: 'heart', what: 'xo......xo......', vol: 0.8, calm: 0.7 }, kick: { play: 'kick', what: 'x.....x. x...x.x.', vol: 0.5, calm: 0 }, snare: { play: 'snare', what: '....x...', vol: 0.3, wet: 0.25, calm: 0 }, tom: { play: 'tom', what: '........|......xx', vol: 0.34, pan: -0.25, wet: 0.2, calm: 0 },
    }, rounds: ['horn strings low heart kick snare tom air', 'strings low heart kick snare tom air', 'horn reed strings low heart kick snare tom air'] }),
    /* The Hydra: nine voices, one for every head. The highest fall silent first */
    hydra: of({ chords: 'Cm Ab Fm G Cm Eb Db G',
      tune: 'G4:4 Eb4:4 | Ab4:4 C5:4 | Ab4:4 F4:4 | G4:6 B3:2 | C4:4 Eb4:2 G4:2 | Bb4:4 G4:4 | Ab4:4 F4:2 Db4:2 | D4:4 B3:4' }, { beat: 112, parts: Object.assign({
      horn: { play: 'horn', what: 'tune', vol: 0.46, wet: 0.3, calm: 0 },
      strings: { play: 'bow', what: '0.0010020.001020', at: 48, vol: 0.36, pan: -0.15, wet: 0.15, calm: 0.35 },
      low: { play: 'bass', what: 'r--r--r- r--r--rf', vol: 0.7, calm: 0.5 },
      stomp: { play: 'stomp', what: 'x.....x. x...x...', vol: 0.7, wet: 0.2, calm: 0 }, tom: { play: 'tom', what: '..x.x...|..x.x...|..x.x...|..x.xxxx', vol: 0.38, pan: 0.25, wet: 0.2, calm: 0 }, heart: { play: 'heart', what: 'xo......xo......', vol: 0.6, calm: 0.9 },
    }, Object.fromEntries([['0-------', 48], ['1-------', 48], ['2-------', 48], ['0-.0-.0-', 60], ['1-.1-.1-', 60], ['2-.2-.2-', 60], ['0-------', 72], ['..1-----', 72], ['....2---', 72]].map(([what, at], i) =>
      ['head' + (i + 1), { play: 'voice', what, at, head: i + 1, vol: [0.16, 0.15, 0.15, 0.1, 0.1, 0.1, 0.075, 0.075, 0.075][i], pan: [0, -0.3, 0.3, -0.5, 0.5, 0, 0.3, -0.3, 0][i], wet: 0.45, calm: 0.3 }]))),
    rounds: ['strings low stomp tom heart HEADS', 'horn strings low stomp tom heart HEADS', 'low stomp heart HEADS'].map((r) => r.replace('HEADS', 'head1 head2 head3 head4 head5 head6 head7 head8 head9')) }),
  };

  /* ---------- from written notes to a list ---------- */
  const KEYS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const key = (s) => (KEYS[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? 11 : 0)) % 12;
  function note(name) { const m = /^([A-G][#b]?)(\d)$/.exec(name); if (!m) throw new Error('not a note: ' + name); return 12 * (+m[2] + 1) + KEYS[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0); }
  const KINDS = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10] };
  function chord(name) { const m = /^([A-G][#b]?)(maj7|m7|m|7|)$/.exec(name); if (!m) throw new Error('not a chord: ' + name); return { root: key(m[1]), tones: KINDS[m[2]].map((n) => (n + key(m[1])) % 12), fifth: (key(m[1]) + 7) % 12 }; }
  // The notes of a chord from low to high, beginning just under a certain note, so that the hand hardly moves from chord to chord
  function stack(c, at, count = 10) { const out = []; for (let n = at - 5; out.length < count; n++) if (c.tones.includes(((n % 12) + 12) % 12)) out.push(n); return out; }
  const bassOf = (pitch) => { let n = 36 + pitch; while (n > 45) n -= 12; return n; };
  function melody(text, bar) {
    const out = []; let at = 0;
    text.split('|').forEach((b, i) => {
      let used = 0;
      for (const t of b.trim().split(/\s+/)) { const [n, len] = t.split(':'); if (!(+len > 0)) throw new Error('no length: ' + t); if (n !== '-') out.push({ at: at + used, len: +len, note: note(n) }); used += +len; }
      if (used !== bar) throw new Error(`bar ${i + 1} has ${used} instead of ${bar}: ${b.trim()}`);
      at += bar;
    });
    return { notes: out, bars: at / bar };
  }
  /* One time through: { length, parts: { name: [{ at, len, note, loud }] } }, all in eighths */
  function compile(t) {
    const chords = t.chords.trim().split(/\s+/).map(chord), tune = melody(t.tune, t.bar), length = chords.length * t.bar, parts = {};
    if (tune.bars !== chords.length) throw new Error(`${tune.bars} bars of tune over ${chords.length} chords`);
    for (const [name, p] of Object.entries(t.parts)) {
      const out = parts[name] = [], up = p.up || 0;
      if (p.what === 'tune') { for (const n of tune.notes) out.push({ at: n.at, len: n.len, note: n.note + up, loud: n.at % t.bar ? 0.88 : 1 }); continue; }
      if (p.what === 'mirror') { for (const n of tune.notes) out.push({ at: n.at + 2 * t.bar, len: n.len, note: 2 * t.mirror - n.note + up, loud: 1 }); continue; }
      if (/^\d+$/.test(p.what) && p.play === 'pad') { chords.forEach((c, i) => { const s = stack(c, p.at); for (const d of p.what) out.push({ at: i * t.bar, len: t.bar, note: s[+d], loud: 1 }); }); continue; }
      const bars = p.what.trim().split(/[\s|]+/);
      chords.forEach((c, i) => {
        let w = bars[i % bars.length]; if (p.steps) w = w.repeat(p.steps / w.length);
        const step = t.bar / w.length, s = p.at ? stack(c, p.at) : null; let held = null;
        for (let k = 0; k < w.length; k++) {
          const ch = w[k], at = i * t.bar + k * step;
          if (ch === '-') { if (held) held.len += step; continue; }
          if (ch === '.') { held = null; continue; }
          held = { at, len: step, note: 0, loud: ch === 'o' && !s && p.play !== 'bass' ? 0.5 : k ? 0.86 : 1 };
          if (p.play === 'bass') held.note = ch === 'r' ? bassOf(c.root) : ch === 'f' ? bassOf(c.root) + 7 : bassOf(c.root) + 12;
          else if (s) held.note = s[+ch] + up;
          out.push(held);
        }
      });
    }
    return { length, parts, second: 60 / t.beat / 2 };
  }
  const written = {}, get = (id) => (written[id] = written[id] || compile(TUNES[id]));

  /* ---------- the instruments ----------
     Strings and bells are worked out once per note and kept; the rest is made of simple waves. */
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const shelves = new WeakMap();
  const kept = (ctx, id, make) => { let s = shelves.get(ctx); if (!s) shelves.set(ctx, s = new Map()); if (!s.has(id)) s.set(id, make()); return s.get(id); };
  function dice(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function sample(ctx, seconds, fill, sides = 1) { const b = ctx.createBuffer(sides, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate); for (let c = 0; c < sides; c++) fill(b.getChannelData(c), ctx.sampleRate, c); return b; }
  const noise = (ctx) => kept(ctx, 'noise', () => sample(ctx, 1.2, (d) => { const r = dice(7); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; }));
  const room = (ctx) => kept(ctx, 'room', () => sample(ctx, 2.2, (d, rate, c) => { const r = dice(31 + c); let soft = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; soft += ((r() * 2 - 1) - soft) * (0.5 - 0.17 * t); d[i] = soft * Math.exp(-3.1 * t) * Math.min(1, t / 0.012); } }, 2));
  // A plucked string: a short burst runs round and round in a loop as long as one swing of the string, and gets duller each time
  const string = (ctx, n) => kept(ctx, 'string' + n, () => {
    const f = hz(n), loop = Math.floor(ctx.sampleRate / f - 0.5), real = ctx.sampleRate / (loop + 0.5), b = sample(ctx, 2.4, (d, rate) => {
      const r = dice(n * 97 + 5), keep = Math.pow(0.001, loop / (rate * (n < 60 ? 2.4 : 1.7))); let a = 0, top = 0;
      for (let i = 0; i <= loop; i++) { a += ((r() * 2 - 1) - a) * 0.42; d[i] = a; }
      let mean = 0; for (let i = 0; i <= loop; i++) mean += d[i] / (loop + 1); for (let i = 0; i <= loop; i++) d[i] -= mean;
      for (let i = loop + 1; i < d.length; i++) d[i] = keep * 0.5 * (d[i - loop] + d[i - loop - 1]);
      for (let i = 0; i < d.length; i++) top = Math.max(top, Math.abs(d[i]));
      const end = rate * 0.2; for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, i / 40) * Math.min(1, (d.length - i) / end) / top;
    });
    return { b, rate: f / real };
  });
  const bell = (ctx, n) => kept(ctx, 'bell' + n, () => ({ rate: 1, b: sample(ctx, 2.8, (d, rate) => {
    const f = hz(n), all = [[1, 1, 1.5], [2, 0.42, 2.4], [3.01, 0.2, 3.8], [4.17, 0.1, 6], [5.43, 0.06, 9]].filter(([m]) => f * m < rate * 0.42);
    for (let i = 0; i < d.length; i++) { const t = i / rate; let v = 0; for (const [m, a, fall] of all) v += a * Math.exp(-fall * t * (0.8 + n / 260)) * Math.sin(6.283185307 * f * m * t); d[i] = v * 0.56 * Math.min(1, t / 0.002) * Math.min(1, (d.length - i) / (rate * 0.2)); }
  }) }));
  // One swing of a singing voice: the overtones near the pitches that a mouth open for "ah" makes louder
  const sung = (ctx, n) => kept(ctx, 'sung' + n, () => {
    const f = hz(n), count = Math.min(40, Math.floor(4200 / f)), re = new Float32Array(count + 1), im = new Float32Array(count + 1), mouth = (p) => 0.16 + [[660, 110, 1], [1120, 130, 0.6], [2700, 220, 0.2]].reduce((s, [at, wide, a]) => s + a / (1 + ((p - at) / wide) ** 2), 0) + (p < 420 ? 0.3 : 0);
    for (let i = 1; i <= count; i++) im[i] = mouth(f * i) / i ** 0.7; return ctx.createPeriodicWave(re, im);
  });
  function osc(ctx, type, f, t, end, to, off = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = off; o.connect(to); o.start(t); o.stop(end); return o; }
  function level(ctx, to, v = 0) { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  function filter(ctx, to, type, f, q = 0.7) { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; }
  // Loudness of a held note: up in a, then slowly to hold, and gone in r after its end
  function shape(p, t, end, top, a, hold, r) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(top, t + a); p.setTargetAtTime(top * hold, t + a, 0.25); p.setTargetAtTime(0, Math.max(t + a, end), r / 3); return Math.max(t + a, end) + r * 1.6; }
  function hiss(ctx, to, t, len, v, type, f, q, a = 0.001) { const s = ctx.createBufferSource(), g = level(ctx, filter(ctx, to, type, f, q)); s.buffer = noise(ctx); s.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + a + len); s.start(t, (t * 7.13) % 0.8, len + a + 0.02); }
  function drop(ctx, to, t, from, down, fall, len, v) { const g = level(ctx, to), o = osc(ctx, 'sine', from, t, t + len + 0.02, g); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(down, t + fall); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + len); }
  const SAMPLED = { pluck: string, bell };
  function ring(ctx, to, t, len, v, s, r) { const x = ctx.createBufferSource(), g = level(ctx, to, v); x.buffer = s.b; x.playbackRate.value = s.rate; x.connect(g); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + len, r); x.start(t); x.stop(t + Math.min(2.8, len + r * 6)); }
  const INSTRUMENTS = {
    pluck: (ctx, to, t, len, n, v) => ring(ctx, to, t, Math.max(len, 0.5), v * 2, string(ctx, n), 0.22),
    bell: (ctx, to, t, len, n, v) => ring(ctx, to, t, Math.max(len, 0.9), v, bell(ctx, n), 0.4),
    flute(ctx, to, t, len, n, v) {
      const f = hz(n), g = level(ctx, to), end = shape(g.gain, t, t + len * 0.94, v * 0.62, 0.06, 0.86, 0.16), a = [osc(ctx, 'sine', f, t, end, g), osc(ctx, 'triangle', f, t, end, level(ctx, g, 0.3)), osc(ctx, 'sine', f * 2, t, end, level(ctx, g, 0.1))];
      if (len > 0.45) { const w = ctx.createGain(); w.gain.setValueAtTime(0, t); w.gain.linearRampToValueAtTime(9, t + Math.min(0.7, len)); osc(ctx, 'sine', 4.9, t, end, w); for (const o of a) w.connect(o.detune); }
      hiss(ctx, to, t, 0.09, v * 0.1, 'bandpass', Math.min(5200, f * 3), 1.2, 0.02);
    },
    reed(ctx, to, t, len, n, v) { const f = hz(n), low = filter(ctx, to, 'lowpass', Math.min(3400, 900 + f * 2.2)), g = level(ctx, low), end = shape(g.gain, t, t + len * 0.86, v * 0.55, 0.015, 0.66, 0.09); osc(ctx, 'square', f, t, end, level(ctx, g, 0.6)); osc(ctx, 'triangle', f, t, end, g, 5); },
    horn(ctx, to, t, len, n, v) { const f = hz(n), low = filter(ctx, to, 'lowpass', 300), g = level(ctx, low), end = shape(g.gain, t, t + len * 0.9, v * 0.5, 0.045, 0.74, 0.14); low.frequency.setValueAtTime(260, t); low.frequency.linearRampToValueAtTime(Math.min(2200, 500 + f * 3.4), t + 0.09); low.frequency.setTargetAtTime(Math.min(1500, 350 + f * 2.2), t + 0.1, 0.2); osc(ctx, 'sawtooth', f, t, end, g, -5); osc(ctx, 'sawtooth', f, t, end, g, 6); },
    bow(ctx, to, t, len, n, v) { const f = hz(n), low = filter(ctx, to, 'lowpass', Math.min(2600, 700 + f * 3)), g = level(ctx, low), end = t + Math.min(0.32, len * 0.95 + 0.08); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.85, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0006, end); osc(ctx, 'sawtooth', f, t, end, g, -7); osc(ctx, 'sawtooth', f, t, end, g, 7); },
    pad(ctx, to, t, len, n, v) { const f = hz(n), low = filter(ctx, to, 'lowpass', 850), g = level(ctx, low), end = shape(g.gain, t, t + len - 0.05, v * 0.22, Math.min(0.5, len * 0.35), 0.92, 0.55); osc(ctx, 'sawtooth', f, t, end, g, -8); osc(ctx, 'sawtooth', f, t, end, g, 8); osc(ctx, 'sine', f, t, end, g); },
    bass(ctx, to, t, len, n, v) { const f = hz(n), low = filter(ctx, to, 'lowpass', 520), g = level(ctx, low), end = shape(g.gain, t, t + len * 0.9, v * 0.62, 0.012, 0.6, 0.1); osc(ctx, 'triangle', f, t, end, g); osc(ctx, 'sine', f, t, end, level(ctx, g, 0.6)); osc(ctx, 'triangle', f * 2, t, end, level(ctx, g, 0.22)); },
    // Someone singing "ah"
    voice(ctx, to, t, len, n, v) {
      const f = hz(n), g = level(ctx, to), end = shape(g.gain, t, t + len * 0.95, v, Math.min(0.12, len * 0.4), 0.86, 0.2), w = ctx.createGain(); w.gain.value = 11; osc(ctx, 'sine', 5.1 + (n % 5) * 0.13, t, end, w);
      for (const off of [-6, 7]) { const o = osc(ctx, 'sine', f, t, end, g, off); o.setPeriodicWave(sung(ctx, n)); w.connect(o.detune); }
    },
    kick: (ctx, to, t, len, n, v) => { drop(ctx, to, t, 170, 50, 0.09, 0.3, v * 1.3); hiss(ctx, to, t, 0.03, v * 0.5, 'lowpass', 2600, 0.7); },
    stomp: (ctx, to, t, len, n, v) => { drop(ctx, to, t, 125, 40, 0.13, 0.5, v * 1.1); hiss(ctx, to, t, 0.13, v * 0.9, 'lowpass', 700, 0.8); },
    heart: (ctx, to, t, len, n, v) => drop(ctx, to, t, 74, 41, 0.12, 0.34, v),
    tom: (ctx, to, t, len, n, v) => { drop(ctx, to, t, 210, 105, 0.12, 0.32, v * 1.4); hiss(ctx, to, t, 0.04, v * 0.6, 'bandpass', 900, 0.8); },
    snare: (ctx, to, t, len, n, v) => { hiss(ctx, to, t, 0.18, v * 2.2, 'bandpass', 2100, 0.6); drop(ctx, to, t, 260, 180, 0.05, 0.12, v * 0.9); },
    clap: (ctx, to, t, len, n, v) => { for (const d of [0, 0.012, 0.026]) hiss(ctx, to, t + d, d > 0.02 ? 0.15 : 0.02, v * 1.8, 'bandpass', 1350, 0.9); },
    shaker: (ctx, to, t, len, n, v) => hiss(ctx, to, t, 0.05, v * 1.8, 'highpass', 5200, 0.7, 0.012),
    wood: (ctx, to, t, len, n, v) => { drop(ctx, to, t, 920, 780, 0.02, 0.07, v * 1.8); drop(ctx, to, t, 1530, 1400, 0.02, 0.04, v * 0.8); },
  };

  /* ---------- playing ---------- */
  const LOUD = 0.5;
  // Set after measuring each tune, so that camps are softer than the road and fights a little louder
  const LEVELS = {
    road0: 0.32, camp0: 0.35, fight0: 0.5, boar: 0.66, road1: 0.37, camp1: 0.39, fight1: 0.56, troll: 0.67,
    road2: 0.46, camp2: 0.45, fight2: 0.54, stag: 0.47, road3: 0.53, camp3: 0.39, fight3: 0.64, hydra: 0.41,
  };
  // One tune that is going on. mood: { calm: a problem is open, heads: how many of the Hydra's are left }
  function deck(ctx, out, id, from, start, mood) {
    const t = TUNES[id], c = get(id), all = level(ctx, out, LEVELS[id] || 1), r = dice(id.length * 131 + 7), parts = {}, dry = level(ctx, all, 1);
    const wet = ctx.createConvolver(); wet.buffer = room(ctx); wet.connect(level(ctx, all, 0.55));
    const delay = ctx.createDelay(1.5), back = level(ctx, delay, 0.36), soft = filter(ctx, back, 'lowpass', 2600); delay.delayTime.value = Math.min(1.4, c.second * 3); delay.connect(soft); delay.connect(all);
    const aim = (p, m) => (p.head && p.head > m.heads ? 0 : m.calm ? p.calm : 1);
    for (const [name, p] of Object.entries(t.parts)) {
      const g = ctx.createGain(), side = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (side.pan) side.pan.value = p.pan || 0;
      g.gain.value = aim(p, mood); g.connect(side); side.connect(dry); if (p.wet) side.connect(level(ctx, wet, p.wet)); if (p.echo) side.connect(level(ctx, delay, p.echo)); parts[name] = g;
    }
    // every round as one list in the order of time; round and place say where the playing is
    const rounds = t.rounds.map((names) => names.split(' ').flatMap((name) => c.parts[name].map((n) => ({ at: n.at, n, name }))).sort((a, b) => a.at - b.at));
    // strings and bells this tune needs, in the order they come: made one at a time while it plays, so that nothing stutters
    const need = [], seen = new Set(); for (const list of rounds) for (const { n, name } of list) { const s = SAMPLED[t.parts[name].play], k = t.parts[name].play + n.note; if (s && !seen.has(k)) { seen.add(k); need.push(() => s(ctx, n.note)); } }
    let round = Math.floor(from / c.length), base = start - (from % c.length) * c.second, i = 0; const first = from % c.length; while (i < rounds[round % rounds.length].length && rounds[round % rounds.length][i].at < first) i++;
    return {
      id, all,
      // Hands everything that begins before the given moment to the instruments
      until(end) {
        for (;;) {
          const list = rounds[round % rounds.length];
          if (i >= list.length) { if (base + c.length * c.second > end) return; base += c.length * c.second; round++; i = 0; continue; }
          const { n, name } = list[i], at = base + n.at * c.second; if (at > end) return; i++;
          const p = t.parts[name], hand = p.play === 'pluck' || p.play === 'bell' ? r() * 0.012 : 0;
          if (at < ctx.currentTime - 0.05) continue; // the computer was busy: rather skip a note than play it late
          INSTRUMENTS[p.play](ctx, parts[name], Math.max(at + hand, ctx.currentTime), n.len * c.second, n.note, p.vol * n.loud * (0.92 + 0.12 * r()));
        }
      },
      prepare() { const make = need.shift(); if (make) make(); },
      mood(m, now) { for (const [name, p] of Object.entries(t.parts)) parts[name].gain.setTargetAtTime(aim(p, m), now, m.calm ? 0.4 : 0.18); },
      // where to go on later: at the beginning of a line of four bars
      place(now) { const line = t.bar * 4, x = Math.max(0, (now - base) / c.second) + round * c.length; return Math.ceil(x / line) * line % (c.length * rounds.length); },
      fade(now, s) { all.gain.cancelScheduledValues(now); all.gain.setTargetAtTime(0, now, s / 3); setTimeout(() => all.disconnect(), s * 1000 + 2500); },
    };
  }
  /* The player for the page. sound(): gives the AudioContext, made at the first click, because browsers allow no sound before that */
  function player(sound) {
    let ctx = null, out = null, now = null, timer = 0, want = null, mood = { calm: false, heads: 9 }, loud = 1, on = false, clicked = false; const places = {};
    const go = () => { if (now) { now.until(ctx.currentTime + 0.35); now.prepare(); } };
    function begin() {
      if (!on || !want || !clicked || document.hidden) return;
      if (!ctx) { ctx = sound(); if (!ctx) return; out = level(ctx, ctx.destination, LOUD * loud); }
      if (ctx.state !== 'running') ctx.resume();
      if (now && now.id === want) return;
      const t = ctx.currentTime, later = now ? 0.45 : 0.08; if (now) { places[now.id] = now.place(t); now.fade(t, 0.9); }
      now = deck(ctx, out, want, places[want] || 0, t + later, mood); clearInterval(timer); timer = setInterval(go, 90); go();
    }
    function end() { clearInterval(timer); timer = 0; if (now) { places[now.id] = now.place(ctx.currentTime); now.fade(ctx.currentTime, 0.4); now = null; } }
    const api = {
      get id() { return now ? now.id : null; }, get want() { return want; }, get on() { return on; }, get mood() { return mood; },
      play(id) { if (id === want || (id && !TUNES[id])) return; want = id; if (!id) end(); else begin(); },
      set(m) { const n = Object.assign({}, mood, m); if (n.calm === mood.calm && n.heads === mood.heads) return; mood = n; if (now) now.mood(mood, ctx.currentTime); },
      turn(yes) { on = !!yes; if (on) begin(); else end(); },
      volume(v) { loud = v; if (out) out.gain.setTargetAtTime(LOUD * loud, ctx.currentTime, 0.05); },
      again() { for (const k of Object.keys(places)) delete places[k]; if (now) { const id = now.id; now.fade(ctx.currentTime, 0.2); now = null; want = id; begin(); } },
      // a click or a key came: from now on there may be sound
      wake() { clicked = true; begin(); },
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) end(); else begin(); });
    return api;
  }
  // The same notes into a recording, for checking how loud it is: resolves to an AudioBuffer. The notes are handed over bit by bit, as on the page
  function record(id, seconds, mood = {}, from = 0) {
    const ctx = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100), d = deck(ctx, level(ctx, ctx.destination, LOUD), id, from, 0.05, Object.assign({ calm: false, heads: 9 }, mood)); d.until(0.6);
    for (let s = 0.25; s < seconds; s += 0.25) ctx.suspend(s).then(() => { d.until(s + 0.6); ctx.resume(); });
    return ctx.startRendering();
  }
  return { TUNES, LEVELS, INSTRUMENTS, compile, note, chord, player, record };
});
