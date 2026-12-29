// Her app. Opens on the demo project; one press to play.
import { Engine } from './engine.js';
import { Sequencer } from './sequencer.js';
import { Pond } from './pond.js';
import { Panel } from './panel.js';
import { Edits } from './edits.js';
import { Mic, autoSettings } from './mic.js';
import { ICONS } from './icons.js';
import { connectSK12, Encoders } from '../lib/sk12-midi.js';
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
let scene, project, edits, kits = [], charIndex = 0, croak = null, ready = false, wantStart = false;
let mode = 'play', sel = 0, bpm = 80, swing = 0.5;
const visualQueue = [];
const liveQueue = [];
const started = () => $('#start').classList.contains('gone');

const kit = () => kits[charIndex];

const seq = new Sequencer(engine, {
  getKit: kit,
  onHits: (pads, t, vels, voices) => {
    visualQueue.push({ t, pads });
    const k = pads.indexOf(sel);
    if (k >= 0) panel.playhead(voices[k]);
  },
  onBar: (id, bar, time) => {
    for (let k = 0; k < 4; k++) visualQueue.push({ t: time + k * 4 * seq.stepDur, beat: k === 0 });
    visualQueue.sort((a, b) => a.t - b.t);
  },
});

// ------------------------------------------------------------------ loading
async function load() {
  scene = await (await fetch(SCENE + 'scene.json')).json();
  project = await (await fetch(SCENE + scene.projects[0])).json();
  seq.load(project);
  edits = new Edits(engine, scene.id);
  const saved = localStorage.getItem('pond-character');
  const startChar = scene.characters.findIndex(c => c.id === (saved || project.character));
  charIndex = Math.max(0, startChar);
  buildCharacterButtons();
  buildSeqButtons();
  kits = await Promise.all(scene.characters.map(c => engine.loadKit(SCENE + c.kit)));
  await Promise.all(kits.map((k, i) => edits.attach(k, scene.characters[i].id)));
  croak = await engine.loadBuffer(SCENE + scene.sfx.croak).catch(() => null);
  setTempo(+localStorage.getItem(tempoKey()) || project.bpm, false);
  setSwing(+localStorage.getItem(swingKey()) || (project.swing ?? 0.5), false);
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

// ------------------------------------------------------------------ transport, sequences, mode, character
function setPlaying(on) {
  if (on) { engine.resume(); seq.start(); } else seq.stop();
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
  });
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
  if (kits[charIndex]) { pond.setPads(kits[charIndex]); refreshOwn(); }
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
    buffer: p.buffer, start: p.start, end: p.end, colour: p.colour,
    knobs: knobStates(), canUndo: edits.canUndo(kit(), sel), hasEdit: edits.has(kit(), sel), bpm,
  });
}

function refreshOwn() {
  pond.own = new Set([...Array(16).keys()].filter(i => edits.ownSound(kit(), i)));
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

// ------------------------------------------------------------------ pads (sound first, then pictures)
function pressPad(i, vel = 1) {
  if (!ready) return;
  if (sampling) { if (sampling.pad < 0) takeOn(i); return; }
  if (mode === 'mute') {
    seq.toggleMute(i + 1);
    pond.touch();
    pond.ripple(i, 0.4);
    return;
  }
  if (mode === 'seq' && i < 4) { selectSequence('ABCD'[i]); return; }
  const v = engine.play(kit(), i, 0, vel);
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
  const auto = autoSettings(buffer, kit().gain);
  if (!auto) { pond.ripple(s.pad, 0.3); return; }   // nothing heard: keep the old sound
  await edits.setSample(kit(), s.pad, encodeWav(buffer, 24), { kind: 'mic', name: 'mic.wav' }, buffer, auto);
  afterEdit(false);
  const v = engine.play(kit(), s.pad, 0, 0.9);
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
  else if (k === 'm') setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
  else if (k === 'escape') { if (sampling) cancelSampling(); else setMode('play'); }
});
addEventListener('keyup', e => { if (e.key === 'Shift' && sampling?.via === 'key') endSampling(); });
addEventListener('pointermove', e => { if (sampling?.via === 'key' && !e.shiftKey) endSampling(); });   // missed keyup
addEventListener('blur', () => { if (sampling?.via === 'key') endSampling(); });

// ------------------------------------------------------------------ SK12
// Knobs 1-8 are CC 30-37. Their counters stop at 0 and 127, so Encoders keeps them centred
// and turns them into clicks (docs/sk12-hardware.md).
const KNOB_CC = 30, CC_PREV = 25, CC_NEXT = 26, CC_PLAY = 27, CC_SAMPLE = 29;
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
  onPad: (i, v) => { if (started()) pressPad(i, v / 127); },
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
    // CC 28 is kept for recording into the sequence (step 5).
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
    if (ev.pads) pond.hit(ev.pads, false); else pond.beat(ev.beat);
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
if (location.hash === '#test') window.__t = { pond, panel, engine, mic, seq, get edits() { return edits; }, kit, get sel() { return sel; }, get bpm() { return bpm; }, get swing() { return swing; }, K, turnKnob, encoders };
