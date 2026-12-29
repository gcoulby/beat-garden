// Her app. Opens on the demo project; one press to play.
import { Engine } from './engine.js';
import { Sequencer, muteKey } from './sequencer.js';
import { Pond } from './pond.js';
import { SceneView } from './scene-view.js';
import { Shop } from './shop.js';
import { Den } from './den.js';
import { Koi } from './koi.js';
import { Dino } from './dino.js';
import { Garden } from './garden.js';
import { Sea } from './sea.js';
import { Space } from './space.js';
import { Bakery } from './bakery.js';
import { Roof } from './roof.js';
import { Polar } from './polar.js';
import { Snake } from './snake.js';
import { MoleBand, SPEEDS } from './moles.js';
import { EchoFrogs } from './echo.js';
import { FireflyCatch } from './fireflies.js';
import { Panel } from './panel.js';
import { Edits } from './edits.js';
import { Beat } from './beat.js';
import { Mic, autoSettings } from './mic.js';
import { ICONS } from './icons.js';
import { longPress, openSettings, addDownloadedSounds } from './settings.js';
import { connectSK12, Encoders, BANK_MIN, BANK_MAX } from '../lib/sk12-midi.js';
import { decodeAudio, encodeWav, AUDIO_EXT } from '../lib/audio-file.js';
import { readZip } from '../lib/zip.js';
import { kvStore } from '../lib/kv-store.js';

const $ = s => document.querySelector(s);

// The SK12's 8 knobs, two across and four high, knob 1 bottom left. Each always does the same thing.
// Bottom row picks what plays: knob 1 the sound, knob 2 the sequence (A-D), a step every few clicks.
// The rest change the selected pad (the last one played). Each beat plays at its own tempo and swing.
// < > step through the scene pictures. In the Mole band game, knob 3 (printed "tempo") sets the speed.
const KNOBS = [
  { id: 'sound' }, { id: 'sequence' },
  { id: 'pitch' }, { id: 'echo' },
  { id: 'start' }, { id: 'end' },
  { id: 'level' }, { id: 'filter' },
];
const KNOB_ROWS = [[6, 7], [4, 5], [2, 3], [0, 1]];   // as on the hardware: knob 1 bottom left
const PAD_KNOBS = new Set(['pitch', 'echo', 'start', 'end', 'level', 'filter']);
const K = Object.fromEntries(KNOBS.map((k, i) => [k.id, i]));

const engine = new Engine();
const mic = new Mic(engine.ctx);
let scene, project, projects = [], edits, beat, pendingChar = null, kits = [], charIndex = 0, idleSfx = null, ready = false;
// Scenes (h1's presets): each has its own picture. The view is swapped when the scene changes.
const VIEWS = { 'frog-pond': Pond, 'record-shop': Shop, 'fox-den': Den, 'koi-pond': Koi, 'dino-valley': Dino, 'night-garden': Garden, 'underwater-band': Sea, 'space-station': Space, 'night-bakery': Bakery, 'rooftops': Roof, 'polar-lights': Polar, 'snake-jungle': Snake };
let view = new SceneView($('#pond')), sceneInfo = [], switching = null;   // an empty view until the first scene loads
const sceneCache = new Map();
let mode = 'play', sel = 0, bpm = 80, swing = 0.5;
const visualQueue = [];
const liveQueue = [];
// Mole band, the grid game: while it is open it has the screen, the pads and the play button.
// The grid games sit after the scene pictures. One is open at a time (gaming); game is that one.
const moles = new MoleBand(engine, $('#pond'));
const echo = new EchoFrogs(engine, $('#pond'));
const GAMES = [
  { id: 'moles', name: 'Mole band', icon: 'mole', game: moles },
  { id: 'echo', name: 'Echo frogs', icon: 'echo', game: echo },
  { id: 'fireflies', name: 'Firefly catch', icon: 'firefly', game: new FireflyCatch(engine, $('#pond')) },
];
let gaming = false, gameId = null, game = moles;

// What the pads play ("view"): the home bank (0, the character's kit), one of the SK12's other banks
// (−3…+3, spaces for her own sounds, shared by all characters), or in keys mode a keys set of the
// character ("keys", "bass", "lead": one sound across the 16 pads, F major pentatonic).
let bankKits = {};
let bank = 0, keysSlot = null;
const kitFor = b => (typeof b === 'string' ? kits[charIndex]?.setKits?.[b] : b ? bankKits[b] : kits[charIndex]);
const kit = () => kitFor(bank);
// The SK12's own bank colours, low to high.
const BANK_COLOURS = { '-3': '#a8f0f4', '-2': '#ffd83d', '-1': '#ee4fd6', 0: '#3b7bff', 1: '#3fcf68', 2: '#ff4646', 3: '#0f8f9c' };

const seq = new Sequencer(engine, {
  getKit: kitFor,
  onHits: (pads, t, vels, voices, banks) => {
    visualQueue.push({ t, pads, banks });
    pads.forEach((p, k) => { if (p === sel && banks[k] === bank) panel.playhead(voices[k]); });
  },
  onBar: (id, bar, time) => {
    for (let k = 0; k < 4; k++) visualQueue.push({ t: time + k * 4 * seq.stepDur, beat: k === 0 });
    visualQueue.sort((a, b) => a.t - b.t);
  },
});

// ------------------------------------------------------------------ loading
async function load() {
  const ids = (await (await fetch('scenes/index.json')).json()).scenes;
  // Hosted: each scene's sounds come as one pack (FLAC in a zip, see tools/pack). Local dev has none: WAVs one by one.
  packs = (await fetch('scenes/packs.json').then(r => r.ok ? r.json() : null).catch(() => null))?.packs || null;
  sceneInfo = await Promise.all(ids.map(async id => { const j = await (await fetch(`scenes/${id}/scene.json`)).json(); return { id, name: j.name, icon: j.icon, look: j.look }; }));
  const want = localStorage.getItem('pad-scene');
  buildSceneButtons();
  const first = ids.includes(want) ? want : ids[0];
  showLoader(first);
  engine.urgent = first;
  await activateScene(await loadScene(first));
  engine.urgent = null;
  ready = true;
  document.body.classList.add('ready');
  hideLoader();
  // Get the other scenes ready in the background, so changing scene is one quick press.
  // One scene at a time, so a scene she picks meanwhile only waits behind a few files (it jumps the queue).
  setTimeout(async () => { for (const { id } of sceneInfo) await loadScene(id).catch(e => console.warn('scene', id, e)); }, 2500);
}

