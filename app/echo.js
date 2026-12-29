// Echo frogs: a copy-me game (EXTENSIONS.md, game B). Frogs on lily pads sing a short phrase, each
// one jumping up as it sings. Then it's her turn: she plays it back on the pads. Get it right and the
// phrase grows by one note. A wrong pad just makes the frogs sing it again (after two goes the next
// frog glows, as a hint). No fail sound, no lives. It starts with 4 frogs awake in the middle of the
// pond, wakes 8 at five notes and all 16 at eight. Her longest phrase is kept, and she can put it
// into sequence D of the sound she came from.
//
// Each frog sings a note of the current sound's keys set, low notes bottom left as in keys mode.
// All art is drawn here.
import { SceneView, TAU, clamp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';
import { SPEEDS } from './moles.js';

const SPEED_KEY = 'echo-speed', BEST_KEY = 'echo-best';
const NORMAL = SPEEDS.indexOf(1);
const START_LEN = 2;
const POOLS = [[5, 6, 9, 10], [4, 5, 6, 7, 8, 9, 10, 11], [...Array(16).keys()]];
const poolFor = len => POOLS[len >= 8 ? 2 : len >= 5 ? 1 : 0];
const WAIT = 9;            // seconds of nothing on her turn before the frogs sing it again

export class EchoFrogs {
  constructor(engine, canvas) {
    this.engine = engine;
    this.canvas = canvas;
    this.view = null;
    this.round = null;
    this.onChange = null;
    this.onSpeed = null;
    this.onBest = null;            // a new longest phrase (main.js shows the keep button)
    const v = localStorage.getItem(SPEED_KEY);
    this.speed = v == null ? NORMAL : clamp(+v || 0, 0, SPEEDS.length - 1);
    try { this.best = JSON.parse(localStorage.getItem(BEST_KEY)) || null; } catch { this.best = null; }
  }

  get gameBpm() { return clamp(Math.round(this.bpm * SPEEDS[this.speed]), 50, 160); }
  get gap() { return 60 / this.gameBpm; }
  setSpeed(d) {
    const k = clamp(this.speed + d, 0, SPEEDS.length - 1);
    if (k === this.speed) return;
    this.speed = k;
    localStorage.setItem(SPEED_KEY, String(k));
    this.onSpeed?.();
  }

  get open() { return !!this.view; }
  get playing() { return !!this.round; }
  get heard() { return this.engine.now - this.engine.latency; }

  start({ kit, bpm }) {
    this.kit = kit;
    this.keys = kit.setKits?.keys || kit.setKits?.lead || kit;
    this.keysSlot = kit.setKits?.keys ? 'keys' : kit.setKits?.lead ? 'lead' : null;
    this.bpm = bpm;
    this.minor = /minor/i.test(kit.key || '');
    this.view = new EchoView(this.canvas);
    this.view.setPads(kit);
    this.view.awake = new Set(POOLS[0]);
    this.round = null;
  }
  close() { this.stop(); this.view?.destroy(); this.view = null; }
  toggle() { if (this.playing) this.stop(); else this.begin(); }

  begin() {
    this.engine.resume();
    const pool = poolFor(START_LEN), phrase = [];
    while (phrase.length < START_LEN) phrase.push(this.pick(pool, phrase));
    this.round = { phrase, k: 0, misses: 0, phase: 'wait', at: this.heard + 0.4, events: [], turnAt: 0 };
    this.view.round = this.round;
    this.view.awake = new Set(pool);
    this.onChange?.();
  }
  stop() {
    if (!this.round) return;
    this.round = null;
    if (this.view) this.view.round = null;
    this.onChange?.();
  }

  /** A next note: from the frogs awake, never three of the same in a row, and not too big a leap. */
  pick(pool, phrase) {
    const last = phrase[phrase.length - 1];
    let opts = pool.filter(p => !(p === last && phrase[phrase.length - 2] === last));
    if (last != null && pool.length > 4) opts = opts.filter(p => Math.abs(p - last) <= 6);
    return opts[Math.floor(Math.random() * opts.length)];
  }

  /** The frogs sing the phrase, one note a beat. */
  sing() {
    const r = this.round, t0 = this.engine.now + 0.15, gap = this.gap;
    r.events = r.phrase.map((pad, k) => {
      const T = t0 + k * gap;
      this.play(pad, 0.8, T);
      return { pad, T, shown: false };   // audio time: shown when heard
    });
    r.phase = 'listen';
    r.at = r.events[r.events.length - 1].T + gap * 0.6;
  }

  play(i, vel, when = 0) { return this.engine.play(this.keys, i, when, vel); }

  hit(i, vel = 0.9) {
    if (!this.view) return;
    this.view.touch();
    this.play(i, Math.max(0.5, vel));         // the sound fires on the hit, always
    const r = this.round;
    if (!r || r.phase !== 'turn') { this.view.sing(i, this.heard, true); return; }
    r.turnAt = this.heard;
    if (i === r.phrase[r.k]) {
      this.view.sing(i, this.heard, true);
      r.k++;
      if (r.k === r.phrase.length) this.success();
    } else {
      this.view.oops(i, this.heard);
      r.misses++;
      r.phase = 'wait'; r.at = this.heard + 1.0; r.k = 0;
    }
  }

  success() {
    const r = this.round, len = r.phrase.length;
    if (!this.best || len > this.best.len) {
      this.best = { len, phrase: r.phrase.slice(), slot: this.keysSlot, kept: false };
      localStorage.setItem(BEST_KEY, JSON.stringify(this.best));
      this.onBest?.();
    }
    // the awake frogs cheer on a little rising run
    const shift = this.minor ? -1 : 0, t = this.engine.now + 0.25;
    [5, 7, 10].forEach((d, k) => this.play(clamp(d + shift, 0, 15), 0.55, t + k * 0.12));
    this.view.cheer(this.heard + 0.25);
    const pool = poolFor(len + 1);
    r.phrase.push(this.pick(pool, r.phrase));
    this.view.awake = new Set(pool);
    r.k = 0; r.misses = 0;
    r.phase = 'wait'; r.at = this.heard + 1.5;
  }

  /** She kept her best phrase in a sequence. */
  markKept() { if (this.best) { this.best.kept = true; localStorage.setItem(BEST_KEY, JSON.stringify(this.best)); } }

  frame(now, dt) {
    const v = this.view;
    if (!v) return;
    const r = this.round, t = this.heard;
    if (r) {
      if (r.phase === 'wait' && t >= r.at) this.sing();
      else if (r.phase === 'listen') {
        for (const e of r.events) if (!e.shown && t >= e.T) { e.shown = true; v.sing(e.pad, t, false); }
        if (t >= r.at) { r.phase = 'turn'; r.turnAt = t; r.k = 0; }
      } else if (r.phase === 'turn' && t - r.turnAt > WAIT) { r.phase = 'wait'; r.at = t; r.k = 0; }
    }
    v.heard = t;
    v.hint = r && r.phase === 'turn' && r.misses >= 2 ? r.phrase[r.k] : -1;
    v.frame(now, dt);
  }

  padAt(x, y) { return this.view ? this.view.padAt(x, y) : -1; }
}

/** Steps for sequence D's keys track: her phrase on eighth notes from the top of the bar. */
export function phraseSteps(phrase, totalSteps) {
  const out = [];
  phrase.forEach((pad, k) => { const step = k * 2; if (step < totalSteps) out.push({ step, pad }); });
  return out;
}

// ------------------------------------------------------------------ the picture
const FROG = hexRgb('#5cb85c'), FROG_DARK = hexRgb('#3d8b40'), BELLY = hexRgb('#d8f0b0'), WATER = hexRgb('#1d5c6e');

class EchoView extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.heard = 0;
    this.round = null;
    this.hint = -1;
    this.awake = new Set();
    this.frogs = [...Array(16)].map((_, i) => ({ sing: -9, mine: false, oops: -9, cheer: -9, wake: 0, look: 0 }));
    this.parts = [];
    this.ripples = [];
    const r = rand(41);
    this.stars = [...Array(50)].map(() => ({ x: r(), y: r() * 0.35, s: 0.5 + r(), p: r() * TAU }));
    this.flies = [...Array(6)].map(() => ({ x: r(), y: 0.3 + r() * 0.6, p: r() * TAU, sp: 0.2 + r() * 0.3 }));
    this.start();
  }

  layout() {
    super.layout();
    this.s = this.cell * 0.34;
    this.buildBackground();
  }

  sing(i, t, mine) {
    const f = this.frogs[i];
    f.sing = t; f.mine = mine; f.oops = -9;
    const p = this.pads[i];
    this.ripples.push({ x: p.x, y: p.y + this.s * 0.3, t, col: this.colours[i] });
    this.parts.push({ kind: 'note', x: p.x + this.s * 0.4, y: p.y - this.s * 1.4, vx: this.s * (0.5 + Math.random() * 0.5), vy: -this.s * 2, t, life: 1, col: this.colours[i] });
  }
  oops(i, t) { this.frogs[i].oops = t; }
  cheer(t) { for (const i of this.awake) this.frogs[i].cheer = t + (i % 4) * 0.05; }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const bank = Math.max(70, this.gy - this.cell * 0.1);
    const sky = g.createLinearGradient(0, 0, 0, bank);
    sky.addColorStop(0, '#1b1f4b'); sky.addColorStop(1, '#3b3f7a');
    g.fillStyle = sky; g.fillRect(0, 0, w, bank);
    const wat = g.createLinearGradient(0, bank, 0, h);
    wat.addColorStop(0, rgb(shade(WATER, 0.1))); wat.addColorStop(1, rgb(shade(WATER, -0.35)));
    g.fillStyle = wat; g.fillRect(0, bank, w, h - bank);
    // far bank of reeds and bushes
    g.fillStyle = '#1f3d33';
    g.beginPath(); g.moveTo(0, bank);
    for (let x = 0; x <= w; x += 30) g.lineTo(x, bank - 10 - 12 * Math.abs(Math.sin(x * 0.013)) - 8 * Math.abs(Math.sin(x * 0.041)));
    g.lineTo(w, bank); g.fill();
    const r = rand(8);
    // reeds and bulrushes at the sides
    for (const side of [0, 1]) for (let k = 0; k < 14; k++) {
      const x = side ? w - r() * Math.max(30, (w - this.gx - this.cell * 4) * 0.8) : r() * Math.max(30, this.gx * 0.8), y = bank + r() * (h - bank), hh = 40 + r() * 70;
      g.strokeStyle = '#2f6b4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - hh / 2, x + (r() - 0.5) * 16, y - hh); g.stroke();
      if (k % 3 === 0) { g.fillStyle = '#6b4226'; g.beginPath(); g.ellipse(x + 2, y - hh * 0.75, 4, 11, 0.1, 0, TAU); g.fill(); }
    }
    // soft reflections on the water
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2;
    for (let k = 0; k < 40; k++) { const x = r() * w, y = bank + 10 + r() * (h - bank), l = 10 + r() * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); }
    this.bank = bank;
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, t = this.heard, r = this.round;
    g.drawImage(this.bg, 0, 0, this.w, this.h);
    this.drawSky(now);
    // ripples under everything
    this.ripples = this.ripples.filter(rp => t - rp.t < 1.2);
    for (const rp of this.ripples) {
      const a = (t - rp.t) / 1.2;
      g.strokeStyle = rgb(hexRgb(rp.col), 0.5 * (1 - a)); g.lineWidth = 2;
      g.beginPath(); g.ellipse(rp.x, rp.y, this.s * (1.4 + a * 1.6), this.s * (0.45 + a * 0.55), 0, 0, TAU); g.stroke();
    }
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawPad(row * 4 + col, now, t, dt, r);
    this.drawParts(t, dt);
    this.drawHud(now, t, r);
  }

  drawSky(now) {
    const g = this.g;
    g.fillStyle = '#fff';
    for (const s of this.stars) { g.globalAlpha = 0.4 + 0.4 * Math.sin(now * 1.5 + s.p); g.beginPath(); g.arc(s.x * this.w, s.y * this.bank, s.s, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const mx = this.w - 60, my = 115;
    g.fillStyle = 'rgba(255,246,200,0.25)'; g.beginPath(); g.arc(mx, my, 30, 0, TAU); g.fill();
    g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(mx, my, 19, 0, TAU); g.fill();
    // fireflies over the water
    for (const f of this.flies) {
      const x = ((f.x + Math.sin(now * f.sp + f.p) * 0.05) % 1) * this.w, y = this.bank + f.y * (this.h - this.bank) + Math.sin(now * 1.3 + f.p) * 12;
      const a = 0.4 + 0.6 * Math.max(0, Math.sin(now * 2 + f.p * 3));
      g.fillStyle = `rgba(255,240,120,${0.25 * a})`; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,250,190,${a})`; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
    }
  }

  drawPad(i, now, t, dt, r) {
    const g = this.g, p = this.pads[i], s = this.s, f = this.frogs[i], C = hexRgb(this.colours[i]);
    const awake = this.awake.has(i);
    f.wake += ((awake ? 1 : 0) - f.wake) * Math.min(1, dt * 4);
    const since = t - f.sing, glow = Math.max(0, 1 - since / 0.5);
    const turn = r && r.phase === 'turn' && awake;
    // the lily pad, in the pad's colour; brighter when awake
    const ly = p.y + s * 0.35, bob = Math.sin(now * 1.2 + i) * s * 0.03;
    const R = this.cell * (0.5 + glow * 0.15);
    g.globalAlpha = (0.15 + f.wake * 0.3 + glow * 0.45) * (this.hint === i ? 1.6 + Math.sin(now * 10) * 0.4 : 1);
    g.drawImage(this.tinted(i), p.x - R, ly - R * 0.6, R * 2, R * 1.2);
    g.globalAlpha = 1;
    const padC = mix(mix(C, FROG_DARK, 0.25), [40, 60, 70], 1 - (0.45 + f.wake * 0.55));
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(p.x, ly + s * 0.12 + bob, s * 1.35, s * 0.5, 0, 0, TAU); g.fill();
    g.fillStyle = rgb(padC);
    g.beginPath(); g.ellipse(p.x, ly + bob, s * 1.35, s * 0.5, 0, 0.12 * Math.PI, 1.9 * Math.PI); g.lineTo(p.x, ly + bob); g.closePath(); g.fill();
    g.strokeStyle = rgb(shade(padC, 0.25), 0.7); g.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) { const a = 0.3 + k * 0.33 * Math.PI; g.beginPath(); g.moveTo(p.x, ly + bob); g.lineTo(p.x + Math.cos(a) * s * 1.1, ly + bob + Math.sin(a) * s * 0.4); g.stroke(); }
    if (turn) {
      g.strokeStyle = rgb(shade(C, 0.5), 0.35 + 0.2 * Math.sin(now * 4)); g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(p.x, ly + bob, s * 1.55, s * 0.62, 0, 0, TAU); g.stroke();
    }
    this.drawFrog(i, p.x, ly + bob, now, t);
  }

  drawFrog(i, x, y, now, t) {
    const g = this.g, s = this.s, f = this.frogs[i];
    const since = t - f.sing, singing = since < 0.45, sinceOops = t - f.oops, oops = sinceOops < 0.7;
    const sinceCheer = t - f.cheer, cheering = sinceCheer > 0 && sinceCheer < 0.5;
    const asleep = f.wake < 0.5;
    let jump = 0;
    if (singing) jump = Math.sin(Math.min(1, since / 0.35) * Math.PI) * s * 0.9;
    if (cheering) jump = Math.max(jump, Math.sin(sinceCheer / 0.5 * Math.PI) * s * 0.7);
    const shake = oops ? Math.sin(sinceOops * 40) * s * 0.08 * (1 - sinceOops / 0.7) : 0;
    const by = y - s * 0.25 - jump, bx = x + shake;
    const sq = singing && since < 0.08 ? 0.85 : 1;
    g.save(); g.translate(bx, by); g.scale(1 / sq ** 0.5, sq);
    // back legs
    g.fillStyle = rgb(FROG_DARK);
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * s * 0.5, s * 0.18, s * 0.32, s * 0.2, d * 0.5, 0, TAU); g.fill(); }
    // body
    const bg = g.createRadialGradient(-s * 0.15, -s * 0.25, s * 0.1, 0, 0, s * 0.8);
    bg.addColorStop(0, rgb(shade(FROG, 0.2))); bg.addColorStop(1, rgb(FROG));
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, s * 0.62, s * 0.46, 0, 0, TAU); g.fill();
    g.fillStyle = rgb(BELLY, 0.8); g.beginPath(); g.ellipse(0, s * 0.16, s * 0.38, s * 0.24, 0, 0, TAU); g.fill();
    // throat sac swells while it sings
    if (singing) {
      const k = Math.sin(Math.min(1, since / 0.45) * Math.PI);
      g.fillStyle = 'rgba(255,235,210,0.9)'; g.beginPath(); g.ellipse(0, s * 0.12, s * (0.2 + 0.18 * k), s * (0.12 + 0.14 * k), 0, 0, TAU); g.fill();
    }
    // eyes on top
    for (const d of [-1, 1]) {
      const ex = d * s * 0.3, ey = -s * 0.42;
      g.fillStyle = rgb(FROG); g.beginPath(); g.arc(ex, ey, s * 0.2, 0, TAU); g.fill();
      if (asleep) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.06); g.beginPath(); g.arc(ex, ey, s * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      else if (oops) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.06); g.beginPath(); g.moveTo(ex - s * 0.08, ey - s * 0.08); g.lineTo(ex + s * 0.08, ey + s * 0.08); g.moveTo(ex + s * 0.08, ey - s * 0.08); g.lineTo(ex - s * 0.08, ey + s * 0.08); g.stroke(); }
      else {
        const blink = (now * 0.5 + i * 0.29) % 5 < 0.08;
        if (blink) { g.strokeStyle = '#1b1418'; g.lineWidth = 2; g.beginPath(); g.moveTo(ex - s * 0.1, ey); g.lineTo(ex + s * 0.1, ey); g.stroke(); }
        else { g.fillStyle = 'white'; g.beginPath(); g.arc(ex, ey, s * 0.14, 0, TAU); g.fill(); g.fillStyle = '#1b1418'; g.beginPath(); g.arc(ex + d * s * 0.02, ey + s * 0.02, s * 0.08, 0, TAU); g.fill(); g.fillStyle = 'white'; g.beginPath(); g.arc(ex + s * 0.03, ey - s * 0.03, s * 0.03, 0, TAU); g.fill(); }
      }
    }
    // cheeks and mouth
    g.fillStyle = 'rgba(255,130,150,0.45)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * s * 0.38, -s * 0.08, s * 0.08, s * 0.05, 0, 0, TAU); g.fill(); }
    g.strokeStyle = '#1f4a22'; g.fillStyle = '#7a2638'; g.lineWidth = Math.max(1.5, s * 0.05);
    if (singing || cheering) { g.beginPath(); g.ellipse(0, -s * 0.06, s * 0.12, s * 0.09, 0, 0, TAU); g.fill(); }
    else if (oops) { g.beginPath(); g.moveTo(-s * 0.12, -s * 0.04); g.quadraticCurveTo(0, -s * 0.1, s * 0.12, -s * 0.04); g.stroke(); }
    else { g.beginPath(); g.arc(0, -s * 0.13, s * 0.2, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); }
    // front feet
    g.fillStyle = rgb(FROG_DARK); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * s * 0.22, s * 0.42, s * 0.12, s * 0.06, 0, 0, TAU); g.fill(); }
    g.restore();
    if (asleep && (now + i * 0.7) % 3 < 0.03) this.parts.push({ kind: 'z', x: x + s * 0.4, y: y - s * 0.8, vx: s * 0.3, vy: -s * 0.5, t, life: 2, col: '#cfe3ff' });
  }

  drawParts(t, dt) {
    const g = this.g, s = this.s;
    this.parts = this.parts.filter(p => t - p.t < p.life && t >= p.t - 0.01);
    for (const p of this.parts) {
      const a = (t - p.t) / p.life;
      p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = 1 - a * a;
      if (p.kind === 'note') { p.vx *= 0.97; p.vy *= 0.96; drawNote(g, p.x + Math.sin(a * 9) * s * 0.1, p.y, s * 0.42, p.col); }
      else { g.fillStyle = p.col; g.font = `bold ${Math.round(s * 0.45)}px sans-serif`; g.fillText('z', p.x + Math.sin(a * 6) * 4, p.y); }
    }
    g.globalAlpha = 1;
  }

  /** Top: an ear while the frogs sing, a pointing hand on her turn, and a dot for each note. */
  drawHud(now, t, r) {
    const g = this.g, L = Math.max(this.hudLeft || 0, 10), y = 34;
    if (!r) return;
    // left-aligned after the pictures; the dots close up as the phrase grows so it always fits
    const n = r.phrase.length, gap = clamp((this.w - L - 110) / Math.max(1, n - 1), 9, 22), x0 = L + 64;
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.roundRect(x0 - 64, y - 20, gap * (n - 1) + 84, 40, 20); g.fill();
    // ear or hand
    const ix = x0 - 42;
    if (r.phase === 'turn') drawHand(g, ix, y, 15 * (1 + 0.08 * Math.sin(now * 6)));
    else drawEar(g, ix, y, 14);
    r.phrase.forEach((pad, k) => {
      const x = x0 + k * gap;
      const lit = r.phase === 'listen' ? r.events[k]?.shown : r.phase === 'turn' && k < r.k;
      g.fillStyle = lit ? this.colours[pad] : 'rgba(40,60,70,0.25)';
      g.beginPath(); g.arc(x, y, lit ? 8 : 6, 0, TAU); g.fill();
      if (lit && r.phase === 'turn') { g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5; g.stroke(); }
    });
  }
}

function drawNote(g, x, y, k, col) {
  g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = k * 0.08;
  g.beginPath(); g.ellipse(x, y, k * 0.32, k * 0.24, -0.4, 0, TAU); g.fill(); g.stroke();
  g.fillRect(x + k * 0.22, y - k * 0.95, k * 0.1, k * 0.95);
  g.beginPath(); g.moveTo(x + k * 0.32, y - k * 0.95); g.quadraticCurveTo(x + k * 0.75, y - k * 0.7, x + k * 0.55, y - k * 0.35); g.lineTo(x + k * 0.32, y - k * 0.6); g.fill();
}
function drawEar(g, x, y, k) {
  g.fillStyle = '#ffc9a8'; g.strokeStyle = '#a0603e'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x - k * 0.4, y + k * 0.8); g.bezierCurveTo(x - k * 0.9, y - k * 0.2, x - k * 0.4, y - k, x + k * 0.2, y - k); g.bezierCurveTo(x + k * 0.9, y - k, x + k, y - k * 0.1, x + k * 0.5, y + k * 0.3); g.quadraticCurveTo(x + k * 0.1, y + k * 0.6, x - k * 0.4, y + k * 0.8); g.fill(); g.stroke();
  g.beginPath(); g.arc(x + k * 0.15, y - k * 0.25, k * 0.35, Math.PI * 0.9, Math.PI * 2.2); g.stroke();
}
function drawHand(g, x, y, k) {
  g.fillStyle = '#ffc9a8'; g.strokeStyle = '#a0603e'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x - k * 0.15, y - k * 1.05, k * 0.32, k * 1.0, k * 0.16); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(x - k * 0.55, y - k * 0.2, k * 1.05, k * 0.95, k * 0.3); g.fill(); g.stroke();
}
