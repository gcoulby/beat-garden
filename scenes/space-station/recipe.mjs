// Space station: sound recipe for the kit builder.
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/space-station/recipe.mjs [sound-id]
// Key F minor / Ab major pentatonic. Pad roles: see tools/kit-builder/recipe-kit.mjs.
// Note names below come from the MIDI number in each file name (the packs' own note labels slip a
// semitone from E# up). The packs name notes an octave above what sounds; the builder measures and corrects that.
// The synths are recorded multisamples of real hardware by modularsamples on Freesound (all CC0, checked per pack).
import { COMMON, PENTA, HUE, kit } from '../../tools/kit-builder/recipe-kit.mjs';

const sources = {
  ...COMMON,
  // Roland Juno 6 "Open Pad" (pack 17475)
  pad: { freesound: [
    { id: 302561, note: 'A2' }, { id: 302564, note: 'C3' }, { id: 302567, note: 'D#3' }, { id: 302570, note: 'F#3' }, { id: 302573, note: 'A3' }, { id: 302576, note: 'C4' }, { id: 302579, note: 'D#4' }, { id: 302582, note: 'F#4' }, { id: 302585, note: 'A4' }, { id: 302588, note: 'C5' }, { id: 302591, note: 'D#5' }, { id: 302594, note: 'F#5' }, { id: 302597, note: 'A5' }, { id: 302600, note: 'C6' },
  ] },
  // Roland JX-8P "Dark Pad Chorus" (pack 17573)
  darkpad: { freesound: [
    { id: 307927, note: 'A2' }, { id: 307930, note: 'C3' }, { id: 307933, note: 'D#3' }, { id: 307936, note: 'F#3' }, { id: 307939, note: 'A3' }, { id: 307942, note: 'C4' }, { id: 307945, note: 'D#4' }, { id: 307948, note: 'F#4' }, { id: 307951, note: 'A4' }, { id: 307954, note: 'C5' }, { id: 307957, note: 'D#5' }, { id: 307960, note: 'F#5' }, { id: 307963, note: 'A5' }, { id: 307966, note: 'C6' },
  ] },
  // Korg Z1 "Bell Pad 1" (pack 17395, loud layer)
  bellpad: { freesound: [
    { id: 296085, note: 'C3' }, { id: 296091, note: 'D#3' }, { id: 296097, note: 'F#3' }, { id: 296103, note: 'A3' }, { id: 296109, note: 'C4' }, { id: 296115, note: 'D#4' }, { id: 296121, note: 'F#4' }, { id: 296127, note: 'A4' }, { id: 296133, note: 'C5' }, { id: 296139, note: 'D#5' }, { id: 296145, note: 'F#5' }, { id: 296151, note: 'A5' }, { id: 296157, note: 'C6' }, { id: 296163, note: 'D#6' }, { id: 296169, note: 'F#6' },
  ] },
  // Fender Chroma Polaris "Gentlekeys" (pack 17285)
  glass: { freesound: [
    { id: 286211, note: 'C3' }, { id: 286214, note: 'D#3' }, { id: 286217, note: 'F#3' }, { id: 286220, note: 'A3' }, { id: 286223, note: 'C4' }, { id: 286226, note: 'D#4' }, { id: 286229, note: 'F#4' }, { id: 286232, note: 'A4' }, { id: 286235, note: 'C5' }, { id: 286238, note: 'D#5' }, { id: 286241, note: 'F#5' }, { id: 286244, note: 'A5' }, { id: 286247, note: 'C6' },
  ] },
  // Yamaha CS-30L "Space Bass" (pack 17674)
  spacebass: { freesound: [
    { id: 314788, note: 'F1' }, { id: 314791, note: 'G#1' }, { id: 314794, note: 'B1' }, { id: 314797, note: 'D2' }, { id: 314800, note: 'F2' }, { id: 314803, note: 'G#2' }, { id: 314806, note: 'B2' }, { id: 314809, note: 'D3' }, { id: 314812, note: 'F3' }, { id: 314815, note: 'G#3' }, { id: 314818, note: 'B3' }, { id: 314821, note: 'D4' },
  ] },
  // Roland Jupiter 4 "Blip Lead" (pack 17485).
  blip: { pitchOffset: -12, freesound: [
    { id: 303251, note: 'C3' }, { id: 303254, note: 'D#3' }, { id: 303257, note: 'F#3' }, { id: 303260, note: 'A3' }, { id: 303263, note: 'C4' }, { id: 303266, note: 'D#4' }, { id: 303269, note: 'F#4' }, { id: 303272, note: 'A4' }, { id: 303275, note: 'C5' }, { id: 303278, note: 'D#5' }, { id: 303281, note: 'F#5' }, { id: 303284, note: 'A5' }, { id: 303287, note: 'C6' },
  ] },
  // Roland Juno 6 "Saw Bass split" (pack 17479)
  sawbass: { freesound: [
    { id: 302856, note: 'C2' }, { id: 302859, note: 'D#2' }, { id: 302862, note: 'F#2' }, { id: 302865, note: 'A2' }, { id: 302868, note: 'C3' }, { id: 302871, note: 'D#3' }, { id: 302874, note: 'F#3' }, { id: 302877, note: 'A3' }, { id: 302880, note: 'C4' }, { id: 302883, note: 'D#4' },
  ] },
  bleep: { freesound: 657945 },         // "SciFi Inspect Sound, UI, or In-Game Notification" by LilMati
  digital: { freesound: 244356 },       // "digital life 1" by soneproject
  ship: { freesound: 478807 },          // "scifi thing 1.wav" by IanStarGem
  space: { freesound: 174450 },         // "Space Ambience.wav" by Sonicfreak
  hum: { freesound: 234316 },           // "Spaceship Ambience" by nick121087
};

