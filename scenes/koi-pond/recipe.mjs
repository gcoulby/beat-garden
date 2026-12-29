// Koi pond: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/koi-pond/recipe.mjs [sound-id]
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key G# minor / B major. The Dan Tranh (a zither close to a koto) is sampled on B major pentatonic,
// so its notes play almost unshifted. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5 plink/rim  6 drop/snap  7 shaker  8 water texture
//   9-12 chords G#m9 Emaj9 C#m9 F#6/9   13-14 bass G#, E   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of B major pentatonic (= G# minor pentatonic).

const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3, mf: 1, ff: 3 };
const kNote = m => m[1] + m[2];

const sources = {
  // Multisampled instruments
  // Dan Tranh files sound an octave above their names (6 of 8 readings; the rest +13, see tunes).
  dantranh: { ...VCSL, dir: 'Chordophones/Zithers/Dan Tranh/Normal/', match: /^([A-Ga-g]#?)(\d)_(mf|f|ff)_1\.wav$/, note: m => m[1].toUpperCase() + m[2], layer: m => ({ mf: 1, f: 2, ff: 3 })[m[3]],
    tunes: { 'C#3': 61.7 } /* this string sits ~0.7 st sharp of its name (measured; others within 0.4) */ },
  marimba: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Marimba/', match: /^Marimba_hit_Outrigger_([A-G])(\d)_(soft|med|loud)_01\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]] },
  chimes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Hand Chimes/', match: /^sus_([A-G]#?)(\d)_r01_main\.wav$/, note: m => m[1] + m[2] },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 /* files are named an octave high: c2 sounds C1 (measured) */ },
  sneakyPluck: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/pluck/', match: /^sneakybass_([a-g]b?)(\d)_pluck_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 },
  // Tuned water drops (Freesound CC0). A drop glides up about ten semitones in its first tenth of a
  // second; "tune" is where it starts, measured with a pitch tracker. The plink is steady.
  drops: { pitchOffset: 0, freesound: [
    { id: 166321, note: 'G#4', tune: 68.2 },    // "Water_drop_5.wav"
    { id: 792927, note: 'C#5', tune: 72.6 },    // "Fine Water Drop" by qubodup
  ] },

  // Lo-fi drums: the "lofi" mic of Virtuosity Drums
  vKick: virt('lofi/kick/lofi_kick_snoff_vl4_rr1.flac'),
  vSnare: virt('lofi/snare/lofi_snare_center_vl30.flac'),
  vHat: virt('lofi/hh/lofi_hh_closed_vl3_rr1.flac'),
  vHatOpen: virt('lofi/hh/lofi_hh_open_vl3_rr1.flac'),
  vCross: virt('lofi/snare/lofi_snare_crossstick_vl12.flac'),
  // Big Rusty Drums: a warm open kit, sticks and brushes
  rKick: rusty('kick_24/kick/kick/k_vl8_rr1.flac'),
  rKickSoft: rusty('kick_24/kick/kick/k_vl4_rr1.flac'),
  rSnare: rusty('snare_14/center/top/sn_center_vl8_rr1.flac'),
  rHat: rusty('hihat_14/tc/cl/ht_tc_vl6_rr1.flac'),
  rHatOpen: rusty('hihat_14/ho/cl/ht_ho_vl3_rr1.flac'),
  rBrush: rusty('snare_14/brush/top/sn_b_vl6_rr1.flac'),
  rBrushHat: rusty('hihat_14/cl_brush/cl/ht_cl_b_vl4_rr1.flac'),
  rRideBrush: rusty('ride_22/brush/cl/rd_b_vl3_rr1.flac'),

  // Water and small percussion
  plink: { freesound: 792927 },         // "Fine Water Drop" by qubodup
  drop: { freesound: 166325 },          // "Water_drop_9.wav"
  bubbles: { freesound: 486885 },       // "Bubbles Rise.wav" by mosaichorse
  splash: { freesound: 321490 },        // "Tiny Splash" by dslrguide
  snap: { freesound: 523178 },          // "Snap lofi" by Sami_Kullström
  tamb: { freesound: 219266 },          // "Tambourine_Single_Hit_1" by radiopassiveboy
  claves: vcsl('Idiophones/Struck Idiophones/Claves/Claves2_Hit_v2_rr1_Mid.wav'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),
  // Textures
  stream: { freesound: 551124 },        // "Trickling water" by Clagnar
  creek: { freesound: 721616 },         // "Creek Ambience" by SduggySounds
  windchimes: vcsl('Idiophones/Struck Idiophones/Mark Trees/Legacy/windchimes_slowAsc1.wav'),
};

const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#ff8fab', '#ffb4a2', '#e9c46a', '#c9ada7',
  '#7bdff2', '#5bc0be', '#80ed99', '#57cc99', '#6c8cff', '#4361ee', '#c77dff', '#e0aaff'];