// Loading progress per scene, for the first-load picture and the scene card's bar: the pack's bytes when it
// downloads (most of the wait), then the audio files decoded.
const sceneProgress = new Map();
const progressOf = id => {
  const t = sceneProgress.get(id);
  if (!t) return 0;
  const dec = t.total ? t.done / t.total : 0;
  return t.size ? 0.85 * Math.min(1, t.bytes / t.size) + 0.15 * dec : dec;
};

// Scene packs, kept in IndexedDB so the sounds load without the network next time. One entry per scene,
// replaced when packs.json names a new hash.
let packs = null;
const packStore = kvStore('beat-garden-packs');
async function loadPack(id, track) {
  const info = packs[id];
  let buf = await packStore.get(id).then(v => v?.hash === info.hash ? v.data : null).catch(() => null);
  if (!buf) {
    track.size = info.size; track.bytes = 0;
    const res = await fetch(`scenes/${id}/${info.file}`);
    if (!res.ok) throw new Error(`pack ${id}: ${res.status}`);
    const reader = res.body.getReader(), parts = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); track.bytes += value.length; track.onChange();
    }
    buf = await new Blob(parts).arrayBuffer();
    navigator.storage?.persist?.().catch(() => {});
    packStore.set(id, { hash: info.hash, data: buf }).catch(e => console.warn('could not keep pack', id, e));
  }
  return readZip(buf);
}
let loaderScene = null;
const sceneReady = new Set();   // scenes whose sounds are loaded and decoded
function onSceneProgress(id) {
  if (id === loaderScene) renderLoader();
  if (id === switching) renderSwitchBar();
}

/**
 * The loading screen: a 4x4 pad grid that lights up as the sounds arrive (pad 1 first, as on the hardware)
 * and a bar. Pictures, no words. On the first load it covers everything; when she picks a scene that is not
 * ready yet it shows over that scene's picture with its icon, and the scene card stays usable on top.
 */
const LOADER_COLOURS = ['#ff8a3d', '#ff6fa8', '#b18cff', '#7be38f', '#ff6fa8', '#ffc94d', '#7be38f', '#6fd8ec', '#6fd8ec', '#7be38f', '#ffc94d', '#b18cff', '#b18cff', '#6fd8ec', '#ff6fa8', '#ffc94d'];
let loaderShown = 0, loaderHide = 0;
function showLoader(id, over = false) {
  loaderScene = id; loaderShown = 0;
  clearTimeout(loaderHide);
  const el = $('#loader');
  if (!el) return;
  const info = sceneInfo.find(x => x.id === id);
  el.querySelector('.icon').innerHTML = over && info ? (ICONS[info.icon] || '') : '';
  el.querySelector('.grid').innerHTML = LOADER_COLOURS.map((c, i) => `<span style="--c:${c};order:${(3 - (i >> 2)) * 4 + (i & 3)}"></span>`).join('');
  el.classList.toggle('over', over);
  el.classList.remove('done');
  el.hidden = false;
  renderLoader();
}
function renderLoader() {
  const el = $('#loader');
  if (!el || !loaderScene) return;
  loaderShown = Math.max(loaderShown, progressOf(loaderScene));   // never runs backwards as kits announce their files
  el.style.setProperty('--f', loaderShown.toFixed(3));
  const lit = Math.floor(loaderShown * 16 + 0.0001);
  [...el.querySelectorAll('.grid span')].forEach((s, i) => s.classList.toggle('on', i < lit));
}
function hideLoader() {
  loaderScene = null;
  const el = $('#loader');
  if (!el || el.hidden) return;
  el.style.setProperty('--f', '1');
  el.querySelectorAll('.grid span').forEach(s => s.classList.add('on'));
  el.classList.add('done');
  loaderHide = setTimeout(() => { el.hidden = true; }, 500);
}
/** Show a scene's picture at once, before its sounds are ready (activateScene makes it the real one). */
function previewScene(id) {
  const info = sceneInfo.find(x => x.id === id);
  if (!info || !VIEWS[id]) return;
  const old = view;
  view = new VIEWS[id]($('#pond'), {});
  view.takeOver(old); old.destroy();
  view.muted = seq.muted;
  if (info.look) view.setLook(info.look);
}
/** Give up on a scene still loading (it keeps loading in the background) and show the current one again. */
function cancelSwitch() {
  if (!switching) return;
  switching = null; engine.urgent = null;
  hideLoader();
  if (view.constructor !== VIEWS[scene.id]) {
    previewScene(scene.id);
    view.bank = bank;
    view.setPads(kit());
    view.setAccent?.(scene.characters[charIndex].colour);
  }
  renderSceneButtons();
}
function renderSwitchBar() {
  const card = $('#scenes');
  if (card) card.style.setProperty('--load', switching ? progressOf(switching).toFixed(3) : '0');
}

/** Everything a scene needs, loaded and decoded once: its sounds (kits + beats), her edits, her banks. */
function loadScene(id) {
  if (!sceneCache.has(id)) sceneCache.set(id, (async () => {
    const track = { id, total: 0, done: 0, size: 0, bytes: 0, onChange: () => onSceneProgress(id) };
    sceneProgress.set(id, track);
    // With a pack, files come out of it by their path in the scene folder; anything missing is fetched.
    const pack = packs?.[id] ? loadPack(id, track).catch(e => { console.warn('pack', id, e); return null; }) : null;
    const getBytes = pack ? async (url, retry) => {
      const f = !retry && (await pack)?.get(url.slice(`scenes/${id}/`.length));
      return f ? f.slice().buffer : engine.fetchBytes(url, id);
    } : undefined;
    const dir = `scenes/${id}/`;
    const sc = await (await fetch(dir + 'scene.json')).json();
    await addDownloadedSounds(sc, engine);
    const projs = await Promise.all(sc.characters.map(c => c.projectData || fetch(dir + c.project).then(r => r.json())));
    const ed = new Edits(engine, sc.id);
    // Sounds that share a kit file share its decoded audio, but each keeps its own pads and edits.
    const loaded = new Map();
    const ks = await Promise.all(sc.characters.map(async c => {
      if (c.kitData) return c.kitData();
      if (!loaded.has(c.kit)) loaded.set(c.kit, engine.loadKit(dir + c.kit, track, getBytes));
      return cloneKit(await loaded.get(c.kit));
    }));
    await Promise.all(ks.map((k, i) => ed.attach(k, sc.characters[i].id)));
    await Promise.all(ks.flatMap((k, i) => Object.entries(k.setKits).map(([slot, sk]) => ed.attach(sk, `${sc.characters[i].id}/${slot}`))));
    const banks = {};
    for (let b = BANK_MIN; b <= BANK_MAX; b++) if (b) banks[b] = emptyBank(b);
    await Promise.all(Object.entries(banks).map(([b, k]) => ed.attach(k, `bank${b}`)));
    const sfx = Object.values(sc.sfx || {})[0];
    sceneReady.add(id);
    return { scene: sc, projects: projs, edits: ed, kits: ks, bankKits: banks, sfx: sfx ? await engine.loadBuffer(dir + sfx, getBytes).catch(() => null) : null };
  })().catch(e => { sceneCache.delete(id); throw e; }));
  return sceneCache.get(id);
}

