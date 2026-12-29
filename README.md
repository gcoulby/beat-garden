# Pad sampler

See [CLAUDE.md](CLAUDE.md) for what this is and the plan.

## Run

Web MIDI and the microphone need localhost or https:

```
python3 -m http.server 8000
```

Then open, in Chrome or Edge:

- MIDI monitor: <http://localhost:8000/tools/midi-monitor/>
- Sound browser: <http://localhost:8000/tools/sound-browser/>

## Layout

- `lib/`: shared modules: SK12 MIDI input with duplicate filtering, audio decode and WAV/AIFF, loudness, zip, IndexedDB.
- `tools/`: grown-up tools, not part of her app.
- `docs/sk12-hardware.md`: what our SK12 really sends.

## Sound browser notes

- Freesound: the API key and login tokens live only in this browser's localStorage. Nothing is committed.
- The licence is decided per file: Freesound's per-sound licence, or the nearest licence file in a GitHub repo or local folder. Export refuses anything that isn't CC0 or "our own" unless you tick the override.
- A kit zip holds `kit.json`, the audio, `sources.json` (source, licence, how it was checked, any processing) and `CREDITS.md`.
- With "normalise files" on (the default), each file is peak-normalised to −1 dBFS as 24-bit WAV: a plain level change, recorded in `sources.json`. `volume` in `kit.json` then balances the pads by loudness, with the loudest-needed pad at 1. `makeup_db` is the gain the app should add on top to reach the browser's loudness target.
