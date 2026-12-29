// Underwater band: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/underwater-band/recipe.mjs [sound-id]
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key G minor / Bb major. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5 rim / bubble  6 snap / drop  7 shaker / plink  8 sea texture
//   9-12 chords Gm9 Ebmaj9 Cm9 F6/9   13-14 bass G, Eb   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of Bb major pentatonic (= G minor pentatonic).
const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3 };
const kNote = m => m[1] + m[2];

const sources = {
  marimba: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Marimba/', match: /^Marimba_hit_Outrigger_([A-G])(\d)_(soft|med|loud)_01\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]] },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  chimes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Hand Chimes/', match: /^sus_([A-G]#?)(\d)_r01_main\.wav$/, note: m => m[1] + m[2] },
  fmpiano: { ...VCSL, dir: 'Electrophones/TX81Z/FM Piano/', match: /^FMPiano_([A-G]#?)(-?\d)_vl(\d)\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 /* files are named an octave high */ },
  // Tuned water drops (as in the koi pond): "tune" is where each drop starts, measured with a pitch tracker.
  drops: { pitchOffset: 0, freesound: [
    { id: 166321, note: 'G#4', tune: 68.2 },    // "Water_drop_5.wav"
    { id: 792927, note: 'C#5', tune: 72.6 },    // "Fine Water Drop" by qubodup
  ] },

  // Drums: boom bap (Freesound CC0), Big Rusty Drums, Virtuosity lo-fi
  bbKick: { freesound: 561259 },        // "Oldschool Hip-Hop Kick 12" by Sorinious_Genious
  bbSnare: { freesound: 561507 },       // "Oldschool Hip-Hop Snare 12" by Sorinious_Genious
  bbHat: { freesound: 561244 },         // "Hat 7" by Sorinious_Genious
  rKick: rusty('kick_24/kick/kick/k_vl8_rr1.flac'),
  rSnare: rusty('snare_14/center/top/sn_center_vl8_rr1.flac'),
  rHat: rusty('hihat_14/tc/cl/ht_tc_vl6_rr1.flac'),
  rHatOpen: rusty('hihat_14/ho/cl/ht_ho_vl3_rr1.flac'),
  rKickSoft: rusty('kick_24/kick/kick/k_vl4_rr1.flac'),
  rBrush: rusty('snare_14/brush/top/sn_b_vl6_rr1.flac'),
  rBrushHat: rusty('hihat_14/cl_brush/cl/ht_cl_b_vl4_rr1.flac'),
  rRideBrush: rusty('ride_22/brush/cl/rd_b_vl3_rr1.flac'),
  vKick: virt('lofi/kick/lofi_kick_snoff_vl4_rr1.flac'),
  vSnare: virt('lofi/snare/lofi_snare_center_vl30.flac'),
  vHat: virt('lofi/hh/lofi_hh_closed_vl3_rr1.flac'),
  vHatOpen: virt('lofi/hh/lofi_hh_open_vl3_rr1.flac'),
  vCross: virt('lofi/snare/lofi_snare_crossstick_vl12.flac'),
  // Bubble percussion
  plink: { freesound: 792927 },         // "Fine Water Drop" by qubodup
  drop: { freesound: 166325 },          // "Water_drop_9.wav"
  bubbles: { freesound: 486885 },       // "Bubbles Rise.wav" by mosaichorse
  splash: { freesound: 321490 },        // "Tiny Splash" by dslrguide
  claves: vcsl('Idiophones/Struck Idiophones/Claves/Claves2_Hit_v2_rr1_Mid.wav'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),
  // The whale (its song sits on Bb, in key) and the sea
  whale: { freesound: 361423 },         // "Whalesong.wav" by taure
  sea: { freesound: 393819 },           // "Underwater Ambience" by Kinoton
};

const COLOURS = ['#ff7f6e', '#ffa07a', '#ffd166', '#fff1a8', '#7bdff2', '#b2f7ef', '#a0e7e5', '#6c9bd2',
  '#48cae4', '#00b4d8', '#90e0ef', '#56cfe1', '#5e60ce', '#4361ee', '#b388eb', '#f7aef8'];

const T = -5;   // the dinosaur valley's chords moved down a fourth, to G minor
const tr = a => a.map(n => n + T);
const CHORDS = { Gm9: tr([48, 58, 63, 67, 74]), Ebmaj9: tr([44, 60, 63, 67, 70]), Cm9: tr([41, 56, 60, 63, 67]), 'F6/9': tr([46, 62, 65, 67, 72]) };
const UPPER = { Gm9: tr([60, 63, 67, 70, 74]), Ebmaj9: tr([56, 60, 63, 67, 70]), Cm9: tr([53, 56, 60, 63, 67]), 'F6/9': tr([58, 62, 65, 67, 72]) };
const CALL = [[0, 79, 0.7], [0.5, 77, 0.55], [1, 75, 0.6], [1.5, 70, 0.5], [2.5, 72, 0.7, 1.5]].map(([b, n, ...r]) => [b, n + T, ...r]);
const ANSWER = [[0, 82, 0.7], [0.5, 79, 0.55], [1, 77, 0.6], [2, 79, 0.65], [2.75, 75, 0.55], [3.25, 72, 0.6, 1.5]].map(([b, n, ...r]) => [b, n + T, ...r]);

const PENTA = [0, 2, 4, 7, 9];
const HUE = { keys: 30, bass: 225, lead: 300 };
const set = (name, icon, inst, low, opts = {}) => ({ name, icon, inst, low, ...opts });
const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });
const livePhrase = (n, name, events, opts = {}) => pad(n, name, 'melody', { type: 'live-phrase', set: 'lead', events, ...opts }, { choke: 'melody', mixDb: opts.mixDb ?? -3 });
const chordPads = (inst, chords, opts, mixDb = -2) => Object.entries(chords).map(([name, notes], i) =>
  pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb }));