const soundKey = id => `pad-sound:${id}`;
/** Make a loaded scene the one on screen. If the beat was playing, it carries on in the new scene. */
async function activateScene(e) {
  const wasPlaying = seq.playing;
  if (seq.playing) setPlaying(false);
  if (sampling) cancelSampling();
  ({ scene, projects, edits, kits, bankKits } = e);
  idleSfx = e.sfx;
  const old = view;
  view = new VIEWS[scene.id]($('#pond'), { onIdleSound: () => idleSfx && engine.playBuffer(idleSfx, 0.12) });
  view.takeOver(old); old.destroy();
  view.muted = seq.muted;
  view.setLook(scene.look);
  const saved = localStorage.getItem(soundKey(scene.id)) ?? (scene.id === 'frog-pond' ? localStorage.getItem('pond-character') : null);
  charIndex = Math.max(0, scene.characters.findIndex(c => c.id === saved));
  pendingChar = null; keysSlot = null; bank = 0; view.bank = 0;
  buildCharacterButtons();
  buildBankDots();
  renderSceneButtons();
  const b = new Beat(projects[charIndex], scene.id);
  await b.load();
  seq.swap(projects[charIndex], b.sequences, () => applySound(charIndex, b));   // stopped: applies now
  setSelected(Math.min(sel, 15));
  localStorage.setItem('pad-scene', scene.id);
  if (wasPlaying) setPlaying(true);
}

async function switchScene(id) {
  if (!ready || switching === id) return;
  if (id === scene.id) return cancelSwitch();   // back to the scene she is in: nothing to load
  switching = id;
  engine.urgent = id;
  renderSceneButtons();
  // Not loaded yet: go to its picture now, with the loading screen over it, so the press is answered at once.
  if (!sceneReady.has(id)) { previewScene(id); showLoader(id, true); }
  else hideLoader();
  try {
    const e = await loadScene(id);
    if (switching !== id) return;          // she picked another meanwhile
    await activateScene(e);
  } catch (err) {
    console.warn('could not open scene', id, err);
    if (switching === id) cancelSwitch();   // back to where she was
  } finally {
    if (switching === id) { switching = null; engine.urgent = null; hideLoader(); }
    renderSceneButtons();
  }
}

/** A copy of a loaded kit with its own pad list, sharing the decoded audio. */
function cloneKit(k) {
  const c = { ...k, byPad: k.byPad.map(p => p && { ...p }), setKits: {} };
  for (const [slot, sk] of Object.entries(k.setKits || {})) c.setKits[slot] = { ...sk, byPad: sk.byPad.map(p => p && { ...p }), parent: c };
  return c;
}

// ------------------------------------------------------------------ sound on
// The app opens on the scene with the beat stopped; nothing plays until she presses play. Browsers keep
// sound off until the first click or key press on the page, and any one turns it on.
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => engine.resume(), { capture: true });

// ------------------------------------------------------------------ transport, sequences, mode, character
function setPlaying(on) {
  if (on) { engine.resume(); seq.start(); } else { seq.stop(); setRecording(false); }
  view.setPlaying(on);
  $('#playBtn').innerHTML = on ? ICONS.stop : ICONS.play;
  $('#playBtn').classList.toggle('on', on);
  renderSeqButtons();
}
$('#playBtn').innerHTML = ICONS.play;
$('#playBtn').addEventListener('click', () => { if (!ready) return; view.touch(); setPlaying(!seq.playing); });

function buildSeqButtons() {
  $('#seqs').innerHTML = Object.keys(project.sequences).map(id => `<button class="seq" data-seq="${id}">${id}</button>`).join('');
  $('#seqs').querySelectorAll('.seq').forEach(b => b.addEventListener('click', () => selectSequence(b.dataset.seq)));
  renderSeqButtons();
}
function selectSequence(id) {
  view.touch();
  seq.select(id);
  renderSeqButtons();
}
function renderSeqButtons() {
  document.querySelectorAll('.seq').forEach(b => {
    b.classList.toggle('cur', b.dataset.seq === seq.current);
    b.classList.toggle('pend', b.dataset.seq === seq.pending);
    b.classList.toggle('mine', !!beat?.mine.has(b.dataset.seq));
  });
  renderRecTools();
  view.seq = { current: seq.current, pending: seq.pending };
  refreshPanel();
}

const MODES = ['play', 'mute', 'seq'];
const MODE_ICON = { play: ICONS.tap, mute: ICONS.mute, seq: ICONS.seq };
function setMode(m) { mode = m; view.mode = m; $('#modeBtn').innerHTML = MODE_ICON[m]; }
$('#modeBtn').addEventListener('click', () => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]));
setMode('play');

// A sound (h1's "algorithm"): a kit and its own beat, A to D. The scene keeps its look.
// Chosen while playing, the new sound and beat start together at the next bar.
function buildCharacterButtons() {
  $('#characters').innerHTML = scene.characters.map((c, i) =>
    `<button class="char" data-i="${i}" style="--c:${c.colour || '#7bd389'}" aria-label="${c.name}">${i + 1}</button>`).join('');
  $('#characters').querySelectorAll('.char').forEach(b => b.addEventListener('click', () => { view.touch(); setCharacter(+b.dataset.i); }));
}
async function setCharacter(i) {
  if (!ready) return;
  const n = scene.characters.length, k = ((i % n) + n) % n;
  if (k === (pendingChar ?? charIndex)) return;
  pendingChar = k;
  renderCharButtons();
  refreshPanel();
  setRecording(false);
  const b = new Beat(projects[k], scene.id);
  await b.load();
  if (pendingChar !== k) return;            // she picked another one meanwhile
  seq.swap(projects[k], b.sequences, () => applySound(k, b));
}
function applySound(k, b) {
  charIndex = k;
  pendingChar = null;
  project = projects[k];
  beat = b;
  seq.muted.clear();
  setTempo(project.bpm);
  setSwing(project.swing ?? 0.5);
  if (typeof bank === 'string' && !kit()) { keysSlot = null; bank = 0; view.bank = 0; }
  if (bank === 0 || typeof bank === 'string') { view.setPads(kit()); refreshOwn(); }
  view.bumpScene();
  renderKeysBtn();
  localStorage.setItem(soundKey(scene.id), scene.characters[k].id);
  view.setAccent?.(scene.characters[k].colour);
  buildSeqButtons();
  renderCharButtons();
  refreshPanel();
}
function renderCharButtons() {
  document.querySelectorAll('.char').forEach(b => {
    b.classList.toggle('cur', +b.dataset.i === charIndex);
    b.classList.toggle('next', +b.dataset.i === pendingChar);
  });
}

