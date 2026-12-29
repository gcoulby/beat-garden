// Her app. Opens on the demo project; one press to play.
import { Engine } from './engine.js';
import { Sequencer } from './sequencer.js';
import { Pond } from './pond.js';
import { ICONS } from './icons.js';
import { connectSK12 } from '../lib/sk12-midi.js';

const $ = s => document.querySelector(s);
const SCENE = 'scenes/frog-pond/';

const engine = new Engine();
const pond = new Pond($('#pond'), { onCroak: () => croak && engine.playBuffer(croak, 0.12) });
let scene, project, kits = [], charIndex = 0, croak = null, ready = false, wantStart = false;
let mode = 'play';
const visualQueue = [];
const liveQueue = [];

const kit = () => kits[charIndex];

const seq = new Sequencer(engine, {
  getKit: kit,
  onHits: (pads, t) => visualQueue.push({ t, pads }),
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
  const saved = localStorage.getItem('pond-character');
  const startChar = scene.characters.findIndex(c => c.id === (saved || project.character));
  charIndex = Math.max(0, startChar);
  buildCharacterButtons();
  buildSeqButtons();
  kits = await Promise.all(scene.characters.map(c => engine.loadKit(SCENE + c.kit)));
  croak = await engine.loadBuffer(SCENE + scene.sfx.croak).catch(() => null);
  setCharacter(charIndex);
  ready = true;
  $('#startBtn').classList.remove('loading');
  if (wantStart) begin();
}

// ------------------------------------------------------------------ start (one big button, once)
$('#startBtn').innerHTML = `<span class="frog">${ICONS.frog}</span><span class="tri"></span>`;
$('#startBtn').classList.add('loading');
$('#startBtn').addEventListener('click', () => { engine.resume(); wantStart = true; if (ready) begin(); });
function begin() {
  if (!$('#start').classList.contains('gone')) {
    $('#start').classList.add('gone');
    setPlaying(true);
  }
}

// ------------------------------------------------------------------ controls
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
  if (kits[charIndex]) pond.setPads(kits[charIndex]);
  pond.setLook(c.look);
  localStorage.setItem('pond-character', c.id);
  document.querySelectorAll('.char').forEach(b => b.classList.toggle('cur', +b.dataset.i === charIndex));
}

// ------------------------------------------------------------------ pads (sound first, then pictures)
function pressPad(i, vel = 1) {
  if (!ready) return;
  if (mode === 'mute') {
    seq.toggleMute(i + 1);
    pond.touch();
    pond.ripple(i, 0.4);
    return;
  }
  if (mode === 'seq' && i < 4) { selectSequence('ABCD'[i]); return; }
  engine.play(kit(), i, 0, vel);
  liveQueue.push(i);
  pond.selected = i;
}

$('#pond').addEventListener('pointerdown', e => {
  engine.resume();
  const i = pond.padAt(e.clientX, e.clientY);
  if (i >= 0) pressPad(i, 0.9);
});

// Keyboard: bottom row z x c v = pads 1-4, up to 1 2 3 4 = pads 13-16
const KEYS = { z: 0, x: 1, c: 2, v: 3, a: 4, s: 5, d: 6, f: 7, q: 8, w: 9, e: 10, r: 11, '1': 12, '2': 13, '3': 14, '4': 15 };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase();
  if (!$('#start').classList.contains('gone')) { if (k === ' ' || k === 'enter' || k in KEYS) { e.preventDefault(); $('#startBtn').click(); } return; }
  if (k in KEYS) { pressPad(KEYS[k], 0.9); e.preventDefault(); }
  else if (k === ' ') { pond.touch(); setPlaying(!seq.playing); e.preventDefault(); }
  else if (k === 'arrowright') setCharacter(charIndex + 1);
  else if (k === 'arrowleft') setCharacter(charIndex - 1);
  else if (k >= '5' && k <= '8') selectSequence('ABCD'[+k - 5]);
  else if (k === 'm') setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
  else if (k === 'escape') setMode('play');
pond.muted = seq.muted;   // shared Set, 1-based pads
});

// ------------------------------------------------------------------ SK12
// Knob 7 (CC 36) changes character. The knobs are endless encoders sending an absolute
// 0-127 counter, so we follow the direction of change. See docs/sk12-hardware.md.
const KNOB_CHARACTER = 36, STEP_TICKS = 4;
const lastCC = new Map();
let charTicks = 0;
function encoderDelta(cc, v) {
  const p = lastCC.get(cc); lastCC.set(cc, v);
  if (p == null) return 0;
  let d = v - p;
  if (d === 0) d = v === 127 ? 1 : v === 0 ? -1 : 0;   // counter stuck at an end: keep going
  return Math.max(-3, Math.min(3, d));
}
connectSK12({
  onPad: (i, v) => { if (!$('#start').classList.contains('gone')) return; pressPad(i, v / 127); },
  onCC: (cc, v) => {
    if (cc === KNOB_CHARACTER) {
      charTicks += encoderDelta(cc, v);
      if (Math.abs(charTicks) >= STEP_TICKS) { setCharacter(charIndex + Math.sign(charTicks)); charTicks = 0; pond.touch(); }
      return;
    }
    if (v < 64) return;
    if (cc === 25 || cc === 26) pond.bumpScene();            // one scene for now
    else if (cc === 27) { pond.touch(); setPlaying(!seq.playing); }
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
  pond.frame(now, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

load().catch(e => { console.error(e); $('#startBtn').classList.remove('loading'); });
