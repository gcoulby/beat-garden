# Pad sampler

See [CLAUDE.md](CLAUDE.md) for what this is and the plan.

## Run

Web MIDI and the microphone need localhost or https:

```
python3 tools/serve.py
```

(Same as `python3 -m http.server 8000`, but it tells the browser not to cache. A plain reload then always picks up changes. With the plain server, use Cmd+Shift+R after an update.)

Then open, in Chrome or Edge:

- Her app (frog pond): <http://localhost:8000/>
- MIDI monitor: <http://localhost:8000/tools/midi-monitor/>
- Sound browser: <http://localhost:8000/tools/sound-browser/>

## Layout

- `lib/`: shared modules: SK12 MIDI input with duplicate filtering, audio decode and WAV/AIFF, loudness, zip, IndexedDB.
- `index.html`, `app/`: her app. `engine.js` handles audio, `sequencer.js` runs the lookahead clock, `pond.js` draws the scene, and `main.js` wires them together.
- `scenes/frog-pond/`: `scene.json`, the characters (built kits), and projects (the demo beats).
- `tools/`: grown-up tools, not part of her app. `tools/kit-builder/` rebuilds a scene's kits from `recipe.mjs`:
  `FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/frog-pond/recipe.mjs` (downloads are cached in `scratch/`, which is ignored).
- `docs/sk12-hardware.md`: what our SK12 really sends.

## Sound browser notes

- Freesound: the API key and login tokens live only in this browser's localStorage. Nothing is committed.
- The licence is decided per file: Freesound's per-sound licence, or the nearest licence file in a GitHub repo or local folder. Export refuses anything that isn't CC0 or "our own" unless you tick the override.
- A kit zip holds `kit.json`, the audio, `sources.json` (source, licence, how it was checked, any processing) and `CREDITS.md`.
- With "normalise files" on (the default), each file is peak-normalised to −1 dBFS as 24-bit WAV: a plain level change, recorded in `sources.json`. `volume` in `kit.json` then balances the pads by loudness, with the loudest-needed pad at 1. `makeup_db` is the gain the app should add on top to reach the browser's loudness target.

## Her app: controls

| | Mouse | Keyboard | SK12 |
|---|---|---|---|
| Play a pad | tap a lily pad | `z x c v` / `a s d f` / `q w e r` / `1 2 3 4` (bottom row first) | pads |
| Play / stop | orange button | Space | transport CC 27 (a guess, to be checked) |
| Sequence A–D (changes at the end of the bar) | tadpoles | `5 6 7 8` | in seq mode, pads 1–4 |
| Mode: play → mute → seq | round button | `M`, Esc for play | – |
| Character | top-right pictures | ← → | `<` `>` |
| Sample: hold, hit a pad, make a noise, let go | mic button, then tap a pad, tap again to stop | hold Shift + pad key | hold transport CC 29 (a guess) + pad |
| Replace a pad's sound | drop an audio file on a lily pad | – | – |
| Record into the sequence (overdub) | red record button | Enter | transport CC 28 |
| Pad bank | dots on the right | `-` / `=` | Shift+15 / Shift+16, then hit a pad (the screen follows) |
| Demo project | top-left pictures | – | – |
| Keys mode: off → keys → bass → lead | piano button | `K` | – (home bank only) |

### Projects

Four demo beats ship in the frog pond. Each picks its character and tempo when chosen, keeps playing if the beat was playing, and keeps her own copy of any changes:

| Picture | Project | Character | BPM |
|---|---|---|---|
| moon | Pond at night | lo-fi | 80 |
| rain | Rainy day | lo-fi | 72 |
| record | Boom bap | boom bap | 90 |
| sun | Sunny pond | marimba | 100 |

### Keys mode

The piano button turns all 16 pads into one sound in F major pentatonic, with pad 1 lowest. It cycles keys, bass, lead and back to the kit. Each character has its own three sets, for example the boom bap character has upright piano, upright bass and tenor sax. Beats can use keys notes too: the new demos play their bass lines from the bass set. Pads 15 and 16 in each kit are live phrases: short melodies played from the lead set that follow the tempo. The panel shows them as note blocks instead of a waveform.

Each character kit is 12–15 MB. The boom bap drums are provisional Freesound CC0 picks; alternates are listed in a comment in `scenes/frog-pond/recipe.mjs`.

### Pad banks

The home bank (middle dot) holds the character's kit. The three banks above and three below start empty: ghost lily pads with a little mic. They're for her own sounds (sampled with the mic or dropped files) and are shared by all characters in the scene. Hits from any bank can be recorded into sequences and play back from there, whatever bank is on screen. A dot with a heart is a bank holding her sounds.

### Recording

- Record starts the beat if it isn't playing. What she plays is added to the sequence playing (A–D), on top of what's there. Each hit is pulled 75% of the way onto the swung 16th grid, so it stays tight but keeps some feel.
- Clear, undo and "original beat" (star) only appear while recording. Tap clear to empty the sequence. Hold clear and hit pads (on the SK12 or keyboard) to clear just those pads. Undo steps back one record pass or clear at a time.
- A sequence she has changed gets a pink dot and is saved as her copy (IndexedDB `pad-sampler-mine`, key `beat:<scene>/<project>`). The project file is never changed. The star puts the demo's version back, and that can be undone too.
- No step editor, by design.

### Knobs (they always do the same thing)

The panel on the left matches the SK12: two knobs across, four high, knob 1 bottom left. The numbers are shown, the printed words on the SK12 are not used.

| Knob | Does |
|---|---|
| 1 | tempo, 50–140 BPM, saved per project (the metronome swings in time) |
| 2 | swing, 50–75%, saved per project |
| 3 | pitch of the selected pad, ±12 semitones |
| 4 | echo of the selected pad, timed to the beat |
| 5 / 6 | start / end of the selected pad's sound (trim). The white lines on the waveform can be dragged too. |
| 7 | volume of the selected pad, −24 to +6 dB |
| 8 | filter of the selected pad: left darker (low-pass), right thinner (high-pass) |

Yellow dials (1, 2) affect the whole beat. Pad-coloured dials affect the selected pad, which is the last one played. Character is on `<` `>` and the top-right pictures.

- Mouse: drag a dial up or down (the cursor hides and keeps turning past the screen edge; Esc gets it back), or scroll. Double-click a dial to put that setting back.
- When the beat is stopped, turning a pad knob plays the pad so she hears the change.
- Undo (↶) steps back through that pad's changes. The star puts the original sound and settings back, and can itself be undone.
- Her changes and sounds are stored in this browser's IndexedDB (`pad-sampler-mine`), apart from the kits. Kit files are never changed. Recordings keep the raw take; the silence trim and level are only settings.
- Pads with her own sound show a heart.