// Scenes (h1's "presets"): the world and its look. Tap a picture to go there; a long press on the
// scene pictures opens grown-up settings.
let longPressAt = -Infinity;
function buildSceneButtons() {
  $('#scenes').innerHTML = sceneInfo.map(sc => `<button class="scene" data-id="${sc.id}" aria-label="${sc.name}">${ICONS[sc.icon] || ICONS.frog}<i class="hold"></i></button>`).join('')
    + GAMES.map(gm => `<button class="game" data-game="${gm.id}" aria-label="${gm.name}">${ICONS[gm.icon]}</button>`).join('')
    + `<button class="step next" aria-label="Next scene">${ICONS.right}</button>`;
  // Only the current picture shows, between < and > (like the SK12's own buttons): a small corner, not a row.
  $('#scenes').insertAdjacentHTML('afterbegin', `<button class="step prev" aria-label="Previous scene">${ICONS.left}</button>`);
  $('#scenes').insertAdjacentHTML('beforeend', `<div class="label"><b></b><i></i></div>`);
  $('#scenes .prev').addEventListener('click', () => { view?.touch(); stepScene(-1); });
  $('#scenes .next').addEventListener('click', () => { view?.touch(); stepScene(1); });
  $('#scenes').querySelectorAll('.game').forEach(b => b.addEventListener('click', () => openGame(b.dataset.game)));
  $('#scenes').querySelectorAll('.scene').forEach(b => {
    longPress(b, 1500, () => { longPressAt = performance.now(); openSettings({ onClose: changed => { if (changed) location.reload(); } }); });
    b.addEventListener('click', () => { if (performance.now() - longPressAt < 800) return; closeGame(); view?.touch(); switchScene(b.dataset.id); });
  });
}
function renderSceneButtons() {
  document.querySelectorAll('#scenes .scene').forEach(b => {
    b.classList.toggle('cur', b.dataset.id === scene?.id && !gaming);
    b.classList.toggle('loading', b.dataset.id === switching);
  });
  $('#scenes')?.classList.toggle('switching', !!switching);
  renderSwitchBar();
  document.querySelectorAll('#scenes .game').forEach(b => b.classList.toggle('cur', gaming && b.dataset.game === gameId));
  // Under the picture: its name, and whether it is a scene or a game.
  const gm = gaming && GAMES.find(x => x.id === gameId), sc = sceneInfo.find(x => x.id === (switching || scene?.id));
  const label = $('#scenes .label');
  if (label) { label.querySelector('b').textContent = gm ? gm.name : sc?.name || ''; label.querySelector('i').textContent = gm ? 'Game' : 'Scene'; label.classList.toggle('is-game', !!gm); }
}

function setTempo(b) {
  bpm = b;
  seq.bpm = bpm;
  engine.setTempo(bpm);
}
function setSwing(v) {
  swing = v;
  seq.swing = swing;
}

// < > (and the arrow keys) walk along the pictures at the top left: the scenes, then the games.
function stepScene(d) {
  if (!ready) return;
  const slots = [...sceneInfo.map(s => s.id), ...GAMES.map(gm => 'game:' + gm.id)];
  const k = slots.indexOf(gaming ? 'game:' + gameId : switching || scene.id);
  const to = slots[(((k + d) % slots.length) + slots.length) % slots.length];
  if (to.startsWith('game:')) openGame(to.slice(5));
  else { closeGame(); view.touch(); switchScene(to); }
}

// Knobs 1 and 2 are stepped choices on endless encoders: one step every few clicks, clockwise up and
// anticlockwise down. They stop at the ends (no going round from the last back to the first).
const STEP_CLICKS = 3;
const stepAcc = {};
function stepped(id, d, go) {
  const a = stepAcc[id] ??= { n: 0, t: 0 };
  const t = performance.now();
  if (t - a.t > 700 || Math.sign(d) !== Math.sign(a.n)) a.n = 0;   // a fresh turn, or turned back
  a.t = t; a.n += d;
  while (Math.abs(a.n) >= STEP_CLICKS) { const s = Math.sign(a.n); a.n -= s * STEP_CLICKS; go(s); }
}
function stepSequence(s) {
  const ids = Object.keys(project.sequences);
  const k = ids.indexOf(seq.pending || seq.current) + s;
  if (k >= 0 && k < ids.length) selectSequence(ids[k]);
}

// ------------------------------------------------------------------ knob panel
const panel = new Panel($('#panel'), {
  onTurn: (k, d) => turnKnob(k, d),
  onResetKnob: k => {
    if (!ready) return;
    const id = KNOBS[k].id;
    if (PAD_KNOBS.has(id)) { if (edits.resetParam(kit(), sel, id)) afterEdit(true); }
  },
  onUndo: () => { if (ready && edits.undoPad(kit(), sel)) afterEdit(true, true); },
  onResetPad: () => { if (ready && edits.resetPad(kit(), sel)) afterEdit(true, true); },
  onTrim: (which, t) => {
    if (!ready) return;
    const p = kit().byPad[sel];
    if (!p?.buffer) return;
    edits.set(kit(), sel, which, which === 'start' ? Math.min(t, p.end - 0.01) : Math.max(t, p.start + 0.01));
    afterEdit(false);
  },
  onTrimEnd: () => audition(true),
}, KNOBS, KNOB_ROWS);

function setSelected(i) {
  sel = i;
  view.selected = i;
  refreshPanel();
}

