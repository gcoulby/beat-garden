// Frog pond: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/frog-pond/recipe.mjs
// Everything here is CC0. The builder checks each file's licence again and refuses anything else.
//
// Key F major / D minor, 80 BPM. Pad roles are the same in every character so a beat
// keeps working when she changes character:
//   1 kick  2 snare  3 hat  4 open hat  5 rim  6 snap  7 shaker  8 texture
//   9-12 chords Fmaj9 Dm9 Gm9 C9sus4   13-14 bass F, C   15-16 melody phrases

const VCSL = { repo: 'sgossner/VCSL', branch: 'master' };
const vcsl = p => ({ ...VCSL, path: p });
const LAYER3 = { soft: 1, med: 2, loud: 3, p: 1, m: 2, f: 3 };

const sources = {
  // Multisampled instruments
  fmpiano: { ...VCSL, dir: 'Electrophones/TX81Z/FM Piano/', match: /^FMPiano_([A-G]#?)(-?\d)_vl(\d)\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  vibes: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', match: /^Vibes_soft_([A-G])(\d)_v(\d)_rr\d_Main\.wav$/, note: m => m[1] + m[2], layer: m => +m[3] },
  marimba: { ...VCSL, dir: 'Idiophones/Struck Idiophones/Marimba/', match: /^Marimba_hit_Outrigger_([A-G])(\d)_(soft|med|loud)_01\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]] },
  pizz: { repo: 'sfzinstruments/dsmolken.double-bass', branch: 'master', dir: 'pizz/', match: /^pizz_([a-g]b?)(\d)_([fmp])([a-d])\.wav$/, note: m => m[1] + m[2], layer: m => LAYER3[m[3]], rr: m => m[4].charCodeAt(0) - 97 },
  pianet: { freesound: [{ id: 465915, note: 'A2' }, { id: 465914, note: 'A3' }, { id: 465913, note: 'A4' }, { id: 465912, note: 'A5' }] },

  // Lo-fi drums (Freesound CC0, previews until we log in for originals)
  kick: { freesound: 563667 },          // "LoFi KO Kick" by Uberproduktion
  snare: { freesound: 676253 },         // "Boom Bap Snare" by PastThoughts
  hat: { freesound: 563669 },           // "LoFi KO HiHat closed" by Uberproduktion
  snap: { freesound: 523178 },          // "Snap lofi" by Sami_Kullström
  vinyl: { freesound: 682193 },         // "Vinyl Crackle Analogue 1" by HenKonen
  hatOpen: vcsl('Idiophones/Struck Idiophones/Hi-Hat Cymbal/HiHat_HitO_rr1_Mid.wav'),
  rim: vcsl('Membranophones/Struck Membranophones/Snare Drum, Modern 1/Snare2_stick_v1_rr1_Mid.wav'),
  shaker: vcsl('Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'),

  // Water percussion
  cajonBass: vcsl('Idiophones/Struck Idiophones/Cajon/Cajon_hit2_f_rr1.wav'),
  cajonSlap: vcsl('Idiophones/Struck Idiophones/Cajon/Cajon_hit1_f_rr1.wav'),
  shakerLarge: vcsl('Idiophones/Struck Idiophones/Shaker, Large/LShaker_Shake1D_rr2_Mid.wav'),
  claves: vcsl('Idiophones/Struck Idiophones/Claves/Claves2_Hit_v2_rr1_Mid.wav'),
  bongo: vcsl('Membranophones/Struck Membranophones/Bongos/BongoH_Hit1_v2_rr1_Mid.wav'),
  cabasa: vcsl('Idiophones/Struck Idiophones/Cabasa/Cabasa1_Hit_rr1_Mid.wav'),
  ocean: vcsl('Membranophones/Other Membranophones/Ocean Drum/OceanDrum_Sus_2_Mid.wav'),
  drop: { freesound: 792932 },          // "Slow Single Water Drop Splash" by qubodup

  // Scene sounds
  croak: { freesound: 536759 },         // "Frog.ogg" by egomassive
};

// Pad colours by role: drums warm, chords greens, bass blues, melody violets.
const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#ff8fab', '#ffb4a2', '#e9c46a', '#c9ada7',
  '#7bdff2', '#5bc0be', '#80ed99', '#57cc99', '#6c8cff', '#4361ee', '#c77dff', '#e0aaff'];

const CHORDS = { Fmaj9: [41, 52, 57, 60, 67], Dm9: [38, 53, 57, 60, 64], Gm9: [43, 53, 58, 62, 69], C9sus4: [36, 53, 58, 62, 67] };
const CHORDS_HIGH = { Fmaj9: [53, 57, 60, 64, 67], Dm9: [50, 57, 60, 64, 65], Gm9: [55, 58, 62, 65, 69], C9sus4: [48, 55, 58, 62, 65] };
// Melody phrases (beats, MIDI note, velocity, hold beats). F major pentatonic, fits all four chords.
const CALL = [[0, 72, 0.7], [0.5, 69, 0.55], [1, 67, 0.6], [1.5, 69, 0.5], [2.5, 65, 0.7, 1.5]];
const ANSWER = [[0, 74, 0.7], [0.5, 72, 0.55], [1, 69, 0.6], [2, 72, 0.6], [2.75, 67, 0.55], [3.25, 65, 0.6, 1.5]];

