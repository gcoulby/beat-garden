// Koi pond: a picture you play, seen from above at dusk. 16 smooth stones glow under the water
// (pad 1 bottom left). A hit sends ripples across the surface at once, and the nearest koi glides
// over and circles the spot, so over a beat the koi swim the pattern. Paper lanterns float on the
// water and glow on the beat; blossom petals drift down and float. Left alone, the koi slow down and
// one now and then flicks its tail with a quiet splash. All art is drawn here; nothing is copied.
import { SceneView, keepApart, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

// Each koi: body colour, patch colour, and patch layout (positions along the body 0 head .. 1 tail).
const KOI = [
  { body: hexRgb('#fbf4ea'), patch: hexRgb('#e8462e'), spots: [[0.08, 0, 0.5], [0.35, 0.3, 0.6], [0.6, -0.25, 0.5]], size: 1.0 },   // white with red
  { body: hexRgb('#f2b632'), patch: hexRgb('#fbd96b'), spots: [[0.3, 0, 0.7], [0.62, 0, 0.5]], size: 0.92 },                         // gold
  { body: hexRgb('#f7f3ec'), patch: hexRgb('#e9e2d6'), spots: [[0.4, 0.2, 0.4]], size: 0.85 },                                          // white
  { body: hexRgb('#ef7d2c'), patch: hexRgb('#ffb067'), spots: [[0.2, -0.3, 0.45], [0.5, 0.25, 0.5]], size: 0.95 },                   // orange
  { body: hexRgb('#f5efe6'), patch: hexRgb('#23202a'), spots: [[0.15, 0.25, 0.35], [0.42, -0.3, 0.45], [0.7, 0.2, 0.35]], size: 0.8, red: [0.05, 0, 0.35] },   // white with black and a red head spot
];
const ROLE_PRIORITY = { melody: 0, chord: 1, bass: 2, kick: 3, snare: 4, rim: 5, snap: 6, openhat: 7, texture: 8, hat: 9, shaker: 10 };
const SEGS = 9;

export class Koi extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.glow = new Float32Array(16);
    this.rings = [];                      // ripples on the surface
    this.petals = [];
    this.accent = '#7c8cff';
    this.nextIdle = 7;
    this.nextPetal = 0;
    const r = rand(31);
    this.jit = [...Array(16)].map(() => [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12, r()]);
    this.shimmer = [...Array(14)].map(() => ({ x: r(), y: r(), len: 0.05 + r() * 0.1, sp: 0.01 + r() * 0.02, p: r() * TAU }));
    this.lanterns = [...Array(3)].map((_, k) => ({ t: k / 3 + r() * 0.1, sp: 0.006 + r() * 0.004, p: r() * TAU }));
    this.fish = [];
    this.start();
    // after start(): the pads exist now
    KOI.forEach((look, k) => this.fish.push(this.makeFish(look, k)));
  }

  // ------------------------------------------------------------------ setup
  padsChanged() { this.buildSprites(); }
  setAccent(c) { if (c) this.accent = c; }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => {
      const col = i % 4, row = 3 - Math.floor(i / 4), j = this.jit[i];
      return { x: this.gx + (col + 0.5 + j[0]) * c, y: this.gy + (row + 0.5 + j[1]) * c, r: c * 0.42 };
    });
    // the pond: a soft rounded shape a little larger than the grid
    const m = c * 0.45;
    this.pond = { x: Math.max(8, this.gx - m * 1.6), y: 18, w: 0, h: 0 };
    this.pond.w = Math.min(this.w - 16, 4 * c + m * 3.2); this.pond.x = (this.w - this.pond.w) / 2;
    this.pond.h = Math.min(this.h - 8, this.gy + 4 * c + m * 0.9) - this.pond.y;
    for (const f of this.fish || []) { f.x = clamp(f.x, this.pond.x + 20, this.pond.x + this.pond.w - 20); f.y = clamp(f.y, this.pond.y + 20, this.pond.y + this.pond.h - 10); this.resetSpine(f); }
    this.buildSprites();
    this.buildBackground();
  }

  // ------------------------------------------------------------------ sprites
  buildSprites() {
    if (!this.pads?.length) return;
    this.stones = this.pads.map((p, i) => [this.stoneSprite(this.cell, hexRgb(this.colours[i]), this.jit[i][2], false), this.stoneSprite(this.cell, hexRgb(this.colours[i]), this.jit[i][2], true)]);
    this.tints = {};
  }

  /** A smooth stone under the water, in the pad's colour, seen from above. */
  stoneSprite(s, col, seed, grey) {
    const S = Math.ceil(s * this.dpr), c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.scale(this.dpr, this.dpr);
    let C = col;
    if (grey) { const l = C[0] * 0.3 + C[1] * 0.59 + C[2] * 0.11; C = shade(mix(C, [l, l, l], 0.85), -0.3); }
    const x = s / 2, y = s / 2, rx = s * (0.33 + seed * 0.04), ry = s * (0.3 - seed * 0.03), rot = (seed - 0.5) * 1.2;
    // a soft glow in the water around it
    const gl = g.createRadialGradient(x, y, rx * 0.6, x, y, s * 0.5);
    gl.addColorStop(0, rgb(C, 0.35)); gl.addColorStop(1, rgb(C, 0));
    g.fillStyle = gl; g.fillRect(0, 0, s, s);
    g.save(); g.translate(x, y); g.rotate(rot);
    // the stone, lit from the upper left, slightly blurred by the water
    const sg = g.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.1, 0, 0, rx * 1.1);
    sg.addColorStop(0, rgb(shade(C, 0.45))); sg.addColorStop(0.55, rgb(C)); sg.addColorStop(1, rgb(shade(C, -0.35)));
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
    g.strokeStyle = rgb(shade(C, -0.5), 0.4); g.lineWidth = s * 0.012; g.stroke();
    // a little pattern of veins
    g.strokeStyle = rgb(shade(C, 0.6), 0.25); g.lineWidth = s * 0.01;
    g.beginPath(); g.moveTo(-rx * 0.6, ry * 0.1); g.quadraticCurveTo(0, -ry * 0.3, rx * 0.55, ry * 0.25); g.stroke();
    g.restore();
    // the water's sheen over it
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(x - rx * 0.3, y - ry * 0.45, rx * 0.35, ry * 0.14, -0.3, 0, TAU); g.fill();
    return { c, s };
  }

  /** The still parts: dusk-coloured water, the stone edge and grass of the bank. */
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, P = this.pond;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // the bank: dark mossy grass
    g.fillStyle = '#1e3326'; g.fillRect(0, 0, w, h);
    const r = rand(41);
    for (let k = 0; k < 420; k++) {
      const x = r() * w, y = r() * h;
      g.strokeStyle = rgb(mix(hexRgb('#2f5a3a'), hexRgb('#16281c'), r()), 0.8); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 4 - r() * 6); g.stroke();
    }
    // the water: dusk sky reflected (warm at the top, deep blue-green below)
    const path = () => { g.beginPath(); g.roundRect(P.x, P.y, P.w, P.h, Math.min(P.w, P.h) * 0.18); };
    path();
    const wg = g.createLinearGradient(0, P.y, 0, P.y + P.h);
    wg.addColorStop(0, '#5a3d6b'); wg.addColorStop(0.25, '#3a3f74'); wg.addColorStop(0.65, '#1d4a5c'); wg.addColorStop(1, '#123844');
    g.fillStyle = wg; g.fill();
    // the reflected sunset glow
    g.save(); path(); g.clip();
    const sun = g.createRadialGradient(P.x + P.w * 0.7, P.y + P.h * 0.08, 0, P.x + P.w * 0.7, P.y + P.h * 0.08, P.w * 0.45);
    sun.addColorStop(0, 'rgba(255,170,110,0.35)'); sun.addColorStop(1, 'rgba(255,170,110,0)');
    g.fillStyle = sun; g.fillRect(P.x, P.y, P.w, P.h);
    // the pond floor: soft darker patches
    for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(10,30,30,${0.08 + r() * 0.1})`; g.beginPath(); g.ellipse(P.x + r() * P.w, P.y + r() * P.h, 20 + r() * 60, 12 + r() * 30, r() * 3, 0, TAU); g.fill(); }
    // the edge in shadow
    g.lineWidth = 30; g.strokeStyle = 'rgba(5,15,20,0.35)'; path(); g.stroke();
    g.restore();
    // stones round the edge
    const per = 2 * (P.w + P.h), n = Math.round(per / 34);
    for (let k = 0; k < n; k++) {
      const t = (k + r() * 0.4) / n * per;
      let x, y;
      if (t < P.w) { x = P.x + t; y = P.y; } else if (t < P.w + P.h) { x = P.x + P.w; y = P.y + t - P.w; }
      else if (t < 2 * P.w + P.h) { x = P.x + P.w - (t - P.w - P.h); y = P.y + P.h; } else { x = P.x; y = P.y + P.h - (t - 2 * P.w - P.h); }
      // pull the corner stones in to follow the rounded edge
      const R = Math.min(P.w, P.h) * 0.18, cx = clamp(x, P.x + R, P.x + P.w - R), cy = clamp(y, P.y + R, P.y + P.h - R);
      const d = Math.hypot(x - cx, y - cy); if (d > R) { x = cx + (x - cx) / d * R; y = cy + (y - cy) / d * R; }
      const sz = 12 + r() * 12, gr = 110 + r() * 50;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 3, y + 4, sz, sz * 0.75, r() * 3, 0, TAU); g.fill();
      g.fillStyle = `rgb(${gr},${gr + 4},${gr + 14})`; g.beginPath(); g.ellipse(x, y, sz, sz * 0.75, r() * 3, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.ellipse(x - sz * 0.3, y - sz * 0.3, sz * 0.4, sz * 0.2, -0.5, 0, TAU); g.fill();
      if (r() < 0.3) { g.fillStyle = 'rgba(90,150,80,0.6)'; g.beginPath(); g.ellipse(x + sz * 0.3, y + sz * 0.2, sz * 0.4, sz * 0.25, 0, 0, TAU); g.fill(); }
    }
    this.bg = cv;
    this.pondPath = new Path2D(); this.pondPath.roundRect(P.x, P.y, P.w, P.h, Math.min(P.w, P.h) * 0.18);
  }

  // ------------------------------------------------------------------ hits
  hit(pads, live) {
    const now = performance.now() / 1000;
    if (live) this.touch();
    for (const i of pads) {
      this.flash[i] = 1;
      this.glow[i] = 1;
      this.ring(this.pads[i].x, this.pads[i].y, 1, hexRgb(this.colours[i]));
    }
    this.sendFish(pads, now);
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); this.ring(this.pads[i].x, this.pads[i].y, strength * 0.6, hexRgb(this.colours[i])); }
  ring(x, y, k, col) { if (this.rings.length < 60) this.rings.push({ x, y, t: 0, k, col }); }
  beat(strong) {
    super.beat(strong);
    if (strong && this.petals.length < 30 && Math.random() < 0.6) this.addPetal();
  }
  addPetal() {
    const P = this.pond;
    this.petals.push({ x: P.x + Math.random() * P.w, y: P.y + Math.random() * P.h * 0.9, fall: 1, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 2, t: 0, life: 9 + Math.random() * 6, dx: (Math.random() - 0.5) * 6, dy: 2 + Math.random() * 3 });
  }

  // ------------------------------------------------------------------ koi
  makeFish(look, k) {
    const P = this.pond, r = rand(100 + k);
    const f = { look, x: P.x + P.w * (0.2 + r() * 0.6), y: P.y + P.h * (0.2 + r() * 0.6), a: r() * TAU, v: 0, pad: -1, tx: 0, ty: 0, mode: 'wander', orbit: r() * TAU, wanderAt: 0, sw: r() * TAU, flick: -9, spine: [] };
    this.resetSpine(f);
    this.wander(f, 0);
    return f;
  }
  len(f) { return this.cell * 0.72 * f.look.size; }
  resetSpine(f) { const L = this.len(f) / SEGS; f.spine = [...Array(SEGS + 1)].map((_, k) => ({ x: f.x - Math.cos(f.a) * L * k, y: f.y - Math.sin(f.a) * L * k })); }
  wander(f, now) {
    const P = this.pond, m = this.cell * 0.5;
    f.mode = 'wander'; f.pad = -1;
    f.tx = P.x + m + Math.random() * (P.w - 2 * m); f.ty = P.y + m + Math.random() * (P.h - 2 * m);
    f.wanderAt = now + 4 + Math.random() * 5;
  }
  goTo(f, pad, now) { f.mode = 'go'; f.pad = pad; f.tx = this.pads[pad].x; f.ty = this.pads[pad].y; f.v = Math.max(f.v, this.cell * 1.5); f.sentAt = now; }
  sendFish(pads, now) {
    const order = [...pads].sort((a, b) => (ROLE_PRIORITY[this.roles[a]] ?? 5) - (ROLE_PRIORITY[this.roles[b]] ?? 5));
    const sent = new Set(), was = new Map(this.fish.map(f => [f, f.pad]));
    for (const pad of order) {
      const p = this.pads[pad];
      const f = this.fish.find(x => !sent.has(x) && x.pad === pad) ||
        this.fish.filter(x => !sent.has(x)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!f) break;
      sent.add(f);
      if (f.pad === pad && f.mode === 'circle') { f.v = Math.max(f.v, this.cell * 0.8); f.flick = now; f.sentAt = now; }   // already here: a happy wiggle
      else this.goTo(f, pad, now);
    }
    // one koi per stone: any other koi heading for a stone just taken swims off
    keepApart(this.fish, sent, was, (f, to) => this.goTo(f, to, now), f => this.wander(f, now));
  }
  updateFish(f, now, dt) {
    const c = this.cell;
    if (f.mode === 'wander' && now > f.wanderAt) this.wander(f, now);
    if (f.mode === 'circle') {
      f.orbit += dt * 1.3;
      const p = this.pads[f.pad];
      f.tx = p.x + Math.cos(f.orbit) * c * 0.22; f.ty = p.y + Math.sin(f.orbit) * c * 0.22;
      if (now - f.sentAt > 6 && !this.playing) this.wander(f, now);
    }
    const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy);
    if (f.mode === 'go' && d < c * 0.25) { f.mode = 'circle'; f.orbit = Math.atan2(f.y - this.pads[f.pad].y, f.x - this.pads[f.pad].x); }
    if (f.mode === 'wander' && d < c * 0.2) this.wander(f, now);
    // steer: turn towards the target, faster when going to a hit
    const want = Math.atan2(dy, dx);
    let da = want - f.a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    const turn = f.mode === 'go' ? 9 : f.mode === 'circle' ? 5 : 1.4;
    f.a += clamp(da, -turn * dt, turn * dt);
    const quiet = !this.playing && now - this.lastInput > 8;
    const vmax = f.mode === 'go' ? c * 5.5 : f.mode === 'circle' ? c * 0.45 : c * (quiet ? 0.25 : 0.45);
    // ease off near the target and while turning, so the koi lands on the stone instead of looping round it
    let vt = f.mode === 'go' ? Math.min(vmax, d * 5 + c * 0.3) : vmax;
    if (f.mode !== 'wander') vt *= clamp(Math.cos(da), 0.2, 1);
    f.v += (vt - f.v) * Math.min(1, dt * (f.mode === 'wander' ? 1.5 : 7));
    f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
    // tail beat follows the speed
    f.sw += dt * (2 + f.v / c * 4);
    // the body follows the head
    const L = this.len(f) / SEGS;
    f.spine[0].x = f.x; f.spine[0].y = f.y;
    for (let k = 1; k <= SEGS; k++) {
      const a = f.spine[k - 1], b = f.spine[k];
      const ex = b.x - a.x, ey = b.y - a.y, el = Math.hypot(ex, ey) || 1;
      b.x = a.x + ex / el * L; b.y = a.y + ey / el * L;
    }
  }
  updateIdle(now, dt) {
    const quiet = !this.playing && now - this.lastInput > 8;
    if (!quiet) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 10 + Math.random() * 10;
    // a koi flicks its tail at the surface: a splash and a ring
    const f = this.fish[Math.floor(Math.random() * this.fish.length)];
    f.flick = now; f.v = this.cell * 1.2;
    const t = f.spine[SEGS];
    this.ring(t.x, t.y, 0.9, [220, 235, 255]);
    this.splashAt = { x: t.x, y: t.y, t0: now };
    this.onIdleSound?.();
  }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.bump *= Math.exp(-dt * 5);
    g.drawImage(this.bg, 0, 0, w, h);
    g.save(); g.clip(this.pondPath);

    // stones under the water, gently wobbling with the surface
    const seqMode = this.mode === 'seq';
    this.pads.forEach((p, i) => {
      this.flash[i] *= Math.exp(-dt * 4);
      this.glow[i] *= Math.exp(-dt * 2.5);
      const muted = this.isMuted(i), empty = this.empty.has(i), dimmed = seqMode && i > 3;
      if (this.glow[i] > 0.02 && !muted) {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.glow[i] * 0.7;
        const R = c * 0.7; g.drawImage(this.tinted(i), p.x - R, p.y - R, R * 2, R * 2);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      const spr = this.stones[i][muted ? 1 : 0], k = 1 + this.flash[i] * 0.06 + this.bump * 0.04 * Math.sin(i + now * 20);
      const wob = Math.sin(now * 1.3 + i * 2.1) * 0.015;
      g.globalAlpha = dimmed ? 0.35 : empty ? 0.5 : 1;
      g.drawImage(spr.c, p.x - spr.s / 2 * k * (1 + wob), p.y - spr.s / 2 * k * (1 - wob), spr.s * k * (1 + wob), spr.s * k * (1 - wob));
      g.globalAlpha = 1;
    });

    // koi: shadows on the floor, then the fish just under the surface
    this.updateIdle(now, dt);
    for (const f of this.fish) this.updateFish(f, now, dt);
    for (const f of this.fish) this.drawFish(f, now, true);
    for (const f of this.fish) this.drawFish(f, now, false);

    // light shimmer on the surface
    g.strokeStyle = 'rgba(255,230,210,0.12)'; g.lineWidth = 2; g.lineCap = 'round';
    const P = this.pond;
    for (const s of this.shimmer) {
      s.x += dt * s.sp; if (s.x > 1.1) s.x = -0.1;
      const x = P.x + s.x * P.w, y = P.y + s.y * P.h + Math.sin(now * 0.8 + s.p) * 4, L = s.len * P.w;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(now * 1.5 + s.p);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y - 3, x + L, y); g.stroke();
    }
    g.globalAlpha = 1;

    // ripples
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const R = this.rings[k];
      R.t += dt;
      const life = 1.4;
      if (R.t > life) { this.rings.splice(k, 1); continue; }
      const u = R.t / life;
      for (let j = 0; j < 2; j++) {
        const uu = u - j * 0.18; if (uu <= 0) continue;
        const rad = c * (0.15 + uu * 0.75 * (0.6 + R.k * 0.4));
        g.strokeStyle = rgb(mix(R.col, [255, 255, 255], 0.55), (1 - uu) * 0.55 * R.k);
        g.lineWidth = 2.5 * (1 - uu) + 0.5;
        g.beginPath(); g.ellipse(R.x, R.y, rad, rad * 0.92, 0, 0, TAU); g.stroke();
      }
    }
    if (this.splashAt) {
      const u = (now - this.splashAt.t0) / 0.6;
      if (u > 1) this.splashAt = null;
      else for (let k = 0; k < 7; k++) {
        const a = k / 7 * TAU, d = c * 0.2 * u;
        g.fillStyle = `rgba(230,240,255,${(1 - u) * 0.8})`;
        g.beginPath(); g.arc(this.splashAt.x + Math.cos(a) * d, this.splashAt.y + Math.sin(a) * d - Math.sin(u * Math.PI) * c * 0.08, 2.5, 0, TAU); g.fill();
      }
    }

    // petals: they fall onto the water, then float and drift
    if (!this.playing && now > this.nextPetal) { this.nextPetal = now + 3 + Math.random() * 4; if (this.petals.length < 18) this.addPetal(); }
    for (let k = this.petals.length - 1; k >= 0; k--) {
      const q = this.petals[k];
      q.t += dt;
      if (q.t > q.life) { this.petals.splice(k, 1); continue; }
      if (q.fall > 0) { q.fall = Math.max(0, q.fall - dt * 0.8); if (!q.fall) this.ring(q.x, q.y, 0.25, [255, 200, 220]); }
      q.x += q.dx * dt; q.y += q.dy * dt; q.rot += q.vr * dt * (q.fall ? 3 : 0.3);
      const a = Math.min(1, (q.life - q.t) / 1.5), s = c * 0.05 * (1 + q.fall * 0.6);
      g.globalAlpha = a;
      g.save(); g.translate(q.x + q.fall * 8, q.y - q.fall * c * 0.4); g.rotate(q.rot);
      if (q.fall) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(6, c * 0.4 * q.fall, s, s * 0.6, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#ffc6d8'; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s, -s * 0.2, 0, s); g.quadraticCurveTo(-s, -s * 0.2, 0, -s); g.fill();
      g.fillStyle = 'rgba(255,140,175,0.6)'; g.beginPath(); g.ellipse(0, s * 0.5, s * 0.2, s * 0.3, 0, 0, TAU); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;

    this.drawLanterns(now, dt);
    g.restore();

    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  /** Paper lanterns floating round the edge of the pond; they glow on the beat. */
  drawLanterns(now, dt) {
    const g = this.g, P = this.pond, c = this.cell;
    const warm = mix(hexRgb('#ffc56b'), hexRgb(this.accent), 0.2);
    for (const L of this.lanterns) {
      L.t = (L.t + dt * L.sp) % 1;
      // a loop just inside the edge
      const a = L.t * TAU, x = P.x + P.w / 2 + Math.cos(a) * (P.w / 2 - c * 0.3), y = P.y + P.h / 2 + Math.sin(a) * (P.h / 2 - c * 0.28);
      const bob = Math.sin(now * 1.2 + L.p) * 1.5, s = c * 0.11;
      const glowR = c * (0.45 + this.pulse * 0.15);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + this.pulse * 0.3;
      g.drawImage(this.tintedRgb(warm), x - glowR, y - glowR, glowR * 2, glowR * 2);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.save(); g.translate(x, y + bob); g.rotate(Math.sin(now * 0.5 + L.p) * 0.2);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.roundRect(-s + 3, -s + 4, s * 2, s * 2, s * 0.3); g.fill();
      g.fillStyle = rgb(shade(warm, 0.3)); g.beginPath(); g.roundRect(-s, -s, s * 2, s * 2, s * 0.3); g.fill();
      g.strokeStyle = rgb(shade(warm, -0.35), 0.7); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s); g.stroke();
      g.fillStyle = 'rgba(255,255,230,0.9)'; g.beginPath(); g.arc(0, 0, s * 0.3 * (1 + this.pulse * 0.4), 0, TAU); g.fill();
      g.restore();
    }
  }

  drawFish(f, now, shadow) {
    const g = this.g, sp = f.spine, Lf = this.len(f), look = f.look;
    // the body outline from the spine, widest just behind the head
    const width = t => Lf * 0.16 * (t < 0.15 ? 0.6 + t / 0.15 * 0.4 : Math.max(0.12, 1 - (t - 0.15) / 0.85 * 0.92));
    const flick = clamp(1 - (now - f.flick) / 0.5, 0, 1);
    const wag = k => Math.sin(f.sw - k * 0.7) * (k / SEGS) * Lf * (0.05 + flick * 0.12);
    const pts = sp.map((p, k) => {
      const q = sp[Math.min(SEGS, k + 1)], o = sp[Math.max(0, k - 1)];
      const ax = o.x - q.x, ay = o.y - q.y, al = Math.hypot(ax, ay) || 1;
      const nx = -ay / al, ny = ax / al, wv = wag(k);
      return { x: p.x + nx * wv, y: p.y + ny * wv, nx, ny, dx: ax / al, dy: ay / al };
    });
    const ox = shadow ? this.cell * 0.08 : 0, oy = shadow ? this.cell * 0.1 : 0;
    g.save(); g.translate(ox, oy);
    const body = new Path2D();
    pts.forEach((p, k) => { const wd = width(k / SEGS); k ? body.lineTo(p.x + p.nx * wd, p.y + p.ny * wd) : body.moveTo(p.x + p.nx * wd, p.y + p.ny * wd); });
    for (let k = SEGS; k >= 0; k--) { const p = pts[k], wd = width(k / SEGS); body.lineTo(p.x - p.nx * wd, p.y - p.ny * wd); }
    // rounded nose
    const h0 = pts[0];
    body.quadraticCurveTo(h0.x + h0.dx * Lf * 0.12, h0.y + h0.dy * Lf * 0.12, h0.x + h0.nx * width(0), h0.y + h0.ny * width(0));
    body.closePath();
    // tail fin: two soft lobes, and pectoral fins near the head
    const tail = pts[SEGS], tw = Math.sin(f.sw * 1.1) * 0.5;
    const fins = new Path2D();
    for (const side of [-1, 1]) {
      const a = Math.atan2(-tail.dy, -tail.dx) + side * (0.45 + tw * 0.2 * side);
      fins.moveTo(tail.x, tail.y);
      fins.quadraticCurveTo(tail.x + Math.cos(a) * Lf * 0.22 - tail.nx * side * 2, tail.y + Math.sin(a) * Lf * 0.22 - tail.ny * side * 2, tail.x + Math.cos(a + side * 0.4) * Lf * 0.2, tail.y + Math.sin(a + side * 0.4) * Lf * 0.2);
      fins.closePath();
      const pf = pts[2], fa = Math.atan2(-pf.dy, -pf.dx) + side * (1.1 + Math.sin(f.sw * 0.8) * 0.15);
      fins.moveTo(pf.x + pf.nx * side * width(0.2) * 0.8, pf.y + pf.ny * side * width(0.2) * 0.8);
      fins.ellipse(pf.x + pf.nx * side * width(0.2) + Math.cos(fa) * Lf * 0.06, pf.y + pf.ny * side * width(0.2) + Math.sin(fa) * Lf * 0.06, Lf * 0.09, Lf * 0.04, fa, 0, TAU);
    }
    if (shadow) {
      g.fillStyle = 'rgba(5,15,25,0.3)'; g.fill(body); g.fill(fins);
      g.restore(); return;
    }
    g.fillStyle = rgb(look.body, 0.55); g.fill(fins);
    g.fillStyle = rgb(look.body); g.fill(body);
    // patches, clipped to the body
    g.save(); g.clip(body);
    const patch = (t, side, rr, col) => {
      const k = Math.round(t * SEGS), p = pts[k], wd = width(t);
      g.fillStyle = rgb(col); g.beginPath(); g.ellipse(p.x + p.nx * side * wd, p.y + p.ny * side * wd, Lf * rr * 0.22, Lf * rr * 0.14, Math.atan2(p.dy, p.dx), 0, TAU); g.fill();
    };
    for (const [t, side, rr] of look.spots) patch(t, side, rr, look.patch);
    if (look.red) patch(look.red[0], look.red[1], look.red[2], hexRgb('#e8462e'));
    // a soft highlight down the back
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = Lf * 0.035;
    g.beginPath(); pts.slice(0, 6).forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    g.restore();
    // eyes
    g.fillStyle = '#1b1b22';
    for (const side of [-1, 1]) { const p = pts[0]; g.beginPath(); g.arc(p.x + p.dx * Lf * 0.04 + p.nx * side * width(0) * 0.8, p.y + p.dy * Lf * 0.04 + p.ny * side * width(0) * 0.8, Lf * 0.018, 0, TAU); g.fill(); }
    g.restore();
  }

  tintedRgb(c) { return this.tinted16('#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')); }
}
