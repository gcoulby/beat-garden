// Underwater band: a picture you play. A band of sea creatures on the seabed (pad 1 bottom left),
// one player per pad, each in its pad's colour. Bottom row: octopus drummers. Second row: clams and
// crabs on percussion. Third row: the fish choir. Top row: two baby whales on bass and two jellyfish
// on melody. A hit wakes that player at once. Kelp sways to the beat, light ripples down from the
// surface, and a big whale glides past at the back, singing along with the bass. Left alone, the band
// dozes and now and then the whale sings softly. All art is drawn here; nothing is copied.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const KINDS = [
  'octo', 'octo', 'octo', 'octo',
  'clam', 'crab', 'clam', 'crab',
  'fish', 'fish', 'fish', 'fish',
  'whale', 'whale', 'jelly', 'jelly',
];
const SAND = hexRgb('#d9c08f'), KELP = hexRgb('#2f8a6a');

export class Sea extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.wake = new Float32Array(16).fill(-9);
    this.bubbles = [];
    this.sway = 0; this.swayV = 0; this.swayDir = 1;
    this.whaleX = 0.2; this.sing = -9;
    this.nextIdle = 9;
    const r = rand(47);
    this.jit = [...Array(16)].map(() => [(r() - 0.5) * 0.1, (r() - 0.5) * 0.08, r()]);
    this.kelp = [...Array(9)].map((_, k) => ({ x: (k + 0.3 + r() * 0.4) / 9, hgt: 0.25 + r() * 0.25, ph: r() * TAU }));
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => {
      const col = i % 4, row = 3 - Math.floor(i / 4), j = this.jit[i];
      return { x: this.gx + (col + 0.5 + j[0]) * c, y: this.gy + (row + 0.55 + j[1]) * c, r: c * 0.42 };
    });
    this.buildBackground();
  }

  // ------------------------------------------------------------------ events
  hit(pads, live) {
    if (live) this.touch();
    const t = performance.now() / 1000;
    for (const i of pads) {
      this.flash[i] = 1;
      this.wake[i] = t;
      const p = this.pads[i], n = KINDS[i] === 'fish' ? 2 : 4;
      for (let k = 0; k < n; k++) this.bubble(p.x + (Math.random() - 0.5) * this.cell * 0.3, p.y - this.cell * 0.2, 0.5 + Math.random() * 0.6);
      if (KINDS[i] === 'whale') this.sing = t;
    }
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) {
    super.beat(strong);
    this.swayDir = -this.swayDir;
    this.swayV += this.swayDir * (strong ? 1.3 : 0.9);
  }
  bubble(x, y, s) { if (this.bubbles.length < 120) this.bubbles.push({ x, y, s: s * (this.cell || 80) * 0.06, ph: Math.random() * TAU, v: 40 + Math.random() * 40 }); }

  // ------------------------------------------------------------------ background
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const sea = g.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, '#4fc3e8'); sea.addColorStop(0.35, '#1e7fb8'); sea.addColorStop(0.75, '#145a8c'); sea.addColorStop(1, '#0f4a72');
    g.fillStyle = sea; g.fillRect(0, 0, w, h);
    // far rocks
    const r = rand(9);
    g.fillStyle = 'rgba(10,50,90,0.55)';
    g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 40; x += 40) g.lineTo(x, h * 0.62 - Math.abs(Math.sin(x * 0.008)) * h * 0.12 - r() * 10); g.lineTo(w, h); g.fill();
    // the seabed
    const sg = g.createLinearGradient(0, h * 0.7, 0, h);
    sg.addColorStop(0, rgb(shade(SAND, -0.25))); sg.addColorStop(1, rgb(shade(SAND, -0.05)));
    g.fillStyle = sg; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.8); for (let x = 0; x <= w; x += 30) g.lineTo(x, h * 0.8 + Math.sin(x * 0.01) * 8); g.lineTo(w, h); g.fill();
    for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(255,240,210,${0.15 + r() * 0.2})`; g.beginPath(); g.arc(r() * w, h * 0.82 + r() * h * 0.18, 1 + r() * 2, 0, TAU); g.fill(); }
    // coral at the edges
    for (const side of [0, 1]) for (let k = 0; k < 3; k++) {
      const x = side ? w - 30 - r() * 60 : 30 + r() * 60, y = h * (0.82 + r() * 0.12), s = 20 + r() * 30;
      g.strokeStyle = ['#ff8f9e', '#ffb36b', '#c38fff'][k]; g.lineWidth = s * 0.18; g.lineCap = 'round';
      for (let b = -2; b <= 2; b++) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + b * s * 0.2, y - s * 0.6, x + b * s * 0.35, y - s * (0.9 + Math.abs(b) * -0.15)); g.stroke(); }
    }
    this.bg = cv;
  }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.swayV += (-this.sway * 10 - this.swayV * 2.6) * dt;
    this.sway += this.swayV * dt;
    g.drawImage(this.bg, 0, 0, w, h);
    // light rays from the surface
    for (let k = 0; k < 5; k++) {
      const x = w * (0.1 + k * 0.2) + Math.sin(now * 0.3 + k) * w * 0.04;
      const rg = g.createLinearGradient(0, 0, 0, h * 0.8);
      rg.addColorStop(0, `rgba(255,255,240,${0.12 + this.pulse * 0.05})`); rg.addColorStop(1, 'rgba(255,255,240,0)');
      g.fillStyle = rg; g.beginPath(); g.moveTo(x - w * 0.03, 0); g.lineTo(x + w * 0.03, 0); g.lineTo(x + w * 0.12, h * 0.8); g.lineTo(x - w * 0.02, h * 0.8); g.fill();
    }
    this.drawWhale(now, dt);
    // kelp sways on a spring the beat pushes
    for (const k of this.kelp) {
      const x = k.x * w, base = h, top = h * (1 - k.hgt) - c * 0.3, bend = this.sway * 0.4 + Math.sin(now * 0.7 + k.ph) * 0.15;
      g.strokeStyle = rgb(KELP, 0.8); g.lineWidth = Math.max(4, c * 0.08); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, base); g.bezierCurveTo(x + bend * 40, base - (base - top) * 0.4, x - bend * 30, base - (base - top) * 0.7, x + bend * 60, top); g.stroke();
      g.fillStyle = rgb(shade(KELP, 0.15), 0.8);
      for (let j = 1; j < 5; j++) { const u = j / 5, lx = x + bend * 60 * u * u, ly = base - (base - top) * u; g.beginPath(); g.ellipse(lx + (j % 2 ? 7 : -7), ly, c * 0.08, c * 0.03, j % 2 ? 0.6 : -0.6, 0, TAU); g.fill(); }
    }
    this.updateIdle(now, dt);
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawPlayer(row * 4 + col, now, dt);
    this.drawBubbles(now, dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  /** The big whale gliding along at the back; it opens its mouth and glows when the bass plays. */
  drawWhale(now, dt) {
    const g = this.g, w = this.w, h = this.h;
    this.whaleX += dt * 0.012;
    if (this.whaleX > 1.4) this.whaleX = -0.4;
    const s = Math.min(w, h) * 0.15, x = this.whaleX * w, y = h * 0.24 + Math.sin(now * 0.4) * h * 0.02;
    const sing = Math.max(0, 1 - (now - this.sing) / 1.2);
    g.save(); g.globalAlpha = 0.35 + sing * 0.25;
    g.fillStyle = '#2b5f8f';
    g.beginPath(); g.ellipse(x, y, s, s * 0.38, 0, 0, TAU); g.fill();
    const tail = Math.sin(now * 1.4) * s * 0.12;
    g.beginPath(); g.moveTo(x - s * 0.9, y); g.quadraticCurveTo(x - s * 1.3, y - s * 0.05, x - s * 1.5, y - s * 0.3 + tail); g.lineTo(x - s * 1.35, y + tail * 0.3); g.lineTo(x - s * 1.5, y + s * 0.25 + tail); g.quadraticCurveTo(x - s * 1.2, y + s * 0.1, x - s * 0.9, y + s * 0.1); g.fill();
    g.fillStyle = '#9cc6e0'; g.beginPath(); g.ellipse(x + s * 0.2, y + s * 0.18, s * 0.65, s * 0.16, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#1b1418'; g.beginPath(); g.arc(x + s * 0.6, y - s * 0.05, s * 0.04, 0, TAU); g.fill();
    g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.02);
    if (sing > 0.05) { g.fillStyle = '#5a2430'; g.beginPath(); g.ellipse(x + s * 0.82, y + s * 0.12, s * 0.1, s * 0.03 + s * 0.06 * sing, 0, 0, TAU); g.fill(); }
    else { g.beginPath(); g.arc(x + s * 0.72, y + s * 0.02, s * 0.15, 0.2 * Math.PI, 0.55 * Math.PI); g.stroke(); }
    if (sing > 0.05) {
      g.strokeStyle = `rgba(200,240,255,${sing * 0.7})`; g.lineWidth = 2;
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(x + s * 0.9, y + s * 0.1, s * (0.15 + k * 0.12 + (1 - sing) * 0.2), -0.6, 0.6); g.stroke(); }
    }
    g.restore();
  }

  drawPlayer(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell, kind = KINDS[i];
    const col = this.isMuted(i) ? [160, 165, 175] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    const since = now - this.wake[i], awake = Math.max(0, 1 - since / 0.8);
    const sleepy = !this.playing && since > 1.5 && now - this.lastInput > 10;
    const bob = Math.sin(now * 1.6 + i) * c * 0.02 + (this.playing ? this.pulse * c * 0.015 : 0);
    const s = c * 0.46, x = p.x, y = p.y + bob;
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    const R = c * (0.45 + this.flash[i] * 0.18);
    g.globalAlpha *= 0.35 + this.flash[i] * 0.5;
    g.drawImage(this.tinted(i), x - R, y - R, R * 2, R * 2);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    if (kind === 'octo') this.drawOcto(x, y, s, col, since, awake, sleepy, now, i);
    else if (kind === 'clam') this.drawClam(x, y, s, col, awake, sleepy, now);
    else if (kind === 'crab') this.drawCrab(x, y, s, col, since, awake, sleepy, now);
    else if (kind === 'fish') this.drawFish(x, y, s, col, awake, sleepy, now, i);
    else if (kind === 'whale') this.drawBaby(x, y, s, col, awake, sleepy, now, i);
    else this.drawJelly(x, y, s, col, since, awake, sleepy, now, i);
    g.globalAlpha = 1;
  }

  eyes(x, y, s, sleepy, look = 0) {
    const g = this.g;
    for (const d of [-1, 1]) {
      if (sleepy) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.04); g.beginPath(); g.arc(x + d * s * 0.16, y, s * 0.07, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      else { g.fillStyle = 'white'; g.beginPath(); g.arc(x + d * s * 0.16, y, s * 0.09, 0, TAU); g.fill(); g.fillStyle = '#1b1418'; g.beginPath(); g.arc(x + d * s * 0.16 + look * s * 0.03, y + s * 0.01, s * 0.05, 0, TAU); g.fill(); }
    }
  }
  mouth(x, y, s, open) {
    const g = this.g;
    if (open > 0.1) { g.fillStyle = '#5a2430'; g.beginPath(); g.ellipse(x, y, s * 0.07, s * 0.03 + s * 0.07 * open, 0, 0, TAU); g.fill(); }
    else { g.strokeStyle = '#5a2430'; g.lineWidth = Math.max(1.5, s * 0.035); g.beginPath(); g.arc(x, y - s * 0.04, s * 0.08, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
  }

  /** An octopus behind a little shell drum; a hit brings two arms down on it. */
  drawOcto(x, y, s, col, since, awake, sleepy, now, i) {
    const g = this.g;
    const hitA = since < 0.25 ? Math.sin(since / 0.25 * Math.PI) : 0;
    g.strokeStyle = rgb(shade(col, -0.1)); g.lineWidth = s * 0.12; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const d = k < 2 ? -1 : 1, off = (k % 2 ? 0.25 : 0.45) * d; g.beginPath(); g.moveTo(x + off * s * 0.6, y - s * 0.05); g.quadraticCurveTo(x + off * s * 1.2, y + s * 0.3, x + off * s * 1.1 + Math.sin(now * 2 + k) * s * 0.06, y + s * 0.45); g.stroke(); }
    // the drum
    g.fillStyle = '#f3e2c4'; g.beginPath(); g.ellipse(x, y + s * 0.32, s * 0.42, s * 0.12, 0, 0, TAU); g.fill();
    g.fillStyle = rgb(mix(col, [255, 255, 255], 0.3)); g.fillRect(x - s * 0.42, y + s * 0.32, s * 0.84, s * 0.22);
    g.fillStyle = '#f8ecd6'; g.beginPath(); g.ellipse(x, y + s * 0.32, s * 0.4, s * 0.1 * (1 - hitA * 0.3), 0, 0, TAU); g.fill();
    // head
    const hy = y - s * 0.25 + hitA * s * 0.06;
    const hg = g.createRadialGradient(x - s * 0.1, hy - s * 0.2, s * 0.05, x, hy, s * 0.45);
    hg.addColorStop(0, rgb(shade(col, 0.3))); hg.addColorStop(1, rgb(shade(col, -0.05)));
    g.fillStyle = hg; g.beginPath(); g.ellipse(x, hy, s * 0.4, s * 0.42, 0, 0, TAU); g.fill();
    // the drumming arms
    g.strokeStyle = rgb(col); g.lineWidth = s * 0.12;
    for (const d of [-1, 1]) { const lift = (1 - hitA) * s * 0.25 * (sleepy ? 0 : 1); g.beginPath(); g.moveTo(x + d * s * 0.3, hy + s * 0.2); g.quadraticCurveTo(x + d * s * 0.5, hy - lift, x + d * s * 0.2, y + s * 0.3 - lift * 0.8); g.stroke(); }
    this.eyes(x, hy - s * 0.02, s, sleepy, i % 2 ? -1 : 1);
    this.mouth(x, hy + s * 0.2, s, awake);
  }

  /** A clam that opens to show a pearl in the pad's colour. */
  drawClam(x, y, s, col, awake, sleepy, now) {
    const g = this.g, open = sleepy ? 0 : 0.15 + awake * 0.85 + Math.sin(now * 1.2) * 0.04, yb = y + s * 0.3;
    const shell = mix(col, [255, 240, 230], 0.5);
    g.fillStyle = rgb(shade(shell, -0.15)); g.beginPath(); g.ellipse(x, yb, s * 0.55, s * 0.22, 0, 0, Math.PI); g.fill();
    if (open > 0.05) {
      g.fillStyle = '#ffd3dc'; g.beginPath(); g.ellipse(x, yb, s * 0.48, s * 0.12 * open, 0, Math.PI, TAU); g.fill();
      const pg = g.createRadialGradient(x - s * 0.04, yb - s * 0.12 * open, 1, x, yb - s * 0.08 * open, s * 0.14);
      pg.addColorStop(0, 'white'); pg.addColorStop(1, rgb(col));
      g.fillStyle = pg; g.beginPath(); g.arc(x, yb - s * 0.06 * open, s * 0.12 * (0.6 + open * 0.4), 0, TAU); g.fill();
    }
    g.save(); g.translate(x, yb); g.rotate(-open * 0.7 * 0.6);
    g.fillStyle = rgb(shell); g.beginPath(); g.ellipse(0, 0, s * 0.55, s * 0.4, 0, Math.PI, TAU); g.fill();
    g.strokeStyle = rgb(shade(shell, -0.2)); g.lineWidth = 1.5;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(k * s * 0.2, -s * 0.36 + Math.abs(k) * s * 0.06); g.stroke(); }
    // a sleepy face on the lid
    this.eyes(0, -s * 0.18, s * 0.8, sleepy || open < 0.1);
    g.restore();
  }

  /** A crab that clacks its claws over its head. */
  drawCrab(x, y, s, col, since, awake, sleepy, now) {
    const g = this.g, clack = since < 0.3 ? Math.sin(since / 0.3 * Math.PI) : 0, yb = y + s * 0.25;
    g.strokeStyle = rgb(shade(col, -0.2)); g.lineWidth = s * 0.06; g.lineCap = 'round';
    for (const d of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + d * s * 0.25, yb); g.lineTo(x + d * s * (0.45 + k * 0.08), yb + s * (0.1 + k * 0.05)); g.stroke(); }
    g.fillStyle = rgb(col); g.beginPath(); g.ellipse(x, yb - s * 0.05, s * 0.38, s * 0.24, 0, 0, TAU); g.fill();
    g.fillStyle = rgb(shade(col, 0.25)); g.beginPath(); g.ellipse(x - s * 0.1, yb - s * 0.14, s * 0.14, s * 0.06, -0.2, 0, TAU); g.fill();
    // claws: raised and clacking on a hit
    for (const d of [-1, 1]) {
      const raise = sleepy ? 0 : 0.3 + clack * 0.7;
      const cx = x + d * s * (0.48 - raise * 0.12), cy = yb - s * (0.15 + raise * 0.45);
      g.strokeStyle = rgb(shade(col, -0.1)); g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(x + d * s * 0.3, yb - s * 0.08); g.lineTo(cx, cy); g.stroke();
      g.fillStyle = rgb(shade(col, 0.05));
      const gap = 0.2 + clack * 0.5;
      g.beginPath(); g.ellipse(cx, cy - s * 0.04, s * 0.13, s * 0.08, -d * gap, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(cx, cy + s * 0.04, s * 0.11, s * 0.06, d * gap, 0, TAU); g.fill();
    }
    // eyes on stalks
    for (const d of [-1, 1]) { g.strokeStyle = rgb(col); g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x + d * s * 0.1, yb - s * 0.2); g.lineTo(x + d * s * 0.12, yb - s * 0.36); g.stroke(); }
    this.eyes(x, yb - s * 0.38, s * 0.75, sleepy);
    this.mouth(x, yb + s * 0.02, s * 0.8, awake);
  }

  /** A round fish in the choir, singing with its mouth wide open on a hit. */
  drawFish(x, y, s, col, awake, sleepy, now, i) {
    const g = this.g, dir = i % 2 ? -1 : 1, fin = Math.sin(now * (sleepy ? 2 : 6) + i) * 0.25;
    g.save(); g.translate(x, y - s * 0.05); g.scale(dir, 1);
    g.fillStyle = rgb(shade(col, -0.15));
    g.beginPath(); g.moveTo(-s * 0.35, 0); g.lineTo(-s * 0.65, -s * 0.22 + fin * s * 0.2); g.lineTo(-s * 0.65, s * 0.22 + fin * s * 0.2); g.fill();
    g.beginPath(); g.moveTo(-s * 0.1, -s * 0.3); g.quadraticCurveTo(0, -s * 0.5, s * 0.15, -s * 0.3); g.fill();
    const bg = g.createRadialGradient(-s * 0.05, -s * 0.12, s * 0.05, 0, 0, s * 0.42);
    bg.addColorStop(0, rgb(shade(col, 0.3))); bg.addColorStop(1, rgb(col));
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, s * 0.4, s * 0.32, 0, 0, TAU); g.fill();
    g.strokeStyle = rgb(shade(col, -0.12), 0.6); g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(-s * 0.05 - k * s * 0.1, 0, s * 0.18, -0.9, 0.9); g.stroke(); }
    if (sleepy) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.04); g.beginPath(); g.arc(s * 0.18, -s * 0.08, s * 0.06, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    else { g.fillStyle = 'white'; g.beginPath(); g.arc(s * 0.18, -s * 0.08, s * 0.09, 0, TAU); g.fill(); g.fillStyle = '#1b1418'; g.beginPath(); g.arc(s * 0.2, -s * 0.08, s * 0.05, 0, TAU); g.fill(); }
    this.mouth(s * 0.32, s * 0.08, s, awake);
    g.restore();
    if (awake > 0.2) {   // a sung note floats up
      g.fillStyle = `rgba(255,255,255,${awake})`; g.font = `700 ${Math.max(12, s * 0.35)}px ui-rounded, system-ui`; g.textAlign = 'center';
      g.fillText('♪', x + dir * s * 0.4, y - s * 0.4 - (1 - awake) * s * 0.5);
    }
  }

  /** A baby whale on bass: it puffs a spout and sings. */
  drawBaby(x, y, s, col, awake, sleepy, now, i) {
    const g = this.g, dir = i % 2 ? -1 : 1, swell = 1 + awake * 0.08;
    g.save(); g.translate(x, y); g.scale(dir * swell, swell);
    const tail = Math.sin(now * 2 + i) * s * 0.06;
    g.fillStyle = rgb(shade(col, -0.15));
    g.beginPath(); g.moveTo(-s * 0.35, 0); g.quadraticCurveTo(-s * 0.55, -s * 0.05, -s * 0.62, -s * 0.2 + tail); g.lineTo(-s * 0.5, s * 0.02); g.lineTo(-s * 0.62, s * 0.15 + tail); g.quadraticCurveTo(-s * 0.5, s * 0.08, -s * 0.35, s * 0.08); g.fill();
    g.fillStyle = rgb(col); g.beginPath(); g.ellipse(0, 0, s * 0.45, s * 0.3, 0, 0, TAU); g.fill();
    g.fillStyle = rgb(mix(col, [255, 255, 255], 0.55)); g.beginPath(); g.ellipse(s * 0.05, s * 0.14, s * 0.32, s * 0.12, 0, 0, Math.PI); g.fill();
    if (sleepy) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.04); g.beginPath(); g.arc(s * 0.22, -s * 0.06, s * 0.05, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    else { g.fillStyle = '#1b1418'; g.beginPath(); g.arc(s * 0.22, -s * 0.06, s * 0.045, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,120,140,0.4)'; g.beginPath(); g.ellipse(s * 0.25, s * 0.06, s * 0.06, s * 0.035, 0, 0, TAU); g.fill();
    this.mouth(s * 0.36, s * 0.06, s * 0.8, awake);
    g.restore();
    if (awake > 0.05) {   // the spout
      const u = 1 - awake;
      g.strokeStyle = `rgba(220,245,255,${awake})`; g.lineWidth = Math.max(2, s * 0.05); g.lineCap = 'round';
      for (const d of [-1, 0, 1]) { g.beginPath(); g.moveTo(x, y - s * 0.3); g.quadraticCurveTo(x + d * s * 0.1, y - s * (0.55 + u * 0.2), x + d * s * (0.2 + u * 0.15), y - s * (0.5 + u * 0.1)); g.stroke(); }
    }
  }

  /** A jellyfish on melody: it pulses and glows. */
  drawJelly(x, y, s, col, since, awake, sleepy, now, i) {
    const g = this.g, pulse = since < 0.5 ? Math.sin(since / 0.5 * Math.PI) : 0, breathe = Math.sin(now * (sleepy ? 1 : 2.2) + i) * 0.05;
    const yy = y - s * 0.1 - pulse * s * 0.15, wide = s * (0.38 - pulse * 0.06 + breathe);
    g.strokeStyle = rgb(mix(col, [255, 255, 255], 0.4), 0.7); g.lineWidth = Math.max(1.5, s * 0.04); g.lineCap = 'round';
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * s * 0.12, yy + s * 0.05); g.quadraticCurveTo(x + k * s * 0.12 + Math.sin(now * 3 + k) * s * 0.08, yy + s * 0.35, x + k * s * 0.1 + Math.sin(now * 2 + k) * s * 0.1, yy + s * (0.55 + pulse * 0.1)); g.stroke(); }
    const jg = g.createRadialGradient(x, yy - s * 0.1, s * 0.03, x, yy, s * 0.45);
    jg.addColorStop(0, rgb(mix(col, [255, 255, 255], 0.6), 0.95)); jg.addColorStop(1, rgb(col, 0.75 + awake * 0.25));
    g.fillStyle = jg; g.beginPath(); g.ellipse(x, yy, wide, s * (0.3 + pulse * 0.05), 0, Math.PI, TAU); g.quadraticCurveTo(x, yy + s * 0.1, x - wide, yy); g.fill();
    this.eyes(x, yy - s * 0.1, s * 0.8, sleepy);
    this.mouth(x, yy - s * 0.01, s * 0.7, awake);
  }

  drawBubbles(now, dt) {
    const g = this.g;
    if (Math.random() < dt * (this.playing ? 3 : 1)) this.bubble(Math.random() * this.w, this.h, 0.4 + Math.random() * 0.5);
    for (let k = this.bubbles.length - 1; k >= 0; k--) {
      const b = this.bubbles[k];
      b.y -= b.v * dt; b.ph += dt * 3;
      if (b.y < -10) { this.bubbles.splice(k, 1); continue; }
      const x = b.x + Math.sin(b.ph) * 3;
      g.strokeStyle = 'rgba(230,250,255,0.7)'; g.lineWidth = 1.3; g.beginPath(); g.arc(x, b.y, b.s, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(x - b.s * 0.35, b.y - b.s * 0.35, b.s * 0.25, 0, TAU); g.fill();
    }
  }

  updateIdle(now, dt) {
    if (this.playing || now - this.lastInput < 10) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 12 + Math.random() * 10;
    this.sing = now;
    this.onIdleSound?.();
  }
}