const pad = (n, name, role, render, extra = {}) => ({ pad: n, name, role, colour: COLOURS[n - 1], render, ...extra });

const chordPads = (inst, chords, opts) => Object.entries(chords).map(([name, notes], i) =>
  pad(9 + i, name, 'chord', { type: 'chord', inst, notes, ...opts }, { choke: 'chords', mixDb: -2 }));

export default {
  key: 'F major',
  bpm: 80,
  sources,
  characters: [
    {
      id: 'lofi',
      name: 'Lo-fi pond',
      pads: [
        pad(1, 'Kick', 'kick', { type: 'one', src: 'kick' }, { mixDb: 1 }),
        pad(2, 'Snare', 'snare', { type: 'one', src: 'snare' }),
        pad(3, 'Hat', 'hat', { type: 'one', src: 'hat' }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Open hat', 'openhat', { type: 'one', src: 'hatOpen', length: 1.2, lowpass: 7000 }, { choke: 'hat', mixDb: -8 }),
        pad(5, 'Rim', 'rim', { type: 'one', src: 'rim', lowpass: 8000 }, { mixDb: -4 }),
        pad(6, 'Snap', 'snap', { type: 'one', src: 'snap' }, { mixDb: -3 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shaker', lowpass: 9000 }, { mixDb: -8 }),
        pad(8, 'Vinyl', 'texture', { type: 'texture', src: 'vinyl', start: 0.2, length: 6.0, fadeIn: 0.05, fadeOut: 0.1 }, { choke: 'texture', mixDb: -14 }),
        ...chordPads('fmpiano', CHORDS, { vel: 0.2, strum: 0.012, hold: 2.7, release: 0.8, lowpass: 4500, spread: 0.4 }),
        pad(13, 'Bass F', 'bass', { type: 'note', inst: 'pizz', note: 41, vel: 0.7, hold: 1.6, release: 0.5, stereo: false, lowpass: 2500 }, { choke: 'bass', mixDb: 0 }),
        pad(14, 'Bass C', 'bass', { type: 'note', inst: 'pizz', note: 36, vel: 0.7, hold: 1.6, release: 0.5, stereo: false, lowpass: 2500 }, { choke: 'bass', mixDb: 0 }),
        pad(15, 'Call', 'melody', { type: 'phrase', inst: 'vibes', events: CALL, holdBeats: 1.2, release: 1.0, vel: 0.5, lowpass: 7000 }, { choke: 'melody', mixDb: -3 }),
        pad(16, 'Answer', 'melody', { type: 'phrase', inst: 'vibes', events: ANSWER, holdBeats: 1.2, release: 1.0, vel: 0.5, lowpass: 7000 }, { choke: 'melody', mixDb: -3 }),
      ],
    },
    {
      id: 'marimba',
      name: 'Marimba and water',
      pads: [
        pad(1, 'Cajon', 'kick', { type: 'one', src: 'cajonBass' }, { mixDb: 1 }),
        pad(2, 'Slap', 'snare', { type: 'one', src: 'cajonSlap' }),
        pad(3, 'Cabasa', 'hat', { type: 'one', src: 'cabasa' }, { choke: 'hat', mixDb: -6 }),
        pad(4, 'Drop', 'openhat', { type: 'one', src: 'drop' }, { mixDb: -5 }),
        pad(5, 'Claves', 'rim', { type: 'one', src: 'claves' }, { mixDb: -6 }),
        pad(6, 'Bongo', 'snap', { type: 'one', src: 'bongo' }, { mixDb: -3 }),
        pad(7, 'Shaker', 'shaker', { type: 'one', src: 'shakerLarge' }, { mixDb: -8 }),
        pad(8, 'Waves', 'texture', { type: 'texture', src: 'ocean', start: 0.5, length: 6.0, fadeIn: 0.4, fadeOut: 0.6 }, { choke: 'texture', mixDb: -12 }),
        ...chordPads('marimba', CHORDS_HIGH, { vel: 0.5, strum: 0.035, hold: 2.4, release: 0.6, spread: 0.45 }),
        pad(13, 'Low F', 'bass', { type: 'note', inst: 'marimba', note: 41, vel: 1, hold: 2, release: 0.5, stereo: false }, { choke: 'bass', mixDb: 0 }),
        pad(14, 'Low C', 'bass', { type: 'note', inst: 'marimba', note: 36, vel: 1, hold: 2, release: 0.5, stereo: false }, { choke: 'bass', mixDb: 0 }),
        // Not the VCSL kalimba: its keys are tuned 25-45 cents sharp of the chords and some buzz.
        pad(15, 'Call', 'melody', { type: 'phrase', inst: 'marimba', events: CALL, holdBeats: 1.5, release: 0.8, vel: 0.5 }, { choke: 'melody', mixDb: -3 }),
        pad(16, 'Answer', 'melody', { type: 'phrase', inst: 'marimba', events: ANSWER, holdBeats: 1.5, release: 0.8, vel: 0.5 }, { choke: 'melody', mixDb: -3 }),
      ],
    },
  ],
  sfx: [
    { name: 'croak', render: { type: 'one', src: 'croak' } },
  ],
};
