// Her app. Opens on the demo project; one press to play.
import { Engine } from './engine.js';
import { Sequencer, muteKey } from './sequencer.js';
import { Pond } from './pond.js';
import { Panel } from './panel.js';
import { Edits } from './edits.js';
import { Beat } from './beat.js';
import { Mic, autoSettings } from './mic.js';
import { ICONS } from './icons.js';
import { connectSK12, Encoders, BANK_MIN, BANK_MAX } from '../lib/sk12-midi.js';
import { decodeAudio, encodeWav, AUDIO_EXT } from '../lib/audio-file.js';

const $ = s => document.querySelector(s);
const SCENE = 'scenes/frog-pond/';
const TEMPO_MIN = 50, TEMPO_MAX = 140, SWING_MIN = 0.5, SWING_MAX = 0.75;

// The SK12's 8 knobs, two across and four high, knob 1 bottom left. Each always does the same thing.
// Bottom row is the beat; the rest change the selected pad (the last one played).
// Character is on the < > buttons: a stepped choice doesn't suit an endless knob.
const KNOBS = [
  { id: 'tempo' }, { id: 'swing' },
  { id: 'pitch' }, { id: 'echo' },
  { id: 'start' }, { id: 'end' },
  { id: 'level' }, { id: 'filter' },
];
const KNOB_ROWS = [[6, 7], [4, 5], [2, 3], [0, 1]];   // as on the hardware: knob 1 bottom left
const PAD_KNOBS = new Set(['pitch', 'echo', 'start', 'end', 'level', 'filter']);
const K = Object.fromEntries(KNOBS.map((k, i) => [k.id, i]));

const engine = new Engine();
const pond = new Pond($('#pond'), { onCroak: () => croak && engine.playBuffer(croak, 0.12) });
const mic = new Mic(engine.ctx);
let scene, project, projects = [], projIndex = 0, edits, beat, kits = [], charIndex = 0, croak = null, ready = false, wantStart = false;
let mode = 'play', sel = 0, bpm = 80, swing = 0.5;
const visualQueue = [];
const liveQueue = [];
const started = () => $('#start').classList.contains('gone');

// What the pads play ("view"): the home bank (0, the character's kit), one of the SK12's other banks
// (−3…+3, spaces for her own sounds, shared by all characters), or in keys mode a keys set of the
// character ("keys", "bass", "lead": one sound across the 16 pads, F major pentatonic).
const bankKits = {};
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
  scene = await (await fetch(SCENE + 'scene.json')).json();
  projects = await Promise.all(scene.projects.map(async u => (await fetch(SCENE + u)).json()));
  projIndex = Math.max(0, projects.findIndex(p => p.name === localStorage.getItem('pond-project')));
  edits = new Edits(engine, scene.id);
  const saved = localStorage.getItem('pond-character');
  const startChar = scene.characters.findIndex(c => c.id === (saved || projects[projIndex].character));
  charIndex = Math.max(0, startChar);
  buildCharacterButtons();
  buildProjectButtons();
  kits = await Promise.all(scene.characters.map(c => engine.loadKit(SCENE + c.kit)));
  await Promise.all(kits.map((k, i) => edits.attach(k, scene.characters[i].id)));
  await Promise.all(kits.flatMap((k, i) => Object.entries(k.setKits).map(([slot, sk]) => edits.attach(sk, `${scene.characters[i].id}/${slot}`))));
  await loadProject(projIndex, { keepCharacter: true });
  for (let b = BANK_MIN; b <= BANK_MAX; b++) if (b) bankKits[b] = emptyBank(b);
  await Promise.all(Object.entries(bankKits).map(([b, k]) => edits.attach(k, `bank${b}`)));
  buildBankDots();
  croak = await engine.loadBuffer(SCENE + scene.sfx.croak).catch(() => null);
  setCharacter(charIndex);
  setSelected(0);
  ready = true;
  $('#startBtn').classList.remove('loading');
  if (wantStart) begin();
}

// ------------------------------------------------------------------ start (one big button, once)
$('#startBtn').innerHTML = `<span class="frog">${ICONS.frog}</span><span class="tri"></span>`;
$('#startBtn').classList.add('loading');
$('#startBtn').addEventListener('click', () => { engine.resume(); wantStart = true; if (ready) begin(); });
function begin() {
  if (!started()) {
    $('#start').classList.add('gone');
    setPlaying(true);
  }
}

