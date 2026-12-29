// Night bakery: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/night-bakery/recipe.mjs [sound-id]
// Key D minor / F major pentatonic. Pad roles: see tools/kit-builder/recipe-kit.mjs.
import { COMMON, PENTA, HUE, kit, vcsl } from '../../tools/kit-builder/recipe-kit.mjs';

const sources = {
  ...COMMON,
  // Kitchen percussion (Freesound CC0)
  pot1: { freesound: 329963 },          // "Topf 1.wav" by soundjoao
  pot2: { freesound: 329962 },          // "Topf 2.wav" by soundjoao
  whisk: { freesound: 467898 },         // "whisking.wav" by nakenne
  ding: { freesound: 265012 },          // "toaster oven ding.wav" by sethlind
  jarPop: { freesound: 344607 },        // "Opening_Jar_Pop.wav" by vcspran
  glassDing: { freesound: 515643 },     // "ding2.wav" by MashedTatoes2
  flour: { freesound: 382642 },         // "Bag Of Flour Dropped On Counter Top.wav" by bbrocer
  // Bells (VCSL)
  sleigh: vcsl('Idiophones/Struck Idiophones/Sleigh Bells/Sleighbells_Hit_rr1_Mid.wav'),
  triangle: vcsl('Idiophones/Struck Idiophones/Triangles/Triangle1_Hit_v1_rr1_Mid.wav'),
  handbell: vcsl('Idiophones/Struck Idiophones/Hand Bells, Nepalese/HB_2.wav'),
  // Textures
  kitchen: { freesound: 473718 },       // "Kitchen Ambience At Night .wav" by Joao_Janz
  clock: { freesound: 130388 },         // "Clock ticking" by olver
};

const COLOURS = ['#e9a86b', '#f4c27a', '#ffe3a3', '#fff3d1', '#ff9b85', '#ffc4b5', '#e5c3a6', '#c9a27e',
  '#f7b2bd', '#ffd6a5', '#fdffb6', '#caffbf', '#9bb1ff', '#a0c4ff', '#d0a6ff', '#ffc6ff'];
const K = kit(2, COLOURS);
const { UPPER, CHORDS, set, one, chordPads, bassPads, phrases, texture, drums, LOW, BASS_SET } = K;

export default {
  key: 'D minor',
  bpm: 84,
  scale: PENTA,
  scaleName: 'F major pentatonic',
  sources,
  characters: [
    {
      id: 'dusty',
      name: 'Dusty dough',
      pads: [
        ...drums.lofi(),
        one(5, 'Side stick', 'rim', 'vCross', { length: 0.4, lowpass: 7000 }, -5),
        one(6, 'Pot', 'snap', 'pot1', { length: 0.6, fadeOut: 0.15, lowpass: 9000 }, -9),
        one(7, 'Whisk', 'shaker', 'whisk', { start: 6.15, length: 0.3, fadeIn: 0.01, fadeOut: 0.08 }, -6),
        texture('Kitchen', 'kitchen', 4.0, -12),
        ...chordPads('pianet', CHORDS, { vel: 0.4, strum: 0.025, hold: 2.6, release: 0.8, lowpass: 3800, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.85, hold: 1.3, release: 0.35, lowpass: 1700 }, 1),
        ...phrases({ holdBeats: 1.2, release: 0.8, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', LOW.keys, { vel: 0.4, hold: 2.2, release: 0.8, lowpass: 3800, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.85, lowpass: 1700 }),
        lead: set('Vibes', 'lead', 'vibes', LOW.lead, { maxNote: 91, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'warm',
      name: 'Warm oven',
      pads: [
        ...drums.brushes(),
        one(5, 'Wooden spoon', 'rim', 'woodblock', { length: 0.4, lowpass: 6000 }, -8),
        one(6, 'Flour', 'snap', 'flour', { start: 0.15, length: 0.5, fadeOut: 0.15 }, -4),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -10),
        texture('Clock', 'clock', 0.0, -12),
        ...chordPads('fmpiano', CHORDS, { vel: 0.45, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 5000, spread: 0.4 }),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        ...phrases({ holdBeats: 1.5, release: 1.0, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', LOW.keys, { vel: 0.45, hold: 2.2, release: 0.8, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 65, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Bells', 'lead', 'chimes', LOW.lead, { maxNote: 91, vel: 0.55, hold: 1.6, release: 1.0, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'kitchen',
      name: 'Kitchen band',
      pads: [
        ...drums.boomBap(),
        one(5, 'Pan', 'rim', 'pot2', { length: 0.7, fadeOut: 0.15 }, -8),
        one(6, 'Jar pop', 'snap', 'jarPop', { start: 0.85, length: 0.5, fadeOut: 0.1 }, -4),
        one(7, 'Whisk', 'shaker', 'whisk', { start: 6.15, length: 0.3, fadeIn: 0.01, fadeOut: 0.08 }, -6),
        one(8, 'Ding', 'texture', 'ding', { length: 2.2, fadeOut: 0.6 }, -8),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        ...phrases({ holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', LOW.keys, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 65, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Marimba', 'marimba', 'marimba', LOW.lead, { maxNote: 91, vel: 0.6, hold: 1.4, release: 0.5, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'bells',
      name: 'Bell bakery',
      pads: [
        ...drums.rusty(),
        one(5, 'Triangle', 'rim', 'triangle', { length: 1.2, fadeOut: 0.4 }, -12),
        one(6, 'Glass', 'snap', 'glassDing', { length: 0.4, fadeOut: 0.1 }, -10),
        one(7, 'Sleigh bells', 'shaker', 'sleigh', { length: 0.8, fadeOut: 0.2 }, -11),
        one(8, 'Hand bell', 'texture', 'handbell', { length: 2.5, fadeOut: 0.8 }, -10),
        ...chordPads('chimes', UPPER, { vel: 0.55, strum: 0.03, hold: 2.0, release: 1.0, lowpass: 9000, spread: 0.45 }, -5),
        ...bassPads('sneaky', { vel: 0.8, hold: 1.4, release: 0.4, lowpass: 1800 }, 1),
        ...phrases({ holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Bells', 'piano', 'chimes', LOW.keys, { vel: 0.55, hold: 1.8, release: 1.0, lowpass: 9000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.8, hold: 1.4, release: 0.4, lowpass: 1800 }),
        lead: set('Vibes', 'lead', 'vibes', LOW.lead, { maxNote: 91, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'ding', render: { type: 'one', src: 'ding', length: 2.2, fadeOut: 0.6 } },
  ],
};