// Chords with the root in the bass (keys), and upper voicings for plucked and struck sounds.
const CHORDS = { 'G#m9': [44, 54, 59, 63, 70], Emaj9: [40, 56, 59, 63, 66], 'C#m9': [37, 52, 56, 59, 63], 'F#6/9': [42, 58, 61, 63, 68] };
const UPPER = { 'G#m9': [56, 59, 63, 66, 70], Emaj9: [52, 56, 59, 63, 66], 'C#m9': [49, 52, 56, 59, 63], 'F#6/9': [54, 58, 61, 63, 68] };
// Melody phrases (beats, MIDI note, velocity, hold beats). B major pentatonic, fits all four chords.
const CALL = [[0, 75, 0.7], [0.5, 73, 0.55], [1, 71, 0.6], [1.5, 66, 0.5], [2.5, 68, 0.7, 1.5]];
const ANSWER = [[0, 78, 0.7], [0.5, 75, 0.55], [1, 73, 0.6], [2, 75, 0.65], [2.75, 71, 0.55], [3.25, 68, 0.6, 1.5]];

const B_PENTA = [0, 2, 4, 7, 9];
const HUE = { keys: 30, bass: 225, lead: 300 };
const set = (name, icon, inst, low, opts = {}) => ({ name, icon, inst, low, ...opts });
const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });
const livePhrase = (n, name, events, opts = {}) => pad(n, name, 'melody', { type: 'live-phrase', set: 'lead', events, ...opts }, { choke: 'melody', mixDb: opts.mixDb ?? -3 });
const chordPads = (inst, chords, opts, mixDb = -2) => Object.entries(chords).map(([name, notes], i) =>
  pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb }));
