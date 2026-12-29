# Pad sampler

See [CLAUDE.md](CLAUDE.md) for what this is and the plan.

## Run

Web MIDI and the microphone need localhost or https:

```
python3 -m http.server 8000
```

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
| Character | top-right pictures | ← → | knob 7 |