// ------------------------------------------------------------------ pad banks
function emptyBank(b) {
  // The bank's colour, a little lighter row by row up the grid.
  const pads = [...Array(16)].map((_, i) => ({ pad: i + 1, colour: tint(BANK_COLOURS[b], Math.floor(i / 4) * 0.08 - 0.08 + (i % 4) * 0.02), volume: 1, role: '' }));
  return { name: `bank ${b}`, gain: 1, byPad: pads };
}
/** Lighten (k > 0) or darken (k < 0) a hex colour. */
function tint(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  return '#' + c.map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0')).join('');
}
function setBank(b) {
  b = Math.max(BANK_MIN, Math.min(BANK_MAX, b));
  keysSlot = null;
  setView(b);
}
/** Keys mode: null (off) or a keys set of the character. Applies to the home bank. */
function setKeys(slot) {
  if (!ready) return;
  keysSlot = slot && kits[charIndex].setKits[slot] ? slot : null;
  setView(keysSlot || 0);
}
function cycleKeys() {
  const slots = Object.keys(kits[charIndex]?.setKits || {});
  const k = keysSlot ? slots.indexOf(keysSlot) + 1 : 0;
  setKeys(k < slots.length ? slots[k] : null);
}
function setView(v) {
  if (!ready) return;
  if (v !== bank) {
    bank = v;
    view.bank = v;
    view.setPads(kit());
    view.bumpScene();
    refreshOwn();
    setSelected(sel);
  }
  renderBankDots();
  renderKeysBtn();
}
function renderKeysBtn() {
  const b = $('#keysBtn');
  const sk = keysSlot && kits[charIndex]?.setKits?.[keysSlot];
  b.innerHTML = sk ? (ICONS[sk.icon] || ICONS.piano) : ICONS.piano;
  b.classList.toggle('on', !!sk);
}
$('#keysBtn').addEventListener('click', () => { view.touch(); cycleKeys(); });
function buildBankDots() {
  const el = $('#banks');
  el.innerHTML = '';
  for (let b = BANK_MAX; b >= BANK_MIN; b--) {
    const d = document.createElement('button');
    d.className = 'bank' + (b ? '' : ' home');
    d.dataset.b = b;
    d.setAttribute('aria-label', b ? `Bank ${b > 0 ? '+' : ''}${b}` : 'Home bank');
    d.style.setProperty('--c', BANK_COLOURS[b]);
    d.addEventListener('click', () => { view.touch(); setBank(b); });
    el.append(d);
  }
  renderBankDots();
}
function renderBankDots() {
  document.querySelectorAll('#banks .bank').forEach(d => {
    const b = +d.dataset.b;
    d.classList.toggle('cur', b === (typeof bank === 'string' ? 0 : bank));
    d.classList.toggle('has', !!b && [...Array(16).keys()].some(i => edits.ownSound(bankKits[b], i)));
  });
}

function knobStates() {
  const p = kit().byPad[sel], b = p.base, d = p.buffer?.duration || 1;
  const st = {
    pitch: { frac: (p.pitch + 12) / 24, bipolar: true, changed: p.pitch !== b.pitch },
    sound: soundKnob(),
    sequence: sequenceKnob(),
    echo: { frac: p.echo, changed: p.echo > 0 },
    start: { frac: p.start / d, changed: Math.abs(p.start - b.start) > 1e-6 },
    end: { frac: p.end / d, changed: Math.abs(p.end - b.end) > 1e-6 },
    level: { frac: (p.level + 24) / 30, changed: p.level !== 0 },
    filter: { frac: (p.filter + 1) / 2, bipolar: true, changed: Math.abs(p.filter) > 1e-6 },
  };
  return KNOBS.map(k => st[k.id]);
}

function soundKnob() {
  const n = scene.characters.length, k = pendingChar ?? charIndex;
  return { frac: n > 1 ? k / (n - 1) : 0, global: true, text: String(k + 1), colour: scene.characters[k]?.colour };
}
function sequenceKnob() {
  const ids = Object.keys(project.sequences), id = seq.pending || seq.current, k = Math.max(0, ids.indexOf(id));
  return { frac: ids.length > 1 ? k / (ids.length - 1) : 0, global: true, text: id, colour: '#ffe066' };
}

function refreshPanel() {
  if (!ready && !kits.length) return;
  const p = kit()?.byPad[sel];
  if (!p || !edits) return;
  panel.show({
    buffer: p.buffer, start: p.start, end: p.end, colour: p.colour, phrase: !p.buffer && p.phrase ? p.phrase : null,
    knobs: knobStates(), canUndo: edits.canUndo(kit(), sel), hasEdit: edits.has(kit(), sel), bpm,
  });
}

function refreshOwn() {
  view.own = new Set([...Array(16).keys()].filter(i => edits.ownSound(kit(), i)));
  view.empty = new Set([...Array(16).keys()].filter(i => !kit().byPad[i]?.buffer && !kit().byPad[i]?.phrase));
  renderBankDots();
}

function turnKnob(k, d) {
  if (!ready || !d) return;
  view.touch();
  const id = KNOBS[k].id;
  if (PAD_KNOBS.has(id)) {
    if (edits.turn(kit(), sel, id, d)) afterEdit(true);   // heard straight away when the beat is stopped
  } else if (id === 'sound') {
    stepped(id, d, s => { const k = (pendingChar ?? charIndex) + s; if (k >= 0 && k < scene.characters.length) setCharacter(k); });
  } else if (id === 'sequence') {
    stepped(id, d, s => stepSequence(s));
  }
}

function afterEdit(audit, now = false) {
  refreshPanel();
  refreshOwn();
  if (audit) audition(now);
}

// When the beat is stopped, let her hear what the knob did (not on every detent).
let lastAudition = 0, auditionVoice = null, auditionTimer = null;
function audition(force) {
  if (seq.playing) return;
  const go = () => {
    lastAudition = performance.now();
    engine.release(auditionVoice);
    auditionVoice = engine.play(kit(), sel, 0, 0.9);
    panel.playhead(auditionVoice);
    liveQueue.push(sel);
  };
  clearTimeout(auditionTimer);
  const wait = 220 - (performance.now() - lastAudition);
  if (force || wait <= 0) go(); else auditionTimer = setTimeout(go, wait);
}

// ------------------------------------------------------------------ recording into the sequence
// Press record: the beat plays (if it wasn't) and what she plays is added to the sequence playing,
// pulled most of the way onto the swung grid. Each record pass is one undo step. The editing tools
// (clear, undo, original) only show while recording, so the play screen stays simple.
const QUANTISE = 0.75;     // 1 = hard on the grid, 0 = exactly as played
const INPUT_LAG = 0.015;   // seconds from her hit to the event reaching us (pad, keyboard or mouse)
let recording = false, recSnapped = new Set(), clearHeld = null;

