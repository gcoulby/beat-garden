// Space station: a picture you play. A round-cornered station floats over a planet with 16 lit
// windows (pad 1 bottom left), each with a small alien in its pad's colour. A hit wakes that alien at
// once and it does its own thing: waves, bounces, spins, or blows a bubble. The busier the beat, the
// more little ships drift past outside. Left alone, the aliens doze and now and then one blinks awake
// with a soft blip. All art is drawn here; nothing is copied.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const ACTS = ['wave', 'bounce', 'spin', 'bubble'];
const MAX_SHIPS = 9;

export class Space extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.wake = new Float32Array(16).fill(-9);
    this.ships = [];
    this.busy = 0;
    this.nextIdle = 9; this.idlePad = -1; this.idleAt = -9;
    const r = rand(77);
    this.stars = [...Array(160)].map(() => ({ x: r(), y: r(), s: 0.5 + r() * 1.6, d: 0.2 + r() * 0.8, p: r() * TAU }));
    this.act = [...Array(16)].map((_, i) => ACTS[(i * 3 + Math.floor(i / 4)) % 4]);
    this.eyes = [...Array(16)].map((_, i) => 1 + ((i * 5) % 3));   // one, two or three eyes
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => ({ x: this.gx + (i % 4 + 0.5) * c, y: this.gy + (3 - Math.floor(i / 4) + 0.5) * c, r: c * 0.42 }));
    this.buildBackground();
  }

  hit(pads, live) {
    if (live) this.touch();
    const t = performance.now() / 1000;
    for (const i of pads) { this.flash[i] = 1; this.wake[i] = t; this.busy = Math.min(1, this.busy + 0.05); }
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) {
    super.beat(strong);
    if (strong && this.ships.length < Math.round(1 + this.busy * MAX_SHIPS)) this.launch();
  }
  launch() {
    const dir = Math.random() < 0.5 ? 1 : -1, w = this.w, h = this.h;
    this.ships.push({ x: dir > 0 ? -60 : w + 60, y: h * (0.08 + Math.random() * 0.8), dir, v: 40 + Math.random() * 70, s: 0.6 + Math.random() * 0.7, hue: Math.floor(Math.random() * 16), ph: Math.random() * TAU });
  }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // a nebula glow
    for (const [x, y, r, col] of [[0.2, 0.3, 0.4, '120,80,200'], [0.85, 0.7, 0.35, '60,140,200']]) {
      const ng = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
      ng.addColorStop(0, `rgba(${col},0.25)`); ng.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = ng; g.fillRect(0, 0, w, h);
    }
    // the planet, low left, with a ring
    const px = w * 0.12, py = h * 0.92, pr = Math.min(w, h) * 0.32;
    const pg = g.createRadialGradient(px + pr * 0.3, py - pr * 0.4, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#ffb3c6'); pg.addColorStop(0.6, '#c06c84'); pg.addColorStop(1, '#5a2a5a');
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,220,180,0.45)'; g.lineWidth = pr * 0.05;
    g.beginPath(); g.ellipse(px, py, pr * 1.5, pr * 0.3, -0.25, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    // the station hull behind the windows, with struts and solar panels
    const x0 = this.gx - c * 0.18, y0 = this.gy - c * 0.12, ww = c * 4.36, hh = c * 4.24;
    g.fillStyle = '#3c4466';
    for (const side of [-1, 1]) {
      const sx = side < 0 ? x0 - c * 0.9 : x0 + ww + c * 0.2;
      g.fillRect(side < 0 ? sx + c * 0.6 : x0 + ww, y0 + hh * 0.48, c * 0.3, c * 0.08);
      for (let k = 0; k < 2; k++) {
        g.fillStyle = '#28407a'; g.fillRect(sx, y0 + hh * (0.25 + k * 0.28), c * 0.7, hh * 0.22);
        g.strokeStyle = '#6a88c8'; g.lineWidth = 1;
        for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(sx + j * c * 0.175, y0 + hh * (0.25 + k * 0.28)); g.lineTo(sx + j * c * 0.175, y0 + hh * (0.47 + k * 0.28)); g.stroke(); }
        g.fillStyle = '#3c4466';
      }
    }
    const hg = g.createLinearGradient(x0, 0, x0 + ww, 0);
    hg.addColorStop(0, '#5b6488'); hg.addColorStop(0.5, '#8a93b8'); hg.addColorStop(1, '#5b6488');
    g.fillStyle = hg; g.beginPath(); g.roundRect(x0, y0, ww, hh, c * 0.4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 2;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x0 + 8, y0 + k * hh / 4); g.lineTo(x0 + ww - 8, y0 + k * hh / 4); g.stroke(); }
    // rivets
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let k = 0; k < 40; k++) { g.beginPath(); g.arc(x0 + 10 + (k % 20) * (ww - 20) / 19, k < 20 ? y0 + 8 : y0 + hh - 8, 1.6, 0, TAU); g.fill(); }
    // antenna with a light on top
    g.strokeStyle = '#8a93b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + ww * 0.8, y0); g.lineTo(x0 + ww * 0.8, y0 - c * 0.3); g.stroke();
    this.beacon = { x: x0 + ww * 0.8, y: y0 - c * 0.3 };
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.busy *= Math.exp(-dt * (this.playing ? 0.04 : 0.15));
    if (!this.sky || this.skyH !== h) { this.sky = g.createLinearGradient(0, 0, 0, h); this.sky.addColorStop(0, '#070818'); this.sky.addColorStop(1, '#1a1440'); this.skyH = h; }
    g.fillStyle = this.sky; g.fillRect(0, 0, w, h);
    // stars drift slowly; near ones faster
    for (const s of this.stars) {
      const x = ((s.x - now * 0.004 * s.d) % 1 + 1) % 1;
      g.fillStyle = `rgba(255,255,255,${0.4 + 0.35 * Math.sin(now * 2 * s.d + s.p)})`;
      g.fillRect(x * w, s.y * h, s.s, s.s);
    }
    g.drawImage(this.bg, 0, 0, w, h);
    this.drawShips(now, dt);
    // beacon blinks on the beat
    const B = this.beacon;
    g.fillStyle = `rgba(255,90,120,${0.4 + this.pulse * 0.6})`; g.beginPath(); g.arc(B.x, B.y, 4 + this.pulse * 3, 0, TAU); g.fill();
    this.updateIdle(now, dt);
    for (let i = 0; i < 16; i++) this.drawWindow(i, now, dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  drawShips(now, dt) {
    const g = this.g;
    for (let k = this.ships.length - 1; k >= 0; k--) {
      const S = this.ships[k];
      S.x += S.dir * S.v * dt;
      if (S.x < -100 || S.x > this.w + 100) { this.ships.splice(k, 1); continue; }
      const s = this.cell * 0.22 * S.s, y = S.y + Math.sin(now * 1.5 + S.ph) * 6, col = hexRgb(this.colours[S.hue]);
      g.save(); g.translate(S.x, y); g.scale(S.dir, 1);
      // flame
      g.fillStyle = `rgba(255,190,90,${0.6 + 0.4 * Math.sin(now * 30 + S.ph)})`;
      g.beginPath(); g.moveTo(-s * 1.1, -s * 0.18); g.lineTo(-s * (1.6 + Math.random() * 0.3), 0); g.lineTo(-s * 1.1, s * 0.18); g.fill();
      g.fillStyle = rgb(col); g.beginPath(); g.ellipse(0, 0, s * 1.1, s * 0.4, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(200,240,255,0.85)'; g.beginPath(); g.ellipse(s * 0.25, -s * 0.2, s * 0.35, s * 0.28, 0, Math.PI, TAU); g.fill();
      g.fillStyle = rgb(shade(col, -0.25)); g.beginPath(); g.moveTo(-s * 0.6, s * 0.2); g.lineTo(-s * 1.0, s * 0.6); g.lineTo(-s * 0.2, s * 0.3); g.fill();
      g.restore();
    }
  }

  drawWindow(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell;
    const col = this.isMuted(i) ? [150, 150, 165] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    const since = now - this.wake[i], awake = Math.max(0, 1 - since / 0.9);
    const idle = this.idlePad === i ? now - this.idleAt : 9;
    const sleepy = !this.playing && since > 1.5 && now - this.lastInput > 10 && idle > 2;
    const R = c * 0.4;
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    // the window: a porthole lit in the pad's colour, brighter when played
    g.fillStyle = '#2b3150'; g.beginPath(); g.arc(p.x, p.y, R * 1.08, 0, TAU); g.fill();
    const lit = 0.35 + this.flash[i] * 0.65 + (sleepy ? -0.15 : 0);
    const wg = g.createRadialGradient(p.x, p.y - R * 0.3, R * 0.1, p.x, p.y, R);
    wg.addColorStop(0, rgb(mix(col, [255, 255, 255], 0.55), clamp(lit + 0.2, 0, 1))); wg.addColorStop(1, rgb(shade(col, -0.35), clamp(lit + 0.35, 0, 1)));
    g.fillStyle = wg; g.beginPath(); g.arc(p.x, p.y, R, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(p.x, p.y, R, 0, TAU); g.clip();
    this.drawAlien(i, p.x, p.y + R * 0.25, R, col, since, awake, sleepy, now, idle);
    g.restore();
    // glass shine and frame
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(p.x - R * 0.35, p.y - R * 0.45, R * 0.3, R * 0.12, -0.6, 0, TAU); g.fill();
    g.strokeStyle = '#c3cae6'; g.lineWidth = Math.max(3, R * 0.09); g.beginPath(); g.arc(p.x, p.y, R, 0, TAU); g.stroke();
    g.fillStyle = '#9aa3c8';
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.beginPath(); g.arc(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, 2, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }

  /** A small round alien: antennae, one to three eyes, and its own move when woken. */
  drawAlien(i, x, y, R, col, since, awake, sleepy, now, idle) {
    const g = this.g, act = this.act[i], s = R * 0.62;
    let dy = Math.sin(now * 1.4 + i) * s * 0.04, rot = 0, sq = 1;
    const u = clamp(since / 0.7, 0, 1);
    if (act === 'bounce' && u < 1) { dy -= Math.sin(u * Math.PI) * s * 0.5; sq = 1 + Math.sin(u * Math.PI * 2) * 0.08; }
    if (act === 'spin' && u < 1) rot = u * TAU;
    if (idle < 2) dy -= Math.sin(idle / 2 * Math.PI) * s * 0.25;
    if (this.playing && !sleepy) dy -= this.pulse * s * 0.06;
    g.save(); g.translate(x, y + dy); g.rotate(rot); g.scale(1 / sq, sq);
    // antennae
    g.strokeStyle = rgb(shade(col, -0.1)); g.lineWidth = Math.max(1.5, s * 0.06); g.lineCap = 'round';
    for (const d of [-1, 1]) {
      const wob = Math.sin(now * 3 + i + d) * s * 0.05;
      g.beginPath(); g.moveTo(d * s * 0.2, -s * 0.5); g.quadraticCurveTo(d * s * 0.3, -s * 0.8, d * s * 0.35 + wob, -s * 0.95); g.stroke();
      g.fillStyle = rgb(mix(col, [255, 255, 200], 0.5 + awake * 0.5)); g.beginPath(); g.arc(d * s * 0.35 + wob, -s * 0.95, s * (0.08 + awake * 0.05), 0, TAU); g.fill();
    }
    // body
    const bg = g.createRadialGradient(-s * 0.15, -s * 0.3, s * 0.05, 0, -s * 0.05, s * 0.65);
    bg.addColorStop(0, rgb(mix(col, [255, 255, 255], 0.45))); bg.addColorStop(1, rgb(shade(col, 0.05)));
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -s * 0.05, s * 0.55, s * 0.6, 0, 0, TAU); g.fill();
    // arms: a wave lifts one
    g.strokeStyle = rgb(col); g.lineWidth = s * 0.14;
    const wave = act === 'wave' && u < 1 ? Math.sin(u * Math.PI * 4) : 0;
    g.beginPath(); g.moveTo(-s * 0.5, s * 0.05); g.lineTo(-s * 0.75, s * 0.25); g.stroke();
    g.beginPath(); g.moveTo(s * 0.5, s * 0.0); g.lineTo(s * 0.8 + wave * s * 0.12, act === 'wave' && u < 1 ? -s * 0.45 : s * 0.25); g.stroke();
    // eyes
    const n = this.eyes[i], ey = -s * 0.2;
    for (let k = 0; k < n; k++) {
      const ex = (k - (n - 1) / 2) * s * 0.3, er = s * (n === 1 ? 0.2 : 0.13);
      if (sleepy) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.arc(ex, ey, er * 0.8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      else {
        g.fillStyle = 'white'; g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.fill();
        g.fillStyle = '#1b1418'; g.beginPath(); g.arc(ex + Math.sin(now * 0.7 + i) * er * 0.3, ey + er * 0.1, er * 0.5, 0, TAU); g.fill();
      }
    }
    // mouth
    if (awake > 0.1) { g.fillStyle = '#5a2430'; g.beginPath(); g.ellipse(0, s * 0.15, s * 0.12, s * 0.05 + s * 0.08 * awake, 0, 0, TAU); g.fill(); }
    else { g.strokeStyle = '#5a2430'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.arc(0, s * 0.08, s * 0.12, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    g.restore();
    // a bubble of gum grows and pops
    if (act === 'bubble' && u < 1) {
      const br = Math.max(0, s * 0.35 * Math.sin(u * Math.PI));
      g.fillStyle = 'rgba(255,170,210,0.75)'; g.beginPath(); g.arc(x, y + dy + s * 0.25, br, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(x - br * 0.3, y + dy + s * 0.25 - br * 0.3, br * 0.2, 0, TAU); g.fill();
    }
    if (sleepy && (i * 7) % 5 === 0) {
      const z = (now * 0.5 + i) % 1;
      g.globalAlpha *= Math.sin(z * Math.PI) * 0.8; g.fillStyle = 'white'; g.font = `800 ${Math.max(11, s * 0.4)}px ui-rounded, system-ui`; g.textAlign = 'center';
      g.fillText('z', x + s * 0.5, y - s * 0.6 - z * s * 0.4); g.globalAlpha = 1;
    }
  }

  updateIdle(now, dt) {
    if (this.playing || now - this.lastInput < 10) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 12 + Math.random() * 10;
    this.idlePad = Math.floor(Math.random() * 16); this.idleAt = now;
    this.onIdleSound?.();
  }
}
