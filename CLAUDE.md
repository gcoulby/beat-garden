# Pad sampler for an 8-year-old

A browser sampler built around the M-VAVE SK12 SMC-PAD (16 RGB pads, 8 knobs). One user: my daughter, 8, on her laptop.

## The one rule: immediacy

She found Koala slow to get into. She didn't take to her FM-1 either, until it got the h1 firmware: animated animals, simple presets, good sounds one click away.

Test every decision against this:

- Open the app and make a good sound within 5 seconds.
- Every pad on every kit has a sound that's fun on its own. No empty pads in starter kits.
- Changing scene is one press, changing character one knob turn.
- Each knob always does the same thing.
- No menus, dialogs, file names or saving on the play screen.
- Pictures before words. She shouldn't need to read to use it.
- If a feature makes the first five seconds harder, leave it out.

## Playful is not cheap

h1 is whimsical and nobody should mistake that for toy sounds. Same bar here: every kit, novelty ones included, must sound good enough that an adult would use it in a beat. The frog pond should be a lovely instrument that happens to have a frog. No thin beeps or stock cartoon effects.

## What h1 users praise (aim for this)

- Sounds that are usable as they are, not just fun.
- Visuals with personality that move with the music. They are part of the instrument, not decoration.
- Intuitive, with few controls to remember, but with some depth once you explore.
- My daughter used it without docs. Keep it that way.
- Audio comes before animation. Test with a busy sequence and all animations running.

## Demo projects (the heart of it)

On the MPC Sample she went to the demo project every time. So the app opens on one: a finished, good-sounding beat, one press from playing.

- A project is a kit, a tempo and 4 sequences (A to D, variations of one tune).
- While it plays she can tap over it, mute parts, switch sequence (changes at the end of the bar) and swap sounds.
- She can always get the original back. Her changes save as her own copy.
- Ship at least 4: two lo-fi, one boom bap, one brighter.
- Original beats only. Don't recreate Akai's demo.

## Sounds: they have to be good

She wants to make proper hip hop and lo-fi, not only play with toys.

- Proper drum kits, electric piano, bass, chords, melody phrases, vinyl and tape texture.
- A typical music kit: pads 1 to 8 drums, 9 to 16 chords, bass and melody, all in one key and tempo so anything she presses fits.
- Electric piano and bass also get a keys mode: one sound across 16 pads, locked to a scale.
- Use recorded CC0 samples (several velocity layers where possible), not basic synthesis. Check each file's licence.
- Let me audition sounds before they go in. Poor sounds sink the whole thing.
- Novelty kits (cat drums, animals) are a bonus alongside these.

## Scene: Frog pond

- 16 lily pads in the 4x4 layout, each the colour of its pad.
- Hit a pad and the frog jumps to that lily pad: splash, ripple, the pad's sound.
- The sound fires on the hit, never after the jump. Keep the jump short, and a new hit redirects the frog mid-air.
- In a sequence the frog hops along the pattern. When several pads hit at once, extra frogs join.
- Leave it alone for a while and the frog blinks, croaks or catches a fly (quietly, and not while music plays).
- Characters: marimba and water percussion, mellow electric piano, lo-fi drums, and tuned croaks and plops as the extra.
- Original art.

## Sound browser (grown-up tool, separate page)

A fast way for me to find and judge sounds. Not part of her app.

- Sources: Freesound search filtered to CC0 (API key entered in the page, never committed), GitHub sample repos (sgossner/VCSL, smpldsnds), and a local folder dragged in.
- Click or arrow keys to hear a sound at once. Matched loudness.
- One key to shortlist, another to drop it on a pad. Play the pads from the SK12 to hear them together.
- Export the pads as a kit zip with a source and licence list.
- Check the licence per file or pack. Don't assume a whole site or account is CC0.

## Scenes and characters (the core model, as in h1)