// ------------------------------------------------------------------ projects (demo beats, each with her own copy)
async function loadProject(k, { keepCharacter = false } = {}) {
  projIndex = (k + projects.length) % projects.length;
  project = projects[projIndex];
  const wasPlaying = seq.playing;
  if (wasPlaying) seq.stop();
  if (typeof setRecording === 'function') setRecording(false);
  beat = new Beat(project, scene.id);
  await beat.load();
  seq.load(project, beat.sequences);
  seq.muted.clear();
  setTempo(+localStorage.getItem(tempoKey()) || project.bpm, false);
  setSwing(+localStorage.getItem(swingKey()) || (project.swing ?? 0.5), false);
  if (!keepCharacter) {
    const c = scene.characters.findIndex(ch => ch.id === project.character);
    if (c >= 0 && kits.length) setCharacter(c);
  }
  localStorage.setItem('pond-project', project.name);
  buildSeqButtons();
  renderProjectButtons();
  if (wasPlaying) setPlaying(true);
}
function buildProjectButtons() {
  $('#projects').innerHTML = projects.map((p, i) => `<button class="proj" data-i="${i}" aria-label="${p.name}">${ICONS[p.icon] || ICONS.frog}</button>`).join('');
  $('#projects').querySelectorAll('.proj').forEach(b => b.addEventListener('click', () => { pond.touch(); if (+b.dataset.i !== projIndex) loadProject(+b.dataset.i); }));
}
function renderProjectButtons() {
  document.querySelectorAll('#projects .proj').forEach(b => b.classList.toggle('cur', +b.dataset.i === projIndex));
}

// ------------------------------------------------------------------ transport, sequences, mode, character
function setPlaying(on) {
  if (on) { engine.resume(); seq.start(); } else { seq.stop(); setRecording(false); }
  pond.setPlaying(on);
  $('#playBtn').innerHTML = on ? ICONS.stop : ICONS.play;
  $('#playBtn').classList.toggle('on', on);
  renderSeqButtons();
}
$('#playBtn').innerHTML = ICONS.play;
$('#playBtn').addEventListener('click', () => { pond.touch(); setPlaying(!seq.playing); });

function buildSeqButtons() {
  $('#seqs').innerHTML = Object.keys(project.sequences).map(id => `<button class="seq" data-seq="${id}">${id}</button>`).join('');
  $('#seqs').querySelectorAll('.seq').forEach(b => b.addEventListener('click', () => selectSequence(b.dataset.seq)));
  renderSeqButtons();
}
function selectSequence(id) {
  pond.touch();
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
  pond.seq = { current: seq.current, pending: seq.pending };
}

const MODES = ['play', 'mute', 'seq'];
const MODE_ICON = { play: ICONS.tap, mute: ICONS.mute, seq: ICONS.seq };
function setMode(m) { mode = m; pond.mode = m; $('#modeBtn').innerHTML = MODE_ICON[m]; }
$('#modeBtn').addEventListener('click', () => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]));
setMode('play');
pond.muted = seq.muted;   // shared Set, 1-based pads

function buildCharacterButtons() {
  $('#characters').innerHTML = scene.characters.map((c, i) => `<button class="char" data-i="${i}" aria-label="${c.name}">${ICONS[c.icon] || ''}</button>`).join('');
  $('#characters').querySelectorAll('.char').forEach(b => b.addEventListener('click', () => { pond.touch(); setCharacter(+b.dataset.i); }));
}
function setCharacter(i) {
  charIndex = (i + scene.characters.length) % scene.characters.length;
  const c = scene.characters[charIndex];
  if (kits[charIndex] && typeof bank !== 'number') { if (!kit()) { keysSlot = null; bank = 0; pond.bank = 0; } }
  if (kits[charIndex] && (bank === 0 || typeof bank === 'string')) { pond.setPads(kit()); refreshOwn(); }
  renderKeysBtn();
  pond.setLook(c.look);
  localStorage.setItem('pond-character', c.id);
  document.querySelectorAll('.char').forEach(b => b.classList.toggle('cur', +b.dataset.i === charIndex));
  refreshPanel();
}