function setRecording(on) {
  if (on === recording) return;
  recording = on;
  recSnapped = new Set();
  if (on && !seq.playing) setPlaying(true);
  $('#recBtn').classList.toggle('on', on);
  renderRecTools();
}
function recordHit(i, vel) {
  const loc = seq.locate(engine.now - engine.latency - INPUT_LAG, QUANTISE);
  if (!loc) return;
  if (!recSnapped.has(loc.id)) { beat.snapshot(loc.id); recSnapped.add(loc.id); }
  const hit = beat.add(loc.id, loc.i, i, vel, loc.nudge, bank);
  if (loc.ahead && loc.nudge >= 0) hit.skip = true;    // that step is about to play: she just heard it live
  renderSeqButtons();
}
function renderRecTools() {
  const t = $('#recTools');
  if (!t || !beat) return;
  t.classList.toggle('show', recording);
  t.querySelector('.undo').disabled = !beat.canUndo(seq.current);
  t.querySelector('.orig').disabled = !beat.mine.has(seq.current);
}
$('#recBtn').innerHTML = ICONS.rec;
$('#recBtn').addEventListener('click', () => { view.touch(); setRecording(!recording); });
$('#recTools').innerHTML = `<button class="clear" aria-label="Clear">${ICONS.bin}</button>
  <button class="undo" aria-label="Undo">${ICONS.undo}</button><button class="orig" aria-label="Original beat">${ICONS.star}</button>`;
// Clear: tap empties the sequence; hold it and hit pads to clear just those pads.
$('#recTools .clear').addEventListener('pointerdown', () => { clearHeld = { used: false }; });
addEventListener('pointerup', () => {
  if (!clearHeld) return;
  const h = clearHeld; clearHeld = null;
  if (!h.used && ready) { beat.clear(seq.current); renderSeqButtons(); }
});
$('#recTools .undo').addEventListener('click', () => { recSnapped.delete(seq.current); if (beat.undoLast(seq.current)) renderSeqButtons(); });
$('#recTools .orig').addEventListener('click', () => { recSnapped.delete(seq.current); if (beat.original(seq.current)) renderSeqButtons(); });

// ------------------------------------------------------------------ pads (sound first, then pictures)
function pressPad(i, vel = 1, padBank = bank) {
  if (!ready) return;
  if (gaming) { game.hit(i, vel); return; }
  // The SK12 says which bank it is on; keys mode applies to its home bank.
  const view = padBank === 0 && keysSlot ? keysSlot : padBank;
  if (view !== bank) { if (typeof padBank === 'number' && padBank !== 0) keysSlot = null; setView(view); }
  if (sampling) { if (sampling.pad < 0) takeOn(i); return; }
  if (mode === 'mute') {
    seq.toggleMute(muteKey(bank, i));
    view.touch();
    view.ripple(i, 0.4);
    return;
  }
  if (mode === 'seq' && i < 4) { selectSequence('ABCD'[i]); return; }
  if (clearHeld) { clearHeld.used = true; beat.clear(seq.current, i, bank); view.ripple(i, 0.5); renderSeqButtons(); return; }
  const v = engine.play(kit(), i, 0, vel);
  if (recording) recordHit(i, vel);
  liveQueue.push(i);
  if (i !== sel) setSelected(i);
  panel.playhead(v);
}

$('#pond').addEventListener('pointerdown', e => {
  engine.resume();
  if (gaming) { const i = game.padAt(e.clientX, e.clientY); if (i >= 0) game.hit(i, 0.9); return; }
  if (sampling?.via === 'mouse' && sampling.pad >= 0) { endSampling(); return; }
  const i = view.padAt(e.clientX, e.clientY);
  if (i >= 0) pressPad(i, 0.9);
});

// ------------------------------------------------------------------ sampling: hold, hit a pad, make a noise, let go
let sampling = null;   // { via: 'midi' | 'key' | 'mouse', pad }
mic.onAutoStop = () => endSampling();

async function armSampling(via) {
  if (!ready || sampling || gaming) return;
  sampling = { via, pad: -1 };
  view.sampling = { pad: -1, level: 0 };
  view.touch();
  $('#micBtn').classList.add('armed');
  try { await mic.arm(); }
  catch (err) {
    console.warn('microphone', err);
    cancelSampling();
    $('#micBtn').classList.add('nope'); setTimeout(() => $('#micBtn').classList.remove('nope'), 600);
  }
}
function takeOn(i) {
  sampling.pad = i;
  sampling.kit = kit();
  view.sampling.pad = i;
  setSelected(i);
  mic.take();
  liveQueue.push(i);     // the frog hops over to listen
  $('#micBtn').classList.add('taking');
}
function cancelSampling() {
  sampling = null; view.sampling = null;
  mic.finish();
  $('#micBtn').classList.remove('armed', 'taking');
}
async function endSampling() {
  const s = sampling;
  if (!s) return;
  sampling = null; view.sampling = null;
  $('#micBtn').classList.remove('armed', 'taking');
  const data = mic.finish();
  if (!data || s.pad < 0) return;
  const buffer = engine.ctx.createBuffer(1, data.length, engine.ctx.sampleRate);
  buffer.copyToChannel(data, 0);
  const auto = autoSettings(buffer, s.kit.gain);
  if (!auto) { view.ripple(s.pad, 0.3); return; }   // nothing heard: keep the old sound
  await edits.setSample(s.kit, s.pad, encodeWav(buffer, 24), { kind: 'mic', name: 'mic.wav' }, buffer, auto);
  afterEdit(false);
  const v = engine.play(s.kit, s.pad, 0, 0.9);
  panel.playhead(v);
  liveQueue.push(s.pad);
}

$('#micBtn').innerHTML = ICONS.mic;
$('#micBtn').addEventListener('click', () => { view.touch(); if (sampling) endSampling(); else armSampling('mouse'); });

// ------------------------------------------------------------------ drop a sound file on a pad
const MAX_FILE = 25e6, MAX_LEN = 20;
addEventListener('dragover', e => {
  if (!ready || gaming) return;
  e.preventDefault();
  const i = view.padAt(e.clientX, e.clientY);
  view.dropTarget = i >= 0 ? i : sel;
});
addEventListener('dragleave', e => { if (!e.relatedTarget) view.dropTarget = -1; });
addEventListener('drop', async e => {
  e.preventDefault();
  const i = view.dropTarget; view.dropTarget = -1;
  if (!ready || i < 0) return;
  const f = [...(e.dataTransfer?.files || [])].find(f => AUDIO_EXT.test(f.name) || f.type.startsWith('audio/'));
  if (!f || f.size > MAX_FILE) { view.ripple(i, 0.3); return; }
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const { buffer } = await decodeAudio(engine.ctx, bytes.slice().buffer, f.name);
    const auto = autoSettings(buffer, kit().gain);
    if (!auto) { view.ripple(i, 0.3); return; }
    auto.end = Math.min(auto.end, auto.start + MAX_LEN);
    await edits.setSample(kit(), i, bytes, { kind: 'file', name: f.name }, buffer, auto);
    setSelected(i);
    afterEdit(false);
    panel.playhead(engine.play(kit(), i, 0, 0.9));
    liveQueue.push(i);
  } catch (err) { console.warn('could not read', f.name, err); view.ripple(i, 0.3); }
});

