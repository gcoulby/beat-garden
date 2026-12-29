// Night garden: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/night-garden/recipe.mjs [sound-id]
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key B minor / D major. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5 rim / owl  6 snap / wood  7 shaker  8 night texture
//   9-12 chords Bm9 Gmaj9 Em9 A6/9   13-14 bass B, G   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of D major pentatonic (= B minor pentatonic).

const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3 };
const kNote = m => m[1] + m[2];

const sources = {
  // Kalimba: single notes by ttptp (pack 5736) and dvdfu (pack 30251). Named by measured pitch;
  // every note measured within 0.15 semitone of its name.
  kalimba: { pitchOffset: 0, freesound: [
    { id: 88259, note: 'B3' }, { id: 88266, note: 'F#4' }, { id: 88268, note: 'G4' }, { id: 88260, note: 'C5' },
    { id: 88261, note: 'D5' }, { id: 88263, note: 'E5' }, { id: 88264, note: 'F#5' }, { id: 88267, note: 'G5' }, { id: 536549, note: 'C6' },
  ] },
  // Music box: 16 chromatic notes by folkman (pack 4540), named by measured pitch (all within 0.1 st).
  musicbox: { pitchOffset: 0, freesound: [
    { id: 70181, note: 'D5' }, { id: 70184, note: 'E5' }, { id: 70173, note: 'F#5' }, { id: 70174, note: 'G5' },
    { id: 70175, note: 'A5' }, { id: 70177, note: 'B5' }, { id: 70179, note: 'C#6' }, { id: 70182, note: 'D6' },
    { id: 70185, note: 'E6' }, { id: 70187, note: 'F#6' }, { id: 70188, note: 'G6' }, { id: 70176, note: 'A6' },
    { id: 70178, note: 'B6' }, { id: 70180, note: 'C#7' }, { id: 70183, note: 'D7' }, { id: 70186, note: 'E7' },
  ] },
  // Folk harp files sound an octave above their names (fox den measured 8 of 9).
  harp: { ...VCSL, dir: 'Chordophones/Composite Chordophones/Folk Harp/', match: /^EWHarp_Normal_([A-G]#?)(\d)_v(\d)_RR1\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  fmpiano: { ...VCSL, dir: 'Electrophones/TX81Z/FM Piano/', match: /^FMPiano_([A-G]#?)(-?\d)_vl(\d)\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 /* files are named an octave high */ },

  // Lo-fi drums (Virtuosity) and soft brushed kit (Big Rusty Drums)
  vKick: virt('lofi/kick/lofi_kick_snoff_vl4_rr1.flac'),
  vSnare: virt('lofi/snare/lofi_snare_center_vl30.flac'),
  vHat: virt('lofi/hh/lofi_hh_closed_vl3_rr1.flac'),
  vHatOpen: virt('lofi/hh/lofi_hh_open_vl3_rr1.flac'),
  vCross: virt('lofi/snare/lofi_snare_crossstick_vl12.flac'),
  rKickSoft: rusty('kick_24/kick/kick/k_vl4_rr1.flac'),
  rBrush: rusty('snare_14/brush/top/sn_b_vl6_rr1.flac'),
  rBrushHat: rusty('hihat_14/cl_brush/cl/ht_cl_b_vl4_rr1.flac'),
  rRideBrush: rusty('ride_22/brush/cl/rd_b_vl3_rr1.flac'),
  rHatOpen: rusty('hihat_14/ho/cl/ht_ho_vl3_rr1.flac'),
  // Small percussion
  snap: { freesound: 523178 },          // "Snap lofi" by Sami_Kullström
  woodblock: vcsl('Idiophones/Struck Idiophones/Woodblock/wood_click_mp.wav'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),
  windchimes: vcsl('Idiophones/Struck Idiophones/Mark Trees/Legacy/windchimes_slowAsc1.wav'),
  twig: { freesound: 251464 },          // "twig snap classic.wav" by martian
  owlCall: { freesound: 398734 },       // "owl.wav" by Anthousai
  // Night textures
  crickets: { freesound: 734642 },      // "Night crickets" by Vrymaa
  nightWood: { freesound: 719558 },     // "Forest At Night Ambience" by fribergmusic2024
};

const COLOURS = ['#ff8fab', '#ffafcc', '#ffd166', '#fff3b0', '#cdb4db', '#bde0fe', '#f1c0e8', '#a3c4bc',
  '#9bf6ff', '#80ed99', '#caffbf', '#57cc99', '#7c8cff', '#5e60ce', '#ffc6ff', '#fdffb6'];

const T = -1;   // the dinosaur valley's chords moved down a semitone, to B minor
const tr = a => a.map(n => n + T);
const CHORDS = { Bm9: tr([48, 58, 63, 67, 74]), Gmaj9: tr([44, 60, 63, 67, 70]), Em9: tr([41, 56, 60, 63, 67]), 'A6/9': tr([46, 62, 65, 67, 72]) };
const UPPER = { Bm9: tr([60, 63, 67, 70, 74]), Gmaj9: tr([56, 60, 63, 67, 70]), Em9: tr([53, 56, 60, 63, 67]), 'A6/9': tr([58, 62, 65, 67, 72]) };
const HIGH = Object.fromEntries(Object.entries(UPPER).map(([k, v]) => [k, v.map(n => n + 12)]));   // kalimba voicings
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
  pad(13, 'Bass B', 'bass', { type: 'note', inst, note: 35, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  pad(14, 'Bass G', 'bass', { type: 'note', inst, note: 43, stereo: false, ...opts }, { choke: 'bass', mixDb }),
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
const crickets = (start, mixDb = -15) => pad(8, 'Crickets', 'texture', { type: 'texture', src: 'crickets', start, length: 7.0, fadeIn: 0.4, fadeOut: 0.6, lowpass: 8000 }, { choke: 'texture', mixDb });
const BASS_SET = (inst, opts) => set('Bass', 'bass', inst, 38, { maxNote: 64, vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2000, hue: HUE.bass, ...opts });

export default {
  key: 'B minor',
  bpm: 82,
  scale: PENTA,
  scaleName: 'D major pentatonic',
  sources,
  characters: [
    {
      id: 'harp',
      name: 'Moon harp',
      pads: [
        ...lofiDrums(),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Snap', 'snap', { type: 'one', src: 'snap', length: 0.5 }, { mixDb: -5 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 8000 }, { mixDb: -10 }),
        crickets(1.0),
        ...chordPads('harp', UPPER, { vel: 0.55, strum: 0.035, hold: 2.4, release: 1.0, lowpass: 7000, spread: 0.45 }, -3),
        ...bassPads('sneaky', { vel: 0.8, hold: 1.4, release: 0.4, lowpass: 1800 }, 1),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.5, release: 1.0, vel: 0.6 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.5, release: 1.0, vel: 0.6 }),
      ],
      sets: {
        keys: set('Harp', 'lead', 'harp', 50, { vel: 0.55, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.8, lowpass: 1800 }),
        lead: set('Harp', 'lead', 'harp', 62, { maxNote: 88, vel: 0.6, hold: 2.0, release: 1.2, lowpass: 8000, hue: HUE.lead }),
      },
    },
    {
      id: 'kalimba',
      name: 'Firefly kalimba',
      pads: [
        ...brushDrums(),
        pad(5, 'Wood', 'rim', { type: 'one', src: 'woodblock', length: 0.4, lowpass: 7000 }, { mixDb: -7 }),
        pad(6, 'Twig', 'snap', { type: 'one', src: 'twig', length: 0.5, fadeOut: 0.1 }, { mixDb: -6 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        crickets(12.0),
        ...chordPads('kalimba', HIGH, { vel: 0.6, strum: 0.03, hold: 2.0, release: 0.8, lowpass: 9000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.0, release: 0.8, vel: 0.65, mixDb: -3 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.0, release: 0.8, vel: 0.65, mixDb: -3 }),
      ],
      sets: {
        keys: set('Kalimba', 'lead', 'kalimba', 62, { vel: 0.65, hold: 1.8, release: 0.8, lowpass: 9000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 62, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Kalimba', 'lead', 'kalimba', 62, { maxNote: 88, vel: 0.65, hold: 1.8, release: 0.8, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'musicbox',
      name: 'Music box',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'vKick', length: 0.8, fadeOut: 0.1 }, { mixDb: 1.5 }),
        pad(2, 'Brush', 'snare', { type: 'one', src: 'rBrush', length: 0.8, fadeOut: 0.15 }, { mixDb: 1 }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'vHat', length: 0.35, fadeOut: 0.06 }, { choke: 'hat', mixDb: -7 }),
        pad(4, 'Ride', 'openhat', { type: 'one', src: 'rRideBrush', length: 1.2, fadeOut: 0.3 }, { choke: 'hat', mixDb: -7 }),
        pad(5, 'Side stick', 'rim', { type: 'one', src: 'vCross', length: 0.4, lowpass: 7000 }, { mixDb: -5 }),
        pad(6, 'Chimes', 'snap', { type: 'one', src: 'windchimes', length: 2.5, fadeOut: 0.8 }, { mixDb: -10 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 8000 }, { mixDb: -10 }),
        crickets(22.0, -14),
        ...chordPads('fmpiano', CHORDS, { vel: 0.45, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 5000, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        livePhrase(15, 'Call', CALL.map(([b, n, ...r]) => [b, n + 12, ...r]), { holdBeats: 1.5, release: 1.0, vel: 0.55, mixDb: -5 }),
        livePhrase(16, 'Answer', ANSWER.map(([b, n, ...r]) => [b, n + 12, ...r]), { holdBeats: 1.5, release: 1.0, vel: 0.55, mixDb: -5 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', 50, { vel: 0.45, hold: 2.2, release: 0.8, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        lead: set('Music box', 'lead', 'musicbox', 74, { maxNote: 100, vel: 0.6, hold: 1.6, release: 0.8, hue: HUE.lead }),
      },
    },
    {
      id: 'owls',
      name: 'Owl brushes',
      pads: [
        ...brushDrums(),
        pad(5, 'Owl', 'rim', { type: 'one', src: 'owlCall', start: 1.40, length: 0.55, fadeOut: 0.08, highpass: 200 }, { mixDb: -6 }),
        pad(6, 'Twig', 'snap', { type: 'one', src: 'twig', length: 0.5, fadeOut: 0.1 }, { mixDb: -6 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -9 }),
        pad(8, 'Night wood', 'texture', { type: 'texture', src: 'nightWood', start: 9.6, length: 7.0, fadeIn: 0.3, fadeOut: 0.6 }, { choke: 'texture', mixDb: -12 }),
        ...chordPads('pianet', CHORDS, { vel: 0.4, strum: 0.025, hold: 2.6, release: 0.8, lowpass: 4500, spread: 0.4 }),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        livePhrase(15, 'Call', CALL, { holdBeats: 1.2, release: 0.8, vel: 0.55, mixDb: -4 }),
        livePhrase(16, 'Answer', ANSWER, { holdBeats: 1.2, release: 0.8, vel: 0.55, mixDb: -4 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', 50, { vel: 0.4, hold: 2.2, release: 0.8, lowpass: 4500, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 62, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Vibes', 'lead', 'vibes', 62, { maxNote: 88, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'hoot', render: { type: 'one', src: 'owlCall', start: 1.40, length: 1.35, fadeOut: 0.2, highpass: 200 } },
  ],
};
