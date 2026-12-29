# Beat Garden

**Tap the pads, play a beat.** A free browser beat maker and pad sampler for kids (and anyone else), with twelve animated worlds of proper sounds.

**Play it: <https://gcoulby.github.io/beat-garden/>**

![Beat Garden: the frog pond scene, a 4x4 grid of lily pads with frogs](assets/og.png)

I made it for my 8-year-old, who wanted to make real hip hop and lo-fi beats but found grown-up apps slow to get into. It is designed around the M-Vave SK12 SMC sampler pad. It opens on a finished beat that plays with one press. Every pad makes a good sound by itself, and there are no menus or file names on the play screen.

- **12 scenes**, each an animated picture you play: frog pond, record shop, fox den, koi pond, dino valley, night garden, underwater band, space station, night bakery, rooftops, polar lights and snake jungle. The animals react to every hit, live or in a sequence.
- **Proper sounds**: recorded CC0 drum kits, electric piano, bass, chords and melody phrases, all in one key per sound so anything you press fits. Each scene has four sounds to switch between, plus a keys mode that plays one instrument across all 16 pads in a scale.
- **Demo beats**: every sound comes with a finished beat in four variations (A to D). Tap along, mute parts, switch sequence and swap sounds; the original is always one press away.
- **Record and sample**: record into the sequence with light quantise and swing, or sample from the mic onto a pad.
- **Three music games**: Mole band (whack the beat), Echo frogs (copy the tune) and Firefly catch (play the melody to build the song).
- **Works with what you have**: mouse, keyboard or a MIDI pad controller over USB or Bluetooth. Made for the M-VAVE SK12 / SMC-PAD (16 pads, 8 knobs); other pad controllers that send notes 36 to 51 also work.
- **Private**: no accounts, no analytics, nothing uploaded. Her beats and recordings stay in the browser, with a backup file to export.

Best in Chrome or Edge on a laptop. Web MIDI is needed for a pad controller.

Built with plain JavaScript, Web Audio, Web MIDI, IndexedDB and canvas. No framework, no build step. See [CLAUDE.md](CLAUDE.md) for the design rules and the plan.

## Credits

All sounds are CC0 (public domain) recordings or made by us. Each kit's `CREDITS.md` (in `scenes/<scene>/characters/<sound>/`) lists every source file and how its licence was checked. Main sources: [Freesound](https://freesound.org) (CC0 only), [VCSL](https://github.com/sgossner/VCSL) and smpldsnds. All art, animation and beats are original.

## Run

Web MIDI and the microphone need localhost or https:

```
python3 tools/serve.py
```

(Same as `python3 -m http.server 8000`, but it tells the browser not to cache. A plain reload then always picks up changes. With the plain server, use Cmd+Shift+R after an update.)

Then open, in Chrome or Edge:

- Her app (Beat Garden): <http://localhost:8000/>
- MIDI monitor: <http://localhost:8000/tools/midi-monitor/>
- Sound browser: <http://localhost:8000/tools/sound-browser/>

## Layout

- `lib/`: shared modules: SK12 MIDI input with duplicate filtering, audio decode and WAV/AIFF, loudness, zip, IndexedDB.
- `index.html`, `app/`: her app. `engine.js` handles audio, `sequencer.js` runs the lookahead clock, `pond.js` draws the scene, and `main.js` wires them together.
- `scenes/index.json`: the scenes, in order.
- `scenes/<scene>/`: `scene.json` (its sounds), `recipe.mjs` (how the kits are built), `characters/` (built kits with `CREDITS.md`), `projects/` (the demo beats) and `sfx/`.
- `app/scene-view.js`: what every scene picture shares (pad grid, marks on pads, one animal per pad). `app/pond.js`, `app/shop.js`, `app/den.js`, `app/koi.js`, `app/dino.js`, `app/garden.js`, `app/sea.js`, `app/space.js`, `app/bakery.js`, `app/roof.js`, `app/polar.js` and `app/snake.js` draw each scene. `app/moles.js`, `app/echo.js` and `app/fireflies.js` are the games.
- `tools/`: grown-up tools, not part of her app. `tools/kit-builder/` rebuilds a scene's kits from `recipe.mjs`:
  `FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/frog-pond/recipe.mjs` (downloads are cached in `scratch/`, which is ignored).