// ------------------------------------------------------------------ keyboard
// Pads by key position: bottom row z x c v = pads 1-4 … top row 1 2 3 4 = pads 13-16.
// Hold Shift, hit a pad key and make a noise to sample.
const KEYS = { KeyZ: 0, KeyX: 1, KeyC: 2, KeyV: 3, KeyA: 4, KeyS: 5, KeyD: 6, KeyF: 7, KeyQ: 8, KeyW: 9, KeyE: 10, KeyR: 11, Digit1: 12, Digit2: 13, Digit3: 14, Digit4: 15 };
addEventListener('keydown', e => {
  // Shortcuts such as Cmd+Shift+4 must not leave sampling armed.
  if (sampling?.via === 'key' && (e.metaKey || e.ctrlKey || e.altKey || !e.shiftKey)) cancelSampling();
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase();
  if (!ready) return;
  if (gaming) {
    if (e.code in KEYS) { pressPad(KEYS[e.code], 0.9); e.preventDefault(); }
    else if (k === ' ' || k === 'enter') { game.toggle(); e.preventDefault(); }
    else if (k === 'escape') closeGame();
    else if (k === 'arrowright') { stepScene(1); e.preventDefault(); }
    else if (k === 'arrowleft') { stepScene(-1); e.preventDefault(); }
    return;
  }
  if (e.code in KEYS) { pressPad(KEYS[e.code], 0.9); e.preventDefault(); }
  else if (e.key === 'Shift') armSampling('key');
  else if (k === ' ') { view.touch(); setPlaying(!seq.playing); e.preventDefault(); }
  else if (k === 'arrowright') stepScene(1);
  else if (k === 'arrowleft') stepScene(-1);
  else if (e.code >= 'Digit5' && e.code <= 'Digit8') selectSequence('ABCD'[+e.code.slice(5) - 5]);
  else if (k === 'enter') { view.touch(); setRecording(!recording); e.preventDefault(); }
  else if (k === '=' || k === '+') setBank((typeof bank === 'string' ? 0 : bank) + 1);
  else if (k === '-') setBank((typeof bank === 'string' ? 0 : bank) - 1);
  else if (k === 'k') { view.touch(); cycleKeys(); }
  else if (k === 'm') setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
  else if (k === 'escape') { if (sampling) cancelSampling(); else setMode('play'); }
});
addEventListener('keyup', e => { if (e.key === 'Shift' && sampling?.via === 'key') endSampling(); });
addEventListener('pointermove', e => { if (sampling?.via === 'key' && !e.shiftKey) endSampling(); });   // missed keyup
addEventListener('blur', () => { if (sampling?.via === 'key') endSampling(); });

// ------------------------------------------------------------------ the games
// Their pictures sit with the scenes' and open like a scene, with this sound's beat and keys. A round
// starts when she presses play. Tapping any scene picture goes back to the music, as normal.
function openGame(id = 'moles') {
  if (!ready || (gaming && gameId === id)) return;
  const gm = GAMES.find(x => x.id === id);
  if (!gm) return;
  if (gaming) game.close();
  cancelSwitch();
  game = gm.game; gameId = id;
  view.touch();
  if (sampling) cancelSampling();
  setRecording(false);
  if (seq.playing) setPlaying(false);
  gaming = true;
  document.body.classList.add('gaming');
  game.start({ kit: kits[charIndex], project, bpm, swing });
  placeHud();
  renderGameGo();
  renderSpeed(false);
  renderKeep();
  renderSceneButtons();
}
function closeGame() {
  if (!gaming) return;
  game.close();
  gaming = false; gameId = null;
  renderKeep();
  document.body.classList.remove('gaming');
  engine.setTempo(bpm);
  view.resize();
  view.touch();
  renderSceneButtons();
}
/** The game's row of tune dots goes to the right of the scene pictures. */
function placeHud() { if (game.view) game.view.hudLeft = $('#scenes').getBoundingClientRect().right + 16; }
addEventListener('resize', placeHud);
function renderGameGo() {
  const b = $('#gameGo');
  b.innerHTML = game.playing ? ICONS.stop : ICONS.play;
  b.classList.toggle('on', game.playing);
  b.classList.toggle('ready', !game.playing);
}
for (const gm of GAMES) { gm.game.onChange = renderGameGo; gm.game.onSpeed = () => renderSpeed(true); }

// Echo frogs keeps her longest phrase. This button (a frog on a D) puts it into sequence D of the
// sound she is on, as the melody: undo and the star on the music screen bring the old D back.
echo.onBest = () => renderKeep();
function renderKeep() {
  const b = echo.best, show = gaming && gameId === 'echo' && b && !b.kept;
  $('#gameKeep').classList.toggle('show', !!show);
  if (show) $('#gameKeep .n').textContent = b.len;
}
function keepPhrase() {
  const b = echo.best;
  if (!b || !beat) return;
  const id = beat.sequences.D ? 'D' : seq.current, slot = kits[charIndex].setKits?.keys ? 'keys' : kits[charIndex].setKits?.lead ? 'lead' : null;
  if (!slot) return;
  beat.snapshot(id);
  const steps = beat.sequences[id].steps;
  for (let i = 0; i < steps.length; i++) steps[i] = steps[i].filter(h => (h.bank ? h.bank !== 'keys' && h.bank !== 'lead' : kits[charIndex].byPad[h.pad]?.role !== 'melody'));   // her phrase is the tune
  b.phrase.forEach((pad, k) => { if (k * 2 < steps.length) steps[k * 2].push({ pad, vel: 0.8, nudge: 0, bank: slot }); });
  beat.mine.add(id); beat.save();
  echo.markKept();
  const k = $('#gameKeep'); k.classList.add('kept');
  setTimeout(() => { k.classList.remove('kept'); renderKeep(); }, 900);
}
$('#gameKeep').insertAdjacentHTML('afterbegin', ICONS.keep);
$('#gameKeep').addEventListener('click', keepPhrase);