const tempoKey = () => `pond-tempo:${scene.id}:${project.name}`;
function setTempo(b, save = true) {
  bpm = Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, Math.round(b)));
  seq.bpm = bpm;
  engine.setTempo(bpm);
  if (save) { if (bpm === project.bpm) localStorage.removeItem(tempoKey()); else localStorage.setItem(tempoKey(), String(bpm)); }
  refreshPanel();
}

const swingKey = () => `pond-swing:${scene.id}:${project.name}`;
function setSwing(v, save = true) {
  swing = Math.max(SWING_MIN, Math.min(SWING_MAX, Math.round(v * 100) / 100));
  seq.swing = swing;
  if (save) { if (swing === (project.swing ?? 0.5)) localStorage.removeItem(swingKey()); else localStorage.setItem(swingKey(), String(swing)); }
  refreshPanel();
}

// ------------------------------------------------------------------ knob panel
const panel = new Panel($('#panel'), {
  onTurn: (k, d) => turnKnob(k, d),
  onResetKnob: k => {
    if (!ready) return;
    const id = KNOBS[k].id;
    if (PAD_KNOBS.has(id)) { if (edits.resetParam(kit(), sel, id)) afterEdit(true); }
    else if (id === 'tempo') setTempo(project.bpm);
    else if (id === 'swing') setSwing(project.swing ?? 0.5);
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
  pond.selected = i;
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
    pond.bank = v;
    pond.setPads(kit());
    pond.bumpScene();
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
$('#keysBtn').addEventListener('click', () => { pond.touch(); cycleKeys(); });
function buildBankDots() {
  const el = $('#banks');
  el.innerHTML = '';
  for (let b = BANK_MAX; b >= BANK_MIN; b--) {
    const d = document.createElement('button');
    d.className = 'bank' + (b ? '' : ' home');
    d.dataset.b = b;
    d.setAttribute('aria-label', b ? `Bank ${b > 0 ? '+' : ''}${b}` : 'Home bank');
    d.style.setProperty('--c', BANK_COLOURS[b]);
    d.addEventListener('click', () => { pond.touch(); setBank(b); });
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
    swing: { frac: (swing - SWING_MIN) / (SWING_MAX - SWING_MIN), changed: swing !== (project.swing ?? 0.5), global: true },
    tempo: { frac: (bpm - TEMPO_MIN) / (TEMPO_MAX - TEMPO_MIN), changed: bpm !== project.bpm, global: true },
    echo: { frac: p.echo, changed: p.echo > 0 },
    start: { frac: p.start / d, changed: Math.abs(p.start - b.start) > 1e-6 },
    end: { frac: p.end / d, changed: Math.abs(p.end - b.end) > 1e-6 },
    level: { frac: (p.level + 24) / 30, changed: p.level !== 0 },
    filter: { frac: (p.filter + 1) / 2, bipolar: true, changed: Math.abs(p.filter) > 1e-6 },
  };
  return KNOBS.map(k => st[k.id]);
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
  pond.own = new Set([...Array(16).keys()].filter(i => edits.ownSound(kit(), i)));
  pond.empty = new Set([...Array(16).keys()].filter(i => !kit().byPad[i]?.buffer && !kit().byPad[i]?.phrase));
  renderBankDots();
}

function turnKnob(k, d) {
  if (!ready || !d) return;
  pond.touch();
  const id = KNOBS[k].id;
  if (PAD_KNOBS.has(id)) {
    if (edits.turn(kit(), sel, id, d)) afterEdit(true);   // heard straight away when the beat is stopped
  } else if (id === 'swing') {
    setSwing(swing + d * 0.01);
  } else if (id === 'tempo') {
    setTempo(bpm + d);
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
$('#recBtn').addEventListener('click', () => { pond.touch(); setRecording(!recording); });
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
  // The SK12 says which bank it is on; keys mode applies to its home bank.
  const view = padBank === 0 && keysSlot ? keysSlot : padBank;
  if (view !== bank) { if (typeof padBank === 'number' && padBank !== 0) keysSlot = null; setView(view); }
  if (sampling) { if (sampling.pad < 0) takeOn(i); return; }
  if (mode === 'mute') {
    seq.toggleMute(muteKey(bank, i));
    pond.touch();
    pond.ripple(i, 0.4);
    return;
  }
  if (mode === 'seq' && i < 4) { selectSequence('ABCD'[i]); return; }
  if (clearHeld) { clearHeld.used = true; beat.clear(seq.current, i, bank); pond.ripple(i, 0.5); renderSeqButtons(); return; }
  const v = engine.play(kit(), i, 0, vel);
  if (recording) recordHit(i, vel);
  liveQueue.push(i);
  if (i !== sel) setSelected(i);
  panel.playhead(v);
}

$('#pond').addEventListener('pointerdown', e => {
  engine.resume();
  if (sampling?.via === 'mouse' && sampling.pad >= 0) { endSampling(); return; }
  const i = pond.padAt(e.clientX, e.clientY);
  if (i >= 0) pressPad(i, 0.9);
});

// ------------------------------------------------------------------ sampling: hold, hit a pad, make a noise, let go
let sampling = null;   // { via: 'midi' | 'key' | 'mouse', pad }
mic.onAutoStop = () => endSampling();

async function armSampling(via) {
  if (!ready || sampling) return;
  sampling = { via, pad: -1 };
  pond.sampling = { pad: -1, level: 0 };
  pond.touch();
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
  pond.sampling.pad = i;
  setSelected(i);
  mic.take();
  liveQueue.push(i);     // the frog hops over to listen
  $('#micBtn').classList.add('taking');
}
function cancelSampling() {
  sampling = null; pond.sampling = null;
  mic.finish();
  $('#micBtn').classList.remove('armed', 'taking');
}
async function endSampling() {
  const s = sampling;
  if (!s) return;
  sampling = null; pond.sampling = null;
  $('#micBtn').classList.remove('armed', 'taking');
  const data = mic.finish();
  if (!data || s.pad < 0) return;
  const buffer = engine.ctx.createBuffer(1, data.length, engine.ctx.sampleRate);
  buffer.copyToChannel(data, 0);
  const auto = autoSettings(buffer, s.kit.gain);
  if (!auto) { pond.ripple(s.pad, 0.3); return; }   // nothing heard: keep the old sound
  await edits.setSample(s.kit, s.pad, encodeWav(buffer, 24), { kind: 'mic', name: 'mic.wav' }, buffer, auto);
  afterEdit(false);
  const v = engine.play(s.kit, s.pad, 0, 0.9);
  panel.playhead(v);
  liveQueue.push(s.pad);
}

$('#micBtn').innerHTML = ICONS.mic;
$('#micBtn').addEventListener('click', () => { pond.touch(); if (sampling) endSampling(); else armSampling('mouse'); });

// ------------------------------------------------------------------ drop a sound file on a pad
const MAX_FILE = 25e6, MAX_LEN = 20;
addEventListener('dragover', e => {
  if (!ready || !started()) return;
  e.preventDefault();
  const i = pond.padAt(e.clientX, e.clientY);
  pond.dropTarget = i >= 0 ? i : sel;
});
addEventListener('dragleave', e => { if (!e.relatedTarget) pond.dropTarget = -1; });
addEventListener('drop', async e => {
  e.preventDefault();
  const i = pond.dropTarget; pond.dropTarget = -1;
  if (!ready || i < 0) return;
  const f = [...(e.dataTransfer?.files || [])].find(f => AUDIO_EXT.test(f.name) || f.type.startsWith('audio/'));
  if (!f || f.size > MAX_FILE) { pond.ripple(i, 0.3); return; }
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const { buffer } = await decodeAudio(engine.ctx, bytes.slice().buffer, f.name);
    const auto = autoSettings(buffer, kit().gain);
    if (!auto) { pond.ripple(i, 0.3); return; }
    auto.end = Math.min(auto.end, auto.start + MAX_LEN);
    await edits.setSample(kit(), i, bytes, { kind: 'file', name: f.name }, buffer, auto);
    setSelected(i);
    afterEdit(false);
    panel.playhead(engine.play(kit(), i, 0, 0.9));
    liveQueue.push(i);
  } catch (err) { console.warn('could not read', f.name, err); pond.ripple(i, 0.3); }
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
  if (!started()) { if (k === ' ' || k === 'enter' || e.code in KEYS) { e.preventDefault(); $('#startBtn').click(); } return; }
  if (e.code in KEYS) { pressPad(KEYS[e.code], 0.9); e.preventDefault(); }
  else if (e.key === 'Shift') armSampling('key');
  else if (k === ' ') { pond.touch(); setPlaying(!seq.playing); e.preventDefault(); }
  else if (k === 'arrowright') setCharacter(charIndex + 1);
  else if (k === 'arrowleft') setCharacter(charIndex - 1);
  else if (e.code >= 'Digit5' && e.code <= 'Digit8') selectSequence('ABCD'[+e.code.slice(5) - 5]);
  else if (k === 'enter') { pond.touch(); setRecording(!recording); e.preventDefault(); }
  else if (k === '=' || k === '+') setBank((typeof bank === 'string' ? 0 : bank) + 1);
  else if (k === '-') setBank((typeof bank === 'string' ? 0 : bank) - 1);
  else if (k === 'k') { pond.touch(); cycleKeys(); }
  else if (k === 'm') setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
  else if (k === 'escape') { if (sampling) cancelSampling(); else setMode('play'); }
});
addEventListener('keyup', e => { if (e.key === 'Shift' && sampling?.via === 'key') endSampling(); });
addEventListener('pointermove', e => { if (sampling?.via === 'key' && !e.shiftKey) endSampling(); });   // missed keyup
addEventListener('blur', () => { if (sampling?.via === 'key') endSampling(); });

// ------------------------------------------------------------------ SK12
// Knobs 1-8 are CC 30-37. Their counters stop at 0 and 127, so Encoders keeps them centred
// and turns them into clicks (docs/sk12-hardware.md).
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
  onPad: (i, v, b) => { if (started()) pressPad(i, v / 127, b); },
  onCC: (cc, v, port) => {
    if (cc >= KNOB_CC && cc < KNOB_CC + 8) {
      const k = cc - KNOB_CC, d = encoders.delta(cc, v, port);
      if (d && started()) { panel.poke(k); turnKnob(k, d); }
      return;
    }
    if (!started()) return;
    if (cc === CC_SAMPLE) { if (v >= 64) armSampling('midi'); else if (sampling?.via === 'midi') endSampling(); return; }
    if (v < 64) return;
    if (cc === CC_PREV || cc === CC_NEXT) { pond.touch(); pond.bumpScene(); setCharacter(charIndex + (cc === CC_NEXT ? 1 : -1)); }
    else if (cc === CC_PLAY) { pond.touch(); setPlaying(!seq.playing); }
    else if (cc === CC_RECORD) { pond.touch(); setRecording(!recording); }
  },
});

// ------------------------------------------------------------------ frame loop
let last = performance.now();
function frame(ms) {
  const now = ms / 1000, dt = Math.min(0.05, (ms - last) / 1000);
  last = ms;
  if (liveQueue.length) { pond.hit([...new Set(liveQueue.splice(0))], true); }
  const heard = engine.now - engine.latency;
  while (visualQueue.length && visualQueue[0].t <= heard) {
    const ev = visualQueue.shift();
    if (ev.pads) { const here = ev.pads.filter((p, k) => ev.banks[k] === bank); if (here.length) pond.hit(here, false); }
    else pond.beat(ev.beat);
  }
  if (!seq.playing) visualQueue.length = 0;
  else if (seq.pending !== pond.seq.pending || seq.current !== pond.seq.current) renderSeqButtons();
  if (pond.sampling) pond.sampling.level = mic.level;
  pond.frame(now, dt);
  panel.frame(heard);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

load().catch(e => { console.error(e); $('#startBtn').classList.remove('loading'); });

// Hook for the automated browser test only.
if (location.hash === '#test') window.__t = { pond, panel, engine, mic, seq, get edits() { return edits; }, kit, get sel() { return sel; }, get bpm() { return bpm; }, get swing() { return swing; }, K, turnKnob, encoders, get beat() { return beat; }, loadProject, get project() { return project; }, setKeys, cycleKeys, get keysSlot() { return keysSlot; }, get bank() { return bank; }, setBank, bankKits, pressPad, get recording() { return recording; } };
