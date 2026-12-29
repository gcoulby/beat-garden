// City rooftops: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/rooftops/recipe.mjs [sound-id]
// Key Bb minor / Db major pentatonic. Pad roles: see tools/kit-builder/recipe-kit.mjs.
import { COMMON, PENTA, HUE, kit } from '../../tools/kit-builder/recipe-kit.mjs';

const sources = {
  ...COMMON,
  // Harmon-muted trumpet by sgossner (the VCSL author), Freesound pack 21047, loud layer. CC0.
  horn: { freesound: [
    { id: 374053, note: 'A#2' }, { id: 374056, note: 'C3' }, { id: 374057, note: 'D#3' }, { id: 374060, note: 'G#3' },
    { id: 374054, note: 'A#3' }, { id: 374058, note: 'D4' }, { id: 374059, note: 'F4' }, { id: 374055, note: 'A4' },
  ] },
  // City sounds (Freesound CC0)
  scratch: { freesound: 43404 },        // "record_scratch.wav" by simkiott
  crackle: { freesound: 493122 },       // "Vinyl Crackle 1.wav" by scottyhigh20
  pop: { freesound: 156340 },           // "snapcracklepop.wav" by dayvonjersen
  pigeon: { freesound: 319512 },        // "pigeon.wav" by squashy555
  train: { freesound: 157873 },         // "Train upon us.wav" by markedit
  city: { freesound: 495866 },          // "City Ambience Distant Stereo.wav" by Yakobb1
  snap: { freesound: 523178 },          // "Snap lofi" by Sami_Kullström
};

const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#ff8fab', '#c9ada7', '#e9c46a', '#9a8c98',
  '#7bdff2', '#5bc0be', '#80ed99', '#57cc99', '#6c8cff', '#4361ee', '#c77dff', '#e0aaff'];
const K = kit(-2, COLOURS);
const { UPPER, CHORDS, set, one, chordPads, bassPads, phrases, texture, drums, LOW, BASS_SET } = K;
const SUB = { vel: 0.9, hold: 1.4, release: 0.3, lowpass: 450 };

export default {
  key: 'Bb minor',
  bpm: 90,
  scale: PENTA,
  scaleName: 'Db major pentatonic',
  sources,
  characters: [
    {
      id: 'hiphop',
      name: 'Rooftop hip hop',
      pads: [
        ...drums.boomBap(),
        one(5, 'Snap', 'rim', 'snap', { length: 0.5 }, -5),
        one(6, 'Scratch', 'snap', 'scratch', { start: 0.1, length: 0.7, fadeOut: 0.1 }, -8),
        one(7, 'Tambourine', 'shaker', 'tamb', { length: 0.6, fadeOut: 0.1 }, -10),
        texture('City', 'city', 20.0, -12),
        ...chordPads('pianet', CHORDS, { vel: 0.42, strum: 0.02, hold: 2.4, release: 0.8, lowpass: 4200, spread: 0.4 }),
        ...bassPads('sneaky', SUB, 3),
        ...phrases({ holdBeats: 1.0, release: 0.6, vel: 0.6 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', LOW.keys, { vel: 0.42, hold: 2.2, release: 0.8, lowpass: 4200, hue: HUE.keys }),
        bass: BASS_SET('sneaky', SUB),
        lead: set('Muted horn', 'sax', 'horn', LOW.lead, { maxNote: 84, vel: 0.6, hold: 1.0, release: 0.4, hue: HUE.lead }),
      },
    },
    {
      id: 'chops',
      name: 'Vinyl chops',
      pads: [
        ...drums.lofi(),
        one(5, 'Side stick', 'rim', 'vCross', { length: 0.4, lowpass: 7000 }, -5),
        one(6, 'Vinyl pop', 'snap', 'pop', { length: 0.6, fadeOut: 0.1 }, -6),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 7000 }, -10),
        texture('Crackle', 'crackle', 3.0, -10),
        ...chordPads('fmpiano', CHORDS, { vel: 0.5, strum: 0.0, hold: 0.55, release: 0.12, lowpass: 2800, spread: 0.3 }, 0),
        ...bassPads('sneaky', { vel: 0.85, hold: 1.2, release: 0.3, lowpass: 1500 }, 1),
        ...phrases({ holdBeats: 1.2, release: 0.8, vel: 0.55 }),
      ],
      sets: {
        keys: set('Chopped keys', 'piano', 'fmpiano', LOW.keys, { vel: 0.5, hold: 0.5, release: 0.12, lowpass: 2800, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.85, hold: 1.2, release: 0.3, lowpass: 1500 }),
        lead: set('Vibes', 'lead', 'vibes', LOW.lead, { maxNote: 87, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 6000, hue: HUE.lead }),
      },
    },
    {
      id: 'horn',
      name: 'Muted horn',
      pads: [
        ...drums.rusty(),
        one(5, 'Side stick', 'rim', 'vCross', { length: 0.4, lowpass: 7000 }, -5),
        one(6, 'Snap', 'snap', 'snap', { length: 0.5 }, -5),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -10),
        texture('City', 'city', 60.0, -12),
        ...chordPads('pianet', CHORDS, { vel: 0.4, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 3800, spread: 0.4 }),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        ...phrases({ holdBeats: 1.2, release: 0.5, vel: 0.65, mixDb: -2 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'pianet', LOW.keys, { vel: 0.4, hold: 2.2, release: 0.8, lowpass: 3800, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 61, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Muted horn', 'sax', 'horn', LOW.lead, { maxNote: 84, vel: 0.65, hold: 1.2, release: 0.5, hue: HUE.lead }),
      },
    },
    {
      id: 'pigeons',
      name: 'Pigeon party',
      pads: [
        ...drums.boomBap(),
        one(5, 'Coo', 'rim', 'pigeon', { start: 0.5, length: 0.9, fadeOut: 0.2, highpass: 150 }, -4),
        one(6, 'Scratch', 'snap', 'scratch', { start: 0.1, length: 0.7, fadeOut: 0.1 }, -8),
        one(7, 'Tambourine', 'shaker', 'tamb', { length: 0.6, fadeOut: 0.1 }, -10),
        texture('Train', 'train', 4.0, -12),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('sneaky', SUB, 3),
        ...phrases({ holdBeats: 1.0, release: 0.8, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', LOW.keys, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', SUB),
        lead: set('Muted horn', 'sax', 'horn', LOW.lead, { maxNote: 84, vel: 0.6, hold: 1.0, release: 0.4, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'coo', render: { type: 'one', src: 'pigeon', start: 0.5, length: 1.4, fadeOut: 0.3, highpass: 150 } },
  ],
};
