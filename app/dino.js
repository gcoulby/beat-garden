// Dinosaur valley: a picture you play. 16 spots in a warm, misty valley (pad 1 bottom left): eggs,
// ferns, rocks and puddles, each with a little dinosaur in the pad's colour. A hit wakes that spot's
// dinosaur at once: an egg hatches, a fern dino pops up, a rock dino stomps, a puddle dino surfaces
// with a splash. A long-necked dinosaur sways to the beat at the back and the volcano puffs on the
// first beat of the bar. Left alone, the dinosaurs doze; now and then one wakes with a small chirp.
// Gentle and funny, never scary. All art is drawn here; nothing is copied.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

// What sits on each pad, bottom row first. Every row mixes the kinds.
const KINDS = [
  'egg', 'fern', 'rock', 'egg',
  'rock', 'pond', 'egg', 'fern',
  'fern', 'egg', 'pond', 'rock',
  'egg', 'rock', 'fern', 'pond',
];
const GREEN = hexRgb('#4f9a4a'), ROCK = hexRgb('#9a8f85'), SAND = hexRgb('#e8c99a'), WATER = hexRgb('#5fb3c9');

export class Dino extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.wake = new Float32Array(16).fill(-9);    // when each dino was last woken
    this.strength = new Float32Array(16);
    this.parts = [];
    this.puffs = [];
    this.sway = 0; this.swayV = 0; this.swayDir = 1;
    this.shake = 0;
    this.nextIdle = 9;
    this.idlePad = -1; this.idleAt = -9;
    const r = rand(23);
    this.jit = [...Array(16)].map(() => [(r() - 0.5) * 0.14, (r() - 0.5) * 0.1, r()]);
    this.mist = [...Array(5)].map((_, k) => ({ y: 0.25 + k * 0.16, x: r(), sp: 0.004 + r() * 0.006, a: 0.08 + r() * 0.08 }));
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
      this.strength[i] = 1;
      const p = this.pads[i], k = KINDS[i], c = this.cell;
      if (k === 'rock') { this.dust(p.x, p.y + c * 0.12, 7); this.shake = Math.max(this.shake, 0.6); }
      else if (k === 'pond') this.splash(p.x, p.y, hexRgb(this.colours[i]));
      else if (k === 'egg') this.shells(p.x, p.y - c * 0.12, hexRgb(this.colours[i]));
      else this.leaves(p.x, p.y - c * 0.1);
    }
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) {
    super.beat(strong);
    this.swayDir = -this.swayDir;
    this.swayV += this.swayDir * (strong ? 1.6 : 1.1);
    if (strong) this.puff(1);
  }

  dust(x, y, n) { for (let k = 0; k < n; k++) this.parts.push({ kind: 'dust', x, y, vx: (Math.random() - 0.5) * this.cell * 1.4, vy: -Math.random() * this.cell * 0.4, t: 0, life: 0.6, s: this.cell * (0.03 + Math.random() * 0.03) }); }
  splash(x, y, col) {
    this.parts.push({ kind: 'ring', x, y, t: 0, life: 0.9, col });
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.35; this.parts.push({ kind: 'drop', x, y, vx: Math.cos(a) * this.cell * 0.9, vy: Math.sin(a) * this.cell * 1.6, t: 0, life: 0.6, col }); }
  }
  shells(x, y, col) { for (let k = 0; k < 5; k++) this.parts.push({ kind: 'shell', x, y, vx: (Math.random() - 0.5) * this.cell * 1.6, vy: -this.cell * (0.8 + Math.random() * 0.8), r: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, t: 0, life: 0.7, col }); }
  leaves(x, y) { for (let k = 0; k < 4; k++) this.parts.push({ kind: 'leaf', x, y, vx: (Math.random() - 0.5) * this.cell * 1.2, vy: -this.cell * (0.5 + Math.random() * 0.6), r: Math.random() * TAU, vr: (Math.random() - 0.5) * 8, t: 0, life: 0.9 }); }
  puff(k) { if (this.puffs.length < 14) this.puffs.push({ t: 0, k, dx: (Math.random() - 0.5) * 0.3 }); }

  // ------------------------------------------------------------------ background
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // warm sky
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#ffb98a'); sky.addColorStop(0.35, '#ffd9a8'); sky.addColorStop(0.55, '#c9e3a6'); sky.addColorStop(1, '#7fbf6a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // the sun, low and soft
    const sg = g.createRadialGradient(w * 0.22, h * 0.2, 0, w * 0.22, h * 0.2, h * 0.35);
    sg.addColorStop(0, 'rgba(255,245,200,0.9)'); sg.addColorStop(0.15, 'rgba(255,230,170,0.6)'); sg.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = sg; g.fillRect(0, 0, w, h);
    // far hills
    const r = rand(8);
    const hills = (y0, amp, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, y0 + Math.sin(x * 0.006 + amp) * amp * 0.6 + Math.sin(x * 0.017) * amp * 0.25); g.lineTo(w, h); g.fill(); };
    hills(h * 0.3, 40, '#c7a7b8'); hills(h * 0.38, 30, '#a9b88f');
    // the volcano, top right
    const vx = w * 0.66, vy = h * 0.4, vw = Math.min(w * 0.22, c * 1.8), vh = vw * 0.62;
    this.volcano = { x: vx, y: vy - vh, w: vw };
    const vg = g.createLinearGradient(0, vy - vh, 0, vy);
    vg.addColorStop(0, '#8a6a6a'); vg.addColorStop(1, '#a88b7a');
    g.fillStyle = vg; g.beginPath(); g.moveTo(vx - vw, vy + 10); g.lineTo(vx - vw * 0.16, vy - vh); g.lineTo(vx + vw * 0.16, vy - vh); g.lineTo(vx + vw, vy + 10); g.fill();
    g.fillStyle = '#ff9a5a'; g.beginPath(); g.ellipse(vx, vy - vh, vw * 0.16, vw * 0.04, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,150,90,0.55)'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(vx - vw * 0.08, vy - vh + 4); g.quadraticCurveTo(vx - vw * 0.15, vy - vh * 0.6, vx - vw * 0.12, vy - vh * 0.4); g.stroke();
    // valley floor
    const fg = g.createLinearGradient(0, h * 0.4, 0, h);
    fg.addColorStop(0, '#9cc979'); fg.addColorStop(1, '#5d9a4c');
    g.fillStyle = fg; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.44); for (let x = 0; x <= w; x += 24) g.lineTo(x, h * 0.44 + Math.sin(x * 0.01) * 10); g.lineTo(w, h); g.fill();
    // big palm-ish trees and ferns at the edges
    for (const side of [0, 1]) for (let k = 0; k < 3; k++) {
      const x = side ? w - 20 - r() * 50 : 20 + r() * 50, y = h * (0.5 + k * 0.17);
      this.drawFern(g, x, y, c * (0.45 + r() * 0.2), hexRgb('#3f7f3a'), 0);
    }
    // grass flecks
    for (let k = 0; k < 220; k++) {
      const x = r() * w, y = h * 0.45 + r() * h * 0.55;
      g.strokeStyle = rgb(mix(hexRgb('#3f7f3a'), hexRgb('#b8e08a'), r()), 0.6); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 5); g.stroke();
    }
    this.bg = cv;
    this.neck = { x: Math.max(60, this.gx * 0.5), y: h * 0.47 };
  }

  // ------------------------------------------------------------------ drawing pieces
  drawFern(g, x, y, s, col, sway) {
    for (let k = -3; k <= 3; k++) {
      const a = -Math.PI / 2 + k * 0.32 + sway;
      const ex = x + Math.cos(a) * s, ey = y + Math.sin(a) * s;
      g.strokeStyle = rgb(shade(col, k % 2 ? -0.1 : 0.05)); g.lineWidth = s * 0.07; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.7 - s * 0.1, ex, ey); g.stroke();
      g.fillStyle = rgb(shade(col, k % 2 ? -0.05 : 0.12));
      for (let j = 1; j <= 4; j++) {
        const u = j / 5, px = lerp(x, ex, u), py = lerp(y, ey, u) - Math.sin(u * Math.PI) * s * 0.08;
        g.beginPath(); g.ellipse(px, py, s * 0.12 * (1 - u * 0.5), s * 0.05, a + 0.6, 0, TAU); g.ellipse(px, py, s * 0.12 * (1 - u * 0.5), s * 0.05, a - 0.6, 0, TAU); g.fill();
      }
    }
  }

  /** A little dinosaur facing right (dir 1) or left (-1): round body, spikes, a smile. */
  drawDino(x, y, s, col, { dir = 1, mouth = 0, sleepy = 0, squash = 1, tilt = 0, grey = false } = {}) {
    const g = this.g;
    let C = col;
    if (grey) { const l = C[0] * 0.3 + C[1] * 0.59 + C[2] * 0.11; C = mix(C, [l, l, l], 0.85); }
    g.save(); g.translate(x, y); g.scale(dir / squash ** 0.5, squash); g.rotate(tilt);
    // tail
    g.fillStyle = rgb(shade(C, -0.12));
    g.beginPath(); g.moveTo(-s * 0.35, -s * 0.3); g.quadraticCurveTo(-s * 0.9, -s * 0.25, -s * 1.05, -s * 0.55); g.quadraticCurveTo(-s * 0.8, -s * 0.05, -s * 0.3, -s * 0.05); g.fill();
    // spikes along the back
    g.fillStyle = rgb(shade(C, 0.35));
    for (let k = 0; k < 4; k++) { const sx = -s * 0.45 + k * s * 0.26, sy = -s * 0.62 + Math.abs(k - 1.5) * s * 0.05; g.beginPath(); g.moveTo(sx - s * 0.1, sy + s * 0.06); g.lineTo(sx, sy - s * 0.16); g.lineTo(sx + s * 0.1, sy + s * 0.06); g.fill(); }
    // legs
    g.fillStyle = rgb(shade(C, -0.18));
    g.beginPath(); g.roundRect(-s * 0.32, -s * 0.12, s * 0.2, s * 0.14, s * 0.06); g.roundRect(s * 0.12, -s * 0.12, s * 0.2, s * 0.14, s * 0.06); g.fill();
    // body
    const bg = g.createRadialGradient(-s * 0.1, -s * 0.5, s * 0.1, 0, -s * 0.3, s * 0.7);
    bg.addColorStop(0, rgb(shade(C, 0.25))); bg.addColorStop(1, rgb(shade(C, -0.1)));
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -s * 0.32, s * 0.5, s * 0.34, 0, 0, TAU); g.fill();
    g.fillStyle = rgb(mix(C, [255, 240, 210], 0.55)); g.beginPath(); g.ellipse(s * 0.12, -s * 0.22, s * 0.26, s * 0.18, 0, 0, TAU); g.fill();
    // head on a short neck
    const hx = s * 0.45, hy = -s * 0.72;
    g.fillStyle = rgb(shade(C, 0.1)); g.beginPath(); g.ellipse(s * 0.3, -s * 0.52, s * 0.16, s * 0.22, -0.5, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(hx, hy, s * 0.3, s * 0.24, 0, 0, TAU); g.fill();
    // eye
    if (sleepy > 0.5) { g.strokeStyle = '#2a1c1c'; g.lineWidth = s * 0.04; g.lineCap = 'round'; g.beginPath(); g.arc(hx + s * 0.06, hy - s * 0.04, s * 0.06, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); }
    else { g.fillStyle = 'white'; g.beginPath(); g.arc(hx + s * 0.06, hy - s * 0.06, s * 0.08, 0, TAU); g.fill(); g.fillStyle = '#2a1c1c'; g.beginPath(); g.arc(hx + s * 0.09, hy - s * 0.06, s * 0.045, 0, TAU); g.fill(); }
    // cheek and smile (or a happy open mouth)
    g.fillStyle = 'rgba(255,120,140,0.45)'; g.beginPath(); g.ellipse(hx + s * 0.05, hy + s * 0.08, s * 0.06, s * 0.04, 0, 0, TAU); g.fill();
    g.fillStyle = '#5a2430'; g.strokeStyle = '#5a2430'; g.lineWidth = s * 0.035;
    if (mouth > 0.1) { g.beginPath(); g.ellipse(hx + s * 0.2, hy + s * 0.07, s * 0.07, s * 0.04 + s * 0.06 * mouth, 0, 0, TAU); g.fill(); }
    else { g.beginPath(); g.arc(hx + s * 0.16, hy + s * 0.02, s * 0.08, 0.15 * Math.PI, 0.7 * Math.PI); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(hx + s * 0.26, hy - s * 0.05, s * 0.025, 0, TAU); g.fill();
    g.restore();
  }

  drawEgg(x, y, s, col, crack, lid) {
    const g = this.g;
    g.fillStyle = rgb(mix(col, [255, 248, 230], 0.65));
    const egg = () => { g.beginPath(); g.ellipse(x, y - s * 0.45, s * 0.36, s * 0.46, 0, 0, TAU); };
    if (lid) { g.save(); g.beginPath(); g.rect(x - s, y - s * 0.42, s * 2, s); g.clip(); egg(); g.fill(); g.restore(); }
    else { egg(); g.fill(); }
    // spots in the pad's colour
    g.fillStyle = rgb(col, 0.8);
    for (const [dx, dy, rr] of [[-0.14, -0.35, 0.08], [0.12, -0.55, 0.06], [0.05, -0.2, 0.05], [-0.06, -0.68, 0.05]]) {
      if (lid && dy < -0.42) continue;
      g.beginPath(); g.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); g.fill();
    }
    if (crack > 0) {
      g.strokeStyle = 'rgba(90,60,40,0.7)'; g.lineWidth = s * 0.03;
      g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.42); for (let k = 1; k <= 6; k++) g.lineTo(x - s * 0.3 + k * s * 0.1, y - s * (0.42 + (k % 2 ? 0.06 : -0.02))); g.stroke();
    }
  }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.bump *= Math.exp(-dt * 5);
    this.shake *= Math.exp(-dt * 10);
    // the long neck sways on a spring the beat keeps pushing
    this.swayV += (-this.sway * 14 - this.swayV * 3.2) * dt;
    this.sway += this.swayV * dt;
    if (!this.playing) this.sway = lerp(this.sway, Math.sin(now * 0.6) * 0.15, dt);

    g.save();
    if (this.shake > 0.02) g.translate(Math.sin(now * 70) * this.shake * 3, Math.cos(now * 63) * this.shake * 2);
    g.drawImage(this.bg, 0, 0, w, h);
    this.drawVolcano(now, dt);
    this.drawLongNeck(now);
    // drifting mist
    for (const m of this.mist) {
      m.x = (m.x + m.sp * dt) % 1.4;
      const x = (m.x - 0.2) * w, y = m.y * h;
      const mg = g.createRadialGradient(x, y, 0, x, y, w * 0.35);
      mg.addColorStop(0, `rgba(255,248,240,${m.a})`); mg.addColorStop(1, 'rgba(255,248,240,0)');
      g.fillStyle = mg; g.fillRect(x - w * 0.35, y - h * 0.15, w * 0.7, h * 0.3);
    }
    this.updateIdle(now, dt);
    // spots, back row first so lower ones overlap
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawSpot(row * 4 + col, now, dt);
    this.drawParts(dt);
    g.restore();
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  drawVolcano(now, dt) {
    const g = this.g, V = this.volcano;
    if (!this.playing && Math.random() < dt * 0.15) this.puff(0.5);
    for (let k = this.puffs.length - 1; k >= 0; k--) {
      const p = this.puffs[k];
      p.t += dt;
      if (p.t > 3) { this.puffs.splice(k, 1); continue; }
      const u = p.t / 3, r = V.w * (0.06 + u * 0.25) * (0.6 + p.k * 0.4);
      g.fillStyle = `rgba(250,245,240,${(1 - u) * 0.75})`;
      const x = V.x + (p.dx + u * 0.4) * V.w, y = V.y - u * V.w * 0.9;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x + r * 0.7, y + r * 0.2, r * 0.7, 0, TAU); g.arc(x - r * 0.6, y + r * 0.25, r * 0.6, 0, TAU); g.fill();
    }
  }

  /** A gentle long-necked dinosaur at the back, swaying with the beat. */
  drawLongNeck(now) {
    const g = this.g, N = this.neck, s = Math.min(this.cell * 1.3, this.h * 0.2);
    const col = hexRgb('#8fae8a'), dark = rgb(shade(col, -0.2));
    const x = N.x, y = N.y + s * 0.9;
    g.fillStyle = dark;
    for (const lx of [-0.45, -0.15, 0.2, 0.45]) { g.beginPath(); g.roundRect(x + lx * s - s * 0.08, y - s * 0.25, s * 0.16, s * 0.35, s * 0.05); g.fill(); }
    g.fillStyle = rgb(col);
    g.beginPath(); g.ellipse(x, y - s * 0.35, s * 0.62, s * 0.3, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x - s * 0.55, y - s * 0.4); g.quadraticCurveTo(x - s * 1.1, y - s * 0.3, x - s * 1.3, y - s * 0.05); g.quadraticCurveTo(x - s * 1.0, y - s * 0.2, x - s * 0.5, y - s * 0.2); g.fill();
    // the neck: a curve whose tip sways with the beat
    const a = this.sway * 0.35, tx = x + s * 0.55 + Math.sin(a) * s * 1.2, ty = y - s * 0.35 - Math.cos(a) * s * 1.25;
    g.strokeStyle = rgb(col); g.lineWidth = s * 0.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + s * 0.35, y - s * 0.4); g.quadraticCurveTo(x + s * 0.75, y - s * 0.9, tx, ty); g.stroke();
    g.fillStyle = rgb(col); g.beginPath(); g.ellipse(tx + s * 0.12, ty, s * 0.2, s * 0.13, a * 0.5, 0, TAU); g.fill();
    g.fillStyle = '#2a1c1c'; g.beginPath(); g.arc(tx + s * 0.16, ty - s * 0.03, s * 0.03, 0, TAU); g.fill();
    g.strokeStyle = '#5a2430'; g.lineWidth = s * 0.02; g.beginPath(); g.arc(tx + s * 0.18, ty + s * 0.02, s * 0.06, 0.1 * Math.PI, 0.6 * Math.PI); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.ellipse(x - s * 0.1, y - s * 0.5, s * 0.3, s * 0.08, 0, 0, TAU); g.fill();
  }

  drawSpot(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell, kind = KINDS[i];
    const col = hexRgb(this.colours[i]), muted = this.isMuted(i), seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    const since = now - this.wake[i] + (this.idlePad === i ? 0 : 0);
    const idle = this.idlePad === i ? now - this.idleAt : 9;
    const awake = Math.max(0, 1 - since / 0.9), up = since < 0.9 ? Math.sin(Math.min(1, since / 0.12) * Math.PI / 2) * (since < 0.6 ? 1 : 1 - (since - 0.6) / 0.3) : 0;
    const peek = idle < 2 ? Math.sin(idle / 2 * Math.PI) * 0.6 : 0;
    const lift = Math.max(up, peek), s = c * 0.48, x = p.x, y = p.y + c * 0.18;
    const sleepy = this.playing || since < 1.5 ? 0 : (now - this.lastInput > 8 ? 1 : 0);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    // a soft glow of the pad's colour on the ground, brighter when played
    const R = c * (0.5 + this.flash[i] * 0.2);
    g.globalAlpha *= 0.5 + this.flash[i] * 0.5;
    g.drawImage(this.tinted(i), x - R, y - R * 0.55, R * 2, R * 1.1);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    const dir = i % 2 ? -1 : 1, mouth = awake > 0 ? awake : 0;
    if (kind === 'egg') {
      // a nest, an egg in the pad's colour; a hit pops the top off and a baby peeks out
      g.fillStyle = rgb(shade(SAND, -0.35)); g.beginPath(); g.ellipse(x, y, s * 0.6, s * 0.2, 0, 0, TAU); g.fill();
      g.strokeStyle = rgb(shade(SAND, -0.1)); g.lineWidth = Math.max(1.5, s * 0.03); g.lineCap = 'round';
      for (let k = 0; k < 6; k++) { const a = k * 0.5; g.beginPath(); g.moveTo(x - s * 0.55 + k * s * 0.18, y - s * 0.08 + Math.sin(a) * s * 0.06); g.lineTo(x - s * 0.3 + k * s * 0.18, y + s * 0.1 - Math.cos(a) * s * 0.05); g.stroke(); }
      const wob = (sleepy ? 0 : Math.sin(now * 2 + i) * 0.03) + (peek ? Math.sin(idle * 20) * 0.08 : 0);
      g.save(); g.translate(x, y); g.rotate(wob); g.translate(-x, -y);
      if (lift > 0.02) {
        g.save(); g.beginPath(); g.rect(x - s, y - s * 2, s * 2, s * 1.6); g.clip();
        this.drawDino(x, y - s * 0.15 - lift * s * 0.45, s * 0.75, col, { dir, mouth, grey: muted, squash: 1 + lift * 0.05 });
        g.restore();
      }
      this.drawEgg(x, y, s, muted ? [170, 170, 170] : col, lift > 0.02, lift > 0.02);
      g.restore();
    } else if (kind === 'fern') {
      // a dino hides behind a fern and pops up over it
      const hop = lift * s * 0.75;
      if (lift > 0.02 || !sleepy) this.drawDino(x - s * 0.05, y - hop + s * (lift > 0.02 ? 0 : 0.2), s * 0.85, col, { dir, mouth, sleepy, grey: muted });
      this.drawFern(g, x, y + s * 0.15, s * 0.95, muted ? [140, 150, 140] : mix(GREEN, col, 0.25), Math.sin(now * 1.5 + i) * 0.05 + this.flash[i] * 0.15 * Math.sin(now * 30));
    } else if (kind === 'rock') {
      // a dino stands on a flat rock; a hit makes it hop and stomp
      g.fillStyle = rgb(shade(ROCK, -0.3), 0.5); g.beginPath(); g.ellipse(x, y + s * 0.12, s * 0.7, s * 0.16, 0, 0, TAU); g.fill();
      const rg = g.createLinearGradient(0, y - s * 0.25, 0, y + s * 0.15);
      rg.addColorStop(0, rgb(shade(ROCK, 0.25))); rg.addColorStop(1, rgb(shade(ROCK, -0.15)));
      g.fillStyle = rg; g.beginPath(); g.ellipse(x, y - s * 0.02, s * 0.62, s * 0.22, 0, 0, TAU); g.fill();
      g.fillStyle = rgb(col, muted ? 0.2 : 0.55); g.beginPath(); g.ellipse(x - s * 0.25, y - s * 0.12, s * 0.18, s * 0.06, -0.2, 0, TAU); g.fill();
      const jump = since < 0.45 ? Math.sin(since / 0.45 * Math.PI) * s * 0.55 : 0;
      const squash = since > 0.4 && since < 0.6 ? 1 - 0.25 * Math.sin((since - 0.4) / 0.2 * Math.PI) : 1 + (this.playing ? this.pulse * 0.05 : 0);
      this.drawDino(x, y - s * 0.12 - jump, s * 0.85, col, { dir, mouth, sleepy, squash, grey: muted });
    } else {
      // a little puddle; a dino surfaces with a splash
      g.fillStyle = rgb(shade(SAND, -0.15)); g.beginPath(); g.ellipse(x, y, s * 0.72, s * 0.26, 0, 0, TAU); g.fill();
      const wc = muted ? [150, 160, 170] : mix(WATER, col, 0.35);
      const wg = g.createLinearGradient(0, y - s * 0.2, 0, y + s * 0.2);
      wg.addColorStop(0, rgb(shade(wc, 0.25))); wg.addColorStop(1, rgb(shade(wc, -0.2)));
      g.fillStyle = wg; g.beginPath(); g.ellipse(x, y, s * 0.62, s * 0.2, 0, 0, TAU); g.fill();
      if (lift > 0.02) {
        g.save(); g.beginPath(); g.rect(x - s, y - s * 2, s * 2, s * 2); g.clip();
        this.drawDino(x, y + s * 0.5 - lift * s * 0.75, s * 0.8, col, { dir, mouth, grey: muted });
        g.restore();
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, s * 0.45, s * 0.12, 0, 0, TAU); g.stroke();
      } else {
        // two eyes just above the water
        g.fillStyle = rgb(muted ? [170, 170, 170] : col); g.beginPath(); g.arc(x - s * 0.1, y - s * 0.02, s * 0.08, Math.PI, 0); g.arc(x + s * 0.1, y - s * 0.02, s * 0.08, Math.PI, 0); g.fill();
        if (sleepy) { g.strokeStyle = '#2a1c1c'; g.lineWidth = 1.5; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * s * 0.1 - 3, y - s * 0.05); g.lineTo(x + d * s * 0.1 + 3, y - s * 0.05); g.stroke(); } }
        else { g.fillStyle = '#2a1c1c'; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * s * 0.1 + 1, y - s * 0.06, s * 0.03, 0, TAU); g.fill(); } }
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x + s * 0.2, y + s * 0.05, s * 0.15, s * 0.04, 0, 0, Math.PI); g.stroke();
      }
    }
    if (sleepy && (i * 7) % 5 === 0) this.drawZ(x + s * 0.4, y - s * 0.9, s, now + i);
    g.globalAlpha = 1;
  }

  drawZ(x, y, s, t) {
    const g = this.g, u = (t * 0.5) % 1;
    g.globalAlpha = Math.sin(u * Math.PI) * 0.8;
    g.fillStyle = 'white'; g.font = `800 ${Math.max(12, s * 0.35)}px ui-rounded, system-ui`; g.textAlign = 'center';
    g.fillText('z', x + u * s * 0.2, y - u * s * 0.4);
    g.globalAlpha = 1;
  }

  drawParts(dt) {
    const g = this.g, c = this.cell;
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const q = this.parts[k];
      q.t += dt;
      if (q.t > q.life) { this.parts.splice(k, 1); continue; }
      const u = q.t / q.life;
      if (q.kind === 'ring') {
        g.strokeStyle = rgb(mix(q.col, [255, 255, 255], 0.5), 1 - u); g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(q.x, q.y, c * (0.15 + u * 0.4), c * (0.05 + u * 0.13), 0, 0, TAU); g.stroke();
        continue;
      }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += c * 4 * dt;
      g.globalAlpha = 1 - u;
      if (q.kind === 'dust') { g.fillStyle = 'rgba(200,170,130,0.8)'; g.beginPath(); g.arc(q.x, q.y, q.s * (1 + u), 0, TAU); g.fill(); }
      else if (q.kind === 'drop') { g.fillStyle = rgb(mix(q.col, [220, 240, 255], 0.6)); g.beginPath(); g.arc(q.x, q.y, 3, 0, TAU); g.fill(); }
      else if (q.kind === 'shell') { q.r += q.vr * dt; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = rgb(mix(q.col, [255, 248, 230], 0.65)); g.beginPath(); g.moveTo(-6, 0); g.lineTo(0, -5); g.lineTo(6, 0); g.lineTo(2, 4); g.fill(); g.restore(); }
      else { q.r += q.vr * dt; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = '#5ea34f'; g.beginPath(); g.ellipse(0, 0, 7, 3, 0, 0, TAU); g.fill(); g.restore(); }
    }
    g.globalAlpha = 1;
  }

  updateIdle(now, dt) {
    if (this.playing || now - this.lastInput < 8) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 10 + Math.random() * 10;
    // one dinosaur peeks out, looks about, and chirps quietly
    this.idlePad = Math.floor(Math.random() * 16);
    this.idleAt = now;
    this.onIdleSound?.();
  }
}
