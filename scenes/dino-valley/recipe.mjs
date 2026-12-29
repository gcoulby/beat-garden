// Dinosaur valley: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/dino-valley/recipe.mjs [sound-id]
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key C minor / Eb major. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5 log drum / roar  6 stomp / wood  7 shaker  8 jungle texture
//   9-12 chords Cm9 Abmaj9 Fm9 Bb6/9   13-14 bass C, Ab   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of Eb major pentatonic (= C minor pentatonic).

const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3 };
const kNote = m => m[1] + m[2];

const sources = {
  // Multisampled instruments (the builder checks each one's pitch and corrects octave naming)
  marimba: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Marimba/', match: /^Marimba_hit_Outrigger_([A-G])(\d)_(soft|med|loud)_01\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]] },
  chimes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Hand Chimes/', match: /^sus_([A-G]#?)(\d)_r01_main\.wav$/, note: m => m[1] + m[2] },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  fmpiano: { ...VCSL, dir: 'Electrophones/TX81Z/FM Piano/', match: /^FMPiano_([A-G]#?)(-?\d)_vl(\d)\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 /* files are named an octave high */ },

  // Big boom bap drums (Freesound CC0)
  bbKick: { freesound: 561259 },        // "Oldschool Hip-Hop Kick 12" by Sorinious_Genious
  bbSnare: { freesound: 561507 },       // "Oldschool Hip-Hop Snare 12" by Sorinious_Genious
  bbHat: { freesound: 561244 },         // "Hat 7" by Sorinious_Genious
  // Big Rusty Drums and Virtuosity lo-fi
  rKick: rusty('kick_24/kick/kick/k_vl8_rr1.flac'),
  rSnare: rusty('snare_14/center/top/sn_center_vl8_rr1.flac'),
  rHat: rusty('hihat_14/tc/cl/ht_tc_vl6_rr1.flac'),
  rHatOpen: rusty('hihat_14/ho/cl/ht_ho_vl3_rr1.flac'),
  vKick: virt('lofi/kick/lofi_kick_snoff_vl4_rr1.flac'),
  vSnare: virt('lofi/snare/lofi_snare_center_vl30.flac'),
  vHat: virt('lofi/hh/lofi_hh_closed_vl3_rr1.flac'),
  vHatOpen: virt('lofi/hh/lofi_hh_open_vl3_rr1.flac'),
  vCross: virt('lofi/snare/lofi_snare_crossstick_vl12.flac'),
  // Stomps and log percussion (VCSL)
  stomp: vcsl('Membranophones/Struck Membranophones/Bass Drum 1/BDrumNew_hit_v7_rr1_Sum.wav'),
  logLo: vcsl('Idiophones/Struck Idiophones/Slit Drum/LogDrumLo_MedM_v2_rr1_Sum.wav'),
  logHi: vcsl('Idiophones/Struck Idiophones/Slit Drum/LogDrumHi_MedM_v2_rr1_Sum.wav'),
  wood: vcsl('Idiophones/Struck Idiophones/Woodblock/wood_click_mp.wav'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),
  tamb: { freesound: 219266 },          // "Tambourine_Single_Hit_1" by radiopassiveboy
  // Friendly roars (pitched up so they're funny, not scary) and an egg
  roar: { freesound: 233284 },          // "Dinosaur 5.wav" by JarredGibb
  squawk: { freesound: 413826 },        // "Chicken Scream - Roar" by Henlord
  chirp: { freesound: 744795 },         // "Small Evil Creature Warning Shout" by qubodup
  egg: { freesound: 336613 },           // "egg - crack 01.wav" by Anthousai
  // Texture
  jungle: { freesound: 644989 },        // "Jungle / Forest Ambience" by seventhsamurai
};

const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#a3d977', '#c9a66b', '#e9c46a', '#8fbf9f',
  '#7bdff2', '#5bc0be', '#80ed99', '#57cc99', '#6c8cff', '#4361ee', '#c77dff', '#e0aaff'];

const CHORDS = { Cm9: [48, 58, 63, 67, 74], Abmaj9: [44, 60, 63, 67, 70], Fm9: [41, 56, 60, 63, 67], 'Bb6/9': [46, 62, 65, 67, 72] };
const UPPER = { Cm9: [60, 63, 67, 70, 74], Abmaj9: [56, 60, 63, 67, 70], Fm9: [53, 56, 60, 63, 67], 'Bb6/9': [58, 62, 65, 67, 72] };
// Melody phrases (beats, MIDI note, velocity, hold beats). Eb major pentatonic, fits all four chords.
const CALL = [[0, 79, 0.7], [0.5, 77, 0.55], [1, 75, 0.6], [1.5, 70, 0.5], [2.5, 72, 0.7, 1.5]];
const ANSWER = [[0, 82, 0.7], [0.5, 79, 0.55], [1, 77, 0.6], [2, 79, 0.65], [2.75, 75, 0.55], [3.25, 72, 0.6, 1.5]];

const PENTA = [0, 2, 4, 7, 9];
const HUE = { keys: 30, bass: 225, lead: 300 };
const set = (name, icon, inst, low, opts = {}) => ({ name, icon, inst, low, ...opts });
const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });
const livePhrase = (n, name, events, opts = {}) => pad(n, name, 'melody', { type: 'live-phrase', set: 'lead', events, ...opts }, { choke: 'melody', mixDb: opts.mixDb ?? -3 });
const chordPads = (inst, chords, opts, mixDb = -2) => Object.entries(chords).map(([name, notes], i) =>
  pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb }));
