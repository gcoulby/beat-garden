// Frog pond: a picture you play. 16 lily pads (pad 1 bottom left), frogs that hop to what plays,
// ripples, splashes, reeds that sway with the beat, fireflies at night and sparkles by day.
// All art is drawn here; nothing is copied from anywhere.
import { muteKey } from './sequencer.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - (1 - t) ** 3;

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const rgb = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const shade = (c, k) => k >= 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k);

function rand(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const LOOKS = {
  night: { top: hexRgb('#0b2440'), bottom: hexRgb('#10404f'), light: hexRgb('#9fd8ff'), lightA: 0.05, reed: hexRgb('#1f5a3a'), reedTip: hexRgb('#5a3b22'), stone: hexRgb('#2c3a46'), padDim: -0.22 },
  day: { top: hexRgb('#69d0dc'), bottom: hexRgb('#2a9bb2'), light: hexRgb('#ffffff'), lightA: 0.13, reed: hexRgb('#3f9a4a'), reedTip: hexRgb('#8a5a2b'), stone: hexRgb('#8c9aa3'), padDim: 0 },
};
const FROG_COLOURS = [hexRgb('#5fcf5a'), hexRgb('#3fbf9f'), hexRgb('#b6d94c'), hexRgb('#57b4e8')];
const ROLE_PRIORITY = { melody: 0, chord: 1, bass: 2, kick: 3, snare: 4, rim: 5, snap: 6, openhat: 7, texture: 8, hat: 9, shaker: 10 };


export class Pond {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.onCroak = opts.onCroak;
    this.colours = Array(16).fill('#7bd389');
    this.roles = Array(16).fill('');
    this.lookT = 0;              // 0 night … 1 day (animated)
    this.lookTarget = 0;
    this.flash = new Float32Array(16);
    this.bob = new Float32Array(16);
    this.muted = new Set();
    this.mode = 'play';
    this.selected = -1;
    this.seq = { current: 'A', pending: null };
    this.playing = false;
    this.pulse = 0;
    this.ripples = [];
    this.drops = [];
    this.frogs = [];
    this.lastInput = performance.now() / 1000;
    this.fly = null;
    this.nextIdle = 6;
    this.bump = 0;
    this.sampling = null;        // { pad: -1 armed | i taking, level }
    this.own = new Set();        // pads (0-based) holding her own sound
    this.empty = new Set();      // pads with no sound yet (her banks)
    this.bank = 0;
    this.dropTarget = -1;
    const r = rand(7);
    this.jitter = [...Array(16)].map(() => ({ dx: (r() - 0.5) * 0.12, dy: (r() - 0.5) * 0.12, rot: r() * TAU, s: 0.92 + r() * 0.12 }));
    this.fireflies = [...Array(26)].map(() => ({ x: r(), y: r(), p: r() * TAU, sp: 0.2 + r() * 0.5 }));
    this.sparkles = [...Array(30)].map(() => ({ x: r(), y: r(), p: r() * TAU, sp: 0.6 + r() * 1.4 }));
    this.reeds = [...Array(16)].map((_, i) => ({ side: i % 2, k: r(), h: 0.5 + r() * 0.5, p: r() * TAU, tip: r() > 0.45 }));
    this.patches = [...Array(9)].map(() => ({ x: r(), y: r(), r: 0.15 + r() * 0.25, vx: (r() - 0.5) * 0.01, vy: (r() - 0.5) * 0.01 }));
    this.decor = [...Array(7)].map(() => ({ u: r(), v: r(), r: 0.5 + r() * 0.6, rot: r() * TAU, flower: r() > 0.5 }));
    this.frogs.push(this.makeFrog(0, true));
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  // ------------------------------------------------------------------ setup
  setPads(kit) {
    for (let i = 0; i < 16; i++) { const p = kit.byPad[i]; this.colours[i] = p?.colour || '#7bd389'; this.roles[i] = p?.role || ''; }
    this.buildSprites();
  }
  setLook(look) { this.lookTarget = look === 'day' ? 1 : look === 'dusk' ? 0.45 : 0; }
  setPlaying(p) { this.playing = p; if (p) this.fly = null; }
  touch() { this.lastInput = performance.now() / 1000; }
  bumpScene() { this.bump = 1; }

  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = innerWidth, h = innerHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w; this.h = h; this.dpr = dpr;
    // Grid: a square in the middle, leaving room for the controls along the bottom.
    const size = Math.min(w * 0.9, h - 135);
    this.cell = size / 4;
    this.gx = (w - size) / 2;
    this.gy = Math.max(14, (h - 118 - size) / 2 + 8);
    this.pads = [...Array(16)].map((_, i) => {
      const col = i % 4, row = 3 - Math.floor(i / 4), j = this.jitter[i];
      return { x: this.gx + (col + 0.5 + j.dx) * this.cell, y: this.gy + (row + 0.5 + j.dy) * this.cell, r: this.cell * 0.41 * j.s, rot: j.rot };
    });
    for (const f of this.frogs) { const p = this.pads[f.pad]; if (p && !f.air) { f.x = p.x; f.y = p.y; } }
    this.buildSprites();
  }

  padAt(x, y) {
    let best = -1, bd = Infinity;
    this.pads.forEach((p, i) => { const d = Math.hypot(x - p.x, y - p.y); if (d < p.r * 1.15 && d < bd) { bd = d; best = i; } });
    return best;
  }

  // ------------------------------------------------------------------ sprites
  buildSprites() {
    if (!this.pads) return;
    const dim = LOOKS.night.padDim * (1 - this.lookTarget);
    this.sprites = this.pads.map((p, i) => [this.lilySprite(p.r, hexRgb(this.colours[i]), dim, false), this.lilySprite(p.r, hexRgb(this.colours[i]), dim, true)]);
    this.decorSprite = this.lilySprite(this.cell * 0.3, hexRgb('#3f8f4f'), dim - 0.05, false);
    this.glow = this.glowSprite(64);
  }

  lilySprite(r, col, dim, grey) {
    const pad = Math.ceil(r * 0.25), S = Math.ceil((r + pad) * 2 * this.dpr);
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.scale(this.dpr, this.dpr);
    const cx = r + pad, cy = r + pad;
    let base = shade(col, dim);
    if (grey) { const l = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11; base = mix(base, [l, l, l], 0.85); base = shade(base, -0.25); }
    const notch = 0.55;
    const path = () => { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, notch / 2, TAU - notch / 2); g.closePath(); };
    // shadow
    g.save(); g.translate(0, r * 0.1); path(); g.fillStyle = 'rgba(0,20,30,0.28)'; g.fill(); g.restore();
    // leaf
    path();
    const grd = g.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
    grd.addColorStop(0, rgb(shade(base, 0.35)));
    grd.addColorStop(0.7, rgb(base));
    grd.addColorStop(1, rgb(shade(base, -0.18)));
    g.fillStyle = grd; g.fill();
    g.lineWidth = Math.max(1.5, r * 0.05); g.strokeStyle = rgb(shade(base, -0.3), 0.8); g.stroke();
    // veins
    g.strokeStyle = rgb(shade(base, -0.25), 0.35); g.lineWidth = Math.max(1, r * 0.02);
    for (let k = 0; k < 9; k++) {
      const a = notch / 2 + 0.25 + k * (TAU - notch - 0.5) / 8;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.12, cy + Math.sin(a) * r * 0.12);
      g.quadraticCurveTo(cx + Math.cos(a + 0.08) * r * 0.55, cy + Math.sin(a + 0.08) * r * 0.55, cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      g.stroke();
    }
    // a little shine
    g.beginPath(); g.ellipse(cx - r * 0.35, cy - r * 0.42, r * 0.22, r * 0.09, -0.6, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill();
    return { c, half: r + pad };
  }

  glowSprite(n) {
    const c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, n, n);
    return c;
  }

  // ------------------------------------------------------------------ events
  /** Pads sounded right now. live = she played them (main frog goes), else a sequence. */
  hit(pads, live) {
    const now = performance.now() / 1000;
    if (live) this.touch();
    for (const i of pads) {
      this.flash[i] = 1;
      this.ripple(i, 0.6);
    }
    this.sendFrogs(pads, now, live);
  }
  beat(strong) { this.pulse = strong ? 1 : 0.6; }

  ripple(i, strength = 1) {
    const p = this.pads[i];
    this.ripples.push({ x: p.x, y: p.y, r0: p.r * 0.9, t0: performance.now() / 1000, col: hexRgb(this.colours[i]), s: strength });
    if (this.ripples.length > 60) this.ripples.shift();
  }
  splash(i) {
    const p = this.pads[i], col = hexRgb(this.colours[i]);
    this.bob[i] = 1;
    this.ripple(i, 1);
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * TAU, sp = (0.4 + Math.random() * 0.6) * this.cell * 0.9;
      this.drops.push({ x: p.x + Math.cos(a) * p.r * 0.5, y: p.y + Math.sin(a) * p.r * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, z: 0, vz: this.cell * (1.2 + Math.random()), t: 0, col: k % 3 ? [235, 250, 255] : col });
    }
    if (this.drops.length > 300) this.drops.splice(0, this.drops.length - 300);
  }

  // ------------------------------------------------------------------ frogs
  makeFrog(pad, main) {
    const p = this.pads?.[pad] || { x: 0, y: 0 };
    return { x: p.x, y: p.y, pad, main, air: null, colour: FROG_COLOURS[main ? 0 : 1 + (this.frogs.length % 3)], size: main ? 1 : 0.78,
      landT: -1, blinkT: 0, nextBlink: 2 + Math.random() * 3, croak: 0, used: performance.now() / 1000, look: [0, 1], leaving: false, tongue: 0 };
  }

  jump(f, pad, now, onLand) {
    const p = this.pads[pad];
    const pos = this.frogPos(f, now);
    const d = Math.hypot(p.x - pos.x, p.y - pos.y);
    f.air = { x0: pos.x, y0: pos.y, x1: p.x, y1: p.y, t0: now, dur: clamp(0.11 + d / this.cell * 0.035, 0.12, 0.22), h: Math.min(this.cell * 0.55, 18 + d * 0.28) };
    f.pad = pad;
    f.look = d > 1 ? [(p.x - pos.x) / d, (p.y - pos.y) / d] : f.look;
    f.onLand = onLand;
    f.used = now;
  }

  frogPos(f, now) {
    if (!f.air) return { x: f.x, y: f.y, z: 0 };
    const u = clamp((now - f.air.t0) / f.air.dur, 0, 1), e = easeOut(u) * 0.3 + u * 0.7;
    return { x: lerp(f.air.x0, f.air.x1, e), y: lerp(f.air.y0, f.air.y1, e), z: Math.sin(Math.PI * u) * f.air.h, u };
  }

  sendFrogs(pads, now, live) {
    const order = [...pads].sort((a, b) => (ROLE_PRIORITY[this.roles[a]] ?? 5) - (ROLE_PRIORITY[this.roles[b]] ?? 5));
    const free = this.frogs.filter(f => !f.leaving);
    const main = free.find(f => f.main);
    const assigned = new Set();
    order.forEach((pad, k) => {
      let f;
      if (k === 0) f = main;
      else {
        f = free.find(x => !assigned.has(x) && x.pad === pad && !x.air) ||
            free.filter(x => !assigned.has(x) && !x.main).sort((a, b) => Math.hypot(a.x - this.pads[pad].x, a.y - this.pads[pad].y) - Math.hypot(b.x - this.pads[pad].x, b.y - this.pads[pad].y))[0];
        if (!f && this.frogs.length < 4 && order.length > 1) {
          f = this.makeFrog(pad, false);
          const edge = this.pads[pad].x < this.w / 2 ? -40 : this.w + 40;
          f.x = edge; f.y = this.pads[pad].y + 20;
          f.pad = -1;
          this.frogs.push(f);
        }
      }
      if (!f) return;
      assigned.add(f);
      if (f.pad === pad && !f.air) {             // already there: a happy little bounce
        f.air = { x0: f.x, y0: f.y, x1: f.x, y1: f.y, t0: now, dur: 0.16, h: this.cell * 0.12 };
        f.onLand = () => this.splashSmall(pad);
        f.used = now;
      } else this.jump(f, pad, now, () => this.splash(pad));
    });
    if (live && main) main.used = now;
  }
  splashSmall(i) { this.bob[i] = Math.max(this.bob[i], 0.5); this.ripple(i, 0.5); }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h;
    this.lookT += (this.lookTarget - this.lookT) * Math.min(1, dt * 2.5);
    if (Math.abs(this.lookT - this.lookTarget) < 0.002 && this.lastSpriteLook !== this.lookTarget) { this.lastSpriteLook = this.lookTarget; this.buildSprites(); }
    const L = this.lookT, N = LOOKS.night, D = LOOKS.day;
    const col = k => mix(N[k], D[k], L);
    this.pulse *= Math.exp(-dt * 6);
    this.bump *= Math.exp(-dt * 5);

    // Water
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, rgb(col('top'))); grd.addColorStop(1, rgb(col('bottom')));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const lightA = lerp(N.lightA, D.lightA, L);
    g.globalCompositeOperation = 'lighter';
    for (const p of this.patches) {
      p.x = (p.x + p.vx * dt + 1.2) % 1.2; p.y = (p.y + p.vy * dt + 1.2) % 1.2;
      const R = p.r * Math.max(w, h);
      g.globalAlpha = lightA; g.drawImage(this.glow, p.x * w * 1.1 - R, p.y * h * 1.1 - R, R * 2, R * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // gentle wave lines
    g.strokeStyle = rgb(col('light'), lightA * 1.6); g.lineWidth = 1.5;
    for (let k = 0; k < 7; k++) {
      const y0 = ((k / 7) * h + now * 6) % h;
      g.beginPath();
      for (let x = 0; x <= w; x += 24) g.lineTo(x, y0 + Math.sin(x * 0.012 + now * 0.8 + k) * 5);
      g.stroke();
    }

    // Decorative lily pads and stones near the edges
    for (const d of this.decor) {
      const x = d.u < 0.5 ? d.u * this.gx * 1.6 : w - (1 - d.u) * this.gx * 1.6;
      const y = d.v * h;
      if (Math.abs(x - w / 2) < this.cell * 2.3) continue;
      const s = this.decorSprite;
      g.save(); g.translate(x, y + Math.sin(now * 0.6 + d.rot) * 2); g.rotate(d.rot); g.scale(d.r, d.r);
      g.drawImage(s.c, -s.half, -s.half, s.half * 2, s.half * 2);
      g.restore();
      if (d.flower) this.drawFlower(x + 6, y - 4, this.cell * 0.11 * d.r, L);
    }
    this.drawReeds(now, col('reed'), col('reedTip'));

    // Ripples (under pads)
    for (let k = this.ripples.length - 1; k >= 0; k--) {
      const r = this.ripples[k], age = now - r.t0;
      if (age > 1.4) { this.ripples.splice(k, 1); continue; }
      for (let ring = 0; ring < 2; ring++) {
        const a = age - ring * 0.18;
        if (a < 0) continue;
        const rad = r.r0 + a * this.cell * 0.55;
        g.beginPath(); g.ellipse(r.x, r.y + 3, rad, rad * 0.92, 0, 0, TAU);
        g.strokeStyle = rgb(mix(r.col, [255, 255, 255], 0.5), (1 - a / 1.4) * 0.45 * r.s);
        g.lineWidth = 2.5 * (1 - a / 1.4) + 0.5; g.stroke();
      }
    }

    // Lily pads
    const seqMode = this.mode === 'seq';
    this.pads.forEach((p, i) => {
      this.flash[i] *= Math.exp(-dt * 5);
      this.bob[i] *= Math.exp(-dt * 7);
      const muted = this.muted.has(muteKey(this.bank, i));
      const empty = this.empty.has(i);
      const dimmed = seqMode && i > 3;
      const spr = this.sprites[i][muted ? 1 : 0];
      const fl = this.flash[i], b = this.bob[i];
      const s = 1 + fl * 0.06 - b * 0.05 + Math.sin(now * 1.3 + i) * 0.01 + this.bump * 0.05 * Math.sin(i + now * 20);
      if (fl > 0.02 && !muted) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = fl * 0.55;
        const R = p.r * 1.9;
        g.drawImage(this.tinted(i), p.x - R, p.y - R, R * 2, R * 2);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      g.save();
      g.globalAlpha = dimmed ? 0.35 : empty ? 0.6 : muted ? 0.75 : 1;
      g.translate(p.x, p.y + b * 4); g.rotate(p.rot + Math.sin(now * 0.5 + i) * 0.02); g.scale(s, s);
      g.drawImage(spr.c, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
      g.restore();
      if (i === this.selected) {
        g.beginPath(); g.arc(p.x, p.y, p.r * 1.08, 0, TAU);
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.setLineDash([8, 8]); g.lineDashOffset = -now * 20; g.stroke(); g.setLineDash([]);
      }
      if (empty && !this.sampling) {
        // A space for her own sound: a ghost pad with a little mic.
        g.beginPath(); g.arc(p.x, p.y, p.r * 0.98, 0, TAU);
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2.5; g.setLineDash([6, 8]); g.stroke(); g.setLineDash([]);
        g.globalAlpha = 0.55; this.drawMic(p.x, p.y, p.r * 0.22, false); g.globalAlpha = 1;
      }
      if (muted) this.drawMuteMark(p, now);
      if (seqMode && i < 4) this.drawSeqLetter(p, 'ABCD'[i], now);
      if (this.own.has(i)) this.drawHeart(p.x - p.r * 0.5, p.y - p.r * 0.5, p.r * 0.17);
      if (i === this.dropTarget) {
        g.beginPath(); g.arc(p.x, p.y, p.r * (1.12 + 0.04 * Math.sin(now * 8)), 0, TAU);
        g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5; g.stroke();
      }
      const smp = this.sampling;
      if (smp) {
        if (smp.pad === i) {
          const R = p.r * (1.06 + Math.min(1, smp.level) * 0.35);
          g.beginPath(); g.arc(p.x, p.y, R, 0, TAU);
          g.fillStyle = 'rgba(255,70,90,0.18)'; g.fill();
          g.strokeStyle = 'rgba(255,80,100,0.95)'; g.lineWidth = 5; g.stroke();
          this.drawMic(p.x + p.r * 0.5, p.y - p.r * 0.55, p.r * 0.28, true);
        } else if (smp.pad < 0) {
          // Armed: every pad waits for a hit, with a glowing red ring and a little mic.
          const k = 0.5 + 0.5 * Math.sin(now * 5 - i * 0.35);
          g.beginPath(); g.arc(p.x, p.y, p.r * (1.04 + 0.03 * k), 0, TAU);
          g.strokeStyle = `rgba(255,70,95,${0.65 + 0.35 * k})`; g.lineWidth = 4 + 2 * k; g.stroke();
          this.drawMic(p.x + p.r * 0.5, p.y - p.r * 0.55, p.r * 0.22, true);
        }
      }
    });

    // Fireflies (night) and sparkles (day)
    this.drawAmbient(now, dt, L);

    // Splash drops
    for (let k = this.drops.length - 1; k >= 0; k--) {
      const d = this.drops[k];
      d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vz -= this.cell * 7 * dt; d.z += d.vz * dt;
      if (d.z < 0 && d.t > 0.05) { this.drops.splice(k, 1); continue; }
      g.beginPath(); g.arc(d.x, d.y - d.z, Math.max(1.2, this.cell * 0.022), 0, TAU);
      g.fillStyle = rgb(d.col, 0.85); g.fill();
    }

    // Frogs
    this.updateIdle(now, dt);
    const frogs = [...this.frogs].sort((a, b) => this.frogPos(a, now).y - this.frogPos(b, now).y);
    for (const f of frogs) this.updateFrog(f, now, dt);
    for (const f of frogs) if (this.frogs.includes(f)) this.drawFrog(f, now);
    if (this.fly) this.drawFly(now);
  }

  tinted(i) {
    this.tints ??= {};
    const key = this.colours[i];
    if (!this.tints[key]) {
      const n = 64, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'), col = hexRgb(key);
      const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      grd.addColorStop(0, rgb(shade(col, 0.4), 1)); grd.addColorStop(0.5, rgb(col, 0.5)); grd.addColorStop(1, rgb(col, 0));
      g.fillStyle = grd; g.fillRect(0, 0, n, n);
      this.tints[key] = c;
    }
    return this.tints[key];
  }

  drawMuteMark(p, now) {
    const g = this.g, s = p.r * 0.32;
    g.save(); g.translate(p.x + p.r * 0.45, p.y - p.r * 0.45);
    g.fillStyle = 'rgba(20,30,40,0.75)'; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill();
    g.strokeStyle = 'white'; g.lineWidth = s * 0.16; g.lineCap = 'round';
    // closed eye "sleeping" mark: z z
    g.font = `bold ${s * 1.1}px ui-rounded, system-ui`; g.fillStyle = 'white'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('z', -s * 0.15, s * 0.1 + Math.sin(now * 3) * s * 0.06);
    g.font = `bold ${s * 0.7}px ui-rounded, system-ui`; g.fillText('z', s * 0.42, -s * 0.35 + Math.sin(now * 3 + 1) * s * 0.06);
    g.restore();
  }

  drawHeart(x, y, s) {
    const g = this.g;
    g.save(); g.translate(x, y); g.scale(s / 10, s / 10);
    g.beginPath(); g.moveTo(0, 9); g.bezierCurveTo(-14, 0, -8, -11, 0, -4); g.bezierCurveTo(8, -11, 14, 0, 0, 9);
    g.fillStyle = '#ff5c8a'; g.strokeStyle = 'white'; g.lineWidth = 2.4; g.fill(); g.stroke();
    g.restore();
  }

  drawMic(x, y, s, live) {
    const g = this.g;
    g.save(); g.translate(x, y);
    g.fillStyle = live ? '#ff4d6a' : 'rgba(20,30,40,0.8)'; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill();
    g.fillStyle = 'white'; g.strokeStyle = 'white'; g.lineWidth = s * 0.12; g.lineCap = 'round';
    const w = s * 0.32, hgt = s * 0.62;
    g.beginPath(); g.roundRect(-w / 2, -hgt * 0.75, w, hgt, w / 2); g.fill();
    g.beginPath(); g.arc(0, -hgt * 0.2, w * 0.95, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.beginPath(); g.moveTo(0, hgt * 0.42); g.lineTo(0, hgt * 0.62); g.stroke();
    g.restore();
  }

  drawSeqLetter(p, letter, now) {
    const g = this.g, cur = this.seq.current === letter, pend = this.seq.pending === letter;
    g.save();
    g.font = `800 ${p.r * 0.9}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = p.r * 0.08; g.strokeStyle = 'rgba(0,30,40,0.6)';
    g.globalAlpha = pend ? 0.6 + 0.4 * Math.sin(now * 10) : cur ? 1 : 0.7;
    g.strokeText(letter, p.x, p.y); g.fillStyle = cur ? '#fff6c2' : 'white'; g.fillText(letter, p.x, p.y);
    g.restore();
  }

  drawFlower(x, y, r, L) {
    const g = this.g;
    g.save(); g.translate(x, y);
    for (let k = 0; k < 7; k++) {
      g.rotate(TAU / 7);
      g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.28, r * 0.6, 0, 0, TAU);
      g.fillStyle = rgb(mix([214, 120, 170], [255, 170, 205], L), 0.95); g.fill();
    }
    g.beginPath(); g.arc(0, 0, r * 0.25, 0, TAU); g.fillStyle = '#ffd86b'; g.fill();
    g.restore();
  }

  drawReeds(now, colReed, colTip) {
    const g = this.g, w = this.w, h = this.h;
    const room = this.gx;
    if (room < 40) return;
    const sway = 0.05 + this.pulse * 0.05;
    g.lineCap = 'round';
    for (const r of this.reeds) {
      const baseX = r.side ? w - room * (0.15 + r.k * 0.7) : room * (0.15 + r.k * 0.7);
      const baseY = h + 10, height = h * 0.35 * r.h;
      const bend = Math.sin(now * 1.1 + r.p) * height * sway * (r.side ? -1 : 1);
      const tx = baseX + bend + (r.side ? -1 : 1) * height * 0.08, ty = baseY - height;
      g.strokeStyle = rgb(shade(colReed, r.k * 0.2 - 0.1)); g.lineWidth = 4;
      g.beginPath(); g.moveTo(baseX, baseY); g.quadraticCurveTo(baseX, baseY - height * 0.6, tx, ty); g.stroke();
      if (r.tip) {
        g.save(); g.translate(tx, ty + height * 0.08); g.rotate(bend / height * 0.8);
        g.fillStyle = rgb(colTip); g.beginPath(); g.ellipse(0, 0, 6, height * 0.09, 0, 0, TAU); g.fill();
        g.restore();
      } else {
        g.strokeStyle = rgb(shade(colReed, 0.15)); g.lineWidth = 3;
        g.beginPath(); g.moveTo(baseX, baseY - height * 0.3);
        g.quadraticCurveTo(baseX + (r.side ? -1 : 1) * height * 0.25, baseY - height * 0.55, baseX + (r.side ? -1 : 1) * height * 0.35 + bend * 0.5, baseY - height * 0.45); g.stroke();
      }
    }
  }

  drawAmbient(now, dt, L) {
    const g = this.g, w = this.w, h = this.h;
    g.globalCompositeOperation = 'lighter';
    if (L < 0.98) {
      for (const f of this.fireflies) {
        f.p += dt * f.sp;
        const x = (f.x * w + Math.sin(f.p * 0.7) * 40 + now * 4 * f.sp) % (w + 40) - 20;
        const y = f.y * h + Math.cos(f.p) * 30;
        const a = (0.35 + 0.35 * Math.sin(f.p * 3) + this.pulse * 0.4) * (1 - L);
        const R = 10 + this.pulse * 6;
        g.globalAlpha = clamp(a, 0, 1);
        g.drawImage(this.tinted16('#fff3a0'), x - R, y - R, R * 2, R * 2);
      }
    }
    if (L > 0.02) {
      for (const s of this.sparkles) {
        s.p += dt * s.sp;
        const a = Math.max(0, Math.sin(s.p)) ** 6 * L * (0.7 + this.pulse * 0.3);
        if (a < 0.02) continue;
        const x = s.x * w, y = s.y * h, R = 7 + this.pulse * 3;
        g.globalAlpha = a;
        g.fillStyle = 'white';
        g.beginPath(); g.moveTo(x - R, y); g.lineTo(x, y - R * 0.18); g.lineTo(x + R, y); g.lineTo(x, y + R * 0.18); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(x, y - R); g.lineTo(x + R * 0.18, y); g.lineTo(x, y + R); g.lineTo(x - R * 0.18, y); g.closePath(); g.fill();
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  tinted16(hex) { this.tints ??= {}; if (!this.tints['ff' + hex]) { const save = this.colours[0]; this.colours[0] = hex; this.tints['ff' + hex] = this.tinted(0); this.colours[0] = save; } return this.tints['ff' + hex]; }

  // ------------------------------------------------------------------ frog behaviour
  updateFrog(f, now, dt) {
    if (f.air && now - f.air.t0 >= f.air.dur) {
      f.x = f.air.x1; f.y = f.air.y1; f.air = null; f.landT = now;
      if (f.leaving) { this.frogs.splice(this.frogs.indexOf(f), 1); return; }
      f.onLand?.(); f.onLand = null;
    }
    // blink
    f.nextBlink -= dt;
    if (f.nextBlink <= 0) { f.blinkT = now; f.nextBlink = 2.5 + Math.random() * 4; }
    f.croak = Math.max(0, f.croak - dt * 1.6);
    f.tongue = Math.max(0, f.tongue - dt * 4);
    // extra frogs leave after a while unused
    if (!f.main && !f.air && !f.leaving && now - f.used > 3.5) {
      f.leaving = true;
      const edge = f.x < this.w / 2 ? -60 : this.w + 60;
      f.air = { x0: f.x, y0: f.y, x1: edge, y1: f.y + 30, t0: now, dur: 0.45, h: this.cell * 0.6 };
      this.ripple(f.pad, 0.6);
    }
  }

  updateIdle(now, dt) {
    const main = this.frogs.find(f => f.main);
    if (!main) return;
    const idle = !this.playing && now - this.lastInput > 8;
    if (!idle) { this.fly = null; return; }
    if (this.fly) {
      const fl = this.fly, age = now - fl.t0;
      if (!fl.caught && age > fl.catchAt && !main.air) {
        fl.caught = now; main.tongue = 1;
      }
      if (fl.caught && now - fl.caught > 0.25) { this.fly = null; this.nextIdle = 10 + Math.random() * 10; }
      return;
    }
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    if (Math.random() < 0.5) {
      main.croak = 1;
      this.onCroak?.();
      this.nextIdle = 9 + Math.random() * 9;
    } else {
      this.fly = { t0: now, catchAt: 2.5 + Math.random() * 1.5, side: Math.random() < 0.5 ? -1 : 1, caught: 0 };
    }
  }

  flyPos(now) {
    const main = this.frogs.find(f => f.main), fl = this.fly;
    const age = now - fl.t0, s = this.cell;
    const cx = main.x + fl.side * s * 0.7, cy = main.y - s * 0.9;
    const enter = clamp(age / 1.2, 0, 1);
    const sx = fl.side < 0 ? -40 : this.w + 40;
    const x = lerp(sx, cx + Math.sin(age * 5) * s * 0.25, easeOut(enter));
    const y = lerp(main.y - s * 1.6, cy + Math.cos(age * 7) * s * 0.15, easeOut(enter));
    return { x, y };
  }

  drawFly(now) {
    const g = this.g, { x, y } = this.flyPos(now);
    if (this.fly.caught) return;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    const flap = Math.sin(now * 60) * 0.6;
    g.beginPath(); g.ellipse(-4, -4, 5, 2.5, -0.6 + flap, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(4, -4, 5, 2.5, 0.6 - flap, 0, TAU); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.ellipse(0, 0, 4, 3, 0, 0, TAU); g.fill();
    g.restore();
  }

  drawFrog(f, now) {
    const g = this.g;
    const pos = this.frogPos(f, now);
    const s = this.cell * 0.5 * f.size;
    const L = this.lookT;
    // squash and stretch
    let sx = 1, sy = 1;
    const sinceLand = now - f.landT;
    if (pos.z > 0) { sx = 0.9; sy = 1.12; }
    else if (sinceLand < 0.14) { const k = sinceLand / 0.14; sy = 1 - 0.18 * (1 - k); sx = 1 + 0.14 * (1 - k); }
    const breathe = 1 + Math.sin(now * 2.2 + f.size * 9) * 0.012;
    const body = f.colour, dark = shade(body, -0.35), belly = shade(body, 0.55);

    // shadow on the ground
    g.beginPath(); g.ellipse(pos.x, pos.y + s * 0.02, s * 0.5 * (1 - pos.z / (this.cell * 1.2)), s * 0.16, 0, 0, TAU);
    g.fillStyle = 'rgba(0,20,25,0.28)'; g.fill();

    g.save();
    g.translate(pos.x, pos.y - pos.z);
    g.scale(s * sx, s * sy * breathe);
    g.lineJoin = 'round';

    const air = pos.z > 0;
    // back legs
    g.fillStyle = rgb(dark);
    if (air) {
      for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 0.26, 0.05, 0.12, 0.34, k * 0.25, 0, TAU); g.fill(); g.beginPath(); g.ellipse(k * 0.34, 0.36, 0.14, 0.06, 0, 0, TAU); g.fill(); }
    } else {
      for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 0.42, -0.17, 0.27, 0.2, k * -0.3, 0, TAU); g.fill(); g.beginPath(); g.ellipse(k * 0.52, -0.01, 0.17, 0.06, 0, 0, TAU); g.fill(); }
    }
    // body
    const bg = g.createRadialGradient(-0.15, -0.6, 0.05, 0, -0.42, 0.6);
    bg.addColorStop(0, rgb(shade(body, 0.25))); bg.addColorStop(1, rgb(body));
    g.fillStyle = bg;
    g.beginPath(); g.ellipse(0, -0.42, 0.5, 0.42, 0, 0, TAU); g.fill();
    // belly
    g.fillStyle = rgb(belly, 0.9);
    g.beginPath(); g.ellipse(0, -0.28, 0.31, 0.24, 0, 0, TAU); g.fill();
    // throat sac when croaking
    if (f.croak > 0) {
      const c = Math.sin(f.croak * Math.PI);
      g.fillStyle = rgb([255, 236, 190], 0.95);
      g.beginPath(); g.ellipse(0, -0.42, 0.18 + c * 0.14, 0.12 + c * 0.12, 0, 0, TAU); g.fill();
    }
    // front feet
    g.fillStyle = rgb(shade(body, -0.15));
    for (const k of [-1, 1]) {
      g.beginPath(); g.ellipse(k * 0.2, -0.04, 0.1, 0.05, 0, 0, TAU); g.fill();
      for (const t of [-1, 0, 1]) { g.beginPath(); g.arc(k * 0.2 + t * 0.06, 0.0, 0.025, 0, TAU); g.fill(); }
    }
    // eyes
    const lx = f.look[0] * 0.035, ly = f.look[1] * 0.03;
    const blink = clamp(1 - Math.abs(now - f.blinkT - 0.07) / 0.07, 0, 1);
    for (const k of [-1, 1]) {
      g.fillStyle = rgb(body);
      g.beginPath(); g.arc(k * 0.27, -0.8, 0.17, 0, TAU); g.fill();
      g.fillStyle = 'white';
      g.beginPath(); g.arc(k * 0.27, -0.81, 0.12, 0, TAU); g.fill();
      g.fillStyle = '#1b1b24';
      g.beginPath(); g.arc(k * 0.27 + lx, -0.8 + ly, 0.065, 0, TAU); g.fill();
      g.fillStyle = 'white';
      g.beginPath(); g.arc(k * 0.27 + lx - 0.025, -0.83 + ly, 0.02, 0, TAU); g.fill();
      if (blink > 0) {
        g.fillStyle = rgb(shade(body, -0.05));
        g.beginPath(); g.ellipse(k * 0.27, -0.81 - 0.12 * (1 - blink), 0.14, 0.13 * blink + 0.01, 0, 0, TAU); g.fill();
      }
    }
    // mouth and cheeks
    g.strokeStyle = rgb(shade(body, -0.55)); g.lineWidth = 0.035; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.24, -0.6); g.quadraticCurveTo(0, f.croak > 0 ? -0.5 : -0.5, 0.24, -0.6); g.stroke();
    g.fillStyle = 'rgba(255,130,150,0.45)';
    for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 0.33, -0.57, 0.055, 0, TAU); g.fill(); }
    // headphones at night (the lo-fi look); fade with the light
    if (L < 0.95) {
      g.globalAlpha = 1 - L;
      g.strokeStyle = '#2b2d42'; g.lineWidth = 0.07;
      g.beginPath(); g.moveTo(-0.46, -0.7); g.bezierCurveTo(-0.5, -1.25, 0.5, -1.25, 0.46, -0.7); g.stroke();
      for (const k of [-1, 1]) {
        g.fillStyle = '#ff6b9a';
        g.beginPath(); g.ellipse(k * 0.48, -0.66, 0.09, 0.14, 0, 0, TAU); g.fill();
        g.fillStyle = '#2b2d42';
        g.beginPath(); g.ellipse(k * 0.52, -0.66, 0.04, 0.09, 0, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    g.restore();

    // tongue
    if (f.tongue > 0 && this.fly) {
      const fp = this.flyPos(this.fly.caught || now);
      const mx = pos.x, my = pos.y - pos.z - s * 0.58;
      const k = Math.sin(f.tongue * Math.PI);
      const tx = lerp(mx, fp.x, k), ty = lerp(my, fp.y, k);
      g.strokeStyle = '#ff7f9e'; g.lineWidth = s * 0.06; g.lineCap = 'round';
      g.beginPath(); g.moveTo(mx, my); g.lineTo(tx, ty); g.stroke();
      g.fillStyle = '#ff7f9e'; g.beginPath(); g.arc(tx, ty, s * 0.06, 0, TAU); g.fill();
    }
  }
}
