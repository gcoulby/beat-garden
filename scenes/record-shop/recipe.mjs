// Cat's record shop: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/record-shop/recipe.mjs [sound-id]
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key A minor / C major. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5 rim  6 clap/snap  7 shaker  8 texture
//   9-12 chords Am9 Dm9 Fmaj9 G13   13-14 bass A, E   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of C major pentatonic (= A minor pentatonic).

const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER4 = { p: 1, mp: 2, mf: 3, f: 4 };
// Karoryfer names notes in lower case with flats ("ab2"); the builder reads those as they are.
const kNote = m => m[1] + m[2];

const sources = {
  // Multisampled instruments (all CC0 GitHub libraries)
  osiris: { repo: 'sfzinstruments/Osiris_Piano', branch: 'main', dir: 'UC-Sus/A/', match: /^Piano_UC-Sus_MicA_([A-G]#?)(-?\d)_vl(\d)\.flac$/, note: m => m[1] + m[2], layer: m => +m[3] },
  osirisSoft: { repo: 'sfzinstruments/Osiris_Piano', branch: 'main', dir: 'UC/A/', match: /^Piano_UC_MicA_([A-G]#?)(-?\d)_vl(\d)\.flac$/, note: m => m[1] + m[2], layer: m => +m[3] },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1 , pitchOffset: -12 /* files are named an octave high: c2 sounds C1 (measured) */ },
  sneakyPluck: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/pluck/', match: /^sneakybass_([a-g]b?)(\d)_pluck_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1 , pitchOffset: -12 /* files are named an octave high: c2 sounds C1 (measured) */ },
  emily: { repo: 'sfzinstruments/karoryfer.emilyguitar', branch: 'master', dir: 'notes/', match: /^([a-g]b?)(\d)_(p|mp|mf|f)_rr(\d)\.wav$/, note: kNote, layer: m => LAYER4[m[3]], rr: m => +m[4] - 1 },
  alto: { repo: 'sfzinstruments/karoryfer.weresax', branch: 'master', dir: 'Samples/alto/', match: /^([a-g]b?)(\d)_(p|f)_rr(\d)_cnd\.wav$/, note: kNote, layer: m => (m[3] === 'p' ? 1 : 2), rr: m => +m[4] - 1 },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  // A tuned cat: five steady meows (Freesound CC0).
  // "tune" is each meow's median pitch over its body (they glide), measured with tools/kit-builder/dsp.mjs.
  meow: { freesound: [{ id: 262306, note: 'G4', tune: 66.9 }, { id: 730100, note: 'D5', tune: 74.6 }, { id: 814893, note: 'F5', tune: 77.2 }, { id: 448018, note: 'A5', tune: 81.7 }, { id: 877612, note: 'B5', tune: 83.7 }] },

  // Lo-fi drums: the "lofi" mic of Virtuosity Drums
  vKick: virt('lofi/kick/lofi_kick_snoff_vl4_rr1.flac'),
  vSnare: virt('lofi/snare/lofi_snare_center_vl30.flac'),
  vHat: virt('lofi/hh/lofi_hh_closed_vl3_rr1.flac'),
  vHatOpen: virt('lofi/hh/lofi_hh_open_vl3_rr1.flac'),
  vCross: virt('lofi/snare/lofi_snare_crossstick_vl12.flac'),
  vRim: virt('lofi/snare/lofi_snare_rimshot_vl9.flac'),
  // Big Rusty Drums: a warm open kit, sticks and brushes
  rKick: rusty('kick_24/kick/kick/k_vl8_rr1.flac'),
  rKickSoft: rusty('kick_24/kick/kick/k_vl4_rr1.flac'),
  rSnare: rusty('snare_14/center/top/sn_center_vl8_rr1.flac'),
  rHat: rusty('hihat_14/tc/cl/ht_tc_vl6_rr1.flac'),
  rHatOpen: rusty('hihat_14/ho/cl/ht_ho_vl3_rr1.flac'),
  rBrush: rusty('snare_14/brush/top/sn_b_vl6_rr1.flac'),
  rBrushHat: rusty('hihat_14/cl_brush/cl/ht_cl_b_vl4_rr1.flac'),
  rRideBrush: rusty('ride_22/brush/cl/rd_b_vl3_rr1.flac'),

  // One-shots and textures (Freesound CC0)
  clap: { freesound: 448221 },          // "Hip Hop Clap" by ToxicFilmzSRsounds
  tamb: { freesound: 219266 },          // "Tambourine_Single_Hit_1" by radiopassiveboy
  snap: { freesound: 523178 },          // "Snap lofi" by Sami_Kullström
  vinyl: { freesound: 682193 },         // "Vinyl Crackle Analogue 1" by HenKonen
  rain: { freesound: 679176 },          // "rain_loop.wav" by Krokulator
  purr: { freesound: 364893 },          // "Cat purring" by TiesWijnen
  mew: { freesound: 817884 },           // "Cat Meow #1" by huw2k8
  chirp: { freesound: 262306 },         // "Cat_Twit1.wav" by steffcaffrey
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),

  // Scene sounds
  meowSfx: { freesound: 814893 },       // "Mature female cat - Pearl Meow" by Sadiquecat
};

const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#ff8fab', '#ffb4a2', '#e9c46a', '#c9ada7',
  '#7bdff2', '#5bc0be', '#80ed99', '#57cc99', '#6c8cff', '#4361ee', '#c77dff', '#e0aaff'];

// Chords with the root in the bass (keys), and guitar voicings (no low root, the bass pads have it).
const CHORDS = { Am9: [45, 55, 60, 64, 71], Dm9: [38, 53, 57, 60, 64], Fmaj9: [41, 52, 57, 60, 67], G13: [43, 53, 59, 64, 69] };
const GUITAR = { Am9: [57, 60, 64, 67, 71], Dm9: [50, 57, 60, 64, 65], Fmaj9: [53, 57, 60, 64, 67], G13: [55, 59, 64, 65, 69] };
// Melody phrases (beats, MIDI note, velocity, hold beats). C major pentatonic, fits all four chords.
const CALL = [[0, 76, 0.7], [0.5, 74, 0.55], [1, 72, 0.6], [1.5, 69, 0.5], [2.5, 67, 0.7, 1.5]];
const ANSWER = [[0, 69, 0.7], [0.5, 72, 0.55], [1, 74, 0.6], [2, 76, 0.65], [2.75, 74, 0.55], [3.25, 72, 0.6, 1.5]];

const C_PENTA = [0, 2, 4, 7, 9];
const HUE = { keys: 30, bass: 225, lead: 300 };
const set = (name, icon, inst, low, opts = {}) => ({ name, icon, inst, low, ...opts });
const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });
const livePhrase = (n, name, events, opts = {}) => pad(n, name, 'melody', { type: 'live-phrase', set: 'lead', events, ...opts }, { choke: 'melody', mixDb: opts.mixDb ?? -3 });
const chordPads = (inst, chords, opts, mixDb = -2) => Object.entries(chords).map(([name, notes], i) =>
  pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb }));