const bassPads = (inst, opts, mixDb = 0) => [
  pad(13, 'Bass C', 'bass', { type: 'note', inst, note: 36, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  pad(14, 'Bass Ab', 'bass', { type: 'note', inst, note: 44, stereo: false, ...opts }, { choke: 'bass', mixDb }),
];
const boomBap = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'bbKick', length: 0.7, fadeOut: 0.08 }, { mixDb: 1.5 }),
  pad(2, 'Snare', 'snare', { type: 'one', src: 'bbSnare', length: 0.6, fadeOut: 0.1 }, { mixDb: 0.5 }),
  pad(3, 'Hat', 'hat', { type: 'one', src: 'bbHat', length: 0.3, fadeOut: 0.05 }, { choke: 'hat', mixDb: -6 }),
  pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -9 }),
];
const jungle = (start, mixDb = -15) => pad(8, 'Jungle', 'texture', { type: 'texture', src: 'jungle', start, length: 7.0, fadeIn: 0.4, fadeOut: 0.6, lowpass: 9000 }, { choke: 'texture', mixDb });
const stomp = (n = 6) => pad(n, 'Stomp', 'snap', { type: 'one', src: 'stomp', length: 0.9, fadeOut: 0.2, lowpass: 900, semitones: -3 }, { mixDb: 0 });
const BASS_SET = (inst, opts) => set('Bass', 'bass', inst, 39, { maxNote: 65, vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2000, hue: HUE.bass, ...opts });

export default {
  key: 'C minor',
  bpm: 88,
  scale: PENTA,
  scaleName: 'Eb major pentatonic',
  sources,
  characters: [
    {
      id: 'stomp',
      name: 'Stomp valley',
      pads: [
        ...boomBap(),
        pad(5, 'Log drum', 'rim', { type: 'one', src: 'logLo', length: 0.7, fadeOut: 0.15 }, { mixDb: -3 }),
        stomp(),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        jungle(2.0),
        ...chordPads('pianet', CHORDS, { vel: 0.4, strum: 0.025, hold: 2.6, release: 0.8, lowpass: 4500, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.85, hold: 1.3, release: 0.35, lowpass: 1800 }, 1),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.2, release: 0.8, vel: 0.6 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.2, release: 0.8, vel: 0.6 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', 51, { vel: 0.4, hold: 2.2, release: 0.8, lowpass: 4500, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.85, lowpass: 1800 }),
        lead: set('Vibes', 'lead', 'vibes', 63, { maxNote: 89, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'fern',
      name: 'Fern hop',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKick', length: 0.8, fadeOut: 0.12 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'rSnare', length: 0.8, fadeOut: 0.15 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'rHat', length: 0.4, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Log high', 'rim', { type: 'one', src: 'logHi', length: 0.6, fadeOut: 0.15 }, { mixDb: -4 }),
        pad(6, 'Wood', 'snap', { type: 'one', src: 'wood', length: 0.4 }, { mixDb: -6 }),
        pad(7, 'Tambourine', 'shaker', { type: 'one', src: 'tamb', length: 0.6, fadeOut: 0.1 }, { mixDb: -9 }),
        jungle(12.0),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', 51, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 63, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Bells', 'lead', 'chimes', 63, { maxNote: 89, vel: 0.6, hold: 1.6, release: 1.0, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'misty',
      name: 'Misty morning',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'vSnare', length: 0.7, fadeOut: 0.12, lowpass: 8000 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'vHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Log drum', 'snap', { type: 'one', src: 'logLo', length: 0.7, fadeOut: 0.15, lowpass: 5000 }, { mixDb: -4 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 8000 }, { mixDb: -10 }),
        jungle(22.0, -14),
        ...chordPads('fmpiano', CHORDS, { vel: 0.45, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 5000, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.0, vel: 0.55 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.0, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', 51, { vel: 0.45, hold: 2.2, release: 0.8, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        lead: set('Vibes', 'lead', 'vibes', 63, { maxNote: 89, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'roar',
      name: 'Roar band',
      pads: [
        ...boomBap(),
        pad(5, 'Roar', 'rim', { type: 'one', src: 'roar', length: 1.4, fadeOut: 0.3, semitones: 5, highpass: 150 }, { mixDb: -6 }),
        pad(6, 'Squawk', 'snap', { type: 'one', src: 'squawk', length: 1.0, fadeOut: 0.25, semitones: 2, highpass: 150 }, { mixDb: -7 }),
        pad(7, 'Chirp', 'shaker', { type: 'one', src: 'chirp', length: 0.8, fadeOut: 0.2, semitones: 4, highpass: 200 }, { mixDb: -8 }),
        pad(8, 'Egg', 'texture', { type: 'one', src: 'egg', length: 1.2, fadeOut: 0.2, highpass: 150 }, { mixDb: -4 }),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', 51, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 63, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Marimba', 'marimba', 'marimba', 63, { maxNote: 89, vel: 0.6, hold: 1.4, release: 0.5, lowpass: 9000, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'chirp', render: { type: 'one', src: 'chirp', length: 0.8, fadeOut: 0.2, semitones: 7, highpass: 300 } },
  ],
};
