// Polar lights: a picture you play. 16 spots on the ice under the northern lights (pad 1 bottom left):
// ice holes and snow mounds, each ringed in its pad's colour. A polar bear and her cub slide to the
// spot that was hit; at an ice hole there's a splash and a fish leaps out to be caught. The sound
// fires on the hit and the slide is short; a new hit redirects them mid-slide. Two pads at once send
// both. They never share a spot. The aurora ripples with the beat. Left alone, they curl up and doze,
// and now and then a fish splashes in a hole. All art is drawn here; nothing is copied.
import { SceneView, keepApart, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const HOLES = new Set([1, 3, 4, 6, 9, 11, 12, 14]);   // the rest are snow mounds
const SLIDE = 0.24;

export class Polar extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.bears = [
      { kind: 'mum', pad: 0, from: 0, t0: -9, x: 0, y: 0, dir: 1, catchAt: -9 },
      { kind: 'cub', pad: 5, from: 5, t0: -9, x: 0, y: 0, dir: -1, catchAt: -9 },
    ];
    this.splashAt = new Float32Array(16).fill(-9);
    this.parts = [];
    this.wave = 0;
    this.nextIdle = 9;
    const r = rand(61);
    this.stars = [...Array(90)].map(() => ({ x: r(), y: r() * 0.5, s: 0.6 + r() * 1.2, p: r() * TAU }));
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => ({ x: this.gx + (i % 4 + 0.5) * c, y: this.gy + (3 - Math.floor(i / 4) + 0.55) * c, r: c * 0.42 }));
    for (const b of this.bears) { const p = this.pads[b.pad]; b.x = p.x; b.y = p.y; }
    this.buildBackground();
  }

  hit(pads, live) {
    if (live) this.touch();
    const now = performance.now() / 1000;
    const was = new Map(this.bears.map(b => [b, b.pad]));
    const sent = new Set();
    for (const i of pads) {
      this.flash[i] = 1;
      if (HOLES.has(i)) { this.splashAt[i] = now; this.splash(i); }
      // the nearest bear not already sent goes; extra hits just splash
      const free = this.bears.filter(b => !sent.has(b));
      if (!free.length) continue;
      const p = this.pads[i];
      const b = free.sort((a, b2) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b2.x - p.x, b2.y - p.y))[0];
      sent.add(b); this.slideTo(b, i, now);
    }
    keepApart(this.bears, sent, was, (b, to) => this.slideTo(b, to, now), b => this.slideTo(b, this.freeSpot(b), now));
  }
  freeSpot(b) {
    const taken = new Set(this.bears.map(x => x.pad));
    const opts = [...Array(16).keys()].filter(i => !taken.has(i));
    const p = this.pads[b.pad];
    return opts.sort((a, c) => Math.hypot(this.pads[a].x - p.x, this.pads[a].y - p.y) - Math.hypot(this.pads[c].x - p.x, this.pads[c].y - p.y))[0];
  }
  slideTo(b, to, now) {
    b.fx = b.x; b.fy = b.y; b.pad = to; b.t0 = now;
    const p = this.pads[to];
    if (Math.abs(p.x - b.x) > 2) b.dir = p.x > b.x ? 1 : -1;
    if (HOLES.has(to)) b.catchAt = now + SLIDE;
  }
  splash(i) {
    const p = this.pads[i], col = hexRgb(this.colours[i]), c = this.cell;
    this.parts.push({ kind: 'ring', x: p.x, y: p.y, t: 0, life: 0.9, col });
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.35; this.parts.push({ kind: 'drop', x: p.x, y: p.y, vx: Math.cos(a) * c * 0.9, vy: Math.sin(a) * c * 1.6, t: 0, life: 0.6, col }); }
    this.parts.push({ kind: 'fish', x: p.x, y: p.y, vx: (Math.random() - 0.5) * c * 0.6, vy: -c * 2.6, t: 0, life: 0.75, col });
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) { super.beat(strong); this.wave += strong ? 1 : 0.5; }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // far snowy hills and the ice sheet
    const r = rand(4);
    const hill = (y0, amp, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, y0 - Math.abs(Math.sin(x * 0.005 + amp)) * amp - Math.sin(x * 0.02) * amp * 0.2); g.lineTo(w, h); g.fill(); };
    hill(h * 0.4, 50, '#3d4f7a'); hill(h * 0.46, 30, '#6c7fb0');
    const ice = g.createLinearGradient(0, h * 0.45, 0, h);
    ice.addColorStop(0, '#c9dcf2'); ice.addColorStop(1, '#eef5fc');
    g.fillStyle = ice; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.5); for (let x = 0; x <= w; x += 30) g.lineTo(x, h * 0.5 + Math.sin(x * 0.01) * 6); g.lineTo(w, h); g.fill();
    // cracks and sparkles in the ice
    g.strokeStyle = 'rgba(120,150,190,0.35)'; g.lineWidth = 1.2;
    for (let k = 0; k < 18; k++) { let x = r() * w, y = h * 0.55 + r() * h * 0.45; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 50; y += (r() - 0.3) * 14; g.lineTo(x, y); } g.stroke(); }
    // an igloo at the right
    const ix = Math.min(w - 60, this.gx + c * 4 + Math.max(60, (w - this.gx - c * 4) * 0.45)), iy = h * 0.62, ir = Math.min(c * 0.9, 90);
    if (ix > this.gx + c * 4 + ir * 0.6) {
      g.fillStyle = '#f4f8fd'; g.beginPath(); g.arc(ix, iy, ir, Math.PI, TAU); g.fill();
      g.strokeStyle = 'rgba(140,170,210,0.6)'; g.lineWidth = 1.5;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(ix, iy, ir, Math.PI + 0.05, TAU - 0.05); g.stroke(); g.beginPath(); g.moveTo(ix - ir * Math.cos(k * 0.35), iy - ir * k / 4.5); g.lineTo(ix + ir * Math.cos(k * 0.35), iy - ir * k / 4.5); g.stroke(); }
      g.fillStyle = '#2a3a5a'; g.beginPath(); g.arc(ix - ir * 0.2, iy, ir * 0.32, Math.PI, TAU); g.fill();
    }
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    // night sky
    if (!this.sky || this.skyH !== h) { this.sky = g.createLinearGradient(0, 0, 0, h * 0.5); this.sky.addColorStop(0, '#0a0f2c'); this.sky.addColorStop(1, '#23305e'); this.skyH = h; }
    g.fillStyle = this.sky; g.fillRect(0, 0, w, h * 0.55);
    for (const s of this.stars) { g.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(now * 1.3 + s.p)})`; g.fillRect(s.x * w, s.y * h, s.s, s.s); }
    this.drawAurora(now);
    g.drawImage(this.bg, 0, 0, w, h);
    this.updateIdle(now, dt);
    for (let i = 0; i < 16; i++) this.drawSpot(i, now, dt);
    // bears, back row first
    for (const b of [...this.bears].sort((a, b2) => a.y - b2.y)) this.drawBear(b, now);
    this.drawParts(dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  /** Curtains of light that ripple when the beat lands; they take the colours of the kit. */
  drawAurora(now) {
    const g = this.g, w = this.w, h = this.h;
    g.save(); g.globalCompositeOperation = 'lighter';
    const bands = [[0.12, 9], [0.2, 13], [0.28, 15]];
    bands.forEach(([y0, ci], k) => {
      const col = mix(hexRgb(this.colours[ci] || '#80ffdb'), [120, 255, 200], 0.4);
      const amp = h * (0.035 + this.pulse * 0.025);
      g.beginPath();
      for (let x = 0; x <= w; x += 12) { const y = h * y0 + Math.sin(x * 0.006 + now * 0.4 + k * 2 + this.wave * 0.6) * amp + Math.sin(x * 0.017 - now * 0.7) * amp * 0.4; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let x = w; x >= 0; x -= 12) { const y = h * (y0 + 0.12) + Math.sin(x * 0.005 + now * 0.3 + k) * amp; g.lineTo(x, y); }
      const ag = g.createLinearGradient(0, h * y0 - amp, 0, h * (y0 + 0.14));
      ag.addColorStop(0, rgb(col, 0)); ag.addColorStop(0.3, rgb(col, 0.22 + this.pulse * 0.15)); ag.addColorStop(1, rgb(col, 0));
      g.fillStyle = ag; g.fill();
    });
    g.restore();
  }

  drawSpot(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell;
    const col = this.isMuted(i) ? [160, 165, 175] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 4);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    const R = c * (0.5 + this.flash[i] * 0.2);
    g.globalAlpha *= 0.4 + this.flash[i] * 0.5;
    g.drawImage(this.tinted(i), p.x - R, p.y - R * 0.6, R * 2, R * 1.2);
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    const s = c * 0.36;
    if (HOLES.has(i)) {
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(p.x, p.y, s * 1.15, s * 0.5, 0, 0, TAU); g.fill();
      const wg = g.createLinearGradient(0, p.y - s * 0.4, 0, p.y + s * 0.4);
      wg.addColorStop(0, rgb(mix(col, [20, 60, 120], 0.55))); wg.addColorStop(1, rgb(mix(col, [40, 120, 180], 0.35)));
      g.fillStyle = wg; g.beginPath(); g.ellipse(p.x, p.y, s * 0.95, s * 0.38, 0, 0, TAU); g.fill();
      g.strokeStyle = rgb(col, 0.8); g.lineWidth = 2.5; g.beginPath(); g.ellipse(p.x, p.y, s * 1.05, s * 0.45, 0, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(p.x + s * 0.2, p.y + s * 0.05, s * (0.3 + Math.sin(now * 2 + i) * 0.05), s * 0.08, 0, 0, Math.PI); g.stroke();
    } else {
      g.fillStyle = 'rgba(120,150,200,0.25)'; g.beginPath(); g.ellipse(p.x, p.y + s * 0.15, s * 1.1, s * 0.35, 0, 0, TAU); g.fill();
      const mg = g.createRadialGradient(p.x - s * 0.3, p.y - s * 0.3, s * 0.1, p.x, p.y, s * 1.1);
      mg.addColorStop(0, '#ffffff'); mg.addColorStop(1, rgb(mix(col, [230, 240, 255], 0.75)));
      g.fillStyle = mg; g.beginPath(); g.ellipse(p.x, p.y, s * 1.05, s * 0.45, 0, Math.PI, TAU); g.ellipse(p.x, p.y, s * 1.05, s * 0.2, 0, 0, Math.PI); g.fill();
      g.fillStyle = rgb(col, 0.7); for (const d of [-0.5, 0.1, 0.55]) { g.beginPath(); g.arc(p.x + d * s, p.y - s * 0.1 - Math.abs(d) * -s * 0.05, s * 0.06, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  drawBear(b, now) {
    const g = this.g, c = this.cell, p = this.pads[b.pad];
    const u = clamp((now - b.t0) / SLIDE, 0, 1), e = 1 - (1 - u) ** 3;
    if (u < 1 && b.fx != null) { b.x = lerp(b.fx, p.x, e); b.y = lerp(b.fy, p.y, e); } else { b.x = p.x; b.y = p.y; }
    const sliding = u < 1;
    const cub = b.kind === 'cub', s = c * (cub ? 0.3 : 0.42);
    const asleep = !this.playing && now - this.lastInput > 10 && !sliding;
    const caught = now - b.catchAt, holding = caught > 0 && caught < 1.0;
    const bob = this.playing && !asleep ? this.pulse * s * 0.06 : Math.sin(now * 1.5 + (cub ? 1 : 0)) * s * 0.02;
    const x = b.x + (HOLES.has(b.pad) && !sliding ? -b.dir * c * 0.18 : 0), y = b.y - bob;
    g.save(); g.translate(x, y); g.scale(b.dir, 1);
    if (sliding) g.rotate(0.12);
    g.fillStyle = 'rgba(100,130,180,0.3)'; g.beginPath(); g.ellipse(0, s * 0.05, s * 0.85, s * 0.18, 0, 0, TAU); g.fill();
    const fur = '#fbfbf7', shadow = '#dfe6ee';
    if (asleep) {
      // curled up, nose tucked in
      g.fillStyle = shadow; g.beginPath(); g.ellipse(0, -s * 0.3, s * 0.8, s * 0.38, 0, 0, TAU); g.fill();
      g.fillStyle = fur; g.beginPath(); g.ellipse(-s * 0.05, -s * 0.35, s * 0.72, s * 0.33, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(s * 0.55, -s * 0.25, s * 0.26, 0, TAU); g.fill();
      g.strokeStyle = '#3a3a48'; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.arc(s * 0.6, -s * 0.28, s * 0.07, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
      g.restore();
      const z = (now * 0.4 + (cub ? 0.5 : 0)) % 1;
      g.globalAlpha = Math.sin(z * Math.PI) * 0.8; g.fillStyle = '#5a6a9a'; g.font = `800 ${Math.max(12, s * 0.4)}px ui-rounded, system-ui`; g.textAlign = 'center';
      g.fillText('z', x + b.dir * s * 0.6, y - s * 0.8 - z * s * 0.4); g.globalAlpha = 1;
      return;
    }
    // legs (stretched out when sliding on her tummy)
    g.fillStyle = shadow;
    if (sliding) { g.beginPath(); g.ellipse(-s * 0.75, -s * 0.12, s * 0.25, s * 0.1, 0, 0, TAU); g.ellipse(s * 0.65, -s * 0.12, s * 0.22, s * 0.1, 0, 0, TAU); g.fill(); }
    else for (const lx of [-0.45, -0.2, 0.2, 0.45]) { g.beginPath(); g.roundRect(lx * s - s * 0.1, -s * 0.3, s * 0.2, s * 0.32, s * 0.08); g.fill(); }
    // body
    g.fillStyle = fur; g.beginPath(); g.ellipse(0, -s * (sliding ? 0.25 : 0.45), s * 0.7, s * (sliding ? 0.26 : 0.34), 0, 0, TAU); g.fill();
    // head
    const hx = s * 0.62, hy = -s * (sliding ? 0.3 : 0.62);
    g.beginPath(); g.ellipse(hx, hy, s * 0.3, s * 0.26, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(hx + s * 0.22, hy + s * 0.05, s * 0.16, s * 0.12, 0, 0, TAU); g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.arc(hx - s * 0.08 + d * s * 0.12, hy - s * 0.22, s * 0.08, 0, TAU); g.fill(); }
    g.fillStyle = '#2a2a38'; g.beginPath(); g.arc(hx + s * 0.36, hy + s * 0.02, s * 0.05, 0, TAU); g.fill();
    g.beginPath(); g.arc(hx + s * 0.08, hy - s * 0.06, s * 0.04, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,150,170,0.45)'; g.beginPath(); g.arc(hx + s * 0.05, hy + s * 0.08, s * 0.05, 0, TAU); g.fill();
    if (holding) {   // a fish in her mouth, in the colour of the hole
      const col = hexRgb(this.colours[b.pad]);
      g.fillStyle = rgb(mix(col, [200, 220, 240], 0.3));
      g.beginPath(); g.ellipse(hx + s * 0.42, hy + s * 0.12, s * 0.16, s * 0.06, 0.3 + Math.sin(now * 25) * 0.15, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(hx + s * 0.56, hy + s * 0.16); g.lineTo(hx + s * 0.66, hy + s * 0.08); g.lineTo(hx + s * 0.66, hy + s * 0.26); g.fill();
    }
    g.restore();
  }

  drawParts(dt) {
    const g = this.g, c = this.cell;
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const q = this.parts[k];
      q.t += dt;
      if (q.t > q.life) { this.parts.splice(k, 1); continue; }
      const u = q.t / q.life;
      if (q.kind === 'ring') { g.strokeStyle = rgb(mix(q.col, [255, 255, 255], 0.5), 1 - u); g.lineWidth = 2.5; g.beginPath(); g.ellipse(q.x, q.y, c * (0.15 + u * 0.4), c * (0.06 + u * 0.15), 0, 0, TAU); g.stroke(); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += c * 5.5 * dt;
      g.globalAlpha = 1 - u * 0.6;
      if (q.kind === 'drop') { g.fillStyle = rgb(mix(q.col, [220, 240, 255], 0.6)); g.beginPath(); g.arc(q.x, q.y, 3, 0, TAU); g.fill(); }
      else {
        const a = Math.atan2(q.vy, q.vx);
        g.save(); g.translate(q.x, q.y); g.rotate(a);
        g.fillStyle = rgb(mix(q.col, [200, 220, 240], 0.3)); g.beginPath(); g.ellipse(0, 0, c * 0.1, c * 0.045, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(-c * 0.08, 0); g.lineTo(-c * 0.15, -c * 0.05); g.lineTo(-c * 0.15, c * 0.05); g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
    }
  }

  updateIdle(now, dt) {
    if (this.playing || now - this.lastInput < 10) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 12 + Math.random() * 10;
    // a fish jumps in one of the holes
    const holes = [...HOLES].filter(i => !this.bears.some(b => b.pad === i));
    const i = holes[Math.floor(Math.random() * holes.length)];
    this.splash(i);
    this.onIdleSound?.();
  }
}
