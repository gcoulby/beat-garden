// Mole band: a grid game (EXTENSIONS.md, game A). Moles pop up out of 16 molehills in time with the
// beat. Bop one while it's up and it sings its note, so bopping them well plays the tune. A ring
// closes in on the hill and lands on the beat, so she can see when. Missed moles just giggle and duck:
// no fail sound, no lives. A round is short (a count-in bar, the tune twice, then the band plays the
// ending) and finishes with one to three stars.
//
// The music is the current sound's: its beat A (drums, chords, bass) plays underneath, and each hill
// is a note of its keys set, low notes bottom left as in keys mode. All art is drawn here.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';
import { Sequencer } from './sequencer.js';
import { stepsFromTracks } from './beat.js';

const INPUT_LAG = 0.015;          // seconds from her hit to the event reaching us
const PERFECT = 0.11;             // seconds either side of the beat that count as spot on
const LEVEL_KEY = 'mole-level', TUNE_KEY = 'mole-tune', SPEED_KEY = 'mole-speed';
// The < > arrows set the game's speed, against the sound's own tempo. The gauge shows it.
export const SPEEDS = [0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3];
const NORMAL = SPEEDS.indexOf(1);

// Bars of a round: 0 count-in, 1-4 the tune, 5-8 the tune again (a few more moles), 9-10 the band
// plays the ending, 11 the last note.
const PLAY_BARS = [1, 5], BAND_BAR = 9, END_BAR = 11, ROUND_BARS = 16;   // bars after the end are empty

// Tunes in major pentatonic steps (0 = the keys set's first pad): [step of 64 (4 bars of 16ths), step, level].
// Level 1 notes fall on beats 1 and 3, level 2 adds beats 2 and 4, level 3 adds some off-beats.
// In a minor key everything moves down one step, which keeps the shape and makes it minor.
const TUNES = [
  { name: 'hop along', end: 5, notes: [
    [0, 5, 1], [4, 6, 2], [8, 7, 1], [12, 8, 2], [14, 7, 3],
    [16, 6, 1], [20, 5, 2], [22, 6, 3], [24, 7, 1],
    [32, 8, 1], [36, 9, 2], [40, 8, 1], [42, 7, 3], [44, 6, 2], [46, 7, 3],
    [48, 6, 1], [52, 4, 2], [54, 3, 3], [56, 5, 1]] },
  { name: 'up the hill', end: 10, notes: [
    [0, 5, 1], [4, 7, 2], [8, 8, 1], [12, 10, 2], [14, 9, 3],
    [16, 10, 1], [20, 12, 2], [22, 10, 3], [24, 9, 1], [28, 8, 2],
    [32, 10, 1], [36, 12, 2], [38, 13, 3], [40, 12, 1], [44, 10, 2], [46, 9, 3],
    [48, 8, 1], [52, 7, 2], [54, 8, 3], [56, 10, 1]] },
  { name: 'wiggle worm', end: 5, notes: [
    [0, 3, 1], [4, 7, 2], [6, 5, 3], [8, 8, 1], [12, 5, 2], [14, 6, 3],
    [16, 7, 1], [20, 4, 2], [24, 5, 1], [28, 3, 2], [30, 4, 3],
    [32, 5, 1], [36, 9, 2], [38, 8, 3], [40, 10, 1], [44, 8, 2], [46, 7, 3],
    [48, 8, 1], [52, 6, 2], [54, 7, 3], [56, 5, 1]] },
  { name: 'climbing roots', end: 5, notes: [
    [0, 3, 1], [2, 4, 3], [4, 5, 2], [8, 7, 1], [10, 6, 3], [12, 5, 2],
    [16, 6, 1], [20, 7, 2], [24, 8, 1], [26, 7, 3], [28, 6, 2],
    [32, 8, 1], [36, 9, 2], [38, 10, 3], [40, 11, 1], [44, 10, 2], [46, 9, 3],
    [48, 8, 1], [52, 7, 2], [54, 6, 3], [56, 5, 1]] },
];
const DRUMS = new Set(['kick', 'snare', 'hat', 'openhat', 'rim', 'snap', 'shaker']);

/** The game's beat: a count-in bar of drums, then the sound's beat A, and a last hit. */
export function backing(project, kit) {
  const spb = project.steps_per_bar || 16, def = project.sequences.A || Object.values(project.sequences)[0];
  const tracks = {};
  for (const [k, v] of Object.entries(def.tracks || {})) {
    const [where, pad] = k.includes(':') ? k.split(':') : [null, k];
    if (where === 'lead' || where === 'keys' || (where && !isNaN(+where))) continue;      // the moles carry the tune
    if (where == null && kit.byPad[pad - 1]?.role === 'melody') continue;
    tracks[k] = v;
  }
  const nb = def.bars || 1, A = stepsFromTracks({ bars: nb, tracks }, spb);
  const bar = (b, keep = () => true) => A.slice(b * spb, (b + 1) * spb).map(list => list.filter(keep).map(h => ({ ...h, vel: h.vel * 0.85 })));
  const steps = [];
  steps.push(...bar((nb - 1) % nb, h => !h.bank && DRUMS.has(kit.byPad[h.pad]?.role)));
  for (let k = 1; k < BAND_BAR; k++) steps.push(...bar((k - 1) % nb));
  for (let k = BAND_BAR; k < END_BAR; k++) steps.push(...bar((k - BAND_BAR + 2) % nb));   // under the tune's bars 3-4
  const first = role => kit.byPad.findIndex(p => p?.role === role && (p.buffer || p.phrase));
  const last = [...Array(spb)].map(() => []);
  for (const [role, vel] of [['kick', 0.9], ['chord', 0.8], ['bass', 0.85]]) { const i = first(role); if (i >= 0) last[0].push({ pad: i, vel, nudge: 0 }); }
  steps.push(...last);
  while (steps.length < ROUND_BARS * spb) steps.push([]);
  return { bars: ROUND_BARS, steps };
}

