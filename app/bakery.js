// Night bakery: a picture you play. Warm shelves at night hold 16 things (pad 1 bottom left): loaves,
// bells, jars, whisks, buns, cakes, each touched with its pad's colour. A hit makes that thing do its
// job at once (a loaf puffs, a bell swings, a jar lid pops, a whisk spins) and the sleepy baker hops
// over to it; a new hit sends the baker straight to the next. Loaves rise a little with every beat.
// Left alone, the baker goes back to the oven and nods off, which dings now and then. All art is drawn here.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const THINGS = [
  'loaf', 'jar', 'bell', 'bun',
  'whisk', 'loaf', 'cake', 'jar',
  'bell', 'bun', 'loaf', 'whisk',
  'cake', 'jar', 'bun', 'bell',
];
const CRUST = hexRgb('#c98a4b'), WOOD = hexRgb('#8a5a3c'), GLASS = [210, 235, 240];

export class Bakery extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.wake = new Float32Array(16).fill(-9);
    this.rise = new Float32Array(16);           // loaves and buns rise with the beat
    this.parts = [];
    this.baker = { x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t: 1, dir: 1 };
    this.nextIdle = 9; this.dingAt = -9;
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => ({ x: this.gx + (i % 4 + 0.5) * c, y: this.gy + (3 - Math.floor(i / 4) + 0.55) * c, r: c * 0.42 }));
    this.buildBackground();
    const B = this.baker; if (!B.x) { B.x = B.fx = B.tx = this.home.x; B.y = B.fy = B.ty = this.home.y; }
  }

  hit(pads, live) {
    if (live) this.touch();
    const t = performance.now() / 1000;
    for (const i of pads) {
      this.flash[i] = 1; this.wake[i] = t;
      const p = this.pads[i], k = THINGS[i], col = hexRgb(this.colours[i]);
      if (k === 'loaf' || k === 'bun' || k === 'cake') this.flour(p.x, p.y - this.cell * 0.1, 6);
      if (k === 'jar') this.parts.push({ kind: 'lid', x: p.x, y: p.y - this.cell * 0.32, vx: (Math.random() - 0.5) * 40, vy: -this.cell * 1.8, r: 0, vr: (Math.random() - 0.5) * 14, t: 0, life: 0.7, col });
      if (k === 'bell') this.parts.push({ kind: 'note', x: p.x + this.cell * 0.2, y: p.y - this.cell * 0.3, t: 0, life: 0.9, col });
    }
    // the baker hops to the last thing hit; a new hit redirects mid-hop
    const i = pads[pads.length - 1], p = this.pads[i], B = this.baker;
    B.fx = B.x; B.fy = B.y; B.tx = p.x + (i % 4 < 2 ? 1 : -1) * this.cell * 0.32; B.ty = p.y + this.cell * 0.28; B.t = 0; B.dir = B.tx > B.x ? 1 : -1;
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) {
    super.beat(strong);
    for (let i = 0; i < 16; i++) if (THINGS[i] === 'loaf' || THINGS[i] === 'bun') this.rise[i] = Math.min(1, this.rise[i] + (strong ? 0.25 : 0.12));
  }
  flour(x, y, n) { for (let k = 0; k < n; k++) this.parts.push({ kind: 'flour', x, y, vx: (Math.random() - 0.5) * this.cell, vy: -Math.random() * this.cell * 0.6, t: 0, life: 0.8, s: 2 + Math.random() * 3 }); }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const wall = g.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#3b2a3f'); wall.addColorStop(1, '#5a3b38');
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    // tiles
    g.strokeStyle = 'rgba(255,230,200,0.05)'; g.lineWidth = 1;
    for (let y = 0; y < h; y += 28) for (let x = (y / 28) % 2 ? 14 : 0; x < w; x += 28) g.strokeRect(x, y, 28, 28);
    // a night window with the moon, top right
    const wx = w - Math.max(110, (w - this.gx - c * 4) * 0.8), wy = h * 0.08, ww = Math.min(140, (w - this.gx - c * 4) * 0.6), wh = ww * 1.1;
    if (ww > 60) {
      g.fillStyle = '#1b2350'; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(wx + ww * 0.65, wy + wh * 0.3, ww * 0.13, 0, TAU); g.fill();
      g.strokeStyle = rgb(WOOD); g.lineWidth = 6; g.strokeRect(wx, wy, ww, wh);
      g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke();
    }
    // the oven, bottom right, glowing (the left side is under the knob panel)
    const right = w - (this.gx + c * 4.3), ow = Math.min(right * 0.6, c * 1.5), ox = this.gx + c * 4.3 + (right - ow) * 0.35, oh = ow * 1.05, oy = h - oh - 30;
    this.oven = { x: ox, y: oy, w: ow, h: oh };
    if (ow > 60) {
      g.fillStyle = '#a65d3f'; g.beginPath(); g.roundRect(ox, oy, ow, oh, ow * 0.45); g.fill();
      for (let k = 0; k < 12; k++) { g.strokeStyle = 'rgba(80,30,20,0.35)'; g.lineWidth = 1.5; g.strokeRect(ox + (k % 4) * ow / 4 + 3, oy + oh * 0.2 + Math.floor(k / 4) * oh * 0.22, ow / 4 - 6, oh * 0.18); }
      g.fillStyle = '#2a1410'; g.beginPath(); g.roundRect(ox + ow * 0.22, oy + oh * 0.5, ow * 0.56, oh * 0.42, [ow * 0.28, ow * 0.28, 4, 4]); g.fill();
    }
    // shelves behind each row
    for (let row = 0; row < 4; row++) {
      const y = this.gy + (row + 0.55) * c + c * 0.28;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(this.gx - c * 0.1, y + 8, c * 4.2, 10);
      const sg = g.createLinearGradient(0, y, 0, y + 12);
      sg.addColorStop(0, rgb(shade(WOOD, 0.2))); sg.addColorStop(1, rgb(shade(WOOD, -0.2)));
      g.fillStyle = sg; g.fillRect(this.gx - c * 0.15, y, c * 4.3, 12);
      g.fillStyle = rgb(shade(WOOD, -0.3)); for (const x of [this.gx, this.gx + c * 4]) g.fillRect(x - 5, y + 12, 10, c * 0.25);
    }
    this.home = { x: ow > 60 ? ox - 18 : this.gx + c * 2, y: ow > 60 ? oy + oh * 0.5 : h - 40 };
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    for (let i = 0; i < 16; i++) this.rise[i] *= Math.exp(-dt * (this.playing ? 0.6 : 1.5));
    g.drawImage(this.bg, 0, 0, w, h);
    // oven glow flickers, brighter on the beat
    const O = this.oven;
    if (O.w > 60) {
      const gx = O.x + O.w / 2, gy = O.y + O.h * 0.72, ding = Math.max(0, 1 - (now - this.dingAt) / 1.5);
      const og = g.createRadialGradient(gx, gy, 2, gx, gy, O.w * 0.5);
      og.addColorStop(0, `rgba(255,170,70,${0.75 + 0.15 * Math.sin(now * 7) + this.pulse * 0.1})`); og.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = og; g.fillRect(O.x, O.y + O.h * 0.4, O.w, O.h * 0.6);
      if (ding > 0) { g.fillStyle = `rgba(255,240,200,${ding})`; g.font = `800 ${Math.max(14, O.w * 0.18)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.fillText('ding!', gx, O.y - 8 - (1 - ding) * 14); }
    }
    this.updateIdle(now, dt);
    for (let i = 0; i < 16; i++) this.drawThing(i, now, dt);
    this.drawBaker(now, dt);
    this.drawParts(dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  drawThing(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell, k = THINGS[i];
    const col = this.isMuted(i) ? [160, 155, 150] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    const since = now - this.wake[i], u = since < 0.6 ? since / 0.6 : 1, pop = u < 1 ? Math.sin(u * Math.PI) : 0;
    const s = c * 0.42, x = p.x, base = p.y + c * 0.28;
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    const R = c * (0.42 + this.flash[i] * 0.15);
    g.globalAlpha *= 0.3 + this.flash[i] * 0.55;
    g.drawImage(this.tinted(i), x - R, base - R * 1.3, R * 2, R * 2);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    if (k === 'loaf') {
      const r = 1 + this.rise[i] * 0.1 + pop * 0.15;
      g.save(); g.translate(x, base); g.scale(1 + pop * 0.05, r);
      const lg = g.createLinearGradient(0, -s * 0.6, 0, 0);
      lg.addColorStop(0, rgb(shade(CRUST, 0.25))); lg.addColorStop(1, rgb(shade(CRUST, -0.2)));
      g.fillStyle = lg; g.beginPath(); g.moveTo(-s * 0.75, 0); g.bezierCurveTo(-s * 0.8, -s * 0.7, s * 0.8, -s * 0.7, s * 0.75, 0); g.fill();
      g.strokeStyle = rgb(mix(col, [255, 240, 210], 0.4)); g.lineWidth = s * 0.06; g.lineCap = 'round';
      for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(j * s * 0.3 - s * 0.1, -s * 0.42); g.lineTo(j * s * 0.3 + s * 0.1, -s * 0.28); g.stroke(); }
      g.restore();
    } else if (k === 'bun') {
      const r = 1 + this.rise[i] * 0.12 + pop * 0.18;
      g.save(); g.translate(x, base); g.scale(1, r);
      for (const [dx, sz] of [[-0.3, 0.32], [0.3, 0.32], [0, 0.38]]) {
        g.fillStyle = rgb(shade(CRUST, 0.15)); g.beginPath(); g.ellipse(dx * s, -sz * s * 0.8, sz * s, sz * s * 0.8, 0, Math.PI, TAU); g.fill();
      }
      g.fillStyle = rgb(mix(col, [255, 255, 255], 0.3)); g.beginPath(); g.ellipse(0, -s * 0.52, s * 0.18, s * 0.08, 0, 0, TAU); g.fill();
      g.restore();
    } else if (k === 'cake') {
      const lift = pop * s * 0.1;
      g.fillStyle = '#f3e3cf'; g.fillRect(x - s * 0.6, base - s * 0.45, s * 1.2, s * 0.45);
      g.fillStyle = rgb(col); g.beginPath(); g.moveTo(x - s * 0.62, base - s * 0.45); for (let j = 0; j <= 6; j++) g.lineTo(x - s * 0.62 + j * s * 0.207, base - s * (j % 2 ? 0.32 : 0.45)); g.lineTo(x + s * 0.62, base - s * 0.52); g.lineTo(x - s * 0.62, base - s * 0.52); g.fill();
      g.fillStyle = '#e63946'; g.beginPath(); g.arc(x, base - s * 0.62 - lift, s * 0.1, 0, TAU); g.fill();
      if (pop > 0) { g.fillStyle = `rgba(255,220,120,${pop})`; g.beginPath(); g.moveTo(x, base - s * 1.05 - lift); g.quadraticCurveTo(x + s * 0.08, base - s * 0.85, x, base - s * 0.75 - lift); g.quadraticCurveTo(x - s * 0.08, base - s * 0.85, x, base - s * 1.05 - lift); g.fill(); }
    } else if (k === 'jar') {
      g.fillStyle = rgb(GLASS, 0.35); g.beginPath(); g.roundRect(x - s * 0.4, base - s * 0.85, s * 0.8, s * 0.85, s * 0.12); g.fill();
      g.fillStyle = rgb(col, 0.85); g.beginPath(); g.roundRect(x - s * 0.36, base - s * 0.55, s * 0.72, s * 0.52, s * 0.1); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - s * 0.3, base - s * 0.78, s * 0.08, s * 0.6);
      if (since > 0.7) { g.fillStyle = rgb(shade(col, -0.3)); g.fillRect(x - s * 0.42, base - s * 0.98, s * 0.84, s * 0.16); }
      g.fillStyle = '#fff6e0'; g.fillRect(x - s * 0.22, base - s * 0.45, s * 0.44, s * 0.2);
    } else if (k === 'bell') {
      const swing = since < 1.2 ? Math.sin(since * 14) * Math.exp(-since * 3) * 0.6 : Math.sin(now * 0.8 + i) * 0.03;
      g.save(); g.translate(x, base - s * 1.05); g.rotate(swing);
      g.strokeStyle = rgb(WOOD); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -s * 0.1); g.lineTo(0, s * 0.12); g.stroke();
      const bg = g.createLinearGradient(-s * 0.4, 0, s * 0.4, 0);
      bg.addColorStop(0, rgb(shade(mix(col, [240, 200, 90], 0.5), -0.2))); bg.addColorStop(0.4, rgb(mix(col, [255, 240, 170], 0.55))); bg.addColorStop(1, rgb(shade(mix(col, [240, 200, 90], 0.5), -0.25)));
      g.fillStyle = bg; g.beginPath(); g.moveTo(-s * 0.18, s * 0.12); g.quadraticCurveTo(-s * 0.25, s * 0.55, -s * 0.45, s * 0.8); g.lineTo(s * 0.45, s * 0.8); g.quadraticCurveTo(s * 0.25, s * 0.55, s * 0.18, s * 0.12); g.closePath(); g.fill();
      g.fillStyle = rgb(shade(col, -0.3)); g.beginPath(); g.arc(swing * -s * 0.4, s * 0.85, s * 0.08, 0, TAU); g.fill();
      g.restore();
    } else {   // whisk in a bowl; it spins on a hit
      const spin = since < 0.8 ? since * 30 : 0;
      g.fillStyle = rgb(mix(col, [250, 245, 240], 0.45)); g.beginPath(); g.moveTo(x - s * 0.6, base - s * 0.35); g.quadraticCurveTo(x, base + s * 0.15, x + s * 0.6, base - s * 0.35); g.fill();
      g.save(); g.translate(x + s * 0.1, base - s * 0.35); g.rotate(0.35);
      g.fillStyle = rgb(WOOD); g.fillRect(-s * 0.05, -s * 0.95, s * 0.1, s * 0.4);
      g.strokeStyle = '#d7dce2'; g.lineWidth = 1.6;
      for (let j = 0; j < 4; j++) { const wv = Math.cos(spin + j * Math.PI / 4) * s * 0.22; g.beginPath(); g.moveTo(0, -s * 0.55); g.bezierCurveTo(-wv, -s * 0.35, -wv, -s * 0.05, 0, 0); g.bezierCurveTo(wv, -s * 0.05, wv, -s * 0.35, 0, -s * 0.55); g.stroke(); }
      g.restore();
    }
    g.globalAlpha = 1;
  }

  /** The baker: a round, sleepy fellow in a tall hat. Hops to whatever was played, dozes when left alone. */
  drawBaker(now, dt) {
    const g = this.g, B = this.baker, c = this.cell;
    B.t = Math.min(1, B.t + dt / 0.22);
    const tt = clamp(B.t, 0, 1), e = 1 - (1 - tt) ** 2;
    B.x = lerp(B.fx, B.tx, e); B.y = lerp(B.fy, B.ty, e) - Math.sin(tt * Math.PI) * c * 0.35;
    const quiet = !this.playing && now - this.lastInput > 8;
    if (quiet && B.t >= 1 && Math.hypot(B.tx - this.home.x, B.ty - this.home.y) > 4) { B.fx = B.x; B.fy = B.y; B.tx = this.home.x; B.ty = this.home.y; B.t = -1.5; B.dir = B.tx > B.x ? 1 : -1; }
    const asleep = quiet && now - this.lastInput > 12;
    const s = c * 0.42, x = B.x, y = B.y + (this.playing ? -this.pulse * s * 0.05 : 0);
    g.save(); g.translate(x, y); g.scale(B.dir, 1);
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(0, 2, s * 0.5, s * 0.1, 0, 0, TAU); g.fill();
    g.fillStyle = '#f7f1e8'; g.beginPath(); g.ellipse(0, -s * 0.45, s * 0.45, s * 0.48, 0, 0, TAU); g.fill();       // apron body
    g.fillStyle = '#e8b7a0'; g.beginPath(); g.arc(0, -s * 1.05, s * 0.32, 0, TAU); g.fill();                         // face
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-s * 0.26, -s * 1.7, s * 0.52, s * 0.42, s * 0.1); g.fill();   // hat
    for (const d of [-0.2, 0, 0.2]) { g.beginPath(); g.arc(d * s, -s * 1.72, s * 0.17, 0, TAU); g.fill(); }
    g.fillStyle = '#5a3b38';
    if (asleep) { g.strokeStyle = '#5a3b38'; g.lineWidth = Math.max(1.5, s * 0.05); for (const d of [-1, 1]) { g.beginPath(); g.arc(d * s * 0.12, -s * 1.08, s * 0.06, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); } }
    else for (const d of [-1, 1]) { g.beginPath(); g.arc(d * s * 0.12 + s * 0.04, -s * 1.08, s * 0.045, 0, TAU); g.fill(); }
    g.fillStyle = '#5a3b38'; g.beginPath(); g.ellipse(s * 0.05, -s * 0.94, s * 0.14, s * 0.05, 0, 0, Math.PI); g.fill();              // moustache
    g.fillStyle = 'rgba(255,120,120,0.35)'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * s * 0.2, -s * 0.98, s * 0.06, 0, TAU); g.fill(); }
    g.strokeStyle = '#e8b7a0'; g.lineWidth = s * 0.12; g.lineCap = 'round';
    const reach = B.t < 1 ? 0 : Math.max(0, 1 - (now - Math.max(...this.wake)) / 0.4);
    g.beginPath(); g.moveTo(s * 0.35, -s * 0.6); g.lineTo(s * (0.6 + reach * 0.2), -s * (0.45 + reach * 0.4)); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.35, -s * 0.6); g.lineTo(-s * 0.55, -s * 0.35); g.stroke();
    g.restore();
    if (asleep) {
      const z = (now * 0.5) % 1;
      g.globalAlpha = Math.sin(z * Math.PI) * 0.8; g.fillStyle = 'white'; g.font = `800 ${Math.max(12, s * 0.35)}px ui-rounded, system-ui`; g.textAlign = 'center';
      g.fillText('z', x + s * 0.5, y - s * 1.6 - z * s * 0.4); g.globalAlpha = 1;
    }
  }

  drawParts(dt) {
    const g = this.g, c = this.cell;
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const q = this.parts[k];
      q.t += dt;
      if (q.t > q.life) { this.parts.splice(k, 1); continue; }
      const u = q.t / q.life;
      g.globalAlpha = 1 - u;
      if (q.kind === 'flour') { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += c * 0.6 * dt; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(q.x, q.y, q.s * (1 + u), 0, TAU); g.fill(); }
      else if (q.kind === 'lid') { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += c * 5 * dt; q.r += q.vr * dt; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = rgb(shade(q.col, -0.3)); g.fillRect(-c * 0.18, -c * 0.035, c * 0.36, c * 0.07); g.restore(); }
      else { g.fillStyle = rgb(mix(q.col, [255, 255, 255], 0.5)); g.font = `700 ${Math.max(12, c * 0.18)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.fillText('♪', q.x + Math.sin(u * 6) * 5, q.y - u * c * 0.4); }
    }
    g.globalAlpha = 1;
  }

  updateIdle(now, dt) {
    if (this.playing || now - this.lastInput < 12) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 14 + Math.random() * 10;
    this.dingAt = now;
    this.onIdleSound?.();
  }
}
