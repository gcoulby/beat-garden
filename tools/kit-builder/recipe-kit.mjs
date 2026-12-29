// Shared pieces for scene recipes that follow the dinosaur valley layout, moved to another key by T semitones
// from C minor. Pad roles are the same in every sound so beats line up:
//   1 kick  2 snare  3 hat  4 open hat  5-7 scene percussion  8 texture
//   9-12 chords (i9, VImaj9, iv9, VII6/9)   13-14 bass (i, VI)   15-16 melody phrases (live, from the lead set)
// Keys sets: 16 notes of the relative major pentatonic.
// Every source here is CC0; the builder checks each file's licence again and refuses anything else.

export const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
export const vcsl = p => ({ ...VCSL, path: p });
const VIRT = { repo: 'sfzinstruments/virtuosity_drums', branch: 'master' };
const virt = p => ({ ...VIRT, path: 'Samples/' + p });
const RUSTY = { repo: 'sfzinstruments/karoryfer.big-rusty-drums', branch: 'main' };
const rusty = p => ({ ...RUSTY, path: 'Samples/' + p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3 };
const kNote = m => m[1] + m[2];

/** Proven instruments and drums, used across scenes. */
export const COMMON = {
  marimba: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Marimba/', match: /^Marimba_hit_Outrigger_([A-G])(\d)_(soft|med|loud)_01\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]] },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  chimes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Hand Chimes/', match: /^sus_([A-G]#?)(\d)_r01_main\.wav$/, note: m => m[1] + m[2] },
  fmpiano: { ...VCSL, dir: 'Electrophones/TX81Z/FM Piano/', match: /^FMPiano_([A-G]#?)(-?\d)_vl(\d)\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  sneaky: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/finger/', match: /^sneakybass_([a-g]b?)(\d)_finger_rr(\d)\.wav$/, note: kNote, rr: m => +m[3] - 1, pitchOffset: -12 /* files are named an octave high */ },

  bbKick: { freesound: 561259 },        // "Oldschool Hip-Hop Kick 12" by Sorinious_Genious
  bbSnare: { freesound: 561507 },       // "Oldschool Hip-Hop Snare 12" by Sorinious_Genious
  bbHat: { freesound: 561244 },         // "Hat 7" by Sorinious_Genious
  rKick: rusty('kick_24/kick/kick/k_vl8_rr1.flac'),
  rKickSoft: rusty('kick_24/kick/kick/k_vl4_rr1.flac'),
  rSnare: rusty('snare_14/center/top/sn_center_vl8_rr1.flac'),
  rHat: rusty('hihat_14/tc/cl/ht_tc_vl6_rr1.flac'),
  rHatOpen: rusty('hihat_14/ho/cl/ht_ho_vl3_rr1.flac'),
  rBrush: rusty('snare_14/brush/top/sn_b_vl6_rr1.flac'),
  rBrushHat: rusty('hihat_14/cl_brush/cl/ht_cl_b_vl4_rr1.flac'),
  rRideBrush: rusty('ride_22/brush/cl/rd_b_vl3_rr1.flac'),
  vKick: virt('lofi/kick/lofi_kick_snoff_vl4_rr1.flac'),
  vSnare: virt('lofi/snare/lofi_snare_center_vl30.flac'),
  vHat: virt('lofi/hh/lofi_hh_closed_vl3_rr1.flac'),
  vHatOpen: virt('lofi/hh/lofi_hh_open_vl3_rr1.flac'),
  vCross: virt('lofi/snare/lofi_snare_crossstick_vl12.flac'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),
  woodblock: vcsl('Idiophones/Struck Idiophones/Woodblock/wood_click_mp.wav'),
  tamb: { freesound: 219266 },          // "Tambourine_Single_Hit_1" by radiopassiveboy
};

export const PENTA = [0, 2, 4, 7, 9];
export const HUE = { keys: 30, bass: 225, lead: 300 };
const MINOR = ['m9', 'maj9', 'm9', '6/9'];
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Everything that depends on the key. T: semitones from C minor. */
export function kit(T, COLOURS) {
  const tr = a => a.map(n => n + T);
  const nm = (root, q) => NAMES[((root + T) % 12 + 12) % 12] + q;
  const roots = [0, 8, 5, 10];
  const lo = [[48, 58, 63, 67, 74], [44, 60, 63, 67, 70], [41, 56, 60, 63, 67], [46, 62, 65, 67, 72]];
  const up = [[60, 63, 67, 70, 74], [56, 60, 63, 67, 70], [53, 56, 60, 63, 67], [58, 62, 65, 67, 72]];
  const named = vs => Object.fromEntries(vs.map((v, i) => [nm(roots[i], MINOR[i]), tr(v)]));
  const CHORDS = named(lo), UPPER = named(up);
  const shift = (o, d) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(n => n + d)]));
  const ph = ev => ev.map(([b, n, ...r]) => [b, n + T, ...r]);
  const CALL = ph([[0, 79, 0.7], [0.5, 77, 0.55], [1, 75, 0.6], [1.5, 70, 0.5], [2.5, 72, 0.7, 1.5]]);
  const ANSWER = ph([[0, 82, 0.7], [0.5, 79, 0.55], [1, 77, 0.6], [2, 79, 0.65], [2.75, 75, 0.55], [3.25, 72, 0.6, 1.5]]);
  const set = (name, icon, inst, low, opts = {}) => ({ name, icon, inst, low, ...opts });
  const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });
  const one = (n, name, role, src, opts = {}, mixDb = -6, extra = {}) => pad(n, name, role, { type: 'one', src, ...opts }, { mixDb, ...extra });
  const livePhrase = (n, name, events, opts = {}) => pad(n, name, 'melody', { type: 'live-phrase', set: 'lead', events, ...opts }, { choke: 'melody', mixDb: opts.mixDb ?? -3 });
  const chordPads = (inst, chords, opts, mixDb = -2) => Object.entries(chords).map(([name, notes], i) =>
    pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb }));
  const bassPads = (inst, opts, mixDb = 0) => [
    pad(13, 'Bass ' + nm(0, ''), 'bass', { type: 'note', inst, note: 36 + T, stereo: false, ...opts }, { choke: 'bass', mixDb }),
    pad(14, 'Bass ' + nm(8, ''), 'bass', { type: 'note', inst, note: 44 + T, stereo: false, ...opts }, { choke: 'bass', mixDb }),
  ];
  const phrases = (opts = {}, octave = 0) => [
    livePhrase(15, 'Call', CALL.map(([b, n, ...r]) => [b, n + octave, ...r]), opts),
    livePhrase(16, 'Answer', ANSWER.map(([b, n, ...r]) => [b, n + octave, ...r]), opts),
  ];
  const texture = (name, src, start, mixDb = -14, opts = {}) => pad(8, name, 'texture', { type: 'texture', src, start, length: 7.0, fadeIn: 0.4, fadeOut: 0.6, ...opts }, { choke: 'texture', mixDb });
  const drums = {
    boomBap: () => [
      one(1, 'Kick', 'kick', 'bbKick', { length: 0.7, fadeOut: 0.08 }, 1.5),
      one(2, 'Snare', 'snare', 'bbSnare', { length: 0.6, fadeOut: 0.1 }, 0.5),
      one(3, 'Hat', 'hat', 'bbHat', { length: 0.3, fadeOut: 0.05 }, -6, { choke: 'hat' }),
      one(4, 'Open hat', 'openhat', 'rHatOpen', { length: 1.0, fadeOut: 0.2 }, -9, { choke: 'hat' }),
    ],
    lofi: () => [
      one(1, 'Kick', 'kick', 'vKick', { length: 0.8, fadeOut: 0.1 }, 1.5),
      one(2, 'Snare', 'snare', 'vSnare', { length: 0.7, fadeOut: 0.12, lowpass: 8000 }, 0.5),
      one(3, 'Hat', 'hat', 'vHat', { length: 0.35, fadeOut: 0.06 }, -6, { choke: 'hat' }),
      one(4, 'Open hat', 'openhat', 'vHatOpen', { length: 1.0, fadeOut: 0.2 }, -8, { choke: 'hat' }),
    ],
    rusty: () => [
      one(1, 'Kick', 'kick', 'rKick', { length: 0.8, fadeOut: 0.12 }, 1.5),
      one(2, 'Snare', 'snare', 'rSnare', { length: 0.8, fadeOut: 0.15 }, 0.5),
      one(3, 'Hat', 'hat', 'rHat', { length: 0.4, fadeOut: 0.06 }, -6, { choke: 'hat' }),
      one(4, 'Open hat', 'openhat', 'rHatOpen', { length: 1.0, fadeOut: 0.2 }, -8, { choke: 'hat' }),
    ],
    brushes: () => [
      one(1, 'Kick', 'kick', 'rKickSoft', { length: 0.8, fadeOut: 0.12 }, 2.5),
      one(2, 'Brush', 'snare', 'rBrush', { length: 0.8, fadeOut: 0.15 }, 1),
      one(3, 'Brush hat', 'hat', 'rBrushHat', { length: 0.4, fadeOut: 0.06 }, -4, { choke: 'hat' }),
      one(4, 'Ride', 'openhat', 'rRideBrush', { length: 1.2, fadeOut: 0.3 }, -7, { choke: 'hat' }),
    ],
  };
  // keys / bass / lead lows, as in the dinosaur valley (Eb 51 / Eb 39 / Eb 63) moved by T
  const LOW = { keys: 51 + T, bass: 39 + T, lead: 63 + T };
  const BASS_SET = (inst, opts) => set('Bass', 'bass', inst, LOW.bass, { maxNote: 65 + T, vel: 0.8, hold: 1.3, release: 0.35, lowpass: 2000, hue: HUE.bass, ...opts });
  return { CHORDS, UPPER, shift, CALL, ANSWER, set, pad, one, livePhrase, chordPads, bassPads, phrases, texture, drums, LOW, BASS_SET };
}
