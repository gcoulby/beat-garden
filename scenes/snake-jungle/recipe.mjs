// Snake jungle: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/snake-jungle/recipe.mjs [sound-id]
// Key C# minor / E major pentatonic. Pad roles: see tools/kit-builder/recipe-kit.mjs.
import { COMMON, PENTA, HUE, kit, vcsl, VCSL } from '../../tools/kit-builder/recipe-kit.mjs';
import garden from '../night-garden/recipe.mjs';

const P = 'Membranophones/Struck Membranophones/';
const sources = {
  ...COMMON,
  kalimba: garden.sources.kalimba,      // in-tune kalimba (ttptp and dvdfu, CC0), shared with the night garden
  sneakyPluck: { repo: 'sfzinstruments/karoryfer.sneakybass', branch: 'main', dir: 'Samples/pluck/', match: /^sneakybass_([a-g]b?)(\d)_pluck_rr(\d)\.wav$/, note: m => m[1] + m[2], rr: m => +m[3] - 1, pitchOffset: -12 },
  recorder: { ...VCSL, dir: 'Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/Sustain/', match: /^AltRecorder_Sus_([A-G]#?)(\d)_rr1_Main\.wav$/, note: m => m[1] + m[2] },
  // Hand drums and shakers (VCSL)
  cajonLo: vcsl('Idiophones/Struck Idiophones/Cajon/Cajon_hit1_f_rr1.wav'),
  cajonHi: vcsl('Idiophones/Struck Idiophones/Cajon/Cajon_hit3_f_rr1.wav'),
  bongoHi: vcsl(P + 'Bongos/BongoH_Hit1_v2_rr1_Mid.wav'),
  bongoLo: vcsl(P + 'Bongos/BongoL_Hit1_v2_rr1_Mid.wav'),
  conga: vcsl(P + 'Conga/Conga_HitN_v2_rr1_Sum.wav'),
  congaSlap: vcsl(P + 'Conga/Quinto_HitFM1_v2_rr1_Sum.wav'),
  tumba: vcsl(P + 'Conga/Tumba_HitN_v3_rr1_Sum.wav'),
  frame: vcsl(P + 'Frame Drum/HDrumL_Hit_v3_rr1_Sum.wav'),
  bigShaker: vcsl('Idiophones/Struck Idiophones/Shaker, Large/LShaker_Shake1D_rr2_Mid.wav'),
  // Jungle and the friendly hiss (Freesound CC0)
  jungle: { freesound: 644989 },        // "Jungle / Forest Ambience" by seventhsamurai
  hiss: { freesound: 343927 },          // "hiss2.wav" by Reitanna
};

const COLOURS = ['#ff6b5e', '#ff9f43', '#ffd166', '#f6e58d', '#a3d977', '#80ed99', '#e9c46a', '#57cc99',
  '#7bdff2', '#5bc0be', '#c7f9cc', '#38b000', '#ff8fab', '#f15bb5', '#c77dff', '#fee440'];
const K = kit(1, COLOURS);
const { UPPER, CHORDS, shift, set, one, chordPads, bassPads, phrases, texture, drums, LOW, BASS_SET } = K;
const JUNGLE = (start, mixDb = -15) => texture('Jungle', 'jungle', start, mixDb, { lowpass: 9000 });
const BOUNCY = { vel: 0.85, hold: 0.7, release: 0.15, lowpass: 2600 };
const handDrums = () => [
  one(1, 'Cajon', 'kick', 'cajonLo', { length: 0.6, fadeOut: 0.1 }, 3),
  one(2, 'Cajon slap', 'snare', 'cajonHi', { length: 0.5, fadeOut: 0.1 }, 1),
  one(3, 'Shaker', 'hat', 'shaker', { lowpass: 9000 }, -5, { choke: 'hat' }),
  one(4, 'Big shaker', 'openhat', 'bigShaker', { length: 0.8, fadeOut: 0.2 }, -7, { choke: 'hat' }),
];

export default {
  key: 'C# minor',
  bpm: 92,
  scale: PENTA,
  scaleName: 'E major pentatonic',
  sources,
  characters: [
    {
      id: 'groove',
      name: 'Jungle groove',
      pads: [
        ...handDrums(),
        one(5, 'Bongo', 'rim', 'bongoHi', { length: 0.5, fadeOut: 0.1 }, -3),
        one(6, 'Conga', 'snap', 'conga', { length: 0.7, fadeOut: 0.15 }, -3),
        one(7, 'Low bongo', 'shaker', 'bongoLo', { length: 0.5, fadeOut: 0.1 }, -4),
        JUNGLE(2.0),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('sneakyPluck', BOUNCY, 1),
        ...phrases({ holdBeats: 1.0, release: 0.4, vel: 0.6 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', LOW.keys, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('sneakyPluck', BOUNCY),
        lead: set('Flute', 'lead', 'recorder', LOW.lead, { maxNote: 90, vel: 0.6, hold: 1.0, release: 0.3, hue: HUE.lead }),
      },
    },
    {
      id: 'kalimba',
      name: 'Kalimba river',
      pads: [
        ...drums.lofi(),
        one(5, 'Bongo', 'rim', 'bongoHi', { length: 0.5, fadeOut: 0.1 }, -5),
        one(6, 'Conga slap', 'snap', 'congaSlap', { length: 0.5, fadeOut: 0.1 }, -5),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -9),
        JUNGLE(14.0),
        ...chordPads('kalimba', shift(UPPER, 12), { vel: 0.6, strum: 0.03, hold: 2.0, release: 0.8, lowpass: 9000, spread: 0.45 }, -3),
        ...bassPads('pizz', { vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }, 0.5),
        ...phrases({ holdBeats: 1.0, release: 0.8, vel: 0.65, mixDb: -3 }),
      ],
      sets: {
        keys: set('Kalimba', 'lead', 'kalimba', LOW.keys + 12, { vel: 0.65, hold: 1.8, release: 0.8, lowpass: 9000, hue: HUE.keys }),
        bass: BASS_SET('pizz', { maxNote: 64, vel: 0.85, hold: 1.0, release: 0.3, lowpass: 2400 }),
        lead: set('Kalimba', 'lead', 'kalimba', LOW.lead, { maxNote: 90, vel: 0.65, hold: 1.8, release: 0.8, lowpass: 9000, hue: HUE.lead }),
      },
    },
    {
      id: 'flute',
      name: 'Flute trail',
      pads: [
        ...drums.brushes(),
        one(5, 'Frame drum', 'rim', 'frame', { length: 0.8, fadeOut: 0.2 }, -4),
        one(6, 'Tumba', 'snap', 'tumba', { length: 0.8, fadeOut: 0.2 }, -4),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -10),
        JUNGLE(24.0, -14),
        ...chordPads('fmpiano', CHORDS, { vel: 0.45, strum: 0.025, hold: 2.8, release: 0.9, lowpass: 5000, spread: 0.4 }),
        ...bassPads('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        ...phrases({ holdBeats: 1.5, release: 0.5, vel: 0.6 }),
      ],
      sets: {
        keys: set('Electric piano', 'piano', 'fmpiano', LOW.keys, { vel: 0.45, hold: 2.2, release: 0.8, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('sneaky', { vel: 0.75, hold: 1.6, release: 0.5, lowpass: 1700 }),
        lead: set('Flute', 'lead', 'recorder', LOW.lead, { maxNote: 90, vel: 0.6, hold: 1.4, release: 0.4, hue: HUE.lead }),
      },
    },
    {
      id: 'hiss',
      name: 'Hiss band',
      pads: [
        ...drums.boomBap(),
        one(5, 'Hiss', 'rim', 'hiss', { length: 0.6, fadeOut: 0.15, highpass: 600, lowpass: 9000 }, -12),
        one(6, 'Conga', 'snap', 'conga', { length: 0.7, fadeOut: 0.15 }, -4),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 9000 }, -9),
        JUNGLE(34.0),
        ...chordPads('marimba', UPPER, { vel: 0.6, strum: 0.02, hold: 1.8, release: 0.6, lowpass: 8000, spread: 0.45 }, -3),
        ...bassPads('sneakyPluck', BOUNCY, 1),
        ...phrases({ holdBeats: 1.0, release: 0.4, vel: 0.6, mixDb: -4 }),
      ],
      sets: {
        keys: set('Marimba', 'marimba', 'marimba', LOW.keys, { vel: 0.6, hold: 1.5, release: 0.5, lowpass: 8000, hue: HUE.keys }),
        bass: BASS_SET('sneakyPluck', BOUNCY),
        lead: set('Flute', 'lead', 'recorder', LOW.lead, { maxNote: 90, vel: 0.6, hold: 1.0, release: 0.3, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'hiss', render: { type: 'one', src: 'hiss', length: 0.6, fadeOut: 0.15, highpass: 600 } },
  ],
};
