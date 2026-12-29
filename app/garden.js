// Night garden: a picture you play. 16 flower buds on stems under the moon (pad 1 bottom left), each
// in its pad's colour. A hit opens that bud into a flower at once and lets a firefly go. Play more
// and the garden fills: flowers stay open a while and the fireflies gather and glow on the beat.
// Leave it alone and the garden dozes: flowers fold up, fireflies drift off, and now and then the
// owl in the tree hoots softly. All art is drawn here; nothing is copied.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const LEAF = hexRgb('#3d7a5a'), GLOW = [255, 240, 150];
const MAX_FLIES = 46;

export class Garden extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.open = new Float32Array(16);       // how open each flower is (0 bud .. 1 full)
    this.bloomAt = new Float32Array(16).fill(-9);
    this.flies = [];
    this.parts = [];
    this.sway = 0; this.swayV = 0; this.swayDir = 1;
    this.busy = 0;                           // recent activity, fills the garden
    this.nextIdle = 9; this.hootAt = -9; this.blinkAt = 3;
    const r = rand(31);
    this.jit = [...Array(16)].map(() => [(r() - 0.5) * 0.12, (r() - 0.5) * 0.08, r(), 5 + Math.floor(r() * 2)]);
    this.stars = [...Array(90)].map(() => ({ x: r(), y: r() * 0.5, s: 0.6 + r() * 1.4, p: r() * TAU }));
    for (let k = 0; k < 6; k++) this.addFly(null);
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => {
      const col = i % 4, row = 3 - Math.floor(i / 4), j = this.jit[i];
      return { x: this.gx + (col + 0.5 + j[0]) * c, y: this.gy + (row + 0.45 + j[1]) * c, r: c * 0.42 };
    });
    this.buildBackground();
  }

  // ------------------------------------------------------------------ events
  hit(pads, live) {
    if (live) this.touch();
    const t = performance.now() / 1000;
    for (const i of pads) {
      this.flash[i] = 1;
      this.bloomAt[i] = t;
      this.open[i] = Math.max(this.open[i], 0.35);
      this.busy = Math.min(1, this.busy + 0.06);
      const p = this.pads[i], col = hexRgb(this.colours[i]);
      this.addFly(p, col);
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * TAU, v = this.cell * (0.4 + Math.random() * 0.5);
        this.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - this.cell * 0.3, t: 0, life: 0.7, col });
      }
    }
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) {
    super.beat(strong);
    this.swayDir = -this.swayDir;
    this.swayV += this.swayDir * (strong ? 1.2 : 0.8);
    for (const f of this.flies) f.glow = Math.max(f.glow, strong ? 1 : 0.7);
  }

  addFly(p, col) {
    if (this.flies.length >= MAX_FLIES) this.flies.shift();
    const w = this.w || 800, h = this.h || 600;
    this.flies.push({
      x: p ? p.x : Math.random() * w, y: p ? p.y - (this.cell || 80) * 0.3 : h * (0.2 + Math.random() * 0.5),
      vx: 0, vy: 0, ph: Math.random() * TAU, sp: 0.6 + Math.random() * 0.8, glow: 1,
      col: col ? mix(col, GLOW, 0.55) : GLOW, home: p ? { x: p.x, y: p.y } : null, age: 0,
    });
  }

  // ------------------------------------------------------------------ background
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0d1033'); sky.addColorStop(0.45, '#23285a'); sky.addColorStop(0.7, '#2c4a5a'); sky.addColorStop(1, '#1d3a33');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // the moon, top right, with a soft halo
    const mx = w * 0.84, my = h * 0.14, mr = Math.min(w, h) * 0.06;
    this.moon = { x: mx, y: my, r: mr };
    const hg = g.createRadialGradient(mx, my, mr, mx, my, mr * 5);
    hg.addColorStop(0, 'rgba(255,245,210,0.35)'); hg.addColorStop(1, 'rgba(255,245,210,0)');
    g.fillStyle = hg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(220,210,170,0.5)';
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.2, 0.22], [0.1, -0.4, 0.1]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); g.fill(); }
    // hedges, back to front
    const r = rand(5);
    const hedge = (y0, amp, col) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 30; x += 30) g.lineTo(x, y0 - Math.abs(Math.sin(x * 0.02 + amp)) * amp - r() * amp * 0.3);
      g.lineTo(w, h); g.fill();
    };
    hedge(h * 0.36, 26, '#1b2d3f'); hedge(h * 0.44, 20, '#1a3a36');
    // a tree on the left for the owl
    const tx = Math.max(50, this.gx * 0.45), ty = h * 0.42;
    g.fillStyle = '#18241f';
    g.beginPath(); g.moveTo(tx - 16, h); g.lineTo(tx - 9, ty - h * 0.1); g.lineTo(tx + 9, ty - h * 0.1); g.lineTo(tx + 16, h); g.fill();
    g.strokeStyle = '#18241f'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(tx, ty - h * 0.06); g.quadraticCurveTo(tx + c * 0.5, ty - h * 0.12, tx + c * 0.9, ty - h * 0.13); g.stroke();
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#1d3a2f' : '#204236'; g.beginPath(); g.arc(tx + (r() - 0.4) * c * 1.1, ty - h * 0.2 - r() * h * 0.12, c * (0.3 + r() * 0.25), 0, TAU); g.fill(); }
    this.owl = { x: tx + c * 0.6, y: ty - h * 0.125, s: Math.min(c * 0.32, 40) };
    // the lawn
    const lg = g.createLinearGradient(0, h * 0.45, 0, h);
    lg.addColorStop(0, '#24493c'); lg.addColorStop(1, '#173328');
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.5); for (let x = 0; x <= w; x += 24) g.lineTo(x, h * 0.5 + Math.sin(x * 0.012) * 8); g.lineTo(w, h); g.fill();
    for (let k = 0; k < 240; k++) {
      const x = r() * w, y = h * 0.5 + r() * h * 0.5;
      g.strokeStyle = rgb(mix(hexRgb('#1d3d31'), hexRgb('#4f8a6a'), r()), 0.5); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 6); g.stroke();
    }
    this.bg = cv;
  }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.swayV += (-this.sway * 12 - this.swayV * 3) * dt;
    this.sway += this.swayV * dt;
    const quiet = now - this.lastInput;
    const dozing = !this.playing && quiet > 10;
    this.busy *= Math.exp(-dt * (this.playing ? 0.05 : dozing ? 0.4 : 0.12));
    g.drawImage(this.bg, 0, 0, w, h);
    // stars twinkle, a little brighter on the beat
    for (const s of this.stars) {
      g.fillStyle = `rgba(255,250,230,${0.35 + 0.3 * Math.sin(now * 1.3 + s.p) + this.pulse * 0.25})`;
      g.fillRect(s.x * w, s.y * h, s.s, s.s);
    }
    this.drawOwl(now, dt);
    this.updateIdle(now, dt, quiet);
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawFlower(row * 4 + col, now, dt, dozing);
    this.drawFlies(now, dt, dozing);
    this.drawParts(dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  drawFlower(i, now, dt, dozing) {
    const g = this.g, p = this.pads[i], c = this.cell, j = this.jit[i];
    const col = this.isMuted(i) ? [150, 150, 160] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    // open fast on a hit, then fold up slowly; the busier the garden, the longer flowers stay open
    const since = now - this.bloomAt[i];
    const target = since < 0.15 ? 1 : since < 2 + this.busy * 10 ? 1 : this.playing ? 0.25 + this.busy * 0.5 : dozing ? 0 : 0.15;
    this.open[i] = since < 0.15 ? lerp(this.open[i], 1, 1 - Math.exp(-dt * 40)) : lerp(this.open[i], target, 1 - Math.exp(-dt * 0.8));
    const o = this.open[i], s = c * 0.46;
    const bx = p.x, by = p.y + c * 0.42;   // stem foot
    const lean = this.sway * 0.18 + Math.sin(now * 0.8 + j[2] * 6) * 0.04 + this.flash[i] * 0.12 * Math.sin(since * 18) * Math.exp(-since * 3);
    const hx = bx + Math.sin(lean) * s * 0.9, hy = p.y - c * 0.02 - Math.cos(lean) * s * 0.1;
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    // glow under the flower in its pad colour
    const R = c * (0.42 + o * 0.15 + this.flash[i] * 0.15);
    g.globalAlpha *= 0.25 + o * 0.4 + this.flash[i] * 0.35;
    g.drawImage(this.tinted(i), hx - R, hy - R, R * 2, R * 2);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    // stem and two leaves
    g.strokeStyle = rgb(LEAF); g.lineWidth = Math.max(2, s * 0.08); g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx, by - s * 0.5, hx, hy); g.stroke();
    g.fillStyle = rgb(shade(LEAF, 0.1));
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(bx + d * s * 0.2, by - s * 0.25 - (d > 0 ? s * 0.12 : 0), s * 0.22, s * 0.08, d * -0.6, 0, TAU); g.fill(); }
    // petals: a closed bud opens into a flower
    const n = j[3], petal = s * (0.22 + o * 0.32), wide = s * (0.1 + o * 0.12);
    g.save(); g.translate(hx, hy); g.rotate(lean * 0.6);
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (k - (n - 1) / 2) * (TAU / n) * (0.2 + o * 0.8);
      const d = petal * (0.35 + o * 0.25);
      g.fillStyle = rgb(shade(col, (k % 2 ? -0.05 : 0.12) + o * 0.05));
      g.beginPath(); g.ellipse(Math.cos(a) * d * o, Math.sin(a) * d * o - (1 - o) * s * 0.1, wide, petal * 0.6, a + Math.PI / 2, 0, TAU); g.fill();
    }
    if (o > 0.3) {
      const cg = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.14);
      cg.addColorStop(0, '#fff7c2'); cg.addColorStop(1, rgb(mix(col, [255, 220, 120], 0.6)));
      g.fillStyle = cg; g.globalAlpha *= clamp((o - 0.3) * 2, 0, 1);
      g.beginPath(); g.arc(0, 0, s * 0.13 * o, 0, TAU); g.fill();
    } else {
      // green sepals hug the bud
      g.fillStyle = rgb(LEAF);
      g.beginPath(); g.ellipse(-s * 0.08, s * 0.08, s * 0.06, s * 0.14, 0.5, 0, TAU); g.ellipse(s * 0.08, s * 0.08, s * 0.06, s * 0.14, -0.5, 0, TAU); g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  drawFlies(now, dt, dozing) {
    const g = this.g, c = this.cell, w = this.w, h = this.h;
    // a busy garden keeps more fireflies; a dozing one lets them drift away
    const keep = dozing ? 3 : Math.round(6 + this.busy * 30);
    for (let k = this.flies.length - 1; k >= 0; k--) {
      const f = this.flies[k];
      f.age += dt; f.ph += dt * f.sp;
      f.glow = Math.max(0, f.glow - dt * 1.4);
      const leaving = k < this.flies.length - keep;
      const tx = f.home && f.age < 2.5 ? f.home.x + Math.cos(f.ph * 1.7) * c * 0.5 : w * 0.5 + Math.cos(f.ph * 0.7 + k) * w * 0.4;
      const ty = f.home && f.age < 2.5 ? f.home.y - c * 0.4 + Math.sin(f.ph * 2.1) * c * 0.3 : h * 0.35 + Math.sin(f.ph * 0.9 + k * 1.3) * h * 0.25;
      f.vx += ((leaving ? (k % 2 ? w + 60 : -60) : tx) - f.x) * dt * 0.9 - f.vx * dt * 1.5;
      f.vy += ((leaving ? -40 : ty) - f.y) * dt * 0.9 - f.vy * dt * 1.5;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (leaving && (f.x < -50 || f.x > w + 50 || f.y < -30)) { this.flies.splice(k, 1); continue; }
      const blink = 0.4 + 0.35 * Math.sin(f.ph * 3) + f.glow * 0.5;
      const R = c * (0.08 + f.glow * 0.06);
      const fg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
      fg.addColorStop(0, rgb(f.col, clamp(blink, 0, 1))); fg.addColorStop(1, rgb(f.col, 0));
      g.fillStyle = fg; g.beginPath(); g.arc(f.x, f.y, R, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,255,230,${clamp(blink, 0.2, 1)})`; g.beginPath(); g.arc(f.x, f.y, 1.6, 0, TAU); g.fill();
    }
    if (!dozing && this.flies.length < keep && Math.random() < dt * 0.8) this.addFly(null);
  }

  drawParts(dt) {
    const g = this.g;
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const q = this.parts[k];
      q.t += dt;
      if (q.t > q.life) { this.parts.splice(k, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.95; q.vy *= 0.95;
      g.fillStyle = rgb(mix(q.col, [255, 255, 220], 0.5), 1 - q.t / q.life);
      g.beginPath(); g.arc(q.x, q.y, 2.2, 0, TAU); g.fill();
    }
  }

  /** The owl on its branch: blinks now and then, turns and hoots when the garden is quiet. */
  drawOwl(now, dt) {
    const g = this.g, O = this.owl, s = O.s;
    const hoot = now - this.hootAt, turn = hoot < 1.6 ? Math.sin(hoot / 1.6 * Math.PI) : 0;
    if (now > this.blinkAt + 0.15) { if (now > this.blinkAt + 3) this.blinkAt = now + 2 + Math.random() * 4; }
    const blinking = now > this.blinkAt && now < this.blinkAt + 0.15;
    const x = O.x, y = O.y - s * (0.55 + turn * 0.08);
    g.fillStyle = '#7a6250'; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.62, 0, 0, TAU); g.fill();
    g.fillStyle = '#c8b090'; g.beginPath(); g.ellipse(x, y + s * 0.15, s * 0.32, s * 0.38, 0, 0, TAU); g.fill();
    g.fillStyle = '#7a6250';
    g.beginPath(); g.moveTo(x - s * 0.42, y - s * 0.45); g.lineTo(x - s * 0.3, y - s * 0.78); g.lineTo(x - s * 0.15, y - s * 0.5); g.fill();
    g.beginPath(); g.moveTo(x + s * 0.42, y - s * 0.45); g.lineTo(x + s * 0.3, y - s * 0.78); g.lineTo(x + s * 0.15, y - s * 0.5); g.fill();
    const ex = turn * s * 0.08;
    for (const d of [-1, 1]) {
      g.fillStyle = '#f4e6b8'; g.beginPath(); g.arc(x + d * s * 0.2 + ex, y - s * 0.25, s * 0.17, 0, TAU); g.fill();
      if (blinking || (!this.playing && now - this.lastInput > 14 && turn === 0)) {
        g.strokeStyle = '#3a2a20'; g.lineWidth = Math.max(1.5, s * 0.05);
        g.beginPath(); g.arc(x + d * s * 0.2 + ex, y - s * 0.27, s * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      } else { g.fillStyle = '#1b1418'; g.beginPath(); g.arc(x + d * s * 0.2 + ex * 1.5, y - s * 0.25, s * 0.08, 0, TAU); g.fill(); }
    }
    g.fillStyle = '#e8a040'; g.beginPath(); g.moveTo(x - s * 0.06 + ex, y - s * 0.12); g.lineTo(x + s * 0.06 + ex, y - s * 0.12); g.lineTo(x + ex, y + (turn > 0.3 ? s * 0.08 : 0.02)); g.fill();
    if (turn > 0.2) {   // little notes float from the hoot
      g.fillStyle = `rgba(255,245,210,${turn})`; g.font = `700 ${Math.max(12, s * 0.4)}px ui-rounded, system-ui`; g.textAlign = 'center';
      g.fillText('♪', x + s * 0.7, y - s * 0.6 - hoot * s * 0.5);
    }
  }

  updateIdle(now, dt, quiet) {
    if (this.playing || quiet < 10) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 12 + Math.random() * 10;
    this.hootAt = now;
    this.onIdleSound?.();
  }
}