export class MoleBand {
  constructor(engine, canvas) {
    this.engine = engine;
    this.canvas = canvas;
    this.view = null;
    this.round = null;
    this.onChange = null;          // the round started or ended (main.js updates its button)
    this.seq = null;
    this.onSpeed = null;           // the speed changed (main.js turns the gauge)
    const v = localStorage.getItem(SPEED_KEY);
    this.speed = v == null ? NORMAL : clamp(+v || 0, 0, SPEEDS.length - 1);
  }

  get gameBpm() { return clamp(Math.round(this.bpm * SPEEDS[this.speed]), 40, 170); }

  /** One step slower (-1) or faster (+1). A round playing changes speed from its next step. */
  setSpeed(d) {
    const k = clamp(this.speed + d, 0, SPEEDS.length - 1);
    if (k === this.speed) return;
    this.speed = k;
    localStorage.setItem(SPEED_KEY, String(k));
    if (this.playing) this.retime(this.gameBpm);
    this.onSpeed?.();
  }

  /** Change the tempo mid-round: the beat from its next step, and every mole still to come. */
  retime(bpm) {
    const r = this.round, sq = this.seq;
    const pos = sq.bar * 16 + sq.step, t = sq.nextTime;
    sq.bpm = bpm;
    this.engine.setTempo(bpm);
    r.map.push({ pos, t, sd: sq.stepDur });
    for (const n of r.notes) if (n.pos >= pos && !n.state && !n.sent) n.T = r.at(n.pos);
    r.beat = sq.stepDur * 4;
    r.end = r.at(END_BAR * 16);
    r.bandAt = r.at(BAND_BAR * 16) - r.beat;
    this.windows();
  }

  /** When each mole can be bopped: from half a beat early to most of a beat late, shared fairly
   *  when the same hill comes up twice close together. */
  windows() {
    const r = this.round, beat = r.beat;
    for (let p = 0; p < 16; p++) {
      const mine = r.notes.filter(n => !n.band && n.pad === p).sort((a, b) => a.T - b.T);
      mine.forEach((n, k) => {
        if (n.state) return;
        n.from = Math.max(n.T - beat * 0.5, k ? (mine[k - 1].T + n.T) / 2 : -Infinity);
        n.to = Math.min(n.T + beat * 0.9, k + 1 < mine.length ? (n.T + mine[k + 1].T) / 2 : Infinity);
      });
    }
  }

  get open() { return !!this.view; }
  get playing() { return !!this.round && !this.round.done; }

  /** Show the garden, ready for a round. kit: the sound's home kit; project: its demo project. */
  start({ kit, project, bpm, swing }) {
    this.kit = kit;
    this.keys = kit.setKits?.keys || kit.setKits?.lead || kit;
    this.project = project;
    this.bpm = bpm; this.swing = swing;
    this.minor = /minor/i.test(kit.key || '');
    this.view = new MoleView(this.canvas);
    this.view.setPads(kit);          // each hill in its pad's colour, as on the music screen
    this.round = null;               // waits for play; meanwhile every hill plays its note
  }

  close() {
    this.stop();
    this.view?.destroy();
    this.view = null;
  }

  /** Start a new round (or stop the one playing). */
  toggle() { if (this.playing) this.stop(); else this.begin(); }

