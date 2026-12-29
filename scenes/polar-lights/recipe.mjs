// Polar lights: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/polar-lights/recipe.mjs [sound-id]
// Key F# minor / A major pentatonic. Pad roles: see tools/kit-builder/recipe-kit.mjs.
import { COMMON, PENTA, HUE, kit, VCSL } from '../../tools/kit-builder/recipe-kit.mjs';
import space from '../space-station/recipe.mjs';

const LAYER3 = { soft: 1, medium: 2, loud: 3 };
const sources = {
  ...COMMON,
  // Synths shared with the space station (modularsamples, CC0): Juno pad, Gentlekeys, CS-30L bass, Z1 bell pad
  pad: space.sources.pad, glass: space.sources.glass, spacebass: space.sources.spacebass, bellpad: space.sources.bellpad,
  // Snow and ice (Freesound CC0)
  crunch: { freesound: 234783 },        // "Crunch" by wubitog
  ice: { freesound: 437321 },           // "ice sounds 9.wav" by creeeeak
  iceCrack: { freesound: 342546 },      // "Ice cracking" by timbreknight
  splash: { freesound: 398032 },        // "Splash" by swordofkings128
  wind: { freesound: 117136 },          // "Wind__Artic__Cold.wav" by cobratronik
};

const COLOURS = ['#7bdff2', '#b2f7ef', '#eff7f6', '#f7d6e0', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#cdeaff',
  '#80ffdb', '#64dfdf', '#72efdd', '#56cfe1', '#5e60ce', '#6930c3', '#c77dff', '#ff9ecd'];
const K = kit(-6, COLOURS);
const { UPPER, CHORDS, shift, set, one, chordPads, bassPads, phrases, texture, drums, LOW, BASS_SET } = K;
const ICE = (n, mixDb = -7) => one(n, 'Ice tap', 'rim', 'ice', { start: 0.1, length: 0.35, fadeOut: 0.08 }, mixDb);
const CRUNCH = (n, mixDb = -5) => one(n, 'Snow crunch', 'snap', 'crunch', { start: 0.03, length: 0.4, fadeOut: 0.08 }, mixDb);
const WIND = (start, mixDb = -14) => texture('Wind', 'wind', start, mixDb, { lowpass: 6000 });
const SUB = { vel: 0.9, hold: 1.4, release: 0.3, lowpass: 650 };

export default {
  key: 'F# minor',
  bpm: 80,
  scale: PENTA,
  scaleName: 'A major pentatonic',
  sources,
  characters: [
    {
      id: 'aurora',
      name: 'Aurora bells',
      pads: [
        ...drums.brushes(),
        ICE(5), CRUNCH(6),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -10),
        WIND(5.0),
        ...chordPads('glass', UPPER, { vel: 0.55, strum: 0.03, hold: 2.4, release: 1.0, spread: 0.45 }, -4),
        ...bassPads('spacebass', SUB, 1),
        ...phrases({ holdBeats: 1.2, release: 1.0, vel: 0.55, mixDb: -5 }, 12),
      ],
      sets: {
        keys: set('Glass keys', 'piano', 'glass', LOW.keys, { vel: 0.55, hold: 2.0, release: 1.0, hue: HUE.keys }),
        bass: BASS_SET('spacebass', SUB),
        lead: set('Bells', 'lead', 'chimes', LOW.lead, { maxNote: 83, vel: 0.55, hold: 1.6, release: 1.0, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'igloo',
      name: 'Warm igloo',
      pads: [
        ...drums.lofi(),
        one(5, 'Side stick', 'rim', 'vCross', { length: 0.4, lowpass: 7000 }, -5),
        CRUNCH(6),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -10),
        WIND(25.0),
        ...chordPads('fmpiano', CHORDS, { vel: 0.45, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 5000, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.8, hold: 1.4, release: 0.4, lowpass: 1700 }, 1),
        ...phrases({ holdBeats: 1.5, release: 1.0, vel: 0.55 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', LOW.keys, { vel: 0.45, hold: 2.2, release: 0.8, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { maxNote: 57, vel: 0.8, hold: 1.4, release: 0.4, lowpass: 1700 }),
        lead: set('Vibes', 'lead', 'vibes', LOW.lead, { maxNote: 83, vel: 0.5, hold: 2.0, release: 1.0, lowpass: 7000, hue: HUE.lead }),
      },
    },
    {
      id: 'deep',
      name: 'Deep snow',
      pads: [
        ...drums.boomBap(),
        ICE(5, -8), CRUNCH(6),
        one(7, 'Tambourine', 'shaker', 'tamb', { length: 0.6, fadeOut: 0.1 }, -10),
        WIND(40.0),
        ...chordPads('pad', shift(CHORDS, 12), { vel: 0.5, hold: 3.0, release: 1.5, lowpass: 6000, spread: 0.5 }, -5),
        ...bassPads('spacebass', { vel: 0.9, hold: 1.2, release: 0.25, lowpass: 1200 }, 0),
        ...phrases({ holdBeats: 1.2, release: 1.0, vel: 0.6 }),
      ],
      sets: {
        keys: set('Synth pad', 'piano', 'pad', LOW.keys, { vel: 0.5, hold: 2.2, release: 1.2, lowpass: 6000, hue: HUE.keys }),
        bass: BASS_SET('spacebass', { vel: 0.9, hold: 1.2, release: 0.25, lowpass: 1200 }),
        lead: set('Bell pad', 'lead', 'bellpad', LOW.lead, { maxNote: 83, vel: 0.55, hold: 1.8, release: 1.0, hue: HUE.lead }),
      },
    },
    {
      id: 'ice',
      name: 'Ice band',
      pads: [
        ...drums.boomBap(),
        ICE(5, -5),
        one(6, 'Ice crack', 'snap', 'iceCrack', { start: 0.42, length: 0.5, fadeOut: 0.12 }, -5),
        CRUNCH(7, -6),
        one(8, 'Splash', 'texture', 'splash', { length: 1.0, fadeOut: 0.25 }, -6),
        ...chordPads('chimes', UPPER, { vel: 0.55, strum: 0.03, hold: 2.0, release: 1.0, lowpass: 9000, spread: 0.45 }, -5),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        ...phrases({ holdBeats: 1.0, release: 0.8, vel: 0.5, mixDb: -5 }, 12),
      ],
      sets: {
        keys: set('Bells', 'piano', 'chimes', LOW.keys, { vel: 0.55, hold: 1.8, release: 1.0, lowpass: 9000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 57, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Bells', 'lead', 'chimes', LOW.lead, { maxNote: 83, vel: 0.55, hold: 1.6, release: 1.0, lowpass: 9000, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'splash', render: { type: 'one', src: 'splash', length: 1.0, fadeOut: 0.25 } },
  ],
};