// The game's speed: knob 3 (printed "tempo" on the SK12) or these buttons step it; a gauge from a snail to a hare shows it.
function buildGauge() {
  const n = SPEEDS.length, cx = 60, cy = 58, R = 44;
  const pt = (a, r) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  const cols = ['#4fc3d9', '#57cc99', '#9bd35a', '#ffd23f', '#ffb13d', '#ff8a3d', '#ff5c5c'];
  let segs = '';
  for (let k = 0; k < n; k++) {
    const a0 = Math.PI + (k / n) * Math.PI + 0.03, a1 = Math.PI + ((k + 1) / n) * Math.PI - 0.03;
    segs += `<path class="seg" data-k="${k}" d="M${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)}" stroke="${cols[k]}" stroke-width="12" fill="none" stroke-linecap="round"/>`;
  }
  const snail = '<g transform="translate(4 52)"><path d="M0 12 H18 C20 12 21 10 19 9 L14 8" fill="#ffb4a2"/><circle cx="9" cy="5" r="6" fill="#c77d4a"/><path d="M9 5 m-3 0 a3 3 0 1 0 3 -3" stroke="#7a4a2a" stroke-width="1.4" fill="none"/><path d="M18 9 L20 3 M16 9 L16 3" stroke="#ffb4a2" stroke-width="1.5" stroke-linecap="round"/></g>';
  const hare = '<g transform="translate(96 50)"><ellipse cx="10" cy="12" rx="9" ry="5.5" fill="#d9c2a7"/><circle cx="19" cy="8" r="4" fill="#d9c2a7"/><path d="M18 5 L15 -5 M20 5 L21 -5" stroke="#d9c2a7" stroke-width="2.6" stroke-linecap="round"/><circle cx="20.5" cy="7.5" r="0.9" fill="#1b1418"/><circle cx="1.5" cy="11" r="2.4" fill="#fff"/></g>';
  $('#gameSpeed .gauge').innerHTML = `<svg viewBox="0 0 120 70" aria-hidden="true">${segs}${snail}${hare}
    <g class="needle"><path d="M57 58 L60 20 L63 58 Z" fill="#1d2a33"/></g><circle cx="${cx}" cy="${cy}" r="6" fill="#1d2a33"/><circle cx="${cx}" cy="${cy}" r="2.4" fill="#fff"/></svg>`;
  $('#gameSpeed .slower').innerHTML = ICONS.left;
  $('#gameSpeed .faster').innerHTML = ICONS.right;
}
function renderSpeed(poke) {
  const n = SPEEDS.length, k = game.speed;
  $('#gameSpeed .needle').style.transform = `rotate(${((k + 0.5) / n - 0.5) * 180}deg)`;
  document.querySelectorAll('#gameSpeed .seg').forEach(s => s.style.opacity = +s.dataset.k <= k ? 1 : 0.25);
  $('#gameSpeed .slower').disabled = k === 0;
  $('#gameSpeed .faster').disabled = k === n - 1;
  if (poke) { const g = $('#gameSpeed'); g.classList.remove('poke'); void g.offsetWidth; g.classList.add('poke'); }
}
buildGauge();
renderSpeed(false);
$('#gameSpeed .slower').addEventListener('click', () => game.setSpeed(-1));
$('#gameSpeed .faster').addEventListener('click', () => game.setSpeed(1));
$('#gameGo').addEventListener('click', () => game.toggle());

// ------------------------------------------------------------------ SK12
// Knobs 1-8 are CC 30-37. Their counters stop at 0 and 127, so Encoders keeps them centred
// and turns them into clicks (docs/sk12-hardware.md).
const GAME_SPEED_KNOB = 2;   // knob 3
const KNOB_CC = 30, CC_PREV = 25, CC_NEXT = 26, CC_PLAY = 27, CC_RECORD = 28, CC_SAMPLE = 29;
let midi = null;
const encoders = new Encoders((port, cc, v) => midi?.sendCC(port, cc, v), [...Array(8)].map((_, k) => KNOB_CC + k), { log: m => console.info(m) });
let centred = new Set();
midi = connectSK12({
  onStatus: st => {
    if (!st.ok || !midi) return;
    const ports = midi.knobPorts();
    encoders.centreAll(ports.filter(p => !centred.has(p)));
    centred = new Set(ports);
  },
  onPad: (i, v, b) => { if (ready) pressPad(i, v / 127, b); },
  onCC: (cc, v, port) => {
    if (cc >= KNOB_CC && cc < KNOB_CC + 8) {
      const k = cc - KNOB_CC, d = encoders.delta(cc, v, port);
      if (!d || !ready) return;
      if (gaming) { if (k === GAME_SPEED_KNOB) stepped('speed', d, s => game.setSpeed(s)); return; }
      panel.poke(k); turnKnob(k, d);
      return;
    }
    if (!ready) return;
    if (gaming) {
      if (v < 64) return;
      if (cc === CC_PLAY) game.toggle();
      else if (cc === CC_PREV || cc === CC_NEXT) stepScene(cc === CC_NEXT ? 1 : -1);
      return;
    }
    if (cc === CC_SAMPLE) { if (v >= 64) armSampling('midi'); else if (sampling?.via === 'midi') endSampling(); return; }
    if (v < 64) return;
    if (cc === CC_PREV || cc === CC_NEXT) stepScene(cc === CC_NEXT ? 1 : -1);
    else if (cc === CC_PLAY) { view.touch(); setPlaying(!seq.playing); }
    else if (cc === CC_RECORD) { view.touch(); setRecording(!recording); }
  },
});

// ------------------------------------------------------------------ frame loop
let last = performance.now();
function frame(ms) {
  const now = ms / 1000, dt = Math.min(0.05, (ms - last) / 1000);
  last = ms;
  if (gaming) { liveQueue.length = 0; visualQueue.length = 0; game.frame(now, dt); requestAnimationFrame(frame); return; }
  if (liveQueue.length) { view.hit([...new Set(liveQueue.splice(0))], true); }
  const heard = engine.now - engine.latency;
  while (visualQueue.length && visualQueue[0].t <= heard) {
    const ev = visualQueue.shift();
    if (ev.pads) { const here = ev.pads.filter((p, k) => ev.banks[k] === bank); if (here.length) view.hit(here, false); }
    else view.beat(ev.beat);
  }
  if (!seq.playing) visualQueue.length = 0;
  else if (seq.pending !== view.seq.pending || seq.current !== view.seq.current) renderSeqButtons();
  if (view.sampling) view.sampling.level = mic.level;
  view.frame(now, dt);
  panel.frame(heard);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

load().catch(e => console.error(e));

// Hook for the automated browser test only.
if (location.hash === '#test') window.__t = { get pond() { return view; }, get scene() { return scene; }, switchScene, panel, engine, mic, seq, get edits() { return edits; }, kit, get sel() { return sel; }, get bpm() { return bpm; }, get swing() { return swing; }, K, turnKnob, stepScene, encoders, get beat() { return beat; }, get project() { return project; }, get charIndex() { return charIndex; }, get pendingChar() { return pendingChar; }, setKeys, cycleKeys, get keysSlot() { return keysSlot; }, get bank() { return bank; }, setBank, get bankKits() { return bankKits; }, pressPad, get recording() { return recording; }, moles, echo, get game() { return game; }, get gameId() { return gameId; }, openGame, closeGame, get gaming() { return gaming; }, keepPhrase };