- A **scene** is an animated world (cat's room, frog pond, space). On h1 this is the preset.
- Each scene has several **characters**: sound sets played inside that world. On h1 this is the algorithm.
- Changing character changes the sounds and subtly changes the animation. The world stays.
- Every scene has proper, lasting sounds (keys, drums, bass, lo-fi). A joke character such as meows is one extra in the cat scene, never the whole scene.
- Playful visuals aren't reserved for silly sounds. The best sounds get them too.
- A sequence keeps playing when she changes character, so she hears her beat in new sounds.
- A scene zip holds a list of characters, each with 16 pads in the `kit.json` format below. Demo projects live inside a scene.

## Play screen

- A 4x4 grid matching the hardware, pad 1 bottom left.
- Each pad has a colour and reacts when its sound plays, live or in a sequence.
- Every scene gets original, full-screen animation, with the pad grid part of the picture.
- Take the feel of h1 (playful, a picture you play). Don't copy its art, characters or code.
- Tapping a pad plays it and selects it. A small waveform shows the trim.

## Controls (defaults, confirm on the real unit)

Reported for the SMC-PAD by github.com/spectalive/smc-pad, not yet checked on our SK12:

- Pads bank 1: notes 36 to 51, MIDI channel 10, velocity sensitive
- Knobs 1 to 8: CC 30 to 37, absolute, channel 1
- `<` `>`: CC 25 and 26
- Other three transport buttons: CC 27, 28, 29
- Shift sends nothing. Don't design Shift combos.

Proposed mapping:

- Knobs: 1 start, 2 end, 3 pitch, 4 volume, 5 filter, 6 echo, 7 character (stepped), 8 tempo
- `<` `>`: previous and next scene
- Transport: play/stop, record into the sequence, hold to sample from mic then hit a pad

Knobs are absolute, so use soft takeover: after selecting a pad, a knob does nothing until it passes the stored value. Show this visually. If that confuses her, try another scheme.

Everything must also work with mouse and keyboard.

## Connection: USB and Bluetooth

She will mostly use Bluetooth. Support both.

- spectalive/smc-pad reports the same note and CC messages on both. Confirm on our unit.
- Her laptop is a Mac. Pair the pad in Audio MIDI Setup (Bluetooth), then use Web MIDI in Chrome. No Windows support needed.
- Reconnect automatically when the pad appears.
- If both are connected, don't play each hit twice.
- Compare latency over both on the real hardware.
- Pad lights differ by transport. Over Bluetooth the colour protocol uses a separate GATT service, not MIDI.

## Sampling

- Hold record, hit a pad, make a noise, release. Trim silence and normalise automatically.
- Drag an audio file onto a pad to replace it.
- Trim and pitch are stored as settings. Never alter the original audio.
- Undo and "put the original back" for any pad.

## Sequences

Record what she plays into the current sequence, overdub, clear. Light quantise with a touch of swing, on by default. An on-screen mode button turns pads into sequence select or mute. No step editor.

## Kits

- A kit is a zip of short audio files plus `kit.json`:

```json
{
  "name": "Animals",
  "pads": [
    {
      "pad": 1,
      "file": "meow.wav",
      "colour": "#ffcc00",
      "start": 0.02,
      "end": 0.61,
      "pitch": 3,
      "volume": 0.8
    }
  ]
}
```

- Times in seconds, pitch in semitones.
- Starter kits and demo projects ship with the app and work offline on first run. Sounds are CC0 or made by us, to the same quality bar. Record source and licence for each file.
- Grown-up settings (long press to open) read a remote `kits.json` (`id`, `name`, `version`, `url`), download zips and unpack into IndexedDB. Host on our own GitHub repo so CORS works.
- Her edits and recordings are stored separately from downloaded kits. Updates never overwrite them.
- Export and import all her stuff as one backup file. Ask the browser for persistent storage.

## Tech

- Static web app, no backend, works offline. Chrome on a Mac.
- Web Audio, Web MIDI, IndexedDB. Serve from localhost or https (needed for mic and MIDI).
- Keep dependencies few.
- Browsers need one click or key press before audio starts. Make that one big friendly button, once.
- Low latency matters more than effects. Preload and decode the whole kit.

## Pad lights: investigate before building

Do not assume either of these.

1. Try lighting pads with ordinary MIDI notes. Sources disagree on whether it works, and it may depend on the pad's mode.
2. If it doesn't, spectalive/smc-pad (Apache-2.0) documents a SysEx/Bluetooth colour protocol. It needs a session handshake, and the colour command appears to **write to flash memory**. Do not call it on every hit or loop step: that risks wearing out the pad. Setting colours once per kit change may be acceptable. Ask me first.

Never send firmware, bootloader or other config writes. If lights can't be done safely, the screen carries the colour and animation.

## Order of work

1. MIDI monitor page: show what every pad, knob and button sends, and test note-based lighting, over USB and Bluetooth. I'll run it on the hardware and report back.
2. Sound browser, so I can pick sounds for the first demo project.
3. One scene with two characters and a lo-fi demo project: instant play, tap along, mute, animation. Put it in front of her before going further.
4. Knobs, trim, pitch, mic sampling.
5. Recording and sequences A to D.
6. More scenes, characters and projects, keys mode, remote downloads, backup.
7. No chopping, mixer, effects,
8. song mode

Stop after each step so I can try it.

## Don'ts

- No accounts, analytics or uploading recordings anywhere.