  begin() {
    this.stop();
    this.seq ??= new Sequencer(this.engine, { getKit: b => (typeof b === 'string' ? this.kit.setKits?.[b] : b ? null : this.kit) });
    this.seq.load({ bpm: this.gameBpm, swing: this.swing, steps_per_bar: 16 }, { A: backing(this.project, this.kit) });
    this.engine.setTempo(this.gameBpm);
    this.engine.resume();
    this.seq.start();
    const level = clamp(+localStorage.getItem(LEVEL_KEY) || 1, 1, 3);
    const tuneNo = (+localStorage.getItem(TUNE_KEY) || 0) % TUNES.length;
    localStorage.setItem(TUNE_KEY, String(tuneNo + 1));
    const tune = TUNES[tuneNo], shift = this.minor ? -1 : 0;
    const t0 = this.seq.log[0]?.time ?? this.engine.now + 0.05, sd = this.seq.stepDur;
    // Times come from a tempo map (16th steps → audio time), so the speed can change mid-round.
    const map = [{ pos: 0, t: t0, sd }];
    const seg = pos => { let m = map[0]; for (const x of map) if (x.pos <= pos) m = x; return m; };
    const at = pos => { const m = seg(pos); return m.t + (pos - m.pos) * m.sd + (pos % 2 ? (this.swing - 0.5) * 2 * m.sd : 0); };
    const posAt = t => { let m = map[0]; for (const x of map) if (x.t <= t) m = x; return m.pos + (t - m.t) / m.sd; };
    const pad = d => clamp(d + shift, 0, 15);
    const notes = [], note = (pos, d, band, last) => notes.push({ pos, T: at(pos), pad: pad(d), band, state: null, ...(last ? { last } : {}) });
    PLAY_BARS.forEach((b0, pass) => {
      const lv = Math.min(3, level + pass);
      for (const [st, d, l] of tune.notes) if (l <= lv) note(b0 * 16 + st, d, false);
    });
    for (const [st, d] of tune.notes) if (st >= 32) note(BAND_BAR * 16 + st - 32, d, true);
    note(END_BAR * 16, tune.end, true, true);
    this.round = { t0, beat: sd * 4, map, at, posAt, notes, level, tune: tune.name, end: at(END_BAR * 16), bandAt: at(BAND_BAR * 16) - sd * 4, done: false, stars: 0 };
    this.windows();
    this.view.round = this.round;
    this.view.stars = null;
    this.onChange?.();
  }

  stop() {
    if (this.seq?.playing) this.halt(true);
    if (this.round && !this.round.done) { this.round.done = true; this.round.stopped = true; this.view && (this.view.round = null); this.onChange?.(); }
  }

  /** Stop the beat. A finished round lets its last note ring. */
  halt(cut) {
    if (cut) this.seq.stop();
    else { this.seq.playing = false; this.seq.worker.postMessage(0); }
  }

  get heard() { return this.engine.now - this.engine.latency; }

  hit(i, vel = 0.9) {
    if (!this.view) return;
    const r = this.round;
    this.view.touch();
    if (!this.playing || r.posAt(this.heard) < 12) {
      // Between rounds (and during the count-in) every hill sings its note.
      if (!this.playing) { this.play(i, vel); this.view.bop(i, false); }
      else this.view.puff(i);
      return;
    }
    const H = this.engine.now - this.engine.latency - INPUT_LAG;
    let best = null;
    for (const n of r.notes) if (!n.band && !n.state && n.pad === i && H >= n.from && H <= n.to && (!best || Math.abs(H - n.T) < Math.abs(H - best.T))) best = n;
    if (!best) { this.view.puff(i); return; }
    const perfect = Math.abs(H - best.T) < PERFECT;
    best.state = perfect ? 'perfect' : 'hit';
    this.play(i, Math.max(0.6, vel));
    this.view.bop(i, perfect);
  }

  play(i, vel, when = 0) { return this.engine.play(this.keys, i, when, vel); }

  frame(now, dt) {
    const v = this.view;
    if (!v) return;
    const r = this.round;
    if (r && !r.done) {
      const heard = this.heard, ahead = this.engine.now + 0.25;
      for (const n of r.notes) {
        if (n.band) {
          if (!n.sent && n.T < ahead) { n.sent = true; this.play(n.pad, n.last ? 0.85 : 0.75, n.T); }
          if (!n.shown && n.T <= heard) { n.shown = true; v.bop(n.pad, false, true); }
        } else if (!n.state && heard - INPUT_LAG > n.to) { n.state = 'miss'; v.giggle(n.pad); }
      }
      if (heard > r.end + 0.4) this.finish();
    }
    v.heard = this.heard;
    v.frame(now, dt);
  }

  finish() {
    const r = this.round;
    r.done = true;
    this.halt(false);
    const play = r.notes.filter(n => !n.band), got = play.filter(n => n.state === 'hit' || n.state === 'perfect').length;
    const frac = play.length ? got / play.length : 0;
    r.stars = frac >= 0.85 ? 3 : frac >= 0.6 ? 2 : 1;
    // Three stars: a few more moles next time. One star: a few less.
    const lv = clamp(r.level + (r.stars === 3 ? 1 : r.stars === 1 ? -1 : 0), 1, 3);
    localStorage.setItem(LEVEL_KEY, String(lv));
    // Each star rings out on a rising note of the keys set.
    const shift = this.minor ? -1 : 0, t = this.engine.now + 0.35;
    for (let k = 0; k < r.stars; k++) this.play(clamp([5, 7, 10][k] + shift, 0, 15), 0.7, t + k * 0.4);
    this.view.stars = { n: r.stars, at: this.heard + 0.35 + this.engine.latency, gap: 0.4 };
    this.onChange?.();
  }

  padAt(x, y) { return this.view ? this.view.padAt(x, y) : -1; }
}

// ------------------------------------------------------------------ the picture
const FUR = hexRgb('#6d5a63'), FUR_DARK = hexRgb('#4a3b43'), BELLY = hexRgb('#9c8790'), PINK = hexRgb('#ff9fb4'), DIRT = hexRgb('#8a5a35');