const COLOURS = ['#ff6bcb', '#ff9f43', '#ffd166', '#f6e58d', '#7bdff2', '#b8f2e6', '#c3aed6', '#8e9aaf',
  '#48cae4', '#64dfdf', '#80ffdb', '#72efdd', '#7c8cff', '#5e60ce', '#c77dff', '#e0aaff'];
const K = kit(-7, COLOURS);
const { UPPER, CHORDS, shift, set, one, chordPads, bassPads, phrases, texture, drums, LOW, BASS_SET } = K;

export default {
  key: 'F minor',
  bpm: 84,
  scale: PENTA,
  scaleName: 'Ab major pentatonic',
  sources,
  characters: [
    {
      id: 'soft',
      name: 'Soft pads',
      pads: [
        ...drums.lofi(),
        one(5, 'Side stick', 'rim', 'vCross', { length: 0.4, lowpass: 7000 }, -5),
        pad5Blip(6),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 8000 }, -10),
        texture('Space', 'space', 30.0, -10),
        ...chordPads('pad', shift(CHORDS, 12), { vel: 0.5, strum: 0.0, hold: 3.0, release: 1.5, lowpass: 6000, spread: 0.5 }, -5),
        ...bassPads('spacebass', { vel: 0.9, hold: 1.4, release: 0.3, lowpass: 600 }, 1),
        ...phrases({ holdBeats: 1.2, release: 1.2, vel: 0.6 }),
      ],
      sets: {
        keys: set('Synth pad', 'piano', 'pad', LOW.keys, { vel: 0.5, hold: 2.2, release: 1.2, lowpass: 6000, hue: HUE.keys }),
        bass: BASS_SET('spacebass', { vel: 0.9, hold: 1.4, release: 0.3, lowpass: 600 }),
        lead: set('Glass keys', 'lead', 'glass', LOW.lead, { maxNote: 82, vel: 0.6, hold: 1.6, release: 1.0, hue: HUE.lead }),
      },
    },
    {
      id: 'deep',
      name: 'Deep bass',
      pads: [
        ...drums.boomBap(),
        one(5, 'Bleep', 'rim', 'bleep', { length: 0.6, fadeOut: 0.1 }, -10),
        pad5Blip(6),
        one(7, 'Shaker', 'shaker', 'shaker', { lowpass: 9000 }, -9),
        texture('Engine hum', 'hum', 10.0, -12, { lowpass: 5000 }),
        ...chordPads('darkpad', shift(CHORDS, 12), { vel: 0.5, hold: 3.0, release: 1.5, lowpass: 5000, spread: 0.5 }, -5),
        ...bassPads('spacebass', { vel: 0.9, hold: 1.0, release: 0.25, lowpass: 1500 }, 0),
        ...phrases({ holdBeats: 1.2, release: 1.0, vel: 0.6 }),
      ],
      sets: {
        keys: set('Dark pad', 'piano', 'darkpad', LOW.keys, { vel: 0.5, hold: 2.2, release: 1.2, lowpass: 5000, hue: HUE.keys }),
        bass: BASS_SET('spacebass', { vel: 0.9, hold: 1.0, release: 0.25, lowpass: 1500 }),
        lead: set('Bell pad', 'lead', 'bellpad', LOW.lead, { maxNote: 82, vel: 0.55, hold: 1.8, release: 1.0, hue: HUE.lead }),
      },
    },
    {
      id: 'glassy',
      name: 'Glassy keys',
      pads: [
        ...drums.rusty(),
        one(5, 'Woodblock', 'rim', 'woodblock', { length: 0.4 }, -8),
        pad5Blip(6),
        one(7, 'Tambourine', 'shaker', 'tamb', { length: 0.6, fadeOut: 0.1 }, -10),
        texture('Space', 'space', 70.0, -10),
        ...chordPads('glass', UPPER, { vel: 0.55, strum: 0.02, hold: 2.4, release: 1.0, spread: 0.45 }, -4),
        ...bassPads('sawbass', { vel: 0.85, hold: 0.9, release: 0.2, lowpass: 1400 }, -1),
        ...phrases({ holdBeats: 1.2, release: 1.0, vel: 0.6 }),
      ],
      sets: {
        keys: set('Glass keys', 'piano', 'glass', LOW.keys, { vel: 0.55, hold: 2.0, release: 1.0, hue: HUE.keys }),
        bass: BASS_SET('sawbass', { maxNote: 63 - 7, vel: 0.85, hold: 0.9, release: 0.2, lowpass: 1400 }),
        lead: set('Bell pad', 'lead', 'bellpad', LOW.lead, { maxNote: 82, vel: 0.55, hold: 1.6, release: 1.0, hue: HUE.lead }),
      },
    },
    {
      id: 'bleeps',
      name: 'Bleeps',
      pads: [
        ...drums.boomBap(),
        one(5, 'Bleep', 'rim', 'bleep', { length: 0.6, fadeOut: 0.1 }, -9),
        pad5Blip(6),
        one(7, 'Digital', 'shaker', 'digital', { length: 0.7, fadeOut: 0.2 }, -12),
        one(8, 'Rocket', 'texture', 'ship', { length: 2.5, fadeOut: 0.6 }, -10),
        ...chordPads('bellpad', UPPER, { vel: 0.55, strum: 0.02, hold: 2.0, release: 1.0, spread: 0.45 }, -5),
        ...bassPads('spacebass', { vel: 0.9, hold: 1.0, release: 0.2, lowpass: 700 }, 1),
        ...phrases({ holdBeats: 0.6, release: 0.3, vel: 0.65, mixDb: -6 }),
      ],
      sets: {
        keys: set('Bell pad', 'piano', 'bellpad', LOW.keys, { vel: 0.55, hold: 1.8, release: 1.0, hue: HUE.keys }),
        bass: BASS_SET('spacebass', { vel: 0.9, hold: 1.0, release: 0.2, lowpass: 700 }),
        lead: set('Blips', 'lead', 'blip', LOW.lead - 12, { maxNote: 77, vel: 0.6, hold: 0.4, release: 0.15, lowpass: 9000, hue: HUE.lead }),
      },
    },
  ],
  sfx: [
    { name: 'blip', render: { type: 'note', inst: 'blip', note: 72 - 7 + 12, vel: 0.5, hold: 0.25, release: 0.2 } },
  ],
};

// A tuned blip on the scene's root, an octave up.
function pad5Blip(n) { return K.pad(n, 'Blip', 'snap', { type: 'note', inst: 'blip', note: 72 - 7, vel: 0.6, hold: 0.25, release: 0.15, lowpass: 9000 }, { mixDb: -9 }); }
