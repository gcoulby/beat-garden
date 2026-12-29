// Fox den: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/fox-den/recipe.mjs [sound-id]
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key E minor / G major. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5 wood knock  6 twig/snap  7 leaves/shaker  8 night texture
//   9-12 chords Em9 Cmaj9 Am9 D6/9   13-14 bass E, C   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of G major pentatonic (= E minor pentatonic).

const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3 };
const LAYER4 = { p: 1, mp: 2, mf: 3, f: 4 };
// Karoryfer names notes in lower case with flats ("ab2"); the builder reads those as they are.
const kNote = m => m[1] + m[2];

const sources = {
  // Multisampled instruments (CC0 GitHub libraries, and the Pianet from Freesound)
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },
  fmpiano: { ...VCSL, dir: 'Electrophones/TX81Z/FM Piano/', match: /^FMPiano_([A-G]#?)(-?\d)_vl(\d)\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  emily: { repo: 'sfzinstruments/karoryfer.emilyguitar', branch: 'master', dir: 'notes/', match: /^([a-g]b?)(\d)_(p|mp|mf|f)_rr(\d)\.wav$/, note: kNote, layer: m => LAYER4[m[3]], rr: m => +m[4] - 1 },
  // Folk harp files sound an octave above their names too (8 of 9 readings).
  harp: { ...VCSL, dir: 'Chordophones/Composite Chordophones/Folk Harp/', match: /^EWHarp_Normal_([A-G]#?)(\d)_v(\d)_RR1\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  // Ocarina files sound an octave above their names (10 of 10 readings): the builder corrects it.
  ocarina: { ...VCSL, dir: 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/', match: /^StdOcarina_Sus_([A-G]#?)(\d)\.wav$/, note: m => m[1] + m[2] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 /* files are named an octave high: c2 sounds C1 (measured) */ },
  sneakyPluck: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/pluck/', match: /^sneakybass_([a-g]b?)(\d)_pluck_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 },
  // Tuned owls: one hoot cut from each recording (Freesound CC0). "tune" is the hoot's median pitch,
  // measured over its body with a pitch tracker; both are steady to within a quarter tone.
  owl: { pitchOffset: 0, freesound: [
    { id: 398734, note: 'F4', tune: 65.4, start: 1.42, length: 0.46 },   // "owl.wav" by Anthousai
    { id: 415153, note: 'A5', tune: 81.0, start: 0.47, length: 0.6 },    // "Owl Hooting.mp3" by howebzar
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

  // Wood and leaf percussion
  log: { freesound: 522111 },           // "log-wood-timber-knock-hit.wav" by LeavidenceDesign
  twig: { freesound: 251464 },          // "twig snap classic.wav" by martian
  leaves: { freesound: 489941 },        // "LeavesRustlingFast07" by falcospizaetus
  bush: { freesound: 106113 },          // "bushhit.wav" by j1987
  snap: { freesound: 523178 },          // "Snap lofi" by Sami_Kullström
  woodblock: vcsl('Idiophones/Struck Idiophones/Woodblock/wood_click_mp.wav'),
  slitLo: vcsl('Idiophones/Struck Idiophones/Slit Drum/LogDrumLo_MedM_v2_rr1_Sum.wav'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),
  // Night textures
  crickets: { freesound: 734642 },      // "Night crickets" by Vrymaa
  fire: { freesound: 676385 },          // "Fire Crackling" by StevenMyat_
  nightWood: { freesound: 719558 },     // "Forest At Night Ambience" by fribergmusic2024
  owlCall: { freesound: 398734 },       // "owl.wav" by Anthousai (two hoots, for a pad and the idle sound)
};

const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#ff8fab', '#ffb4a2', '#e9c46a', '#c9ada7',
  '#7bdff2', '#5bc0be', '#80ed99', '#57cc99', '#6c8cff', '#4361ee', '#c77dff', '#e0aaff'];

// Chords with the root in the bass (keys), and guitar/harp voicings (no low root: the bass pads have it).
const CHORDS = { Em9: [40, 55, 59, 62, 66], Cmaj9: [36, 52, 55, 59, 62], Am9: [45, 55, 60, 64, 71], 'D6/9': [38, 54, 57, 59, 64] };
const UPPER = { Em9: [52, 55, 59, 62, 66], Cmaj9: [48, 55, 59, 62, 64], Am9: [57, 60, 64, 67, 71], 'D6/9': [50, 54, 57, 59, 64] };
// Melody phrases (beats, MIDI note, velocity, hold beats). G major pentatonic, fits all four chords.
const CALL = [[0, 74, 0.7], [0.5, 71, 0.55], [1, 69, 0.6], [1.5, 71, 0.5], [2.5, 67, 0.7, 1.5]];
const ANSWER = [[0, 76, 0.7], [0.5, 74, 0.55], [1, 71, 0.6], [2, 74, 0.65], [2.75, 69, 0.55], [3.25, 67, 0.6, 1.5]];

const G_PENTA = [0, 2, 4, 7, 9];
const HUE = { keys: 30, bass: 225, lead: 300 };
const set = (name, icon, inst, low, opts = {}) => ({ name, icon, inst, low, ...opts });
const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });
const livePhrase = (n, name, events, opts = {}) => pad(n, name, 'melody', { type: 'live-phrase', set: 'lead', events, ...opts }, { choke: 'melody', mixDb: opts.mixDb ?? -3 });
const chordPads = (inst, chords, opts, mixDb = -2) => Object.entries(chords).map(([name, notes], i) =>
  pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb }));
const bassPads = (inst, opts, mixDb = 0) => [
  pad(13, 'Bass E', 'bass', { type: 'note', inst, note: 40, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  pad(14, 'Bass C', 'bass', { type: 'note', inst, note: 36, stereo: false, ...opts }, { choke: 'bass', mixDb }),
];
const lofiDrums = () => [
  pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
  pad(2, 'Snare', 'snare', { type: 'one', src: 'vSnare', length: 0.7, fadeOut: 0.12, lowpass: 8000 }, { mixDb: 0.5 }),
  pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
  pad(4, 'Open hat', 'openhat', { type: 'one', src: 'vHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
];

export default {
  key: 'E minor',
  bpm: 82,
  scale: G_PENTA,
  scaleName: 'G major pentatonic',
  sources,
  characters: [
    {
      id: 'moonlit',
      name: 'Moonlit wood',
      pads: [
        ...lofiDrums(),
        pad(5, 'Log', 'rim', { type: 'one', src: 'log', length: 0.4 }, { mixDb: -4 }),
        pad(6, 'Twig', 'snap', { type: 'one', src: 'twig', length: 0.38, highpass: 200 }, { mixDb: -2 }),
        pad(7, 'Leaves', 'shaker', { type: 'one', src: 'leaves', length: 0.45, fadeOut: 0.1, highpass: 300 }, { mixDb: -9 }),
        pad(8, 'Crickets', 'texture', { type: 'texture', src: 'crickets', start: 1.0, length: 7.0, fadeIn: 0.3, fadeOut: 0.5, lowpass: 9000 }, { choke: 'texture', mixDb: -15 }),
        ...chordPads('pianet', CHORDS, { vel: 0.45, strum: 0.012, hold: 2.4, release: 0.7, lowpass: 5000, spread: 0.35 }),
        ...bassPads('pizz', { vel: 0.75, hold: 1.4, release: 0.4, lowpass: 2400 }),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.0, release: 0.35, vel: 0.6, mixDb: -5 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.0, release: 0.35, vel: 0.6, mixDb: -5 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', 55, { vel: 0.45, hold: 2.0, release: 0.6, lowpass: 5000, hue: HUE.keys }),
        bass: set('Upright bass', 'bass', 'pizz', 31, { maxNote: 60, vel: 0.75, hold: 1.3, release: 0.4, lowpass: 2400, hue: HUE.bass }),
        lead: set('Ocarina', 'lead', 'ocarina', 67, { maxNote: 86, vel: 0.6, hold: 1.2, release: 0.3, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'campfire',
      name: 'Campfire',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKick', length: 0.8, fadeOut: 0.12 }, { mixDb: 1.5 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'rSnare', length: 0.8, fadeOut: 0.15 }, { mixDb: 0.5 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'rHat', length: 0.4, fadeOut: 0.06 }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'rHatOpen', length: 1.0, fadeOut: 0.2 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Log drum', 'rim', { type: 'one', src: 'slitLo', length: 0.8, fadeOut: 0.15 }, { mixDb: -4 }),
        pad(6, 'Twig', 'snap', { type: 'one', src: 'twig', length: 0.38, highpass: 200 }, { mixDb: -2 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        pad(8, 'Fire', 'texture', { type: 'texture', src: 'fire', start: 0.5, length: 7.0, fadeIn: 0.2, fadeOut: 0.5 }, { choke: 'texture', mixDb: -10 }),
        ...chordPads('emily', UPPER, { vel: 0.5, strum: 0.022, hold: 1.8, release: 0.4, lowpass: 4500, spread: 0.45 }, -3),
        ...bassPads('sneakyPluck', { vel: 0.9, hold: 1.0, release: 0.25, lowpass: 2200 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 0.8, release: 0.2, vel: 0.75, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 0.8, release: 0.2, vel: 0.75, mixDb: -4 }),
      ],
      sets: {
        keys: set('Guitar', 'guitar', 'emily', 43, { vel: 0.5, hold: 1.6, release: 0.4, lowpass: 4500, hue: HUE.keys }),
        bass: set('Upright bass', 'bass', 'sneakyPluck', 31, { maxNote: 62, vel: 0.9, hold: 1.0, release: 0.25, lowpass: 2200, hue: HUE.bass }),
        lead: set('Guitar', 'guitar', 'emily', 55, { maxNote: 86, vel: 0.75, hold: 0.8, release: 0.2, lowpass: 5000, hue: HUE.lead }),
      },
    },
    {
      id: 'burrow',
      name: 'Sleepy burrow',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'rKickSoft', length: 0.8, fadeOut: 0.12, lowpass: 4000 }, { mixDb: 1.5 }),
        pad(2, 'Brush', 'snare', { type: 'one', src: 'rBrush', length: 0.8, fadeOut: 0.15 }, { mixDb: 0 }),
        pad(3, 'Brush hat', 'hat', { type: 'one', src: 'rBrushHat', length: 0.5, fadeOut: 0.08 }, { choke: 'hat', mixDb: -5 }),
        pad(4, 'Ride', 'openhat', { type: 'one', src: 'rRideBrush', length: 1.6, fadeOut: 0.3 }, { mixDb: -8 }),
        pad(5, 'Woodblock', 'rim', { type: 'one', src: 'woodblock', length: 0.3, lowpass: 7000 }, { mixDb: -7 }),
        pad(6, 'Snap', 'snap', { type: 'one', src: 'snap' }, { mixDb: -3 }),
        pad(7, 'Bush', 'shaker', { type: 'one', src: 'bush', length: 0.6, fadeOut: 0.15, highpass: 250, lowpass: 9000 }, { mixDb: -10 }),
        pad(8, 'Crickets', 'texture', { type: 'texture', src: 'crickets', start: 12.0, length: 7.0, fadeIn: 0.5, fadeOut: 0.6, lowpass: 7000 }, { choke: 'texture', mixDb: -15 }),
        ...chordPads('fmpiano', CHORDS, { vel: 0.2, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 4200, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1800 }),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.2, vel: 0.55 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.2, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', 55, { vel: 0.25, hold: 2.2, release: 0.8, lowpass: 4200, hue: HUE.keys }),
        bass: set('Upright bass', 'bass', 'sneaky', 31, { maxNote: 62, vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1800, hue: HUE.bass }),
        lead: set('Harp', 'lead', 'harp', 55, { vel: 0.6, hold: 2.0, release: 1.2, lowpass: 8000, hue: HUE.lead }),
      },
    },
    {
      id: 'owls',
      name: 'Night calls',
      pads: [
        ...lofiDrums(),
        pad(5, 'Owl', 'rim', { type: 'one', src: 'owlCall', start: 1.40, length: 0.55, fadeOut: 0.08, highpass: 200 }, { mixDb: -6 }),
        pad(6, 'Twig', 'snap', { type: 'one', src: 'twig', length: 0.38, highpass: 200 }, { mixDb: -2 }),
        pad(7, 'Leaves', 'shaker', { type: 'one', src: 'leaves', length: 0.45, fadeOut: 0.1, highpass: 300 }, { mixDb: -9 }),
        pad(8, 'Night wood', 'texture', { type: 'texture', src: 'nightWood', start: 9.6, length: 7.0, fadeIn: 0.3, fadeOut: 0.6 }, { choke: 'texture', mixDb: -12 }),
        ...chordPads('harp', UPPER, { vel: 0.55, strum: 0.035, hold: 2.4, release: 1.0, lowpass: 7000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2200 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 0.9, release: 0.2, vel: 0.7, mixDb: -5 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 0.9, release: 0.2, vel: 0.7, mixDb: -5 }),
      ],
      sets: {
        keys: set('Harp', 'lead', 'harp', 43, { vel: 0.55, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.keys }),
        bass: set('Upright bass', 'bass', 'pizz', 31, { maxNote: 60, vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2200, hue: HUE.bass }),
        lead: set('Owls', 'owl', 'owl', 55, { maxNote: 84, vel: 0.7, hold: 0.45, release: 0.12, highpass: 200, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'hoot', render: { type: 'one', src: 'owlCall', start: 1.40, length: 1.35, fadeOut: 0.2, highpass: 200 } },
  ],
};