- `tools/beats/`: writes the demo beats. `beatlib.py` holds the grooves, chord, bass, keys and lead parts; `compose.py` holds each beat's settings. `python3 tools/beats/compose.py [scene]` rewrites the four `projects/*.json` of the recipe-kit scenes (dino to snake). Frog, shop, den and koi keep their own beats.
- `tools/pack/`: builds the hosted sound packs (see Loading below).
- `tools/og/`: the social card and icons. With the server running on 8765, `node tools/og/render.mjs` screenshots the app and writes `assets/og.png`, `favicon-32.png`, `icon-192.png`, `icon-512.png` and `apple-touch-icon.png` from `assets/favicon.svg`.
- `docs/sk12-hardware.md`: what our SK12 really sends.

## Sound browser notes

- Freesound: the API key and login tokens live only in this browser's localStorage. Nothing is committed.
- The licence is decided per file: Freesound's per-sound licence, or the nearest licence file in a GitHub repo or local folder. Export refuses anything that isn't CC0 or "our own" unless you tick the override.
- A kit zip holds `kit.json`, the audio, `sources.json` (source, licence, how it was checked, any processing) and `CREDITS.md`.
- With "normalise files" on (the default), each file is peak-normalised to −1 dBFS as 24-bit WAV: a plain level change, recorded in `sources.json`. `volume` in `kit.json` then balances the pads by loudness, with the loudest-needed pad at 1. `makeup_db` is the gain the app should add on top to reach the browser's loudness target.

## Her app: controls

