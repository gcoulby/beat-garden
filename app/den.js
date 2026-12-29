// Fox den: a picture you play. A moonlit clearing with 16 woodland spots (pad 1 bottom left): stumps,
// stones, a log and leaf piles for the drums, mushrooms for the chords, two burrows for the bass and two
// low branches for the melody. A hit makes its spot jump and puff, and the fox trots or pounces to it.
// When the beat gets busy, cubs tumble out of the burrows; fireflies gather as more plays. Left alone,
// the owl in the big tree hoots and the fox curls up to sleep. All art is drawn here; nothing is copied.
import { SceneView, keepApart, TAU, clamp, lerp, easeOut, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const FUR = [
  { fur: hexRgb('#e8742c'), dark: hexRgb('#b4521c'), sock: hexRgb('#2b1b1b') },   // the fox
  { fur: hexRgb('#f29a55'), dark: hexRgb('#c9763a'), sock: hexRgb('#3a2620') },   // ginger cub
  { fur: hexRgb('#d9b48a'), dark: hexRgb('#b08d66'), sock: hexRgb('#4a3628') },   // sandy cub
  { fur: hexRgb('#9b8c86'), dark: hexRgb('#766964'), sock: hexRgb('#2e2828') },   // grey cub
];
const ROLE_PRIORITY = { melody: 0, chord: 1, bass: 2, kick: 3, snare: 4, rim: 5, snap: 6, openhat: 7, texture: 8, hat: 9, shaker: 10 };
// What stands on each spot (pad 1 bottom left): drums, then chords, then bass and melody.
const KINDS = ['stump', 'stone', 'stump', 'leaves', 'log', 'stone', 'leaves', 'stump',
  'mushroom', 'mushroom', 'mushroom', 'mushroom', 'burrow', 'burrow', 'branch', 'branch'];
const BURROWS = [12, 13];
const CREAM = hexRgb('#fff1e0'), BARK = hexRgb('#5a3b2c'), BARK_DARK = hexRgb('#3a2519'), MOSS = hexRgb('#2f5a45');

export class Den extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.pop = new Float32Array(16);      // spot squash-and-stretch
    this.parts = [];                      // leaves, spores and dust from hits
    this.foxes = [];
    this.accent = '#7c8cff';
    this.busy = 0;                        // recent hits, for the fireflies
    this.nextIdle = 6;
    this.idleAct = null;                  // { kind: 'stretch' | 'listen', t0, dur }
    this.owl = { hoot: -9, blinkT: 0, nextBlink: 3 };
    this.sleep = 0;                       // 0 awake .. 1 curled up
    const r = rand(23);
    this.stars = [...Array(70)].map(() => ({ x: r(), y: r() * 0.45, s: 0.6 + r() * 1.4, p: r() * TAU, sp: 0.5 + r() * 2 }));
    this.flies = [...Array(22)].map((_, k) => ({ k, x: r(), y: r(), p: r() * TAU, sp: 0.3 + r() * 0.6, rr: 0.04 + r() * 0.08 }));
    this.jit = [...Array(16)].map(() => [(r() - 0.5) * 0.1, (r() - 0.5) * 0.08, r()]);
    this.foxes.push(this.makeFox(0, true));
    this.start();
  }

  // ------------------------------------------------------------------ setup
  padsChanged() { this.buildSprites(); }
  setAccent(c) { if (c) this.accent = c; }
  setPlaying(p) { this.playing = p; if (p) this.idleAct = null; }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => {
      const col = i % 4, row = 3 - Math.floor(i / 4), j = this.jit[i];
      const x = this.gx + (col + 0.5 + j[0]) * c, y = this.gy + (row + 0.5 + j[1]) * c;
      return { x, y, r: c * 0.42, row, kind: KINDS[i] };
    });
    for (const f of this.foxes) { const p = this.seat(f.pad); if (p && !f.air) { f.x = p.x; f.y = p.y; } }
    this.side = this.gx > 150;
    this.owlSide = this.w - (this.gx + 4 * this.cell) > 150;
    this.buildSprites();
    this.buildBackground();
  }

  /** Where a fox sits for pad i: at the foot of the spot, in front of it. */
  seat(i) { const p = this.pads?.[i]; return p ? { x: p.x, y: p.y + this.cell * 0.3 } : null; }

  // ------------------------------------------------------------------ sprites
  buildSprites() {
    if (!this.pads?.length) return;
    const s = this.cell;
    this.spots = this.pads.map((p, i) => [this.spotSprite(s, p.kind, hexRgb(this.colours[i]), this.jit[i][2], false), this.spotSprite(s, p.kind, hexRgb(this.colours[i]), this.jit[i][2], true)]);
    this.tints = {};
  }

  /** One woodland spot, drawn around its base point (half the sprite across, 70% down). */
  spotSprite(s, kind, col, seed, grey) {
    const S = Math.ceil(s * this.dpr), c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.scale(this.dpr, this.dpr);
    const ungrey = k => (grey ? shade(mix(k, [k[0] * 0.3 + k[1] * 0.59 + k[2] * 0.11, k[0] * 0.3 + k[1] * 0.59 + k[2] * 0.11, k[0] * 0.3 + k[1] * 0.59 + k[2] * 0.11], 0.85), -0.3) : k);
    const C = ungrey(col), bark = ungrey(BARK), barkD = ungrey(BARK_DARK), cream = ungrey(CREAM);
    const x = s / 2, y = s * 0.7, u = s / 100;
    g.lineJoin = 'round'; g.lineCap = 'round';
    // a pool of the pad's colour on the ground, so every spot reads as its pad
    const pool = g.createRadialGradient(x, y, 0, x, y, 42 * u);
    pool.addColorStop(0, rgb(C, 0.55)); pool.addColorStop(1, rgb(C, 0));
    g.fillStyle = pool; g.beginPath(); g.ellipse(x, y, 44 * u, 17 * u, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(5,10,20,0.35)'; g.beginPath(); g.ellipse(x, y + 2 * u, 30 * u, 8 * u, 0, 0, TAU); g.fill();
    if (kind === 'stump') {
      const w = 26 * u, h = 26 * u;
      g.fillStyle = rgb(bark); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.92, y - h); g.lineTo(x + w * 0.92, y - h); g.lineTo(x + w, y);
      g.quadraticCurveTo(x, y + 6 * u, x - w, y); g.fill();
      g.strokeStyle = rgb(barkD); g.lineWidth = 2 * u;
      for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + k * w, y - h + 4 * u); g.lineTo(x + k * w * 1.05, y - 2 * u); g.stroke(); }
      // roots
      g.fillStyle = rgb(bark);
      for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * w * 0.7, y - 6 * u); g.quadraticCurveTo(x + k * (w + 8 * u), y - 2 * u, x + k * (w + 12 * u), y + 3 * u); g.lineTo(x + k * w * 0.8, y + 1 * u); g.fill(); }
      // the cut top in the pad's colour, with rings
      g.fillStyle = rgb(shade(C, 0.1)); g.beginPath(); g.ellipse(x, y - h, w * 0.92, 9 * u, 0, 0, TAU); g.fill();
      g.strokeStyle = rgb(shade(C, -0.3), 0.7); g.lineWidth = 1.4 * u;
      for (const k of [0.3, 0.55, 0.8]) { g.beginPath(); g.ellipse(x, y - h, w * 0.92 * k, 9 * u * k, 0, 0, TAU); g.stroke(); }
      g.strokeStyle = rgb(shade(C, 0.5), 0.6); g.beginPath(); g.ellipse(x, y - h, w * 0.92, 9 * u, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
    } else if (kind === 'log') {
      const w = 36 * u, h = 13 * u;
      g.fillStyle = rgb(bark); g.beginPath(); g.roundRect(x - w, y - h * 2, w * 2, h * 2, h); g.fill();
      g.strokeStyle = rgb(barkD); g.lineWidth = 1.8 * u;
      for (const k of [-0.6, -0.1, 0.4]) { g.beginPath(); g.moveTo(x + k * w, y - h * 1.7); g.lineTo(x + k * w + 14 * u, y - h * 1.6); g.stroke(); }
      g.fillStyle = rgb(shade(C, 0.1)); g.beginPath(); g.ellipse(x + w - 3 * u, y - h, 7 * u, h, 0, 0, TAU); g.fill();
      g.strokeStyle = rgb(shade(C, -0.3), 0.7); g.lineWidth = 1.2 * u;
      for (const k of [0.35, 0.7]) { g.beginPath(); g.ellipse(x + w - 3 * u, y - h, 7 * u * k, h * k, 0, 0, TAU); g.stroke(); }
      // moss in the pad's colour along the top
      g.fillStyle = rgb(C, 0.85);
      for (let k = -0.8; k < 0.6; k += 0.22) { g.beginPath(); g.ellipse(x + k * w, y - h * 2 + 1 * u, 7 * u, 3.5 * u, 0, 0, TAU); g.fill(); }
    } else if (kind === 'stone') {
      const w = 28 * u, h = 22 * u;
      const sg = g.createLinearGradient(x, y - h, x, y);
      sg.addColorStop(0, rgb(ungrey(hexRgb('#8c93a8')))); sg.addColorStop(1, rgb(ungrey(hexRgb('#4c5266'))));
      g.fillStyle = sg; g.beginPath(); g.moveTo(x - w, y);
      g.bezierCurveTo(x - w * 1.05, y - h * 0.8, x - w * 0.3, y - h * 1.1, x + w * 0.2, y - h);
      g.bezierCurveTo(x + w * 0.9, y - h * 0.9, x + w * 1.05, y - h * 0.3, x + w, y); g.quadraticCurveTo(x, y + 5 * u, x - w, y); g.fill();
      // a cap of glowing moss in the pad's colour
      g.fillStyle = rgb(C);
      g.beginPath(); g.moveTo(x - w * 0.75, y - h * 0.72); g.bezierCurveTo(x - w * 0.4, y - h * 1.15, x + w * 0.5, y - h * 1.12, x + w * 0.82, y - h * 0.62);
      g.bezierCurveTo(x + w * 0.4, y - h * 0.75, x, y - h * 0.5, x - w * 0.75, y - h * 0.72); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.ellipse(x - w * 0.3, y - h * 0.85, 6 * u, 2.5 * u, -0.3, 0, TAU); g.fill();
    } else if (kind === 'leaves') {
      const r = rand(Math.floor(seed * 1e6));
      for (let k = 0; k < 22; k++) {
        const a = r() * Math.PI, d = r();
        const lx = x + Math.cos(a) * 30 * u * d * (r() < 0.5 ? -1 : 1), ly = y - 4 * u - Math.sin(a) * 18 * u * (1 - d * 0.5);
        const lc = mix(C, ungrey(hexRgb(['#c96a2b', '#e0a43a', '#9c3f2a'][k % 3])), 0.25 + r() * 0.3);
        g.save(); g.translate(lx, ly); g.rotate(r() * TAU);
        g.fillStyle = rgb(shade(lc, (r() - 0.5) * 0.3)); g.beginPath(); g.ellipse(0, 0, 9 * u, 4.5 * u, 0, 0, TAU); g.fill();
        g.strokeStyle = rgb(shade(lc, -0.35), 0.6); g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(-8 * u, 0); g.lineTo(8 * u, 0); g.stroke();
        g.restore();
      }
    } else if (kind === 'mushroom') {
      const tall = 0.8 + seed * 0.5, h = 30 * u * tall, w = 24 * u * (1.25 - seed * 0.3);
      // stalk
      g.fillStyle = rgb(cream); g.beginPath(); g.moveTo(x - 7 * u, y); g.quadraticCurveTo(x - 9 * u, y - h * 0.5, x - 6 * u, y - h); g.lineTo(x + 6 * u, y - h); g.quadraticCurveTo(x + 9 * u, y - h * 0.5, x + 7 * u, y); g.fill();
      // a little one beside it
      const bx = x + (seed < 0.5 ? 1 : -1) * 22 * u;
      g.fillStyle = rgb(cream); g.fillRect(bx - 2.5 * u, y - 12 * u, 5 * u, 12 * u);
      g.fillStyle = rgb(shade(C, -0.1)); g.beginPath(); g.ellipse(bx, y - 12 * u, 9 * u, 6 * u, 0, Math.PI, TAU); g.fill();
      // the cap in the pad's colour, with spots
      const cg = g.createLinearGradient(x, y - h - 18 * u, x, y - h + 4 * u);
      cg.addColorStop(0, rgb(shade(C, 0.25))); cg.addColorStop(1, rgb(shade(C, -0.15)));
      g.fillStyle = cg; g.beginPath(); g.moveTo(x - w, y - h + 3 * u); g.bezierCurveTo(x - w, y - h - 24 * u, x + w, y - h - 24 * u, x + w, y - h + 3 * u);
      g.quadraticCurveTo(x, y - h - 3 * u, x - w, y - h + 3 * u); g.fill();
      g.fillStyle = rgb(cream, 0.9);
      for (const [dx, dy, rr] of [[-0.5, -8, 3.2], [0.1, -14, 3.8], [0.55, -7, 2.6], [-0.1, -5, 2]]) { g.beginPath(); g.ellipse(x + dx * w, y - h + dy * u, rr * u, rr * u * 0.8, 0, 0, TAU); g.fill(); }
    } else if (kind === 'burrow') {
      const w = 34 * u, h = 22 * u;
      const mg = g.createLinearGradient(x, y - h, x, y);
      mg.addColorStop(0, rgb(ungrey(hexRgb('#6b4a35')))); mg.addColorStop(1, rgb(ungrey(hexRgb('#3d2a20'))));
      g.fillStyle = mg; g.beginPath(); g.moveTo(x - w, y); g.bezierCurveTo(x - w * 0.8, y - h * 1.3, x + w * 0.8, y - h * 1.3, x + w, y); g.quadraticCurveTo(x, y + 4 * u, x - w, y); g.fill();
      // grass on the mound in the pad's colour
      g.strokeStyle = rgb(C); g.lineWidth = 2.2 * u;
      for (let k = -0.7; k <= 0.7; k += 0.2) { const gx = x + k * w * 0.9, gy = y - h * (1 - k * k) * 0.95; g.beginPath(); g.moveTo(gx, gy + 2 * u); g.lineTo(gx + k * 4 * u, gy - 7 * u); g.stroke(); }
      // the hole, with a rim in the pad's colour
      g.fillStyle = rgb(shade(C, -0.2)); g.beginPath(); g.ellipse(x, y - 4 * u, 16 * u, 12 * u, 0, Math.PI, TAU); g.lineTo(x + 16 * u, y - 1 * u); g.lineTo(x - 16 * u, y - 1 * u); g.fill();
      g.fillStyle = '#120a08'; g.beginPath(); g.ellipse(x, y - 3 * u, 12.5 * u, 9.5 * u, 0, Math.PI, TAU); g.lineTo(x + 12.5 * u, y - 1 * u); g.lineTo(x - 12.5 * u, y - 1 * u); g.fill();
    } else if (kind === 'branch') {
      // a low branch on a short post, with leaves in the pad's colour
      g.fillStyle = rgb(bark); g.beginPath(); g.roundRect(x - 5 * u, y - 34 * u, 10 * u, 34 * u, 3 * u); g.fill();
      g.strokeStyle = rgb(bark); g.lineWidth = 6 * u;
      g.beginPath(); g.moveTo(x, y - 30 * u); g.quadraticCurveTo(x + 18 * u, y - 36 * u, x + 32 * u, y - 44 * u); g.stroke();
      g.beginPath(); g.moveTo(x, y - 26 * u); g.quadraticCurveTo(x - 16 * u, y - 30 * u, x - 28 * u, y - 40 * u); g.stroke();
      const r = rand(Math.floor(seed * 1e6) + 7);
      for (let k = 0; k < 14; k++) {
        const side = k % 2 ? 1 : -1, t = 0.35 + r() * 0.65;
        const lx = x + side * (t * 30 * u), ly = y - 30 * u - t * 12 * u + (r() - 0.6) * 10 * u;
        g.save(); g.translate(lx, ly); g.rotate(side * (0.4 + r()) - 0.3);
        g.fillStyle = rgb(shade(C, (r() - 0.4) * 0.35)); g.beginPath(); g.ellipse(0, 0, 8 * u, 4 * u, 0, 0, TAU); g.fill();
        g.restore();
      }
    }
    return { c, ox: s / 2, oy: s * 0.7, s };
  }

  /** The still parts (sky, moon, hills, treeline, ground, big trees), drawn once per size. */
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    // The wood stands round a clearing: sky and trees show at the sides, the clearing holds the grid.
    const horizon = this.horizon = Math.min(h - 60, this.gy + c * 1.6);
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#0b0e2a'); sky.addColorStop(0.6, '#1d1a46'); sky.addColorStop(1, '#3a2c5e');
    g.fillStyle = sky; g.fillRect(0, 0, w, horizon + 2);
    // moon
    const mx = this.moonX(), my = this.moonY(), mr = this.moonR();
    const halo = g.createRadialGradient(mx, my, mr, mx, my, mr * 5);
    halo.addColorStop(0, 'rgba(255,240,200,0.25)'); halo.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = halo; g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    g.fillStyle = '#fff3d1'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(210,190,150,0.35)';
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [0.05, 0.45, 0.12], [-0.45, 0.3, 0.1]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); g.fill(); }
    // stars only where the sky shows (not over the clearing)
    this.starPts = this.stars.map(st => ({ ...st, x: st.x * w, y: st.y * 1.6 * horizon }))
      .filter(st => ((st.x - w / 2) / (2.75 * c)) ** 2 + ((st.y - this.gy - 2.3 * c) / (2.5 * c)) ** 2 > 1.15 && st.y < horizon - c * 0.4);
    // far hills and two rows of pine silhouettes
    const r = rand(9);
    g.fillStyle = '#272352'; g.beginPath(); g.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 20) g.lineTo(x, horizon - c * 0.3 - Math.sin(x / w * 5 + 1) * c * 0.15);
    g.lineTo(w, horizon); g.fill();
    for (const [col, base, hgt] of [['#1b1a3e', horizon, c * 0.5], ['#131330', horizon + c * 0.05, c * 0.62]]) {
      g.fillStyle = col;
      for (let x = -20; x < w + 20; ) {
        const th = hgt * (0.6 + r() * 0.6), tw = th * 0.42;
        g.beginPath(); g.moveTo(x, base - th);
        for (let k = 1; k <= 4; k++) { const yy = base - th + th * k / 4; g.lineTo(x + tw * k / 4, yy - th * 0.06); g.lineTo(x + tw * k / 4 * 0.55, yy - th * 0.06); }
        g.lineTo(x + tw, base + 2); g.lineTo(x - tw, base + 2);
        for (let k = 4; k >= 1; k--) { const yy = base - th + th * k / 4; g.lineTo(x - tw * k / 4 * 0.55, yy - th * 0.06); g.lineTo(x - tw * k / 4, yy - th * 0.06); }
        g.closePath(); g.fill();
        x += tw * (0.9 + r() * 0.8);
      }
    }
    // the forest floor, lit by the moon
    const fl = g.createLinearGradient(0, horizon, 0, h);
    fl.addColorStop(0, '#1f3540'); fl.addColorStop(0.4, '#1c3a37'); fl.addColorStop(1, '#0f2222');
    g.fillStyle = fl; g.fillRect(0, horizon, w, h - horizon);
    const cl = g.createLinearGradient(0, this.gy - c * 0.2, 0, h);
    cl.addColorStop(0, '#22383f'); cl.addColorStop(0.35, '#1c3a37'); cl.addColorStop(1, '#0f2222');
    g.fillStyle = cl; g.beginPath(); g.ellipse(w / 2, this.gy + 2.3 * c, 2.75 * c, 2.5 * c, 0, Math.PI, TAU); g.lineTo(w / 2 + 2.75 * c, h); g.lineTo(w / 2 - 2.75 * c, h); g.fill();
    const lit = g.createRadialGradient(w / 2, this.gy + 2 * c, 0, w / 2, this.gy + 2 * c, c * 3);
    lit.addColorStop(0, 'rgba(160,180,255,0.10)'); lit.addColorStop(1, 'rgba(160,180,255,0)');
    g.fillStyle = lit; g.fillRect(0, horizon, w, h - horizon);
    // grass tufts and pebbles scattered on the floor
    for (let k = 0; k < 90; k++) {
      const x = r() * w, y = this.gy + r() * (h - this.gy);
      const inClearing = ((x - w / 2) / (2.75 * c)) ** 2 + ((y - this.gy - 2.3 * c) / (2.5 * c)) ** 2 < 1;
      if (y < horizon && !inClearing) continue;
      if (x > this.gx - 10 && x < this.gx + 4 * c + 10 && y > this.gy && y < this.gy + 4 * c) continue;
      if (r() < 0.75) {
        g.strokeStyle = rgb(shade(MOSS, (r() - 0.3) * 0.5), 0.8); g.lineWidth = 1.6;
        for (let b = -2; b <= 2; b++) { g.beginPath(); g.moveTo(x + b * 2, y); g.quadraticCurveTo(x + b * 3, y - 6, x + b * 4.5, y - 9 - r() * 5); g.stroke(); }
      } else { g.fillStyle = 'rgba(140,150,180,0.35)'; g.beginPath(); g.ellipse(x, y, 3 + r() * 4, 2 + r() * 2, 0, 0, TAU); g.fill(); }
    }
    // big trees at the sides (the right one holds the owl's branch, clear of the knob panel)
    if (this.side) this.tree(g, Math.min(70, this.gx * 0.4), h, Math.min(90, this.gx * 0.5), false);
    if (this.owlSide) this.tree(g, this.rightTreeX(), h, Math.min(80, (w - this.gx - 4 * c) * 0.45), true);
    this.bg = cv;
  }

  tree(g, x, h, tw, owl) {
    const top = -20;
    const tg = g.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
    tg.addColorStop(0, '#1a1214'); tg.addColorStop(0.7, '#2d2024'); tg.addColorStop(1, '#5c4a63');   // moonlit edge
    g.fillStyle = tg;
    g.beginPath(); g.moveTo(x - tw * 0.5, top); g.lineTo(x + tw * 0.5, top); g.lineTo(x + tw * 0.55, h - 30); g.quadraticCurveTo(x + tw, h, x + tw * 1.2, h + 5);
    g.lineTo(x - tw * 1.2, h + 5); g.quadraticCurveTo(x - tw, h, x - tw * 0.55, h - 30); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { const xx = x - tw * 0.3 + k * tw * 0.12; g.beginPath(); g.moveTo(xx, top); g.lineTo(xx + Math.sin(k) * 4, h - 40); g.stroke(); }
    if (owl) {
      const b = this.owlBranch();
      g.strokeStyle = '#2d2024'; g.lineWidth = 12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, b.y + 8); g.quadraticCurveTo(b.x + 30, b.y + 6, b.x - 34, b.y - 4); g.stroke();
      g.strokeStyle = '#5c4a63'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, b.y + 1); g.quadraticCurveTo(b.x + 30, b.y - 1, b.x - 34, b.y - 9); g.stroke();
    }
  }
  rightTreeX() { return this.w - Math.min(60, (this.w - this.gx - 4 * this.cell) * 0.35); }
  owlBranch() { return { x: this.rightTreeX() - 70, y: Math.max(150, this.h * 0.45) }; }
  moonX() { return this.owlSide ? (this.gx + 4 * this.cell + this.rightTreeX()) / 2 - 20 : this.w - 60; }
  moonY() { return Math.max(140, this.gy + this.cell * 0.65); }
  moonR() { return Math.min(42, Math.max(22, this.cell * 0.2)); }

  // ------------------------------------------------------------------ hits
  hit(pads, live) {
    const now = performance.now() / 1000;
    if (live) this.touch();
    this.sleep = 0;
    for (const i of pads) {
      this.flash[i] = 1;
      this.pop[i] = 1;
      this.busy = Math.min(12, this.busy + 1);
      this.puff(i);
    }
    this.sendFoxes(pads, now, live);
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); this.pop[i] = Math.max(this.pop[i], strength * 0.5); }

  /** Particles that fit the spot: spores from mushrooms, leaves from leaf piles and branches, dust elsewhere. */
  puff(i) {
    if (this.parts.length > 140) return;
    const p = this.pads[i], c = this.cell, col = hexRgb(this.colours[i]);
    const kind = p.kind === 'mushroom' ? 'spore' : (p.kind === 'leaves' || p.kind === 'branch') ? 'leaf' : 'dust';
    const n = kind === 'spore' ? 7 : kind === 'leaf' ? 5 : 4;
    const top = { stump: 0.26, log: 0.2, stone: 0.2, leaves: 0.08, mushroom: 0.36, burrow: 0.1, branch: 0.38 }[p.kind] * c;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const sp = (kind === 'spore' ? 30 : 50) + Math.random() * 40;
      this.parts.push({ x: p.x + (Math.random() - 0.5) * c * 0.3, y: p.y - top, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0,
        life: kind === 'spore' ? 1.4 : kind === 'leaf' ? 1.2 : 0.6, kind, col: kind === 'dust' ? mix(col, [200, 190, 170], 0.5) : col, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8 });
    }
  }

  // ------------------------------------------------------------------ foxes
  makeFox(pad, main) {
    const p = this.seat(pad) || { x: 0, y: 0 };
    return { x: p.x, y: p.y, pad, main, air: null, look: FUR[main ? 0 : 1 + (this.foxes.length % 3)], size: main ? 1 : 0.66,
      landT: -1, blinkT: 0, nextBlink: 2 + Math.random() * 3, used: performance.now() / 1000, dir: 1, leaving: false, grow: main ? 1 : 0 };
  }
  foxPos(f, now) {
    if (!f.air) return { x: f.x, y: f.y, z: 0, u: 1 };
    const u = clamp((now - f.air.t0) / f.air.dur, 0, 1), e = easeOut(u) * 0.3 + u * 0.7;
    return { x: lerp(f.air.x0, f.air.x1, e), y: lerp(f.air.y0, f.air.y1, e), z: Math.sin(Math.PI * u) * f.air.h, u };
  }
  /** Near spots get a quick trot (a low hop); far ones a proper pounce. */
  jump(f, pad, now, onLand) {
    const p = this.seat(pad), pos = this.foxPos(f, now);
    const d = Math.hypot(p.x - pos.x, p.y - pos.y), far = d > this.cell * 1.2;
    f.air = { x0: pos.x, y0: pos.y, x1: p.x, y1: p.y, t0: now, dur: clamp(0.11 + d / this.cell * 0.035, 0.12, 0.22),
      h: far ? Math.min(this.cell * 0.6, 20 + d * 0.3) : Math.min(this.cell * 0.25, 8 + d * 0.15), pounce: far };
    if (Math.abs(p.x - pos.x) > 2) f.dir = p.x > pos.x ? 1 : -1;
    f.pad = pad; f.onLand = onLand; f.used = now;
  }
  nearestBurrow(x, y) {
    let best = BURROWS[0], bd = Infinity;
    for (const b of BURROWS) { const s = this.seat(b), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  sendFoxes(pads, now, live) {
    const order = [...pads].sort((a, b) => (ROLE_PRIORITY[this.roles[a]] ?? 5) - (ROLE_PRIORITY[this.roles[b]] ?? 5));
    const free = this.foxes.filter(f => !f.leaving), main = free.find(f => f.main), used = new Set(), was = new Map(free.map(f => [f, f.pad]));
    order.forEach((pad, k) => {
      let f;
      if (k === 0) f = main;
      else {
        const sp = this.seat(pad);
        f = free.find(x => !used.has(x) && x.pad === pad && !x.air) ||
            free.filter(x => !used.has(x) && !x.main).sort((a, b) => Math.hypot(a.x - sp.x, a.y - sp.y) - Math.hypot(b.x - sp.x, b.y - sp.y))[0];
        if (!f && this.foxes.length < 4 && order.length > 1) {
          // a cub tumbles out of the nearest burrow
          f = this.makeFox(pad, false);
          const b = this.pads[this.nearestBurrow(sp.x, sp.y)];
          f.x = b.x; f.y = b.y - this.cell * 0.02; f.pad = -1;
          this.foxes.push(f);
        }
      }
      if (!f) return;
      used.add(f);
      if (f.pad === pad && !f.air) { f.air = { x0: f.x, y0: f.y, x1: f.x, y1: f.y, t0: now, dur: 0.15, h: this.cell * 0.1 }; f.used = now; }   // already here: a little bounce
      else this.jump(f, pad, now, null);
    });
    keepApart(this.foxes, used, was, (f, to) => this.jump(f, to, now, null), f => this.leave(f, now));
    if (live && main) main.used = now;
  }
  updateFox(f, now, dt) {
    if (f.grow < 1) f.grow = Math.min(1, f.grow + dt * 6);
    if (f.air && now - f.air.t0 >= f.air.dur) {
      f.x = f.air.x1; f.y = f.air.y1; f.air = null; f.landT = now;
      if (f.leaving) { this.foxes.splice(this.foxes.indexOf(f), 1); return; }
      f.onLand?.(); f.onLand = null;
    }
    f.nextBlink -= dt;
    if (f.nextBlink <= 0) { f.blinkT = now; f.nextBlink = 2.5 + Math.random() * 4; }
    if (!f.main && !f.air && !f.leaving && now - f.used > 3.5) this.leave(f, now);
  }
  /** Cubs go home: a hop into the nearest burrow. */
  leave(f, now) {
    const pos = this.foxPos(f, now), b = this.pads[this.nearestBurrow(pos.x, pos.y)];
    f.leaving = true; f.onLand = null;
    f.dir = b.x >= pos.x ? 1 : -1;
    f.air = { x0: pos.x, y0: pos.y, x1: b.x, y1: b.y - this.cell * 0.02, t0: now, dur: 0.4, h: this.cell * 0.35, home: true };
    f.pad = -1;
  }
  updateIdle(now, dt) {
    const quiet = !this.playing && now - this.lastInput > 8;
    // the fox curls up once it has been quiet for a while, and wakes on the next hit or play
    const sleepy = !this.playing && now - this.lastInput > 14;
    this.sleep = clamp(this.sleep + (sleepy ? dt * 0.8 : -dt * 4), 0, 1);
    if (!quiet) { this.idleAct = null; return; }
    if (this.idleAct) { if (now - this.idleAct.t0 > this.idleAct.dur) { this.idleAct = null; this.nextIdle = 9 + Math.random() * 10; } return; }
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    if (this.sleep > 0.5 || Math.random() < 0.55) {
      this.owl.hoot = now;                    // the owl hoots quietly; the fox's ears prick up
      this.onIdleSound?.();
      this.idleAct = { kind: 'listen', t0: now, dur: 1.6 };
      if (this.sleep > 0.5) this.nextIdle = 20 + Math.random() * 15;
    } else this.idleAct = { kind: 'stretch', t0: now, dur: 1.8 };
  }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.bump *= Math.exp(-dt * 5);
    this.busy *= Math.exp(-dt * 0.35);
    g.drawImage(this.bg, 0, 0, w, h);
    this.drawSky(now);
    if (this.owlSide) this.drawOwl(now, dt);

    // Spots, back row first, each row's sitting foxes in front of it
    const seqMode = this.mode === 'seq';
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const i = (3 - row) * 4 + col, p = this.pads[i];
        this.flash[i] *= Math.exp(-dt * 5);
        this.pop[i] *= Math.exp(-dt * 7);
        const muted = this.isMuted(i), empty = this.empty.has(i), dimmed = seqMode && i > 3;
        const k = this.pop[i], sway = Math.sin(now * 1.1 + i * 1.7) * 0.012 + this.bump * 0.05 * Math.sin(i + now * 20);
        if (this.flash[i] > 0.02 && !muted) {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.flash[i] * 0.55;
          const R = c * 0.7; g.drawImage(this.tinted(i), p.x - R, p.y - R * 0.7, R * 2, R * 1.4);
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        const spr = this.spots[i][muted ? 1 : 0];
        g.save();
        g.globalAlpha = dimmed ? 0.35 : empty ? 0.55 : 1;
        g.translate(p.x, p.y + c * 0.2);
        g.rotate(sway);
        g.scale(1 + k * 0.12, 1 - k * 0.1 + Math.max(0, Math.sin(k * Math.PI)) * 0.12);
        g.drawImage(spr.c, -spr.ox, -spr.oy, spr.s, spr.s);
        g.restore();
      }
      for (const f of this.foxes) if (!f.air && this.rowOf(f) === row) this.drawFox(f, now);
    }

    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));

    // Particles
    for (let k = this.parts.length - 1; k >= 0; k--) {
      const q = this.parts[k];
      q.t += dt;
      if (q.t > q.life) { this.parts.splice(k, 1); continue; }
      const a = 1 - q.t / q.life;
      if (q.kind === 'spore') { q.vy -= dt * 10; q.vx *= Math.exp(-dt * 2); q.vy *= Math.exp(-dt * 1.5); }
      else if (q.kind === 'leaf') { q.vy += dt * 60; q.vx *= Math.exp(-dt * 2.5); q.vy *= Math.exp(-dt * 2.5); q.vx += Math.sin(q.t * 7 + q.rot) * dt * 40; }
      else { q.vy += dt * 40; q.vx *= Math.exp(-dt * 4); q.vy *= Math.exp(-dt * 4); }
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
      if (q.kind === 'spore') {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.9;
        const R = c * 0.07; g.drawImage(this.tintedRgb(q.col), q.x - R, q.y - R, R * 2, R * 2);
        g.globalCompositeOperation = 'source-over';
      } else if (q.kind === 'leaf') {
        g.globalAlpha = a; g.save(); g.translate(q.x, q.y); g.rotate(q.rot);
        g.fillStyle = rgb(q.col); g.beginPath(); g.ellipse(0, 0, c * 0.04, c * 0.02, 0, 0, TAU); g.fill(); g.restore();
      } else { g.globalAlpha = a * 0.6; g.fillStyle = rgb(q.col); g.beginPath(); g.arc(q.x, q.y, c * 0.025 * (1 + q.t * 2), 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;

    this.drawFireflies(now, dt);

    // Foxes in the air, on top of everything
    this.updateIdle(now, dt);
    for (const f of [...this.foxes]) this.updateFox(f, now, dt);
    for (const f of this.foxes) if (f.air) this.drawFox(f, now);
  }
  rowOf(f) { const p = this.pads[f.pad]; if (p) return p.row; return clamp(Math.floor((f.y - this.cell * 0.3 - this.gy) / this.cell), 0, 3); }

  drawSky(now) {
    const g = this.g;
    g.fillStyle = '#fff8e0';
    for (const s of this.starPts) {
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(now * s.sp + s.p));
      g.globalAlpha = a * 0.8; g.fillRect(s.x, s.y, s.s, s.s);
    }
    g.globalAlpha = 1;
    // the moon glows a little brighter on the beat
    if (this.pulse > 0.02) {
      const mx = this.moonX(), my = this.moonY(), R = this.moonR() * (2.2 + this.pulse * 0.8);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.pulse * 0.3;
      g.drawImage(this.tinted16('#fff0c8'), mx - R, my - R, R * 2, R * 2);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }

  drawFireflies(now, dt) {
    const g = this.g, c = this.cell;
    // a few always drift about; more come out as the beat gets busy
    const n = Math.round(4 + Math.min(18, this.busy * 1.8) * (this.playing ? 1 : 0.6));
    const col = mix(hexRgb('#d8ff7a'), hexRgb(this.accent), 0.3);
    g.globalCompositeOperation = 'lighter';
    for (const fl of this.flies) {
      if (fl.k >= n) { fl.on = Math.max(0, (fl.on || 0) - dt * 1.5); if (!fl.on) continue; }
      else fl.on = Math.min(1, (fl.on || 0) + dt * 1.2);
      fl.p += dt * fl.sp;
      const x = this.gx - c * 0.3 + (fl.x + Math.sin(fl.p * 0.7) * fl.rr) * c * 4.6;
      const y = this.gy - c * 0.2 + (fl.y + Math.cos(fl.p * 0.9 + fl.k) * fl.rr) * c * 4.2;
      const a = fl.on * (0.35 + 0.65 * Math.max(0, Math.sin(fl.p * 3 + fl.k))) * (0.7 + this.pulse * 0.3);
      if (a < 0.03) continue;
      const R = c * 0.08 * (1 + this.pulse * 0.25);
      g.globalAlpha = a; g.drawImage(this.tintedRgb(col), x - R, y - R, R * 2, R * 2);
      g.fillStyle = 'rgba(255,255,220,0.9)'; g.fillRect(x - 1, y - 1, 2, 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  drawOwl(now, dt) {
    const g = this.g, b = this.owlBranch(), o = this.owl, s = Math.min(34, (this.w - this.gx - 4 * this.cell) * 0.2);
    o.nextBlink -= dt;
    if (o.nextBlink <= 0) { o.blinkT = now; o.nextBlink = 2 + Math.random() * 5; }
    const hootU = clamp((now - o.hoot) / 1.3, 0, 1), hooting = hootU < 1;
    const puff = hooting ? Math.sin(hootU * Math.PI * 2) ** 2 * 0.08 : 0;
    const bob = this.playing ? Math.sin(now * 4) * 0.02 + this.pulse * 0.03 : 0;
    g.save(); g.translate(b.x - 14, b.y - 6); g.scale(s, s);
    g.fillStyle = '#6e5a4e'; g.beginPath(); g.ellipse(0, -0.9 - bob, 0.55 + puff, 0.85 + puff, 0, 0, TAU); g.fill();
    g.fillStyle = '#a58c74'; g.beginPath(); g.ellipse(0, -0.65 - bob, 0.34 + puff, 0.5, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(80,60,50,0.6)'; g.lineWidth = 0.04;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(0, -0.85 + k * 0.17 - bob, 0.08, 0.2, Math.PI - 0.2); g.stroke(); }
    // face disc, tufts, eyes, beak
    const hy = -1.55 - bob;
    g.fillStyle = '#6e5a4e';
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 0.2, hy - 0.3); g.lineTo(k * 0.42, hy - 0.62); g.lineTo(k * 0.45, hy - 0.18); g.fill(); }
    g.beginPath(); g.ellipse(0, hy, 0.52, 0.42, 0, 0, TAU); g.fill();
    g.fillStyle = '#cdb69a';
    for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 0.21, hy, 0.2, 0, TAU); g.fill(); }
    const blink = clamp(1 - Math.abs(now - o.blinkT - 0.08) / 0.08, 0, 1);
    for (const k of [-1, 1]) {
      if (blink > 0.5) { g.strokeStyle = '#2a1d18'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(k * 0.21 - 0.11, hy); g.lineTo(k * 0.21 + 0.11, hy); g.stroke(); }
      else {
        g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(k * 0.21, hy, 0.13, 0, TAU); g.fill();
        g.fillStyle = '#1a1210'; g.beginPath(); g.arc(k * 0.21, hy, 0.07, 0, TAU); g.fill();
        g.fillStyle = 'white'; g.beginPath(); g.arc(k * 0.21 - 0.03, hy - 0.04, 0.025, 0, TAU); g.fill();
      }
    }
    const open = hooting ? Math.max(0, Math.sin(hootU * Math.PI * 2)) * 0.08 : 0;
    g.fillStyle = '#e0a03a'; g.beginPath(); g.moveTo(-0.06, hy + 0.12); g.lineTo(0.06, hy + 0.12); g.lineTo(0, hy + 0.26 + open); g.fill();
    // feet on the branch
    g.strokeStyle = '#e0a03a'; g.lineWidth = 0.06;
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 0.15, -0.08); g.lineTo(k * 0.15, 0.05); g.stroke(); }
    g.restore();
    // "hoo" rings drifting from the beak
    if (hooting) {
      for (let k = 0; k < 2; k++) {
        const u = clamp(hootU * 1.4 - k * 0.35, 0, 1); if (u <= 0 || u >= 1) continue;
        g.strokeStyle = `rgba(255,240,200,${(1 - u) * 0.5})`; g.lineWidth = 2;
        g.beginPath(); g.arc(b.x - 14 - s * 0.6 - u * s * 1.2, b.y - 6 - s * 1.4, s * (0.2 + u * 0.4), Math.PI - 0.9, Math.PI + 0.9); g.stroke();
      }
    }
  }

  drawFox(f, now) {
    const g = this.g, pos = this.foxPos(f, now), s = this.cell * 0.44 * f.size * (0.3 + 0.7 * easeOut(f.grow));
    // cubs going home shrink into the burrow at the end of the hop
    const home = f.air?.home ? 1 - clamp((pos.u - 0.6) / 0.4, 0, 1) : 1;
    if (home <= 0.02) return;
    const { fur, dark, sock } = f.look;
    let sx = 1, sy = 1, tilt = 0;
    const sinceLand = now - f.landT;
    if (pos.z > 0) { sx = 0.92; sy = 1.1; if (f.air?.pounce) tilt = f.dir * (pos.u - 0.5) * 0.7; }
    else if (sinceLand < 0.14) { const k = sinceLand / 0.14; sy = 1 - 0.16 * (1 - k); sx = 1 + 0.12 * (1 - k); }
    const sleep = f.main ? this.sleep : 0;
    g.beginPath(); g.ellipse(pos.x, pos.y + s * 0.02, s * 0.5 * (1 - pos.z / (this.cell * 1.3)), s * 0.1, 0, 0, TAU);
    g.fillStyle = 'rgba(5,10,20,0.35)'; g.fill();
    g.save();
    g.translate(pos.x, pos.y - pos.z);
    g.rotate(tilt);
    g.scale(s * sx * home, s * sy * home * (1 + Math.sin(now * 2 + f.size * 7) * 0.012 + this.pulse * 0.02));
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (sleep > 0.5) this.foxCurled(f, now, fur, dark);
    else this.foxSitting(f, now, fur, dark, sock, f.main ? this.idleAct : null);
    g.restore();
    if (sleep > 0.5) this.drawZs(pos.x, pos.y, s, now);
  }

  foxSitting(f, now, fur, dark, sock, act) {
    const g = this.g, d = f.dir;
    const actU = act ? clamp((now - act.t0) / act.dur, 0, 1) : 0;
    const stretch = act?.kind === 'stretch' ? Math.sin(actU * Math.PI) : 0;
    // big bushy tail curling round one side, white tip; it swishes faster while the music plays
    const sw = Math.sin(now * (this.playing ? 4.5 : 1.5) + f.size * 5) * 0.12;
    g.save(); g.scale(d, 1);
    g.fillStyle = rgb(fur);
    g.beginPath(); g.moveTo(-0.2, -0.1); g.bezierCurveTo(-0.75, -0.1, -0.85 + sw, -0.55, -0.55 + sw, -0.78);
    g.bezierCurveTo(-0.5 + sw, -0.5, -0.45, -0.3, -0.12, -0.25); g.fill();
    g.fillStyle = rgb(CREAM);
    g.beginPath(); g.ellipse(-0.55 + sw, -0.72, 0.12, 0.09, -0.6, 0, TAU); g.fill();
    g.restore();
    // body and white bib
    const bgr = g.createRadialGradient(-0.08, -0.5, 0.05, 0, -0.35, 0.5);
    bgr.addColorStop(0, rgb(shade(fur, 0.12))); bgr.addColorStop(1, rgb(fur));
    g.fillStyle = bgr;
    g.beginPath(); g.moveTo(0, -0.7 + stretch * 0.05); g.bezierCurveTo(0.32, -0.7, 0.36, -0.05, 0.27, 0); g.lineTo(-0.27, 0); g.bezierCurveTo(-0.36, -0.05, -0.32, -0.7, 0, -0.7 + stretch * 0.05); g.fill();
    g.fillStyle = rgb(CREAM, 0.95);
    g.beginPath(); g.moveTo(-0.14, -0.62); g.quadraticCurveTo(0, -0.5, 0.14, -0.62); g.quadraticCurveTo(0.13, -0.25, 0, -0.12); g.quadraticCurveTo(-0.13, -0.25, -0.14, -0.62); g.fill();
    // front legs in dark socks (stretched forward in a stretch)
    for (const k of [-1, 1]) {
      const lx = k * 0.1 + (k === d ? stretch * 0.12 * d : 0);
      g.fillStyle = rgb(fur); g.beginPath(); g.roundRect(lx - 0.05, -0.32, 0.1, 0.18, 0.04); g.fill();
      g.fillStyle = rgb(sock); g.beginPath(); g.roundRect(lx - 0.05, -0.16, 0.1, 0.16, 0.05); g.fill();
    }
    // head: a triangle of a face with fluffy cheeks
    const listen = act?.kind === 'listen' ? Math.sin(actU * Math.PI) : 0;
    const hy = -0.92 + stretch * 0.06, tiltH = listen * 0.18 * d;
    g.save(); g.translate(0, hy); g.rotate(tiltH);
    // ears: big, dark backs; they prick up when the owl hoots
    for (const k of [-1, 1]) {
      const up = listen * 0.08;
      g.fillStyle = rgb(fur);
      g.beginPath(); g.moveTo(k * 0.08, -0.18); g.lineTo(k * (0.3 - up * 0.5), -0.55 - up); g.lineTo(k * 0.33, -0.08); g.fill();
      g.fillStyle = rgb(CREAM, 0.85);
      g.beginPath(); g.moveTo(k * 0.13, -0.18); g.lineTo(k * (0.28 - up * 0.5), -0.45 - up); g.lineTo(k * 0.29, -0.13); g.fill();
      g.fillStyle = rgb(shade(dark, -0.5));
      g.beginPath(); g.moveTo(k * (0.26 - up * 0.45), -0.47 - up); g.lineTo(k * (0.3 - up * 0.5), -0.55 - up); g.lineTo(k * (0.32 - up * 0.1), -0.45 - up * 0.6); g.fill();
    }
    g.fillStyle = rgb(fur);
    g.beginPath(); g.moveTo(0, -0.26); g.bezierCurveTo(0.22, -0.27, 0.3, -0.12, 0.4, 0.05);
    g.quadraticCurveTo(0.2, 0.08, 0, 0.24); g.quadraticCurveTo(-0.2, 0.08, -0.4, 0.05); g.bezierCurveTo(-0.3, -0.12, -0.22, -0.27, 0, -0.26); g.fill();
    // white muzzle and cheeks
    g.fillStyle = rgb(CREAM);
    g.beginPath(); g.moveTo(-0.38, 0.05); g.quadraticCurveTo(-0.16, -0.02, -0.06, 0.04); g.quadraticCurveTo(0, 0.0, 0.06, 0.04); g.quadraticCurveTo(0.16, -0.02, 0.38, 0.05);
    g.quadraticCurveTo(0.2, 0.08, 0, 0.24); g.quadraticCurveTo(-0.2, 0.08, -0.38, 0.05); g.fill();
    // eyes
    const blink = clamp(1 - Math.abs(now - f.blinkT - 0.07) / 0.07, 0, 1);
    const closed = stretch > 0.4 ? 1 : blink;
    for (const k of [-1, 1]) {
      const ex = k * 0.13, ey = -0.06;
      if (closed > 0.6) { g.strokeStyle = rgb(shade(dark, -0.6)); g.lineWidth = 0.03; g.beginPath(); g.arc(ex, ey - 0.02, 0.05, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      else {
        g.fillStyle = '#2a1608'; g.beginPath(); g.ellipse(ex, ey, 0.055, 0.065, k * 0.25, 0, TAU); g.fill();
        g.fillStyle = 'white'; g.beginPath(); g.arc(ex - 0.015, ey - 0.025, 0.018, 0, TAU); g.fill();
      }
    }
    // nose and a small smile
    g.fillStyle = '#1e1414'; g.beginPath(); g.ellipse(0, 0.16, 0.045, 0.032, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(40,20,20,0.6)'; g.lineWidth = 0.022;
    g.beginPath(); g.moveTo(0, 0.19); g.quadraticCurveTo(-0.03, 0.22, -0.06, 0.2); g.moveTo(0, 0.19); g.quadraticCurveTo(0.03, 0.22, 0.06, 0.2); g.stroke();
    g.fillStyle = 'rgba(255,130,120,0.3)';
    for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 0.22, 0.06, 0.04, 0, TAU); g.fill(); }
    g.restore();
  }

  /** Curled up asleep: a ball of fox with the tail wrapped round, and a slow "z z". */
  foxCurled(f, now, fur, dark) {
    const g = this.g, breathe = 1 + Math.sin(now * 1.6) * 0.03;
    g.fillStyle = rgb(fur);
    g.beginPath(); g.ellipse(0, -0.22, 0.46, 0.24 * breathe, 0, 0, TAU); g.fill();
    // head resting on the front
    g.beginPath(); g.ellipse(-0.24, -0.24, 0.2, 0.15, -0.2, 0, TAU); g.fill();
    for (const k of [0, 1]) { g.beginPath(); g.moveTo(-0.3 + k * 0.12, -0.34); g.lineTo(-0.36 + k * 0.14, -0.5); g.lineTo(-0.2 + k * 0.12, -0.36); g.fill(); }
    g.strokeStyle = rgb(shade(dark, -0.6)); g.lineWidth = 0.03;
    g.beginPath(); g.arc(-0.27, -0.25, 0.045, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = '#1e1414'; g.beginPath(); g.arc(-0.43, -0.2, 0.03, 0, TAU); g.fill();
    // tail across the front, white tip under the chin
    g.fillStyle = rgb(shade(fur, 0.08));
    g.beginPath(); g.moveTo(0.42, -0.24); g.bezierCurveTo(0.45, 0.02, -0.1, 0.04, -0.42, -0.08); g.bezierCurveTo(-0.1, -0.1, 0.25, -0.12, 0.42, -0.24); g.fill();
    g.fillStyle = rgb(CREAM); g.beginPath(); g.ellipse(-0.4, -0.08, 0.1, 0.06, 0.3, 0, TAU); g.fill();
  }
  drawZs(x, y, s, now) {
    const g = this.g;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < 2; k++) {
      const u = (now * 0.4 + k * 0.5) % 1;
      g.globalAlpha = Math.sin(u * Math.PI) * 0.8;
      g.font = `bold ${Math.round(s * (0.32 + k * 0.1))}px ui-rounded, system-ui`;
      g.fillText('z', x + s * (0.1 + u * 0.3), y - s * (0.5 + u * 0.45));
    }
    g.globalAlpha = 1;
  }

  tintedRgb(c) { return this.tinted16('#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')); }
}