export class MoleView extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.heard = 0;
    this.round = null;
    this.stars = null;
    this.parts = [];
    this.moles = [...Array(16)].map(() => ({ up: 0, vel: 0, bop: -9, giggle: -9, puff: -9, perfect: false, band: false, peekAt: 0, peekUntil: -1 }));
    const r = rand(77);
    this.nextPeek = 2;
    this.flowers = [...Array(26)].map(() => ({ x: r(), y: r(), c: ['#ffffff', '#ffd23f', '#ff8fab', '#b39dff', '#ff7a59'][Math.floor(r() * 5)], s: 0.7 + r() * 0.6, p: r() * TAU }));
    this.clouds = [...Array(3)].map((_, k) => ({ x: r(), y: 0.2 + r() * 0.5, s: 0.7 + r() * 0.5, sp: 0.006 + r() * 0.006 }));
    this.start();
  }

  layout() {
    super.layout();
    this.s = this.cell * 0.42;                         // a mole's width
    this.holes = this.pads.map(p => ({ x: p.x, y: p.y + this.cell * 0.2 }));
    this.buildBackground();
    this.buildHill();
  }

  bop(i, perfect, band = false) {
    const m = this.moles[i], t = this.heard;
    m.bop = t; m.perfect = perfect; m.band = band; m.giggle = -9;
    const h = this.holes[i], s = this.s, col = this.colours[i];
    this.parts.push({ kind: 'note', x: h.x + s * 0.5, y: h.y - s * 1.6, vx: s * (0.4 + Math.random() * 0.5), vy: -s * 2.2, t, life: 1.1, col });
    if (perfect) for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.45; this.parts.push({ kind: 'star', x: h.x, y: h.y - s * 1.2, vx: Math.cos(a) * s * 3.2, vy: Math.sin(a) * s * 3.2, t, life: 0.7, col: '#ffe066' }); }
    this.crumbs(i, 4);
  }
  giggle(i) { this.moles[i].giggle = this.heard; }
  puff(i) { this.moles[i].puff = this.heard; this.crumbs(i, 6); }
  crumbs(i, n) {
    const h = this.holes[i], s = this.s;
    for (let k = 0; k < n; k++) this.parts.push({ kind: 'dirt', x: h.x + (Math.random() - 0.5) * s, y: h.y, vx: (Math.random() - 0.5) * s * 4, vy: -s * (1.5 + Math.random() * 2), t: this.heard, life: 0.6, col: rgb(shade(DIRT, Math.random() * 0.3 - 0.15)) });
  }

  // ------------------------------------------------------------------ cached pieces
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // a sunny sky above a garden fence, and the lawn in mown stripes
    const horizon = Math.max(60, this.gy + this.cell * 0.15);
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#6ec3f4'); sky.addColorStop(1, '#bfe8ff');
    g.fillStyle = sky; g.fillRect(0, 0, w, horizon);
    const lawn = g.createLinearGradient(0, horizon, 0, h);
    lawn.addColorStop(0, '#7ccf5a'); lawn.addColorStop(1, '#4fa83f');
    g.fillStyle = lawn; g.fillRect(0, horizon, w, h - horizon);
    const stripe = this.cell * 0.55;
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = -h; x < w; x += stripe * 2) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + stripe, h); g.lineTo(x + stripe + (h - horizon) * 0.35, horizon); g.lineTo(x + (h - horizon) * 0.35, horizon); g.fill(); }
    // the fence
    const fh = Math.min(46, horizon * 0.6), fy = horizon - fh;
    g.fillStyle = '#f3e6cf'; g.strokeStyle = '#cdb994'; g.lineWidth = 2;
    g.fillRect(0, fy + fh * 0.25, w, fh * 0.14); g.fillRect(0, fy + fh * 0.62, w, fh * 0.14);
    for (let x = 6; x < w; x += 26) { g.beginPath(); g.moveTo(x, horizon); g.lineTo(x, fy + 6); g.lineTo(x + 8, fy); g.lineTo(x + 16, fy + 6); g.lineTo(x + 16, horizon); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = 'rgba(40,90,30,0.25)'; g.fillRect(0, horizon - 3, w, 6);
    // tufts of grass
    const r = rand(5);
    for (let k = 0; k < 260; k++) {
      const x = r() * w, y = horizon + r() * (h - horizon);
      g.strokeStyle = rgb(mix(hexRgb('#3f8f32'), hexRgb('#9be37a'), r()), 0.7); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 1, y - 4, x + (r() - 0.5) * 6, y - 6 - r() * 5); g.stroke();
    }
    // bushes at the sides
    for (const side of [0, 1]) for (let k = 0; k < 3; k++) {
      const x = side ? w - 10 - r() * 40 : 10 + r() * 40, y = horizon + 30 + k * (h - horizon) * 0.3 + r() * 30, rr = 26 + r() * 18;
      g.fillStyle = '#3d8a3a'; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.arc(x + rr * 0.7, y + 6, rr * 0.8, 0, TAU); g.arc(x - rr * 0.7, y + 8, rr * 0.75, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.45, 0, TAU); g.fill();
    }
    this.horizon = horizon;
    this.bg = cv;
  }

  /** One molehill, drawn once: the mound and hole behind the mole, and the lip in front of it. */
  buildHill() {
    const s = this.s, W = s * 3, H = s * 1.8, dpr = this.dpr;
    const make = draw => { const c = document.createElement('canvas'); c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr); const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(W / 2, H * 0.45); draw(g); return c; };
    const hrx = s * 0.6, hry = s * 0.19;
    this.hillBack = make(g => {
      g.fillStyle = 'rgba(20,60,20,0.25)'; g.beginPath(); g.ellipse(0, s * 0.36, s * 1.12, s * 0.36, 0, 0, TAU); g.fill();
      const mg = g.createRadialGradient(-s * 0.3, -s * 0.2, s * 0.1, 0, s * 0.1, s * 1.3);
      mg.addColorStop(0, rgb(shade(DIRT, 0.25))); mg.addColorStop(0.7, rgb(DIRT)); mg.addColorStop(1, rgb(shade(DIRT, -0.3)));
      g.fillStyle = mg; g.beginPath(); g.ellipse(0, s * 0.15, s * 1.02, s * 0.42, 0, 0, TAU); g.fill();
      const r = rand(9);
      for (let k = 0; k < 14; k++) { g.fillStyle = rgb(shade(DIRT, r() * 0.4 - 0.2)); g.beginPath(); g.arc((r() - 0.5) * s * 1.7, s * 0.18 + (r() - 0.5) * s * 0.5, s * (0.04 + r() * 0.05), 0, TAU); g.fill(); }
      g.fillStyle = '#2a1a12'; g.beginPath(); g.ellipse(0, 0, hrx, hry, 0, 0, TAU); g.fill();
    });
    this.hillFront = make(g => {
      g.fillStyle = rgb(shade(DIRT, 0.12));
      g.beginPath(); g.ellipse(0, 0, hrx, hry, 0, 0, Math.PI); g.ellipse(0, s * 0.04, hrx * 1.3, hry * 1.7, 0, Math.PI, 0, true); g.fill();
    });
    this.hillW = W; this.hillH = H; this.hrx = hrx; this.hry = hry;
  }

  // ------------------------------------------------------------------ each frame
  frame(now, dt) {
    const g = this.g, t = this.heard, r = this.round;
    const ph = r && !r.done ? ((r.posAt(t) / 4) % 1 + 1) % 1 : (now * 0.8) % 1;
    const bob = r && !r.done && t > r.t0 ? (1 - ph) ** 3 : 0;
    g.drawImage(this.bg, 0, 0, this.w, this.h);
    this.drawSky(now, bob);
    this.updateMoles(now, dt, t, r);
    // hills and moles, back row first
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawHill(row * 4 + col, now, t, r, bob);
    this.drawParts(t, dt);
    this.drawSongLine(t, r);
    if (r && !r.done && r.posAt(t) < 16) this.drawCountIn(t, r);
    if (this.stars) this.drawStars(t);
  }

  drawSky(now, bob) {
    const g = this.g, H = this.horizon;
    // the sun, top right, pulsing a little with the beat
    const sx = this.w - 70, sy = Math.min(H * 0.45, 44), sr = 22 + bob * 3;
    g.fillStyle = 'rgba(255,236,140,0.35)'; g.beginPath(); g.arc(sx, sy, sr * 1.6, 0, TAU); g.fill();
    g.fillStyle = '#ffe066'; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    for (const c of this.clouds) {
      const x = ((c.x + now * c.sp) % 1.2 - 0.1) * this.w, y = c.y * H * 0.8, k = 14 * c.s;
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x, y, k, 0, TAU); g.arc(x + k, y + 3, k * 0.8, 0, TAU); g.arc(x - k, y + 4, k * 0.7, 0, TAU); g.fill();
    }
    // flowers along the lawn's edges (outside the grid)
    for (const f of this.flowers) {
      const left = f.x < 0.5, x = left ? f.x * 2 * Math.max(0, this.gx - 20) + 10 : this.w - 10 - (f.x - 0.5) * 2 * Math.max(0, this.gx - 20);
      const y = H + 20 + f.y * (this.h - H - 40), k = 5 * f.s * (1 + bob * 0.15);
      g.strokeStyle = '#2f7a2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + k * 2.2); g.lineTo(x + Math.sin(now + f.p) * 2, y); g.stroke();
      g.fillStyle = f.c; for (let p = 0; p < 5; p++) { const a = p / 5 * TAU + f.p; g.beginPath(); g.arc(x + Math.cos(a) * k * 0.7, y + Math.sin(a) * k * 0.7, k * 0.55, 0, TAU); g.fill(); }
      g.fillStyle = '#ffcf3f'; g.beginPath(); g.arc(x, y, k * 0.4, 0, TAU); g.fill();
    }
  }

  /** Where each mole wants to be: up for its note, down otherwise, with a springy pop. */
  updateMoles(now, dt, t, r) {
    const live = r && !r.done, beat = r?.beat || 0.75;
    const due = Array(16).fill(0);
    if (live) for (const n of r.notes) {
      if (n.band || n.state) continue;
      if (t > n.T - beat && t < n.to) due[n.pad] = Math.max(due[n.pad], t >= n.T ? 1 : 0.2 + 0.8 * clamp((t - (n.T - beat)) / beat, 0, 1) ** 2);
    }
    const band = live && t > r.bandAt;   // the band comes out a beat before its turn
    if (!live && now > this.nextPeek) {
      // between rounds, a mole now and then peeks out and looks around
      const m = this.moles[Math.floor(Math.random() * 16)];
      if (t - m.bop > 1) { m.peekAt = t; m.peekUntil = t + 1.4; }
      this.nextPeek = now + 1.2 + Math.random() * 2.2;
    }
    this.moles.forEach((m, i) => {
      let want = due[i];
      const sinceBop = t - m.bop, sinceGig = t - m.giggle;
      if (sinceBop < 0.45) want = Math.max(want, 1.12);
      else if (sinceGig < 0.6) want = Math.max(want, 0.8);
      if (band) want = Math.max(want, 0.42);
      if (!live && t < m.peekUntil) want = Math.max(want, 0.5);
      if (this.stars && t > this.stars.at - 0.3) want = Math.max(want, 0.75);
      // a spring: quick to pop, quick to duck
      m.vel += ((want - m.up) * 260 - m.vel * 22) * dt;
      m.up = clamp(m.up + m.vel * dt, -0.05, 1.3);
      m.band = band || (m.band && sinceBop < 0.5);
    });
  }

  drawHill(i, now, t, r, bob) {
    const g = this.g, h = this.holes[i], s = this.s, m = this.moles[i], col = this.colours[i], C = hexRgb(col);
    const sinceBop = t - m.bop, glow = Math.max(0, 1 - sinceBop / 0.5);
    // the pad's colour glows around the hill, brighter when it sings
    const tint = this.tinted(i), R = this.cell * (0.55 + glow * 0.15);
    g.globalAlpha = 0.35 + glow * 0.5; g.drawImage(tint, h.x - R, h.y - R * 0.75, R * 2, R * 1.5); g.globalAlpha = 1;
    const puffK = Math.max(0, 1 - (t - m.puff) / 0.25);
    const wob = puffK * Math.sin((t - m.puff) * 60) * s * 0.06;
    g.drawImage(this.hillBack, h.x - this.hillW / 2 + wob, h.y - this.hillH * 0.45, this.hillW, this.hillH);
    // the hole's rim, in the pad's colour
    g.strokeStyle = rgb(C, 0.95); g.lineWidth = s * 0.1;
    g.beginPath(); g.ellipse(h.x, h.y, this.hrx * 1.08, this.hry * 1.25, 0, Math.PI, TAU); g.stroke();
    // the ring that closes in and lands on the beat
    if (r && !r.done) for (const n of r.notes) {
      if (n.band || n.state || n.pad !== i) continue;
      const p = (t - (n.T - r.beat)) / r.beat;
      if (p < 0 || t > n.to) continue;
      const k = p < 1 ? 1 + 2.2 * (1 - p) ** 1.5 : 1 + 0.08 * Math.sin(now * 14);
      g.strokeStyle = p < 1 ? rgb(shade(C, 0.5), 0.25 + 0.7 * p) : 'rgba(255,255,255,0.95)';
      g.lineWidth = s * (p < 1 ? 0.08 : 0.12);
      g.beginPath(); g.ellipse(h.x, h.y, this.hrx * 1.25 * k, this.hry * 1.6 * k, 0, 0, TAU); g.stroke();
    }
    if (m.up > 0.02) {
      g.save();
      g.beginPath(); g.rect(h.x - s * 2, h.y - s * 4, s * 4, s * 4); g.moveTo(h.x + this.hrx, h.y); g.ellipse(h.x, h.y, this.hrx, this.hry, 0, 0, Math.PI); g.clip();
      this.drawMole(i, h.x, h.y, m, t, bob);
      g.restore();
    }
    g.drawImage(this.hillFront, h.x - this.hillW / 2 + wob, h.y - this.hillH * 0.45, this.hillW, this.hillH);
    g.strokeStyle = rgb(C, 0.95); g.lineWidth = s * 0.1;
    g.beginPath(); g.ellipse(h.x, h.y, this.hrx * 1.08, this.hry * 1.25, 0, 0, Math.PI); g.stroke();
    if (m.up > 0.55) this.drawPaws(h.x, h.y, s, m);
  }

  drawMole(i, x, y, m, t, bob) {
    const g = this.g, s = this.s, up = Math.min(m.up, 1.3);
    const sinceBop = t - m.bop, sinceGig = t - m.giggle;
    const giggling = sinceGig < 0.6, singing = sinceBop < 0.45;
    const shake = giggling ? Math.sin(sinceGig * 45) * s * 0.05 : 0;
    const squash = singing ? 1 + 0.12 * Math.sin(Math.min(1, sinceBop / 0.45) * Math.PI) : 1;
    const bh = s * 1.55, top = y - up * s * 1.3 - (m.band ? bob * s * 0.06 : 0), cx = x + shake;
    g.save(); g.translate(cx, top + bh / 2); g.scale(1 / squash ** 0.5, squash); g.translate(-cx, -(top + bh / 2));
    // the body, velvety grey-brown with a lighter tummy
    const bg = g.createLinearGradient(cx - s / 2, 0, cx + s / 2, 0);
    bg.addColorStop(0, rgb(FUR_DARK)); bg.addColorStop(0.45, rgb(FUR)); bg.addColorStop(1, rgb(FUR_DARK));
    g.fillStyle = bg; g.beginPath(); g.roundRect(cx - s / 2, top, s, bh, [s * 0.5, s * 0.5, s * 0.25, s * 0.25]); g.fill();
    g.fillStyle = rgb(BELLY, 0.6); g.beginPath(); g.ellipse(cx, top + bh * 0.72, s * 0.3, s * 0.42, 0, 0, TAU); g.fill();
    // face
    const ey = top + s * 0.42, nose = top + s * 0.62;
    g.strokeStyle = '#1b1418'; g.fillStyle = '#1b1418'; g.lineWidth = s * 0.06; g.lineCap = 'round';
    if (m.band && !giggling) {
      // band moles wear little sunglasses
      g.fillStyle = '#1b1418'; g.beginPath(); g.roundRect(cx - s * 0.36, ey - s * 0.09, s * 0.3, s * 0.18, s * 0.06); g.roundRect(cx + s * 0.06, ey - s * 0.09, s * 0.3, s * 0.18, s * 0.06); g.fill();
      g.fillRect(cx - s * 0.08, ey - s * 0.05, s * 0.16, s * 0.04);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(cx - s * 0.3, ey - s * 0.06, s * 0.07, s * 0.04); g.fillRect(cx + s * 0.12, ey - s * 0.06, s * 0.07, s * 0.04);
    } else if (giggling) {
      // eyes squeezed shut with giggles: > <
      for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * s * 0.26, ey - s * 0.06); g.lineTo(cx + d * s * 0.16, ey); g.lineTo(cx + d * s * 0.26, ey + s * 0.06); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = s * 0.05;
      for (const d of [-1, 1]) for (let k = 0; k < 2; k++) { const a = -0.6 + k * 0.5; g.beginPath(); g.moveTo(cx + d * s * (0.62 + k * 0.04), top + s * (0.25 + k * 0.18)); g.lineTo(cx + d * s * (0.78 + k * 0.04), top + s * (0.18 + k * 0.18 + a * 0.05)); g.stroke(); }
    } else if (singing) {
      for (const d of [-1, 1]) { g.beginPath(); g.arc(cx + d * s * 0.2, ey + s * 0.03, s * 0.07, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    } else {
      const blink = (t * 0.7 + i * 0.37) % 4 < 0.08;
      for (const d of [-1, 1]) { if (blink) { g.beginPath(); g.moveTo(cx + d * s * 0.26, ey); g.lineTo(cx + d * s * 0.14, ey); g.stroke(); } else { g.beginPath(); g.arc(cx + d * s * 0.2, ey, s * 0.06, 0, TAU); g.fill(); g.fillStyle = 'white'; g.beginPath(); g.arc(cx + d * s * 0.2 + s * 0.02, ey - s * 0.02, s * 0.02, 0, TAU); g.fill(); g.fillStyle = '#1b1418'; } }
    }
    // rosy cheeks, whiskers, a big pink nose and a mouth
    g.fillStyle = rgb(PINK, 0.45); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * s * 0.3, nose + s * 0.02, s * 0.09, s * 0.06, 0, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = s * 0.02;
    for (const d of [-1, 1]) for (const a of [-0.15, 0.12]) { g.beginPath(); g.moveTo(cx + d * s * 0.12, nose + s * 0.03); g.lineTo(cx + d * s * 0.52, nose + s * (0.03 + a)); g.stroke(); }
    g.fillStyle = rgb(PINK); g.beginPath(); g.ellipse(cx, nose, s * 0.13, s * 0.1, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(cx - s * 0.04, nose - s * 0.04, s * 0.04, s * 0.025, 0, 0, TAU); g.fill();
    g.fillStyle = '#4a1f2c';
    if (singing || giggling) { g.beginPath(); g.ellipse(cx, nose + s * 0.2, s * (singing ? 0.09 : 0.07), s * (singing ? 0.1 : 0.06), 0, 0, TAU); g.fill(); }
    else { g.strokeStyle = '#4a1f2c'; g.lineWidth = s * 0.035; g.beginPath(); g.arc(cx, nose + s * 0.1, s * 0.07, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    // a woolly hat in the pad's colour
    const C = hexRgb(this.colours[i]);
    g.fillStyle = rgb(C); g.beginPath(); g.ellipse(cx, top + s * 0.14, s * 0.42, s * 0.26, 0, Math.PI, TAU); g.fill();
    g.fillStyle = rgb(shade(C, -0.2)); g.beginPath(); g.roundRect(cx - s * 0.44, top + s * 0.1, s * 0.88, s * 0.12, s * 0.06); g.fill();
    g.fillStyle = rgb(shade(C, 0.6)); g.beginPath(); g.arc(cx, top - s * 0.14, s * 0.09, 0, TAU); g.fill();
    g.restore();
  }

  drawPaws(x, y, s, m) {
    const g = this.g, k = clamp((m.up - 0.55) / 0.4, 0, 1);
    g.globalAlpha = k;
    for (const d of [-1, 1]) {
      const px = x + d * s * 0.45, py = y + this.hry * 0.6;
      g.fillStyle = rgb(PINK); g.beginPath(); g.ellipse(px, py, s * 0.16, s * 0.1, d * 0.3, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = s * 0.03; g.lineCap = 'round';
      for (let c = -1; c <= 1; c++) { g.beginPath(); g.moveTo(px + c * s * 0.07, py + s * 0.05); g.lineTo(px + c * s * 0.08, py + s * 0.12); g.stroke(); }
    }
    g.globalAlpha = 1;
  }

  drawParts(t, dt) {
    const g = this.g, s = this.s;
    this.parts = this.parts.filter(p => t - p.t < p.life);
    for (const p of this.parts) {
      const a = (t - p.t) / p.life;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'dirt') { p.vy += s * 14 * dt; g.fillStyle = p.col; g.globalAlpha = 1 - a; g.beginPath(); g.arc(p.x, p.y, s * 0.06, 0, TAU); g.fill(); }
      else if (p.kind === 'note') { p.vx *= 0.97; p.vy *= 0.96; g.globalAlpha = 1 - a * a; this.drawNote(p.x + Math.sin(a * 9) * s * 0.1, p.y, s * 0.36, p.col); }
      else { p.vx *= 0.9; p.vy *= 0.9; g.globalAlpha = 1 - a; this.drawStar(p.x, p.y, s * 0.16 * (1 - a * 0.5), p.col); }
    }
    g.globalAlpha = 1;
  }

  drawNote(x, y, k, col) {
    const g = this.g;
    g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = k * 0.08;
    g.beginPath(); g.ellipse(x, y, k * 0.32, k * 0.24, -0.4, 0, TAU); g.fill(); g.stroke();
    g.fillRect(x + k * 0.22, y - k * 0.95, k * 0.1, k * 0.95);
    g.beginPath(); g.moveTo(x + k * 0.32, y - k * 0.95); g.quadraticCurveTo(x + k * 0.75, y - k * 0.7, x + k * 0.55, y - k * 0.35); g.lineTo(x + k * 0.32, y - k * 0.6); g.fill();
  }

  drawStar(x, y, r, col, line) {
    const g = this.g;
    g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
    if (col) { g.fillStyle = col; g.fill(); }
    if (line) { g.strokeStyle = line; g.lineWidth = r * 0.12; g.lineJoin = 'round'; g.stroke(); }
  }

  /** The tune as a row of dots across the top: gold for each mole bopped. */
  drawSongLine(t, r) {
    if (!r) return;
    const g = this.g, play = r.notes.filter(n => !n.band);
    if (!play.length) return;
    const L = this.hudLeft || 0, R = this.w - 110, gap = clamp((R - L - 40) / play.length, 4, 16), x0 = (L + R) / 2 - gap * (play.length - 1) / 2, y = 22;
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.roundRect(x0 - 14, y - 11, gap * (play.length - 1) + 28, 22, 11); g.fill();
    play.forEach((n, k) => {
      const x = x0 + k * gap;
      if (n.state === 'perfect') this.drawStar(x, y, 7, '#ffd23f', 'rgba(120,80,0,0.5)');
      else if (n.state === 'hit') { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
      else if (n.state === 'miss') { g.fillStyle = 'rgba(60,80,60,0.35)'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
      else { g.fillStyle = t > n.T - r.beat ? 'white' : 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill(); }
    });
  }

  /** Four dots that light up on the count-in beats. */
  drawCountIn(t, r) {
    const g = this.g, b4 = r.posAt(t) / 4, k = Math.floor(b4), y = 56, R = 11;
    for (let b = 0; b < 4; b++) {
      const x = this.w / 2 + (b - 1.5) * R * 3.2, on = b <= k && t >= r.t0, pop = on && b === k ? 1 + 0.4 * (1 - (b4 - k)) : 1;
      g.fillStyle = on ? '#ffe066' : 'rgba(255,255,255,0.55)';
      g.strokeStyle = 'rgba(80,60,0,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, R * pop, 0, TAU); g.fill(); g.stroke();
    }
  }

  /** The end of a round: one to three big stars, each popping in on its note. */
  drawStars(t) {
    const st = this.stars, g = this.g, R = Math.min(this.cell * 0.42, 70), cx = this.w / 2, cy = this.gy + this.cell * 1.55;
    const shown = clamp((t - st.at) / 0.25, 0, 1);
    if (shown <= 0) return;
    g.globalAlpha = shown * 0.9; g.fillStyle = 'rgba(30,60,40,0.55)';
    g.beginPath(); g.roundRect(cx - R * 4, cy - R * 1.5, R * 8, R * 3, R * 0.8); g.fill();
    g.globalAlpha = 1;
    for (let k = 0; k < 3; k++) {
      const x = cx + (k - 1) * R * 2.5, y = cy + (k === 1 ? -R * 0.25 : 0), at = st.at + k * st.gap, a = t - at;
      if (k < st.n && a > 0) {
        const pop = a < 0.3 ? 1 + 0.5 * Math.sin(a / 0.3 * Math.PI) : 1;
        this.drawStar(x, y, R * pop, '#ffd23f', '#b07a00');
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(x - R * 0.2, y - R * 0.25, R * 0.18, R * 0.09, -0.5, 0, TAU); g.fill();
      } else this.drawStar(x, y, R, 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0.5)');
    }
  }
}
