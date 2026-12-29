// Snake jungle: a picture you play. 16 homes in a bright jungle (pad 1 bottom left): baskets,
// branches and rocks, each with a little snake in its pad's colour. A hit makes that snake pop up out
// of its basket, uncoil from its branch or peek over its rock, at once. One long snake winds across
// the jungle in time with the music, its head gliding between the spots that play. Left alone, the
// snakes curl up and doze, and now and then one gives a soft hiss. Cute and colourful: round heads,
// big eyes, no fangs, no striking. All art is drawn here; nothing is copied.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const HOMES = [
  'basket', 'rock', 'branch', 'basket',
  'branch', 'basket', 'rock', 'branch',
  'rock', 'branch', 'basket', 'rock',
  'basket', 'rock', 'branch', 'basket',
];
const LEAF = hexRgb('#2f9e44'), WICKER = hexRgb('#c8955a'), STONE = hexRgb('#9aa5a0'), BARK = hexRgb('#7a5236');
const BODY = 90;   // points in the long snake's trail

export class Snake extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.wake = new Float32Array(16).fill(-9);
    this.trail = [];
    this.head = null; this.target = null; this.lastTarget = -1;
    this.nextIdle = 9; this.idlePad = -1; this.idleAt = -9;
    const r = rand(33);
    this.leaves = [...Array(26)].map(() => ({ x: r(), y: r(), s: 0.6 + r() * 0.8, a: r() * TAU, d: r() }));
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => ({ x: this.gx + (i % 4 + 0.5) * c, y: this.gy + (3 - Math.floor(i / 4) + 0.55) * c, r: c * 0.42 }));
    this.buildBackground();
    if (!this.head) {
      // the long snake starts winding along the bottom of the jungle
      this.head = { x: this.gx - c * 0.5, y: this.gy + c * 4.1, a: 0 };
      this.trail = [...Array(BODY)].map((_, k) => ({ x: this.head.x - k * 4, y: this.head.y }));
    }
  }

  hit(pads, live) {
    if (live) this.touch();
    const t = performance.now() / 1000;
    for (const i of pads) { this.flash[i] = 1; this.wake[i] = t; }
    // the long snake heads for a gap beside the last spot played, never onto a home
    const i = pads[pads.length - 1], p = this.pads[i], c = this.cell;
    const side = (i + Math.floor(t * 2)) % 4;
    const off = [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]][side];
    this.target = { x: p.x + off[0] * c, y: p.y + off[1] * c * 0.9 };
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f5132'); bg.addColorStop(0.5, '#2b8a3e'); bg.addColorStop(1, '#5c940d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // sun dapples
    const r = rand(17);
    for (let k = 0; k < 14; k++) { const x = r() * w, y = r() * h, rr = 30 + r() * 80; const sg = g.createRadialGradient(x, y, 0, x, y, rr); sg.addColorStop(0, 'rgba(255,250,180,0.18)'); sg.addColorStop(1, 'rgba(255,250,180,0)'); g.fillStyle = sg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // big leaves at the edges and hanging vines
    const bigLeaf = (x, y, s, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, -s * 0.35, s, 0); g.quadraticCurveTo(s * 0.5, s * 0.35, 0, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(s, 0); g.stroke(); g.restore(); };
    for (let k = 0; k < 22; k++) { const left = k % 2 === 0, x = left ? r() * this.gx * 0.8 : w - r() * (w - this.gx - c * 4) * 0.8; bigLeaf(x, r() * h, c * (0.5 + r() * 0.6), (left ? 0 : Math.PI) + (r() - 0.5) * 1.4, rgb(shade(LEAF, (r() - 0.5) * 0.4))); }
    g.strokeStyle = '#2f7a3a'; g.lineWidth = 4;
    for (let k = 0; k < 7; k++) { const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 30, h * 0.15, x - 10, h * (0.18 + r() * 0.2)); g.stroke(); bigLeaf(x - 10, h * 0.3, 22, 1.4, '#40c057'); }
    // flowers
    for (let k = 0; k < 18; k++) { const x = r() * w, y = h * 0.3 + r() * h * 0.7; g.fillStyle = ['#ff8fab', '#ffd43b', '#ff922b', '#da77f2'][k % 4]; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.5, 0, TAU); g.fill(); } g.fillStyle = '#fff3bf'; g.beginPath(); g.arc(x, y, 2.5, 0, TAU); g.fill(); }
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    g.drawImage(this.bg, 0, 0, w, h);
    this.updateIdle(now, dt);
    this.moveLongSnake(now, dt);
    this.drawLongSnake(now);
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawHome(row * 4 + col, now, dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  moveLongSnake(now, dt) {
    const H = this.head, c = this.cell;
    let tx, ty;
    if (this.target && (this.playing || now - this.lastInput < 4)) { tx = this.target.x; ty = this.target.y; }
    else {
      // wander slowly around the outside of the grid
      const a = now * 0.12, R = c * 2.35;
      tx = this.gx + c * 2 + Math.cos(a) * R; ty = this.gy + c * 2 + Math.sin(a) * R * 0.95;
    }
    const want = Math.atan2(ty - H.y, tx - H.x), dist = Math.hypot(tx - H.x, ty - H.y);
    let d = want - H.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    H.a += clamp(d, -6 * dt, 6 * dt) + Math.sin(now * 5) * 0.6 * dt;
    const speed = (this.playing ? 3.2 : 1.6) * c * Math.min(1, dist / (c * 0.3) + 0.25);
    H.x += Math.cos(H.a) * speed * dt; H.y += Math.sin(H.a) * speed * dt;
    // the trail follows the head, keeping its points evenly spaced
    this.trail[0].x = H.x; this.trail[0].y = H.y;
    const gap = c * 0.045;
    for (let k = 1; k < this.trail.length; k++) {
      const a = this.trail[k - 1], b = this.trail[k], dd = Math.hypot(a.x - b.x, a.y - b.y);
      if (dd > gap) { b.x = a.x + (b.x - a.x) * gap / dd; b.y = a.y + (b.y - a.y) * gap / dd; }
    }
  }

  drawLongSnake(now) {
    const g = this.g, c = this.cell, T = this.trail, n = T.length;
    const cols = [0, 4, 8, 12, 15].map(i => hexRgb(this.colours[i]));
    // body: a fat round line, thinning to the tail, with stripes in the kit's colours
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = n - 1; k > 0; k--) {
      const u = k / n, wdt = c * 0.13 * (1 - u * 0.75) * (1 + this.pulse * 0.08);
      g.strokeStyle = rgb(cols[Math.floor(k / 9) % cols.length]);
      g.lineWidth = wdt; g.beginPath(); g.moveTo(T[k].x, T[k].y); g.lineTo(T[k - 1].x, T[k - 1].y); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    for (let k = n - 1; k > 0; k--) { const u = k / n; g.lineWidth = c * 0.035 * (1 - u * 0.75); g.beginPath(); g.moveTo(T[k].x, T[k].y - c * 0.025); g.lineTo(T[k - 1].x, T[k - 1].y - c * 0.025); g.stroke(); }
    // head
    const H = this.head, s = c * 0.13;
    g.save(); g.translate(H.x, H.y); g.rotate(H.a);
    g.fillStyle = rgb(cols[0]); g.beginPath(); g.ellipse(s * 0.4, 0, s * 1.05, s * 0.85, 0, 0, TAU); g.fill();
    for (const d of [-1, 1]) {
      g.fillStyle = 'white'; g.beginPath(); g.arc(s * 0.7, d * s * 0.42, s * 0.32, 0, TAU); g.fill();
      g.fillStyle = '#1b1418'; g.beginPath(); g.arc(s * 0.8, d * s * 0.42, s * 0.17, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(255,120,140,0.5)'; g.beginPath(); g.arc(s * 1.05, 0, s * 0.14, 0, TAU); g.fill();
    // a little tongue that flicks out now and then
    if ((now * 1.3) % 2 < 0.25) { g.strokeStyle = '#ff6b8b'; g.lineWidth = 2; g.beginPath(); g.moveTo(s * 1.4, 0); g.lineTo(s * 1.9, 0); g.lineTo(s * 2.1, -s * 0.2); g.moveTo(s * 1.9, 0); g.lineTo(s * 2.1, s * 0.2); g.stroke(); }
    g.restore();
  }

  drawHome(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell, home = HOMES[i];
    const col = this.isMuted(i) ? [160, 165, 160] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    const since = now - this.wake[i], up = since < 0.9 ? Math.sin(Math.min(1, since / 0.12) * Math.PI / 2) * (since < 0.6 ? 1 : 1 - (since - 0.6) / 0.3) : 0;
    const idle = this.idlePad === i ? now - this.idleAt : 9, peek = idle < 2 ? Math.sin(idle / 2 * Math.PI) * 0.5 : 0;
    const lift = Math.max(up, peek), awake = Math.max(0, 1 - since / 0.9);
    const sleepy = !this.playing && since > 1.5 && now - this.lastInput > 10 && idle > 2;
    const s = c * 0.4, x = p.x, y = p.y + c * 0.2;
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    const R = c * (0.45 + this.flash[i] * 0.18);
    g.globalAlpha *= 0.35 + this.flash[i] * 0.5;
    g.drawImage(this.tinted(i), x - R, y - R * 0.9, R * 2, R * 1.6);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    if (home === 'basket') {
      if (lift > 0.02 || !sleepy) {
        g.save(); g.beginPath(); g.rect(x - s * 1.5, y - s * 3, s * 3, s * 2.75); g.clip();
        this.drawLittleSnake(x, y - s * 0.3 - lift * s * 0.9, s, col, { awake, sleepy, sway: Math.sin(now * 2 + i) * 0.15 * (1 - lift) + (lift > 0 ? Math.sin(since * 12) * 0.2 * awake : 0), tall: 0.4 + lift * 0.8 });
        g.restore();
      }
      const bg = g.createLinearGradient(0, y - s * 0.3, 0, y + s * 0.3);
      bg.addColorStop(0, rgb(shade(WICKER, 0.15))); bg.addColorStop(1, rgb(shade(WICKER, -0.2)));
      g.fillStyle = bg; g.beginPath(); g.moveTo(x - s * 0.65, y - s * 0.3); g.lineTo(x + s * 0.65, y - s * 0.3); g.lineTo(x + s * 0.5, y + s * 0.3); g.lineTo(x - s * 0.5, y + s * 0.3); g.fill();
      g.strokeStyle = rgb(shade(WICKER, -0.3)); g.lineWidth = 1.2;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x - s * 0.6 + k * 0.02 * s, y - s * 0.3 + k * s * 0.15); g.lineTo(x + s * 0.6 - k * 0.02 * s, y - s * 0.3 + k * s * 0.15); g.stroke(); }
      g.fillStyle = rgb(col, 0.8); g.fillRect(x - s * 0.66, y - s * 0.36, s * 1.32, s * 0.1);
    } else if (home === 'rock') {
      const peekUp = lift * s * 0.7;
      if (lift > 0.02 || !sleepy) this.drawLittleSnake(x + s * 0.15, y - s * 0.25 - peekUp, s * 0.85, col, { awake, sleepy, sway: Math.sin(now * 1.6 + i) * 0.1, tall: 0.25 + lift * 0.7 });
      const rg = g.createLinearGradient(0, y - s * 0.6, 0, y + s * 0.2);
      rg.addColorStop(0, rgb(shade(STONE, 0.25))); rg.addColorStop(1, rgb(shade(STONE, -0.2)));
      g.fillStyle = rg; g.beginPath(); g.moveTo(x - s * 0.75, y + s * 0.2); g.quadraticCurveTo(x - s * 0.8, y - s * 0.45, x - s * 0.1, y - s * 0.5); g.quadraticCurveTo(x + s * 0.7, y - s * 0.5, x + s * 0.75, y + s * 0.2); g.fill();
      g.fillStyle = rgb(mix(LEAF, col, 0.4), 0.8); g.beginPath(); g.ellipse(x - s * 0.3, y - s * 0.4, s * 0.25, s * 0.08, -0.2, 0, TAU); g.fill();
    } else {
      // a branch; the snake hangs coiled around it and uncoils on a hit
      g.strokeStyle = rgb(BARK); g.lineWidth = s * 0.22; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - s * 0.9, y - s * 0.55); g.quadraticCurveTo(x, y - s * 0.7, x + s * 0.9, y - s * 0.45); g.stroke();
      g.fillStyle = rgb(LEAF); for (const d of [-0.7, 0.75]) { g.beginPath(); g.ellipse(x + d * s, y - s * 0.7, s * 0.2, s * 0.08, d, 0, TAU); g.fill(); }
      const drop = lift * s * 0.9;
      // coils around the branch
      g.strokeStyle = rgb(col); g.lineWidth = s * 0.16;
      for (const d of [-0.25, 0.05]) { g.beginPath(); g.ellipse(x + d * s, y - s * 0.6, s * 0.12, s * 0.2, 0.3, 0, TAU); g.stroke(); }
      // hanging body and upside-down-ish head that dangles lower on a hit
      const hx = x + s * 0.35 + Math.sin(now * 1.8 + i) * s * 0.06, hy = y - s * 0.1 + drop;
      g.beginPath(); g.moveTo(x + s * 0.2, y - s * 0.55); g.quadraticCurveTo(x + s * 0.5, y - s * 0.3, hx, hy - s * 0.15); g.stroke();
      this.drawSnakeHead(hx, hy, s * 0.85, col, awake, sleepy, Math.PI / 2 - 0.3);
    }
    g.globalAlpha = 1;
  }

  /** A little upright snake: body as a curvy column, a round head with big eyes. */
  drawLittleSnake(x, y, s, col, { awake, sleepy, sway, tall }) {
    const g = this.g;
    const top = y - s * tall * 1.1, hx = x + Math.sin(sway) * s * 0.4;
    g.strokeStyle = rgb(col); g.lineWidth = s * 0.26; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y + s * 0.3); g.bezierCurveTo(x - s * 0.25, y, x + s * 0.25, (y + top) / 2, hx, top); g.stroke();
    g.strokeStyle = rgb(mix(col, [255, 250, 220], 0.55)); g.lineWidth = s * 0.08;
    g.beginPath(); g.moveTo(x + s * 0.05, y + s * 0.25); g.bezierCurveTo(x - s * 0.18, y, x + s * 0.3, (y + top) / 2, hx + s * 0.05, top + s * 0.1); g.stroke();
    this.drawSnakeHead(hx, top, s, col, awake, sleepy, -Math.PI / 2 + sway * 0.5);
  }

  drawSnakeHead(x, y, s, col, awake, sleepy, angle) {
    const g = this.g;
    g.save(); g.translate(x, y); g.rotate(angle + Math.PI / 2);
    g.fillStyle = rgb(shade(col, 0.08)); g.beginPath(); g.ellipse(0, -s * 0.05, s * 0.3, s * 0.26, 0, 0, TAU); g.fill();
    for (const d of [-1, 1]) {
      if (sleepy) { g.strokeStyle = '#1b1418'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.arc(d * s * 0.12, -s * 0.08, s * 0.06, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      else { g.fillStyle = 'white'; g.beginPath(); g.arc(d * s * 0.12, -s * 0.1, s * 0.09, 0, TAU); g.fill(); g.fillStyle = '#1b1418'; g.beginPath(); g.arc(d * s * 0.12, -s * 0.08, s * 0.05, 0, TAU); g.fill(); }
    }
    g.fillStyle = 'rgba(255,120,140,0.45)'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * s * 0.2, s * 0.04, s * 0.04, 0, TAU); g.fill(); }
    if (awake > 0.15) { g.fillStyle = '#5a2430'; g.beginPath(); g.ellipse(0, s * 0.08, s * 0.07, s * 0.03 + s * 0.05 * awake, 0, 0, TAU); g.fill(); }
    else { g.strokeStyle = '#5a2430'; g.lineWidth = Math.max(1.2, s * 0.04); g.beginPath(); g.arc(0, s * 0.03, s * 0.07, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    g.restore();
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