The app opens on the last scene and sound with the beat stopped; press play to hear it. Browsers keep sound off until the first click or key press on the page (a hit on the SK12 doesn't count), and any one turns it on.

|                                                        | Mouse                                         | Keyboard                                                         | SK12                                                     |
| ------------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------- |
| Play a pad                                             | tap a lily pad                                | `z x c v` / `a s d f` / `q w e r` / `1 2 3 4` (bottom row first) | pads                                                     |
| Play / stop                                            | orange button                                 | Space                                                            | transport CC 27 (a guess, to be checked)                 |
| Sequence A–D (changes at the end of the bar)           | tadpoles, or knob 2                           | `5 6 7 8`                                                        | knob 2, or in seq mode pads 1–4                          |
| Mode: play → mute → seq                                | round button                                  | `M`, Esc for play                                                | –                                                        |
| Sound (kit + its beat, changes at the end of the bar)  | numbers top right, or knob 1                  | –                                                                | knob 1                                                   |
| Scene (the pictures top left, then the Mole band game) | tap a picture                                 | ← →                                                              | `<` `>`                                                  |
| Sample: hold, hit a pad, make a noise, let go          | mic button, then tap a pad, tap again to stop | hold Shift + pad key                                             | hold transport CC 29 (a guess) + pad                     |
| Replace a pad's sound                                  | drop an audio file on a lily pad              | –                                                                | –                                                        |
| Record into the sequence (overdub)                     | red record button                             | Enter                                                            | transport CC 28                                          |
| Pad bank                                               | dots on the right                             | `-` / `=`                                                        | Shift+15 / Shift+16, then hit a pad (the screen follows) |
| Grown-up settings                                      | hold the scene picture (top left) 1.5 s       | –                                                                | –                                                        |
| Keys mode: off → keys → bass → lead                    | piano button                                  | `K`                                                              | – (home bank only)                                       |

### Scenes and sounds (as on h1: presets and algorithms)

A **scene** is the world and its look (the frog pond, top left). A **sound** is a kit plus its own beat, A to D (the numbers, top right). Picking a sound while the beat plays waits for the end of the bar (the number pulses), then the new kit and beat start together. Each sound keeps her own copy of its beat, edits, tempo and swing.

| Sound | Kit                                          | Beat          | BPM |
| ----- | -------------------------------------------- | ------------- | --- |
| 1     | lo-fi                                        | Pond at night | 80  |
| 2     | lo-fi (same samples, its own pads and edits) | Rainy day     | 72  |
| 3     | boom bap                                     | Boom bap      | 90  |
| 4     | marimba                                      | Sunny pond    | 100 |

**Cat's record shop** (key A minor / C major pentatonic). Sixteen record sleeves stand in four crates. A hit pops the sleeve and slides its record out. The shop cat hops over and paws it, and kittens join when several pads play at once. Rain runs down the window, the turntable spins while the beat plays, and the string lights pulse on the beat. Left alone, the cat blinks, yawns, washes or meows quietly, never while music plays.

| Sound                  | Drums                             | Chords               | Bass                | Lead (keys mode)   | BPM |
| ---------------------- | --------------------------------- | -------------------- | ------------------- | ------------------ | --- |
| 1 Crate digger         | Virtuosity Drums, lo-fi mic       | Osiris piano         | Sneakybass          | alto sax (Weresax) | 90  |
| 2 Soul shop            | Big Rusty Drums                   | guitar (Emilyguitar) | Sneakybass, plucked | guitar             | 96  |
| 3 Rainy window         | Big Rusty brushes, rain           | Osiris piano, soft   | Sneakybass          | vibes              | 74  |
| 4 Meow mix (the extra) | Virtuosity lo-fi, mews and a purr | guitar               | Sneakybass          | five tuned meows   | 88  |

All sounds are CC0. Each kit's `CREDITS.md` lists every source file and how its licence was checked. Build them with `node tools/kit-builder/build.mjs scenes/record-shop/recipe.mjs`. The beats come from a small composing script; their notes are all in the scale.

**Fox den** (key E minor / G major pentatonic). A moonlit clearing with 16 woodland spots: stumps, stones, a log and leaf piles for the drums, mushrooms for the chords, two burrows for the bass and two low branches for the melody. A hit makes its spot jump and puff (spores from mushrooms, leaves from leaves and branches), and the fox trots to near spots and pounces on far ones. When several pads play at once, cubs tumble out of the burrows, and they go back in after a few seconds. Fireflies gather as the beat gets busier, and the moon glows on the beat. Left alone, the owl in the big tree hoots quietly and the fox's ears prick up. After a while the fox curls up asleep, and the next hit or play wakes it.

| Sound                     | Drums                                                     | Chords                   | Bass                | Lead (keys mode)    | BPM |
| ------------------------- | --------------------------------------------------------- | ------------------------ | ------------------- | ------------------- | --- |
| 1 Moonlit wood            | Virtuosity lo-fi; log knock, twig snap, leaves, crickets  | Pianet electric piano    | double bass, pizz   | ocarina (VCSL)      | 82  |
| 2 Campfire                | Big Rusty Drums; log drum, twig, shaker, fire crackle     | guitar (Emilyguitar)     | Sneakybass, plucked | guitar              | 92  |
| 3 Sleepy burrow           | Big Rusty brushes; woodblock, snap, bush rustle, crickets | FM electric piano (VCSL) | Sneakybass          | folk harp (VCSL)    | 70  |
| 4 Night calls (the extra) | Virtuosity lo-fi; an owl hoot, twig, leaves, night wood   | folk harp                | double bass, pizz   | two tuned owl hoots | 86  |

CC0 fox calls on Freesound were too poor to use (one noisy bark), so the extra is owls. She can record her own fox yip onto a pad with the mic. Build the kits with `node tools/kit-builder/build.mjs scenes/fox-den/recipe.mjs`.

**Koi pond** (key G# minor / B major pentatonic, the tuning the zither was sampled in). Seen from above at dusk: 16 smooth stones glow under the water in their pads' colours. A hit sends ripples out at once, and the nearest koi glides over and circles that stone (never two on one stone), so over a beat the five koi swim the pattern. Paper lanterns float round the edge and glow on the beat, and blossom petals fall and float. Left alone, the koi slow down and one now and then flicks its tail with a quiet splash.

| Sound                   | Drums and pads 5–8                                     | Chords                        | Bass                | Lead (keys mode)  | BPM |
| ----------------------- | ------------------------------------------------------ | ----------------------------- | ------------------- | ----------------- | --- |
| 1 Lantern light         | Virtuosity lo-fi; plink, drop, shaker, stream          | Dan Tranh zither (koto-style) | Sneakybass          | zither            | 78  |
| 2 Blossom               | Big Rusty Drums; claves, drop, tambourine, wind chimes | marimba                       | double bass, pizz   | hand chimes       | 96  |
| 3 Still water           | Big Rusty brushes; side stick, snap, shaker, creek     | Pianet electric piano         | Sneakybass          | vibes             | 70  |
| 4 Drip drop (the extra) | Virtuosity lo-fi; bubbles, splash, shaker, stream      | zither                        | Sneakybass, plucked | tuned water drops | 88  |

Build the kits with `node tools/kit-builder/build.mjs scenes/koi-pond/recipe.mjs`. A recipe can set the measured pitch of one note that sits off its name (`tunes: { 'C#3': 61.7 }`); the zither needs it for one string.

Tap a scene picture (top left) to change scene. The beat keeps playing in the new scene, with that scene's last sound and its own beat. Each scene remembers its sound and her edits, and her pad banks belong to the scene. The other scenes load in the background after start, so changing is quick. `<` `>` (and the arrow keys) step along the scene pictures, with the Mole band game last; knob 1 changes the sound.

Downloaded kits are added after a scene's own sounds (5, 6, …). A kit with no `scene` in `kits.json` appears in every scene.

### Dinosaur valley

Its spots are eggs, ferns, rocks and puddles, each with a little dinosaur in its pad's colour. On a hit:

- an egg hatches;
- a fern dino pops up;
- a rock dino hops and stomps;
- a puddle dino surfaces with a splash.

A long-necked dinosaur sways to the beat, and the volcano puffs on the first beat of each bar. Left alone, they doze, and now and then one peeks out with a small chirp. The key is C minor (Eb major pentatonic). The four beats are the koi pond's, moved up to C minor.

| Sound                   | Drums and pads 5–8                                     | Chords                | Bass        | Lead (keys mode) | Tempo |
| ----------------------- | ------------------------------------------------------ | --------------------- | ----------- | ---------------- | ----- |
| 1 Stomp valley          | boom bap; log drum, stomp, shaker, jungle              | Pianet electric piano | Sneakybass  | vibes            | 90    |
| 2 Fern hop              | Big Rusty; high log, woodblock, tambourine, jungle     | marimba               | double bass | hand chimes      | 98    |
| 3 Misty morning         | Virtuosity lo-fi; side stick, log drum, shaker, jungle | FM piano              | Sneakybass  | vibes            | 74    |
| 4 Roar band (the extra) | boom bap; three friendly roars (pitched up), egg crack | marimba               | double bass | marimba          | 92    |

Build the kits with `node tools/kit-builder/build.mjs scenes/dino-valley/recipe.mjs`.

### Night garden

There are 16 flower buds on stems under the moon, one in each pad's colour. A hit opens that bud into a flower at once and lets a firefly go. The more she plays, the fuller the garden gets: flowers stay open longer, and the fireflies gather and glow on the beat. Left alone, it dozes. The flowers fold up, the fireflies drift off, and now and then the owl in the tree hoots softly. The key is B minor (D major pentatonic). The four beats are the koi pond's, moved up to B minor.

| Sound                     | Drums and pads 5–8                                                   | Chords                | Bass        | Lead (keys mode) | Tempo |
| ------------------------- | -------------------------------------------------------------------- | --------------------- | ----------- | ---------------- | ----- |
| 1 Moon harp               | Virtuosity lo-fi; side stick, snap, shaker, crickets                 | folk harp             | Sneakybass  | harp             | 82    |
| 2 Firefly kalimba         | Big Rusty brushes; woodblock, twig, shaker, crickets                 | kalimba               | double bass | kalimba          | 92    |
| 3 Music box               | lo-fi kick, brushes, ride; side stick, wind chimes, shaker, crickets | FM piano              | Sneakybass  | music box        | 70    |
| 4 Owl brushes (the extra) | Big Rusty brushes; owl hoot, twig, shaker, night wood                | Pianet electric piano | double bass | vibes            | 86    |

The kalimba comes from ttptp (Freesound pack 5736) plus dvdfu's C6. The music box is folkman's 16 chromatic notes (pack 4540). All are CC0, and every note was measured within 0.15 semitone of its name. This kalimba is in tune, unlike the VCSL one. Build the kits with `node tools/kit-builder/build.mjs scenes/night-garden/recipe.mjs`.

### Underwater band

A band of sea creatures sits on the seabed, one player per pad, each in its pad's colour:

- bottom row: octopus drummers;
- second row: clams and crabs on percussion;
- third row: the fish choir;
- top row: two baby whales on bass and two jellyfish on melody.

A hit wakes that player at once. Kelp sways to the beat, light ripples down from the surface, and a big whale glides past at the back, singing whenever the bass plays. Left alone, the band dozes and the whale sings softly now and then. The key is G minor (Bb major pentatonic). The four beats are the koi pond's, moved down to G minor.

| Sound                     | Drums and pads 5–8                                          | Chords                | Bass                     | Lead (keys mode)  | Tempo |
| ------------------------- | ----------------------------------------------------------- | --------------------- | ------------------------ | ----------------- | ----- |
| 1 Deep blue               | Virtuosity lo-fi; side stick, drop, shaker, deep sea        | Pianet electric piano | Sneakybass               | vibes             | 86    |
| 2 Coral mallets           | Big Rusty; claves, plink, shaker, deep sea                  | marimba               | double bass              | vibes             | 96    |
| 3 Whale bass              | Big Rusty brushes; side stick, whale song, shaker, deep sea | FM piano              | Sneakybass (round, dark) | hand chimes       | 74    |
| 4 Bubble band (the extra) | boom bap; bubbles, drop, plink, splash                      | marimba               | double bass              | tuned water drops | 94    |

The whale is taure's "Whalesong" (Freesound 361423, CC0). The part used sings on Bb, so it sits in key without pitching. Build the kits with `node tools/kit-builder/build.mjs scenes/underwater-band/recipe.mjs`.

### Space station

A station floats over a ringed planet with 16 portholes. Each porthole has a small alien in its pad's colour, with one, two or three eyes. A hit lights that porthole and wakes the alien at once, and it does its own move: a wave, a bounce, a spin or a gum bubble. Little ships drift past on the first beat of each bar, and the busier the beat, the more ships come. The beacon on the antenna blinks in time. Left alone, the aliens doze and now and then one peeks up with a soft blip. The key is F minor (Ab major pentatonic).

| Sound                | Drums and pads 5–8                                | Chords                | Bass                                 | Lead (keys mode)            | Tempo |
| -------------------- | ------------------------------------------------- | --------------------- | ------------------------------------ | --------------------------- | ----- |
| 1 Soft pads          | Virtuosity lo-fi; side stick, blip, shaker, space | Roland Juno 6 pad     | CS-30L Space Bass, filtered to a sub | Chroma Polaris "Gentlekeys" | 84    |
| 2 Deep bass          | boom bap; bleep, blip, shaker, engine hum         | Roland JX-8P dark pad | CS-30L Space Bass                    | Korg Z1 bell pad            | 94    |
| 3 Glassy keys        | Big Rusty; woodblock, blip, tambourine, space     | Gentlekeys            | Juno 6 saw bass                      | Korg Z1 bell pad            | 72    |
| 4 Bleeps (the extra) | boom bap; bleep, blip, digital, rocket            | Korg Z1 bell pad      | CS-30L Space Bass, filtered          | Jupiter 4 blips             | 90    |

The synths are recorded multisamples of real hardware, from modularsamples' CC0 packs on Freesound. The packs' note labels slip a semitone from E# upwards, so the recipe uses the MIDI number in each file name. The kit builder now warns when a note measures away from its name.

### Night bakery

Shelves at night hold 16 things: loaves, buns, cakes, jars, bells and whisks, each touched with its pad's colour. A hit makes that thing do its job at once:

- a loaf or bun puffs flour;
- a jar's lid pops off;
- a bell swings and rings a note;
- a whisk spins;
- a cake's candle lights.

The sleepy baker hops over to it, and a new hit sends the baker straight to the next. Loaves and buns rise a little with every beat. Left alone, the baker goes back to the oven and nods off, and the oven dings now and then. The key is D minor (F major pentatonic).

| Sound                      | Drums and pads 5–8                                                  | Chords                | Bass        | Lead (keys mode) | Tempo |
| -------------------------- | ------------------------------------------------------------------- | --------------------- | ----------- | ---------------- | ----- |
| 1 Dusty dough              | Virtuosity lo-fi; side stick, pot, whisk, kitchen at night          | Pianet electric piano | Sneakybass  | vibes            | 84    |
| 2 Warm oven                | Big Rusty brushes; wooden spoon, flour thump, shaker, ticking clock | FM piano              | double bass | hand chimes      | 92    |
| 3 Kitchen band (the extra) | boom bap; pan, jar pop, whisk, oven ding                            | marimba               | double bass | marimba          | 72    |
| 4 Bell bakery              | Big Rusty; triangle, glass ding, sleigh bells, hand bell            | hand chimes           | Sneakybass  | vibes            | 90    |

### City rooftops

A block of four buildings has 16 lit windows, each in its pad's colour, with a cat, a kid, a plant or a DJ inside. A hit lights a window up at once, and whoever is inside dances. A train crosses the bridge at the back on the first beat of each bar, and pigeons on the window sills bob to the beat. Left alone, the windows dim one by one and a pigeon coos. The key is Bb minor (Db major pentatonic).

| Sound                      | Drums and pads 5–8                                       | Chords                        | Bass                | Lead (keys mode)     | Tempo |
| -------------------------- | -------------------------------------------------------- | ----------------------------- | ------------------- | -------------------- | ----- |
| 1 Rooftop hip hop          | boom bap; snap, scratch, tambourine, city                | Pianet electric piano         | Sneakybass as a sub | harmon-muted trumpet | 90    |
| 2 Vinyl chops              | Virtuosity lo-fi; side stick, vinyl pop, shaker, crackle | FM piano, short chopped stabs | Sneakybass          | vibes                | 96    |
| 3 Muted horn               | Big Rusty; side stick, snap, shaker, city                | Pianet                        | double bass         | harmon-muted trumpet | 76    |
| 4 Pigeon party (the extra) | boom bap; pigeon coo, scratch, tambourine, train         | marimba                       | Sneakybass as a sub | harmon-muted trumpet | 92    |

The muted trumpet is from sgossner's (the VCSL author's) CC0 pack on Freesound.

The recipes for these scenes (and the two below) share `tools/kit-builder/recipe-kit.mjs`, which holds the common sources, pad layout and chords, moved to each scene's key. Each scene has its own four beats, written by `tools/beats/compose.py`.

### Polar lights

Sixteen spots on the ice under the northern lights: eight ice holes and eight snow mounds, each glowing in its pad's colour. A polar bear and her cub belly-slide to whichever spot is hit (never both on one spot). A hit on a hole splashes, a fish leaps out and the bear catches it. The aurora curtains ripple and brighten with the beat. Left alone, the bears curl up asleep and now and then a fish splashes in a hole. The key is F# minor (A major pentatonic).

| Sound                  | Drums and pads 5–8                                      | Chords              | Bass                | Lead (keys mode) | Tempo |
| ---------------------- | ------------------------------------------------------- | ------------------- | ------------------- | ---------------- | ----- |
| 1 Aurora bells         | brushes; ice tap, snow crunch, shaker, wind             | Gentlekeys (glassy) | space bass as a sub | hand chimes      | 80    |
| 2 Warm igloo           | Virtuosity lo-fi; side stick, snow crunch, shaker, wind | FM piano            | Sneakybass          | vibes            | 88    |
| 3 Deep snow            | boom bap; ice tap, snow crunch, tambourine, wind        | Juno pad            | space bass          | bell pad         | 72    |
| 4 Ice band (the extra) | boom bap; ice tap, ice crack, snow crunch, splash       | hand chimes         | double bass         | hand chimes      | 86    |

I tried the VCSL glockenspiel for the bells, but its pitch couldn't be measured reliably, so hand chimes play the lead instead.

### Snake jungle

A bright jungle with 16 homes: baskets, branches and rocks, each with a little snake in its pad's colour. A hit makes that snake pop up out of its basket, drop and uncoil from its branch, or peek over its rock. One long stripy snake winds across the jungle, its head gliding to the gaps beside each spot that plays, so it never sits on a home. Round heads, big eyes, a flicking tongue, no fangs. Left alone, the snakes doze, and now and then one peeks out with a soft hiss. The key is C# minor (E major pentatonic).

| Sound                   | Drums and pads 5–8                                  | Chords   | Bass                       | Lead (keys mode)          | Tempo |
| ----------------------- | --------------------------------------------------- | -------- | -------------------------- | ------------------------- | ----- |
| 1 Jungle groove         | cajon and shakers; bongo, conga, low bongo, jungle  | marimba  | Sneakybass plucked, bouncy | alto recorder (the flute) | 92    |
| 2 Kalimba river         | Virtuosity lo-fi; bongo, conga slap, shaker, jungle | kalimba  | double bass                | kalimba                   | 98    |
| 3 Flute trail           | brushes; frame drum, tumba, shaker, jungle          | FM piano | Sneakybass                 | alto recorder             | 76    |
| 4 Hiss band (the extra) | boom bap; soft hiss, conga, shaker, jungle          | marimba  | Sneakybass plucked         | alto recorder             | 94    |

### Mole band (a grid game)

The mole picture sits after the scene pictures. Tap it for 16 molehills in the grid, each in its pad's colour, then press play to start a round. Moles pop up in time with the beat, and a ring closes in on each hill and lands on the beat. Bop a mole while it's up and it sings its note, so bopping them well plays the tune. Missed moles giggle and duck. There is no fail sound and there are no lives.

- **The music** is the current sound's. Its beat A (drums, chords, bass) plays underneath, after a count-in bar of drums. Each hill is a note of its keys set, low notes bottom left as in keys mode, so the tune goes up the grid as it goes up in pitch. In a minor key the tunes move down one step of the scale, which makes them minor.
- **A round** is a count-in bar, the tune twice (the second time with a few more moles), then the band plays the ending in sunglasses. That's about 35 seconds. It ends with one to three stars, each ringing on a note. The dots along the top show the tune, gold for each mole bopped and a star for one spot on the beat.
- **It adapts:** three stars add moles next round (off-beats at the top level), and one star takes some away. Four tunes take turns.
- **Speed:** knob 3 (printed "tempo" on the SK12, a step every 3 clicks) or the buttons beside the gauge step the speed from 0.7× to 1.3× the sound's tempo. The gauge runs from a snail to a hare. A change applies straight away, even mid-round.
- **Timing window:** a mole can be bopped from half a beat early to most of a beat late, which allows for Bluetooth latency.
- **Other controls:** between rounds every hill plays its note. Play (or Space) starts a round or stops one. Tapping any scene picture, `<` `>` or the arrow keys (or Escape) go back to the music.

### Echo frogs (a copy-me game)

The frog picture after the mole one. Press play and the frogs sing a short phrase, each one jumping up and puffing its throat as it sings. An ear shows at the top while they sing, then a pointing hand for her turn, with a dot for each note. She plays it back on the pads. Get it right and the frogs cheer and the phrase grows by one note. Play a wrong pad and they just sing it again. After two goes at the same phrase, the next frog glows as a hint. Nine seconds of nothing and they sing it again. No fail sound, no lives, no end: play stops it.

- **Starts small:** 4 frogs are awake in the middle of the pond. At five notes 8 are awake, and at eight notes all 16 (sleeping frogs snore little z's). This follows EXTENSIONS.md's open question: try 4 pads before all 16.
- **The notes** are the current sound's keys set, like Mole band. The speed gauge (knob 3) sets how fast they sing.
- **Her best phrase** is kept. When she beats it, a frog-to-D button appears beside play with the number of notes. Pressing it puts the phrase into sequence D of the sound she came from, as the tune on eighth notes (the old tune parts in D come out). Undo or the star on the music screen brings the old D back.

### Firefly catch (a timing game)

The jar picture. A summer night with 16 flowers, one per pad. Press play: a bar of drums counts in, then fireflies drift in and hover over flowers, glowing brighter until a ring lands on the beat. Catch one (hit its pad) and it sings its note and zips into a jar. Six fill a jar, and each full jar brings in another part of the song: drums only at first, then the bass, then the chords, then everything. The pictures beside the jars show what each one brings. Four full jars and the band plays two more bars, then one to three stars. Missed fireflies float away; nothing is ever lost.

- **The song** is the current sound's fullest beat (D). The fireflies' tune is made fresh each round, a two-bar idea moved up and down, in the keys set.
- **It adapts** like Mole band (more fireflies after three stars, fewer after one). Same timing window and speed gauge, and a speed change applies mid-round.

Top left shows one picture at a time, between `<` and `>` buttons drawn like the SK12's, with its name and a Scene or Game tag underneath. `<` `>` (on screen, on the SK12 or the arrow keys) go through the 12 scenes, then the 3 games, then round again. A long press on the picture opens grown-up settings.

Loading: the first visit shows a 4x4 pad grid that lights up, pad 1 first, as the first scene's sounds arrive, with a bar underneath. After that the other scenes load in the background, one at a time. Picking a scene that is not ready yet goes to its picture at once, with the same loading screen over it (see-through, with the scene's icon); the scene card stays usable on top, and going back cancels it.

Sound packs: on the hosted site each scene's sounds come as one zip of FLAC files (`scenes/<id>/pack-<hash>.zip`, listed in `scenes/packs.json`), fetched once with a byte-accurate bar and kept in IndexedDB (`beat-garden-packs`), so later visits load the sounds without the network. A new hash fetches the pack again. FLAC is lossless: `tools/pack/build.py` decodes every file back and checks it matches the WAV sample for sample, and packs the WAV itself when it does not (macOS afconvert fails on a few very short files). 634 MB of WAV becomes 188 MB. The deploy workflow builds the packs and leaves the packed WAVs out of the site; they stay in the repo as the masters. Packs are not committed (`.gitignore`). Locally, without `scenes/packs.json`, the app fetches the WAVs one by one through a queue (8 at a time, the scene she is waiting for first); run `python3 tools/pack/build.py` to try the packs locally, and delete `scenes/packs.json` and `scenes/*/pack-*.zip` afterwards, or the app keeps using packs that go stale when kits change.

### Grown-up settings

Hold a scene picture for 1.5 s (a ring fills). It has three parts:

- **Backup**: saves everything she has made (own sounds, trims, beats, tempos, chosen sound) as one zip. **Restore** replaces it all from such a file, after asking first. Downloaded kits are not in the backup; download them again.
- **Storage**: asks the browser to keep her stuff (persistent storage) and shows how much space it uses.
- **Download kits**: enter the address of a `kits.json` and press Check. Then download, update (when `version` goes up) or remove each kit. Kits are kept in IndexedDB `pad-sampler-kits`, and her edits stay apart in `pad-sampler-mine`. Updating or removing a kit never touches them, and they come back if a removed kit is downloaded again.

The `kits.json` format (each `url` is relative to the list; `scene` and `colour` are optional):

```json
{
  "kits": [
    {
      "id": "night-keys",
      "name": "Night keys",
      "version": 1,
      "url": "night-keys.zip",
      "scene": "frog-pond",
      "colour": "#b48cff"
    }
  ]
}
```

Make a kit zip from a built kit folder, optionally with its beat:

    node tools/kit-builder/pack.mjs scenes/frog-pond/characters/boombap out/boombap.zip scenes/frog-pond/projects/boom-bap.json

Host the zips and `kits.json` in our GitHub repo (GitHub Pages or raw.githubusercontent.com both send CORS headers). `tools/serve.py` also sends CORS headers, for trying a list locally.

### Keys mode

The piano button turns all 16 pads into one sound in F major pentatonic, with pad 1 lowest. It cycles keys, bass, lead and back to the kit. Each kit has its own three sets, for example the boom bap kit has upright piano, upright bass and tenor sax. Beats can use keys notes too: the new demos play their bass lines from the bass set. Pads 15 and 16 in each kit are live phrases: short melodies played from the lead set that follow the tempo. The panel shows them as note blocks instead of a waveform.

Each kit is 12–15 MB. The boom bap drums are provisional Freesound CC0 picks; alternates are listed in a comment in `scenes/frog-pond/recipe.mjs`.

### Pad banks

The home bank (middle dot) holds the character's kit. The three banks above and three below start empty: ghost lily pads with a little mic. They're for her own sounds (sampled with the mic or dropped files) and are shared by all sounds in the scene. Hits from any bank can be recorded into sequences and play back from there, whatever bank is on screen. A dot with a heart is a bank holding her sounds.

### Recording

- Record starts the beat if it isn't playing. What she plays is added to the sequence playing (A–D), on top of what's there. Each hit is pulled 75% of the way onto the swung 16th grid, so it stays tight but keeps some feel.
- Clear, undo and "original beat" (star) only appear while recording. Tap clear to empty the sequence. Hold clear and hit pads (on the SK12 or keyboard) to clear just those pads. Undo steps back one record pass or clear at a time.
- A sequence she has changed gets a pink dot and is saved as her copy (IndexedDB `pad-sampler-mine`, key `beat:<scene>/<project>`). The project file is never changed. The star puts the demo's version back, and that can be undone too.
- No step editor, by design.

### Knobs (they always do the same thing)

The panel on the left matches the SK12: two knobs across, four high, knob 1 bottom left. The numbers are shown, the printed words on the SK12 are not used.

| Knob  | Does                                                                                                                                                                                     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | the sound: a step every 3 clicks (clockwise up, anticlockwise down, stopping at the first and last), showing its number in its colour (changes at the end of the bar, as the buttons do) |
| 2     | the sequence A–D: a step every 3 clicks, stopping at A and D, showing its letter (changes at the end of the bar)                                                                         |
| 3     | pitch of the selected pad, ±12 semitones                                                                                                                                                 |
| 4     | echo of the selected pad, timed to the beat                                                                                                                                              |
| 5 / 6 | start / end of the selected pad's sound (trim). The white lines on the waveform can be dragged too.                                                                                      |
| 7     | volume of the selected pad, −24 to +6 dB                                                                                                                                                 |
| 8     | filter of the selected pad: left darker (low-pass), right thinner (high-pass)                                                                                                            |

Dials 1 and 2 choose what plays. The pad-coloured dials affect the selected pad, which is the last one played. Each beat plays at its own tempo and swing; there are no knobs for them. `<` `>` change the scene.

- Mouse: drag a dial up or down (the cursor hides and keeps turning past the screen edge; Esc gets it back), or scroll. Double-click a dial to put that setting back.
- When the beat is stopped, turning a pad knob plays the pad so she hears the change.
- Undo (↶) steps back through that pad's changes. The star puts the original sound and settings back, and can itself be undone.
- Her changes and sounds are stored in this browser's IndexedDB (`pad-sampler-mine`), apart from the kits. Kit files are never changed. Recordings keep the raw take; the silence trim and level are only settings.
- Pads with her own sound show a heart.

## Hosting (GitHub Pages)

No build step. Pages is set to "GitHub Actions", and `.github/workflows/pages.yml` publishes the repo root on every push to `main` (or run it by hand from the Actions tab). The app is at <https://gcoulby.github.io/beat-garden/>. Pages serves https, so MIDI and the microphone work. The social card, icons, search metadata (description, keywords, canonical link, schema.org `WebApplication`) are set in `index.html`, with `manifest.webmanifest`, `robots.txt` and `sitemap.xml` alongside. After the first deploy, you can add the site to Google Search Console and submit the sitemap. Suggested repo topics: `beat-maker`, `sampler`, `web-audio`, `web-midi`, `music-education`, `kids`, `lo-fi`, `hip-hop`, `midi-controller`. Free Pages needs a public repo. The app loads each scene from the site, so for now it needs a connection on first visit (there is no service worker yet).