const bassPads = (inst, opts, mixDb = 0) => [
  pad(13, 'Bass G#', 'bass', { type: 'note', inst, note: 32, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  pad(14, 'Bass E', 'bass', { type: 'note', inst, note: 40, stereo: false, ...opts }, { choke: 'bass', mixDb }),
];
const lofiDrums = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
  pad(2, 'Snare', 'snare', { type: 'one', src: 'vSnare', length: 0.7, fadeOut: 0.12, lowpass: 8000 }, { mixDb: 0.5 }),
  pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
  pad(4, 'Open hat', 'openhat', { type: 'one', src: 'vHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
];
const BASS_SET = (inst, opts) => set('Bass', 'bass', inst, 35, { maxNote: 61, vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2000, hue: HUE.bass, ...opts });

export default {
  key: 'G# minor',
  bpm: 78,
  scale: B_PENTA,
  scaleName: 'B major pentatonic',
  sources,
  characters: [
    {
      id: 'lantern',
      name: 'Lantern light',
      pads: [
        ...lofiDrums(),
        pad(5, 'Plink', 'rim', { type: 'one', src: 'plink', length: 0.35, highpass: 300 }, { mixDb: -4 }),
        pad(6, 'Drop', 'snap', { type: 'one', src: 'drop', length: 0.5, highpass: 250 }, { mixDb: -4 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        pad(8, 'Stream', 'texture', { type: 'texture', src: 'stream', start: 1.0, length: 7.0, fadeIn: 0.4, fadeOut: 0.6, lowpass: 8000 }, { choke: 'texture', mixDb: -15 }),
        ...chordPads('dantranh', UPPER, { vel: 0.55, strum: 0.03, hold: 2.4, release: 0.8, lowpass: 7000, spread: 0.45 }, -3),
        ...bassPads('sneaky', { vel: 0.8, hold: 1.3, release: 0.35, lowpass: 1900 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.2, release: 0.6, vel: 0.65, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.2, release: 0.6, vel: 0.65, mixDb: -4 }),
      ],
      sets: {
        keys: set('Zither', 'lead', 'dantranh', 47, { vel: 0.55, hold: 2.0, release: 0.8, lowpass: 7000, hue: HUE.keys }),
        bass: BASS_SET('sneaky'),
        lead: set('Zither', 'lead', 'dantranh', 59, { maxNote: 82, vel: 0.65, hold: 1.4, release: 0.6, lowpass: 8000, hue: HUE.lead }),
      },
    },
    {
      id: 'blossom',
      name: 'Blossom',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKick', length: 0.8, fadeOut: 0.12 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'rSnare', length: 0.8, fadeOut: 0.15 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'rHat', length: 0.4, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Claves', 'rim', { type: 'one', src: 'claves', length: 0.4, lowpass: 8000 }, { mixDb: -7 }),
        pad(6, 'Drop', 'snap', { type: 'one', src: 'drop', length: 0.5, highpass: 250 }, { mixDb: -4 }),
        pad(7, 'Tambourine', 'shaker', { type: 'one', src: 'tamb', length: 0.6, fadeOut: 0.1 }, { mixDb: -9 }),
        pad(8, 'Wind chimes', 'texture', { type: 'texture', src: 'windchimes', length: 6.0, fadeIn: 0.05, fadeOut: 0.8 }, { choke: 'texture', mixDb: -12 }),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', 47, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 59, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Bells', 'lead', 'chimes', 59, { maxNote: 85, vel: 0.6, hold: 1.6, release: 1.0, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'still',
      name: 'Still water',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKickSoft', length: 0.8, fadeOut: 0.12, lowpass: 4000 }, { mixDb: 1.5 }),
        pad(2, 'Brush', 'snare', { type: 'one', src: 'rBrush', length: 0.8, fadeOut: 0.15 }, { mixDb: 0 }),
        pad(3, 'Brush hat', 'hat', { type: 'one', src: 'rBrushHat', length: 0.5, fadeOut: 0.08 }, { choke: 'hat', mixDb: -5 }),
        pad(4, 'Ride', 'openhat', { type: 'one', src: 'rRideBrush', length: 1.6, fadeOut: 0.3 }, { mixDb: -8 }),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Snap', 'snap', { type: 'one', src: 'snap' }, { mixDb: -3 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 8000 }, { mixDb: -10 }),
        pad(8, 'Creek', 'texture', { type: 'texture', src: 'creek', start: 2.0, length: 7.0, fadeIn: 0.5, fadeOut: 0.6, lowpass: 6000 }, { choke: 'texture', mixDb: -15 }),
        ...chordPads('pianet', CHORDS, { vel: 0.35, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 4200, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.0, vel: 0.55 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.0, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', 47, { vel: 0.35, hold: 2.2, release: 0.8, lowpass: 4200, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        lead: set('Vibes', 'lead', 'vibes', 59, { vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'drops',
      name: 'Drip drop',
      pads: [
        ...lofiDrums(),
        pad(5, 'Bubbles', 'rim', { type: 'one', src: 'bubbles', length: 0.9, fadeOut: 0.2, highpass: 200 }, { mixDb: -7 }),
        pad(6, 'Splash', 'snap', { type: 'one', src: 'splash', length: 0.8, fadeOut: 0.2, highpass: 200 }, { mixDb: -5 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        pad(8, 'Stream', 'texture', { type: 'texture', src: 'stream', start: 6.0, length: 7.0, fadeIn: 0.4, fadeOut: 0.6, lowpass: 8000 }, { choke: 'texture', mixDb: -14 }),
        ...chordPads('dantranh', UPPER, { vel: 0.5, strum: 0.03, hold: 2.2, release: 0.8, lowpass: 7000, spread: 0.45 }, -3),
        ...bassPads('sneakyPluck', { vel: 0.9, hold: 1.0, release: 0.25, lowpass: 2200 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 0.6, release: 0.15, vel: 0.75, mixDb: -5 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 0.6, release: 0.15, vel: 0.75, mixDb: -5 }),
      ],
      sets: {
        keys: set('Zither', 'lead', 'dantranh', 47, { vel: 0.5, hold: 2.0, release: 0.8, lowpass: 7000, hue: HUE.keys }),
        bass: BASS_SET('sneakyPluck', { vel: 0.9, hold: 1.0, release: 0.25, lowpass: 2200 }),
        lead: set('Drops', 'lead', 'drops', 59, { maxNote: 85, vel: 0.75, hold: 0.35, release: 0.1, highpass: 200, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'splash', render: { type: 'one', src: 'splash', length: 1.2, fadeOut: 0.3, highpass: 200 } },
  ],
};