const bassPads = (inst, opts, mixDb = 0) => [
  pad(13, 'Bass G', 'bass', { type: 'note', inst, note: 31, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  pad(14, 'Bass Eb', 'bass', { type: 'note', inst, note: 39, stereo: false, ...opts }, { choke: 'bass', mixDb }),
];
const lofiDrums = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
  pad(2, 'Snare', 'snare', { type: 'one', src: 'vSnare', length: 0.7, fadeOut: 0.12, lowpass: 8000 }, { mixDb: 0.5 }),
  pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
  pad(4, 'Open hat', 'openhat', { type: 'one', src: 'vHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
];
const brushDrums = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'rKickSoft', length: 0.8, fadeOut: 0.12 }, { mixDb: 2.5 }),
  pad(2, 'Brush', 'snare', { type: 'one', src: 'rBrush', length: 0.8, fadeOut: 0.15 }, { mixDb: 1 }),
  pad(3, 'Brush hat', 'hat', { type: 'one', src: 'rBrushHat', length: 0.4, fadeOut: 0.06 }, { choke: 'hat', mixDb: -4 }),
  pad(4, 'Ride', 'openhat', { type: 'one', src: 'rRideBrush', length: 1.2, fadeOut: 0.3 }, { choke: 'hat', mixDb: -7 }),
];
const deep = (start, mixDb = -12) => pad(8, 'Deep sea', 'texture', { type: 'texture', src: 'sea', start, length: 7.0, fadeIn: 0.5, fadeOut: 0.7, lowpass: 6000 }, { choke: 'texture', mixDb });
const boomBap = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'bbKick', length: 0.7, fadeOut: 0.08 }, { mixDb: 1.5 }),
  pad(2, 'Snare', 'snare', { type: 'one', src: 'bbSnare', length: 0.6, fadeOut: 0.1 }, { mixDb: 0.5 }),
  pad(3, 'Hat', 'hat', { type: 'one', src: 'bbHat', length: 0.3, fadeOut: 0.05 }, { choke: 'hat', mixDb: -6 }),
  pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -9 }),
];
const rustyDrums = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'rKick', length: 0.8, fadeOut: 0.12 }, { mixDb: 1.5 }),
  pad(2, 'Snare', 'snare', { type: 'one', src: 'rSnare', length: 0.8, fadeOut: 0.15 }, { mixDb: 0.5 }),
  pad(3, 'Hat', 'hat', { type: 'one', src: 'rHat', length: 0.4, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
  pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
];
const BASS_SET = (inst, opts) => set('Bass', 'bass', inst, 34, { maxNote: 60, vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2000, hue: HUE.bass, ...opts });

export default {
  key: 'G minor',
  bpm: 88,
  scale: PENTA,
  scaleName: 'Bb major pentatonic',
  sources,
  characters: [
    {
      id: 'deep',
      name: 'Deep blue',
      pads: [
        ...lofiDrums(),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Drop', 'snap', { type: 'one', src: 'drop', length: 0.5, fadeOut: 0.1 }, { mixDb: -6 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 8000 }, { mixDb: -10 }),
        deep(10.0),
        ...chordPads('pianet', CHORDS, { vel: 0.4, strum: 0.025, hold: 2.6, release: 0.8, lowpass: 4000, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.85, hold: 1.3, release: 0.35, lowpass: 1600 }, 1),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.0, vel: 0.5 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.0, vel: 0.5 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', 46, { vel: 0.4, hold: 2.2, release: 0.8, lowpass: 4000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.85, lowpass: 1600 }),
        lead: set('Vibes', 'lead', 'vibes', 58, { maxNote: 84, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'mallets',
      name: 'Coral mallets',
      pads: [
        ...rustyDrums(),
        pad(5, 'Claves', 'rim', { type: 'one', src: 'claves', length: 0.4 }, { mixDb: -8 }),
        pad(6, 'Plink', 'snap', { type: 'one', src: 'plink', length: 0.5, fadeOut: 0.1 }, { mixDb: -6 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        deep(40.0, -13),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', 46, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 58, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Vibes', 'lead', 'vibes', 58, { maxNote: 84, vel: 0.55, hold: 1.8, release: 1.0, lowpass: 8000, hue: HUE.lead }),
      },
    },
    {
      id: 'whale',
      name: 'Whale bass',
      pads: [
        ...brushDrums(),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Whale', 'snap', { type: 'one', src: 'whale', start: 4.2, length: 2.2, fadeIn: 0.05, fadeOut: 0.5, highpass: 80 }, { mixDb: -6 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 8000 }, { mixDb: -10 }),
        deep(70.0),
        ...chordPads('fmpiano', CHORDS, { vel: 0.45, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 5000, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.9, hold: 1.8, release: 0.6, lowpass: 900 }, 2),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.2, vel: 0.55 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.2, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', 46, { vel: 0.45, hold: 2.2, release: 0.8, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.9, hold: 1.8, release: 0.6, lowpass: 900 }),
        lead: set('Bells', 'lead', 'chimes', 58, { maxNote: 84, vel: 0.55, hold: 1.8, release: 1.0, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'bubbles',
      name: 'Bubble band',
      pads: [
        ...boomBap(),
        pad(5, 'Bubbles', 'rim', { type: 'one', src: 'bubbles', length: 0.9, fadeOut: 0.25 }, { mixDb: -4 }),
        pad(6, 'Drop', 'snap', { type: 'one', src: 'drop', length: 0.5, fadeOut: 0.1 }, { mixDb: -5 }),
        pad(7, 'Plink', 'shaker', { type: 'one', src: 'plink', length: 0.5, fadeOut: 0.1 }, { mixDb: -6 }),
        pad(8, 'Splash', 'texture', { type: 'one', src: 'splash', length: 1.0, fadeOut: 0.2 }, { mixDb: -5 }),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 0.6, release: 0.3, vel: 0.7, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 0.6, release: 0.3, vel: 0.7, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', 46, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 58, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Drops', 'lead', 'drops', 58, { maxNote: 84, vel: 0.75, hold: 0.35, release: 0.1, highpass: 200, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'whale', render: { type: 'one', src: 'whale', start: 4.2, length: 2.2, fadeIn: 0.05, fadeOut: 0.5, highpass: 80 } },
  ],
};