const bassPads = (inst, opts, mixDb = 0) => [
  pad(13, 'Bass A', 'bass', { type: 'note', inst, note: 33, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  pad(14, 'Bass E', 'bass', { type: 'note', inst, note: 40, stereo: false, ...opts }, { choke: 'bass', mixDb }),
];
const BASS_SET = (inst, opts) => set('Upright bass', 'bass', inst, 36, { maxNote: 62, vel: 0.8, hold: 1.3, release: 0.3, lowpass: 2200, hue: HUE.bass, ...opts });

export default {
  key: 'A minor',
  bpm: 90,
  scale: C_PENTA,
  scaleName: 'C major pentatonic',
  sources,
  characters: [
    {
      id: 'crate',
      name: 'Crate digger',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'vSnare', length: 0.7, fadeOut: 0.12 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'vHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4 }, { mixDb: -4 }),
        pad(6, 'Clap', 'snap', { type: 'one', src: 'clap' }, { mixDb: -3 }),
        pad(7, 'Tambourine', 'shaker', { type: 'one', src: 'tamb', length: 0.6, fadeOut: 0.1 }, { mixDb: -9 }),
        pad(8, 'Vinyl', 'texture', { type: 'texture', src: 'vinyl', start: 0.2, length: 6.0, fadeIn: 0.05, fadeOut: 0.1, lowpass: 9000 }, { choke: 'texture', mixDb: -13 }),
        ...chordPads('osiris', CHORDS, { vel: 0.35, strum: 0.01, hold: 2.2, release: 0.5, lowpass: 5500, spread: 0.3 }),
        ...bassPads('sneaky', { vel: 0.85, hold: 1.2, release: 0.3, lowpass: 2000 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 0.9, release: 0.25, vel: 0.65, mixDb: -5 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 0.9, release: 0.25, vel: 0.65, mixDb: -5 }),
      ],
      sets: {
        keys: set('Piano', 'piano', 'osiris', 48, { vel: 0.35, hold: 2.0, release: 0.5, lowpass: 5500, hue: HUE.keys }),
        bass: BASS_SET('sneaky'),
        lead: set('Alto sax', 'sax', 'alto', 48, { maxNote: 80, vel: 0.5, hold: 1.4, release: 0.25, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'soul',
      name: 'Soul shop',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKick', length: 0.8, fadeOut: 0.12 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'rSnare', length: 0.8, fadeOut: 0.15 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'rHat', length: 0.4, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Rim', 'rim', { type: 'one', src: 'vRim', length: 0.5, lowpass: 9000 }, { mixDb: -5 }),
        pad(6, 'Clap', 'snap', { type: 'one', src: 'clap' }, { mixDb: -3 }),
        pad(7, 'Tambourine', 'shaker', { type: 'one', src: 'tamb', length: 0.6, fadeOut: 0.1 }, { mixDb: -8 }),
        pad(8, 'Vinyl', 'texture', { type: 'texture', src: 'vinyl', start: 2.4, length: 6.0, fadeIn: 0.05, fadeOut: 0.1, lowpass: 9000 }, { choke: 'texture', mixDb: -13 }),
        ...chordPads('emily', GUITAR, { vel: 0.5, strum: 0.022, hold: 1.8, release: 0.4, lowpass: 4500, spread: 0.45 }, -3),
        ...bassPads('sneakyPluck', { vel: 0.9, hold: 1.0, release: 0.25, lowpass: 2200 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.2, release: 1.2, vel: 0.6, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.2, release: 1.2, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Piano', 'piano', 'osiris', 48, { vel: 0.4, hold: 1.8, release: 0.4, lowpass: 6000, hue: HUE.keys }),
        bass: BASS_SET('sneakyPluck', { vel: 0.9, hold: 1.0, release: 0.25 }),
        lead: set('Guitar', 'guitar', 'emily', 48, { maxNote: 86, vel: 0.75, hold: 0.8, release: 0.2, lowpass: 5000, hue: HUE.lead }),
      },
    },
    {
      id: 'rainy',
      name: 'Rainy window',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKickSoft', length: 0.8, fadeOut: 0.12, lowpass: 4000 }, { mixDb: 1.5 }),
        pad(2, 'Brush', 'snare', { type: 'one', src: 'rBrush', length: 0.8, fadeOut: 0.15 }, { mixDb: 0 }),
        pad(3, 'Brush hat', 'hat', { type: 'one', src: 'rBrushHat', length: 0.5, fadeOut: 0.08 }, { choke: 'hat', mixDb: -5 }),
        pad(4, 'Ride', 'openhat', { type: 'one', src: 'rRideBrush', length: 1.6, fadeOut: 0.3 }, { mixDb: -8 }),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Snap', 'snap', { type: 'one', src: 'snap' }, { mixDb: -3 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        pad(8, 'Rain', 'texture', { type: 'texture', src: 'rain', start: 1.0, length: 7.0, fadeIn: 0.4, fadeOut: 0.6, lowpass: 7000 }, { choke: 'texture', mixDb: -12 }),
        ...chordPads('osirisSoft', CHORDS, { vel: 0.25, strum: 0.03, hold: 2.8, release: 0.9, lowpass: 3800, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1800 }),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.0, vel: 0.55 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.0, vel: 0.55 }),
      ],
      sets: {
        keys: set('Soft piano', 'piano', 'osirisSoft', 48, { vel: 0.3, hold: 2.2, release: 0.8, lowpass: 3800, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1800 }),
        lead: set('Vibes', 'lead', 'vibes', 60, { vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'meow',
      name: 'Meow mix',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'vSnare', length: 0.7, fadeOut: 0.12 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'vHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Mew', 'rim', { type: 'one', src: 'mew', length: 0.4, highpass: 300 }, { mixDb: -5 }),
        pad(6, 'Chirp', 'snap', { type: 'one', src: 'chirp', length: 0.5, highpass: 300 }, { mixDb: -5 }),
        pad(7, 'Tambourine', 'shaker', { type: 'one', src: 'tamb', length: 0.6, fadeOut: 0.1 }, { mixDb: -9 }),
        pad(8, 'Purr', 'texture', { type: 'texture', src: 'purr', start: 3.0, length: 6.0, fadeIn: 0.3, fadeOut: 0.5, lowpass: 5000 }, { choke: 'texture', mixDb: -10 }),
        ...chordPads('emily', GUITAR, { vel: 0.45, strum: 0.02, hold: 1.8, release: 0.4, lowpass: 4200, spread: 0.45 }, -3),
        ...bassPads('sneaky', { vel: 0.85, hold: 1.2, release: 0.3, lowpass: 2000 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 0.9, release: 0.2, vel: 0.7, mixDb: -5 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 0.9, release: 0.2, vel: 0.7, mixDb: -5 }),
      ],
      sets: {
        keys: set('Guitar', 'guitar', 'emily', 48, { vel: 0.45, hold: 1.6, release: 0.4, lowpass: 4200, hue: HUE.keys }),
        bass: BASS_SET('sneaky'),
        lead: set('Meows', 'cat', 'meow', 60, { maxNote: 88, vel: 0.7, hold: 0.9, release: 0.15, highpass: 250, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'meow', render: { type: 'one', src: 'meowSfx', highpass: 250 } },
  ],
};
