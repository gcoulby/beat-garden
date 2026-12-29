// Cat's record shop: a picture you play. 16 record sleeves stand in four crates (pad 1 bottom left).
// A hit pops its sleeve up and slides the record out; the shop cat hops to it and paws it, and kittens
// join when several pads play at once. Rain runs down the window, the turntable spins while the beat
// plays, and the string lights pulse on the beat. Left alone, the cat blinks, yawns or meows quietly.
// All art is drawn here; nothing is copied from anywhere.
import { SceneView, keepApart, TAU, clamp, lerp, easeOut, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const FUR = [
  { fur: hexRgb('#f0a04b'), stripe: hexRgb('#c9712a'), eye: hexRgb('#6fcf7f') },   // the shop cat: ginger tabby
  { fur: hexRgb('#9aa5b1'), stripe: hexRgb('#7a8591'), eye: hexRgb('#f2c14e') },   // grey kitten
  { fur: hexRgb('#3b3b48'), stripe: hexRgb('#2c2c36'), eye: hexRgb('#ffd54a') },   // black kitten
  { fur: hexRgb('#f3dcb5'), stripe: hexRgb('#e0bf8c'), eye: hexRgb('#7ec8e3') },   // cream kitten
];
const ROLE_PRIORITY = { melody: 0, chord: 1, bass: 2, kick: 3, snare: 4, rim: 5, snap: 6, openhat: 7, texture: 8, hat: 9, shaker: 10 };
const WALL_TOP = hexRgb('#2a1a2e'), WALL_BOTTOM = hexRgb('#4a2c35');
const WOOD = hexRgb('#8a5a3b'), WOOD_DARK = hexRgb('#5e3a25'), WOOD_LIGHT = hexRgb('#b37a50');

export class Shop extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.pop = new Float32Array(16);      // sleeve lift
    this.out = new Float32Array(16);      // record slid out
    this.spin = new Float32Array(16);     // record angle
    this.notes = [];                      // little music notes rising from hits
    this.cats = [];
    this.accent = '#ff9a4d';
    this.platter = 0; this.platterSpeed = 0; this.arm = 0;
    this.nextIdle = 7;
    this.idleAct = null;                  // { kind: 'yawn' | 'meow' | 'wash', t0, dur }
    const r = rand(11);
    this.drops = [...Array(70)].map(() => ({ x: r(), y: r(), sp: 0.25 + r() * 0.5, len: 0.02 + r() * 0.05 }));
    this.beads = [...Array(14)].map(() => ({ x: r(), y: r(), sp: 0.02 + r() * 0.05, r: 1.5 + r() * 2.5 }));
    this.cityLights = [...Array(18)].map(() => ({ x: r(), y: 0.45 + r() * 0.5, r: 0.03 + r() * 0.06, c: [hexRgb('#ffcf6b'), hexRgb('#ff7a8a'), hexRgb('#7ad0ff')][Math.floor(r() * 3)], p: r() * TAU }));
    this.bulbs = [...Array(22)].map((_, k) => ({ k, c: [hexRgb('#ffd36b'), hexRgb('#ff8a7a'), hexRgb('#9fe3ff'), hexRgb('#b6f28a')][k % 4], p: r() * TAU }));
    this.patterns = [...Array(16)].map(() => ({ kind: Math.floor(r() * 5), a: r(), b: r() }));
    this.cats.push(this.makeCat(0, true));
    this.start();
  }

  // ------------------------------------------------------------------ setup
  padsChanged() { this.buildSprites(); }
  setAccent(c) { if (c) this.accent = c; }
  setPlaying(p) { this.playing = p; if (p) this.idleAct = null; }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => {
      const col = i % 4, row = 3 - Math.floor(i / 4);
      const x = this.gx + (col + 0.5) * c, y = this.gy + (row + 0.5) * c - c * 0.06;
      return { x, y, r: c * 0.42, row, crateY: this.gy + (row + 0.5) * c + c * 0.2 };
    });
    for (const f of this.cats) { const p = this.seat(f.pad); if (p && !f.air) { f.x = p.x; f.y = p.y; } }
    this.side = this.w - (this.gx + 4 * c) - 70 > 150;    // room for the window and the turntable
    this.buildSprites();
    this.buildBackground();
  }

  /** Where a cat sits for pad i: on the crate's rim, in front of the sleeve. */
  seat(i) { const p = this.pads?.[i]; return p ? { x: p.x, y: p.crateY + this.cell * 0.02 } : null; }

  // ------------------------------------------------------------------ sprites
  buildSprites() {
    if (!this.pads) return;
    const s = this.cell * 0.78;
    this.sleeves = this.pads.map((p, i) => [this.sleeveSprite(s, hexRgb(this.colours[i]), this.patterns[i], false), this.sleeveSprite(s, hexRgb(this.colours[i]), this.patterns[i], true)]);
    this.record = this.recordSprite(s * 0.92);
    this.glow = this.glowSprite(64);
    this.tints = {};
  }

  sleeveSprite(s, col, pat, grey) {
    const pad = Math.ceil(s * 0.1), S = Math.ceil((s + pad * 2) * this.dpr);
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.scale(this.dpr, this.dpr);
    let base = col;
    if (grey) { const l = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11; base = shade(mix(base, [l, l, l], 0.85), -0.3); }
    const x0 = pad, y0 = pad, rr = s * 0.06;
    // shadow
    g.fillStyle = 'rgba(10,0,10,0.35)'; g.beginPath(); g.roundRect(x0 + s * 0.04, y0 + s * 0.05, s, s, rr); g.fill();
    // card
    const grd = g.createLinearGradient(x0, y0, x0 + s, y0 + s);
    grd.addColorStop(0, rgb(shade(base, 0.18))); grd.addColorStop(1, rgb(shade(base, -0.12)));
    g.fillStyle = grd; g.beginPath(); g.roundRect(x0, y0, s, s, rr); g.fill();
    // an original cover design: one of five simple motifs
    g.save(); g.beginPath(); g.roundRect(x0, y0, s, s, rr); g.clip();
    const ink = rgb(shade(base, -0.45), 0.55), light = rgb(shade(base, 0.55), 0.7);
    const cx = x0 + s / 2, cy = y0 + s / 2;
    if (pat.kind === 0) {           // sun rings
      for (let k = 4; k > 0; k--) { g.beginPath(); g.arc(cx + (pat.a - 0.5) * s * 0.3, cy + s * 0.1, s * 0.12 * k, 0, TAU); g.fillStyle = k % 2 ? light : ink; g.fill(); }
    } else if (pat.kind === 1) {    // stripes
      g.rotate(-0.5 + pat.a * 0.3);
      for (let k = -4; k < 8; k++) { g.fillStyle = k % 2 ? ink : light; g.fillRect(x0 - s * 0.5 + k * s * 0.16, y0 - s, s * 0.08, s * 3); }
    } else if (pat.kind === 2) {    // dots
      for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) { g.beginPath(); g.arc(x0 + (xx + 0.5 + (yy % 2) * 0.5) * s / 5, y0 + (yy + 0.5) * s / 5, s * 0.035, 0, TAU); g.fillStyle = (xx + yy) % 3 ? light : ink; g.fill(); }
    } else if (pat.kind === 3) {    // hills and a moon
      g.fillStyle = light; g.beginPath(); g.arc(x0 + s * (0.25 + pat.a * 0.5), y0 + s * 0.3, s * 0.11, 0, TAU); g.fill();
      for (let k = 0; k < 2; k++) { g.fillStyle = k ? ink : rgb(shade(base, -0.25), 0.6); g.beginPath(); g.moveTo(x0, y0 + s); g.quadraticCurveTo(x0 + s * (0.3 + k * 0.4), y0 + s * (0.45 + k * 0.15), x0 + s, y0 + s * (0.7 + k * 0.1)); g.lineTo(x0 + s, y0 + s); g.fill(); }
    } else {                        // waves
      g.strokeStyle = light; g.lineWidth = s * 0.05; g.lineCap = 'round';
      for (let k = 0; k < 5; k++) { g.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const xx = x0 + t * s, yy = y0 + s * (0.2 + k * 0.16) + Math.sin(t * TAU * 1.5 + k + pat.b * 6) * s * 0.04; t ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); }
    }
    // sticker label circle and a little sheen
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x0 + s * 0.84, y0 + s * 0.16, s * 0.07, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x0 + 1, y0 + 1, s - 2, s - 2, rr); g.stroke();
    return { c, half: S / this.dpr / 2 };
  }

  recordSprite(d) {
    const S = Math.ceil(d * this.dpr) + 2, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.scale(this.dpr, this.dpr);
    const r = d / 2, cx = r + 1 / this.dpr, cy = cx;
    g.fillStyle = '#141218'; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
    for (let k = 0.42; k < 0.97; k += 0.045) { g.beginPath(); g.arc(cx, cy, r * k, 0, TAU); g.stroke(); }
    // a light streak that shows the spin
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = r * 0.12;
    g.beginPath(); g.arc(cx, cy, r * 0.7, -0.5, 0.1); g.stroke();
    return { c, half: S / this.dpr / 2, r };
  }

  glowSprite(n) {
    const c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, n, n);
    return c;
  }

  /** The still parts (wall, shelf of records, floor, crates' backs, counter), drawn once per size. */
  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr;
    const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, rgb(WALL_TOP)); grd.addColorStop(1, rgb(WALL_BOTTOM));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // wallpaper: faint diamonds
    g.fillStyle = 'rgba(255,220,200,0.035)';
    const step = 46;
    for (let y = 0; y < h; y += step) for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) { g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.fill(); }
    // floor
    const floorY = Math.min(h - 40, this.gy + 4 * this.cell + 6);
    const fg = g.createLinearGradient(0, floorY, 0, h);
    fg.addColorStop(0, rgb(shade(WOOD_DARK, -0.15))); fg.addColorStop(1, rgb(shade(WOOD_DARK, -0.45)));
    g.fillStyle = fg; g.fillRect(0, floorY, w, h - floorY);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
    for (let x = -h; x < w; x += 70) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + (h - floorY) * 0.6 + w * 0.0, floorY); g.stroke(); }
    // skirting board
    g.fillStyle = rgb(shade(WOOD_DARK, -0.3)); g.fillRect(0, floorY - 8, w, 8);
    // high shelf of records on the left
    if (this.gx > 140) {
      const sx = 20, sw = this.gx - 40, sy = Math.max(110, this.h * 0.12);
      this.shelfBooks(g, sx, sy, sw, rand(5));
    }
    // counter on the right, under the turntable
    if (this.side) {
      const x0 = this.gx + 4 * this.cell + 24, x1 = w - 76;
      const ty = this.turntableBox().y + this.turntableBox().s * 0.62;
      g.fillStyle = rgb(WOOD); g.fillRect(x0, ty, x1 - x0, floorY - ty);
      g.fillStyle = rgb(WOOD_LIGHT); g.fillRect(x0 - 6, ty - 8, x1 - x0 + 12, 10);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let x = x0 + 18; x < x1 - 10; x += 36) g.fillRect(x, ty + 16, 2, floorY - ty - 26);
    }
    this.bg = c;
  }

  shelfBooks(g, x, y, wdt, r) {
    g.fillStyle = rgb(WOOD_LIGHT); g.fillRect(x, y, wdt, 7);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + 7, wdt, 4);
    let xx = x + 4;
    while (xx < x + wdt - 8) {
      const bw = 5 + r() * 7, bh = 34 + r() * 26, lean = r() < 0.12 ? 0.18 : 0;
      const col = mix([[214, 96, 90], [90, 150, 200], [230, 190, 90], [120, 190, 140], [170, 110, 190], [240, 240, 230]][Math.floor(r() * 6)], [40, 20, 40], 0.35);
      g.save(); g.translate(xx, y); g.rotate(-lean);
      g.fillStyle = rgb(col); g.fillRect(0, -bh, bw, bh);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(1, -bh + 4, 1.2, bh - 8);
      g.restore();
      xx += bw + 1 + (lean ? 6 : 0);
    }
  }

  turntableBox() {
    const x0 = this.gx + 4 * this.cell + 24, x1 = this.w - 76;
    const s = Math.min(x1 - x0 - 10, this.h * 0.33, 260);
    return { x: (x0 + x1) / 2 - s / 2, y: this.h * 0.5, s };
  }
  windowBox() {
    const x0 = this.gx + 4 * this.cell + 30, x1 = this.w - 82;
    const top = 96, bottom = this.turntableBox().y - 30;
    return { x: x0, y: top, w: x1 - x0, h: Math.max(60, bottom - top) };
  }

  // ------------------------------------------------------------------ hits
  hit(pads, live) {
    const now = performance.now() / 1000;
    if (live) this.touch();
    for (const i of pads) {
      this.flash[i] = 1;
      this.pop[i] = 1;
      this.out[i] = Math.max(this.out[i], 0.8);
      if (this.notes.length < 40 && Math.random() < 0.7) this.note(i);
    }
    this.sendCats(pads, now, live);
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); this.pop[i] = Math.max(this.pop[i], strength * 0.5); }
  note(i) {
    const p = this.pads[i];
    this.notes.push({ x: p.x + (Math.random() - 0.5) * this.cell * 0.4, y: p.y - this.cell * 0.35, vx: (Math.random() - 0.5) * 18, t: 0, col: hexRgb(this.colours[i]), kind: Math.random() < 0.5 });
  }

  // ------------------------------------------------------------------ cats
  makeCat(pad, main) {
    const p = this.seat(pad) || { x: 0, y: 0 };
    return { x: p.x, y: p.y, pad, main, air: null, look: FUR[main ? 0 : 1 + (this.cats.length % 3)], size: main ? 1 : 0.72,
      landT: -1, pawT: -9, blinkT: 0, nextBlink: 2 + Math.random() * 3, used: performance.now() / 1000, dir: 1, leaving: false };
  }
  catPos(f, now) {
    if (!f.air) return { x: f.x, y: f.y, z: 0 };
    const u = clamp((now - f.air.t0) / f.air.dur, 0, 1), e = easeOut(u) * 0.3 + u * 0.7;
    return { x: lerp(f.air.x0, f.air.x1, e), y: lerp(f.air.y0, f.air.y1, e), z: Math.sin(Math.PI * u) * f.air.h, u };
  }
  jump(f, pad, now, onLand) {
    const p = this.seat(pad), pos = this.catPos(f, now);
    const d = Math.hypot(p.x - pos.x, p.y - pos.y);
    f.air = { x0: pos.x, y0: pos.y, x1: p.x, y1: p.y, t0: now, dur: clamp(0.11 + d / this.cell * 0.035, 0.12, 0.22), h: Math.min(this.cell * 0.5, 16 + d * 0.25) };
    if (Math.abs(p.x - pos.x) > 2) f.dir = p.x > pos.x ? 1 : -1;
    f.pad = pad; f.onLand = onLand; f.used = now;
  }
  sendCats(pads, now, live) {
    const order = [...pads].sort((a, b) => (ROLE_PRIORITY[this.roles[a]] ?? 5) - (ROLE_PRIORITY[this.roles[b]] ?? 5));
    const free = this.cats.filter(f => !f.leaving), main = free.find(f => f.main), used = new Set(), was = new Map(free.map(f => [f, f.pad]));
    order.forEach((pad, k) => {
      let f;
      if (k === 0) f = main;
      else {
        const sp = this.seat(pad);
        f = free.find(x => !used.has(x) && x.pad === pad && !x.air) ||
            free.filter(x => !used.has(x) && !x.main).sort((a, b) => Math.hypot(a.x - sp.x, a.y - sp.y) - Math.hypot(b.x - sp.x, b.y - sp.y))[0];
        if (!f && this.cats.length < 4 && order.length > 1) {
          f = this.makeCat(pad, false);
          f.x = sp.x < this.w / 2 ? -40 : this.w + 40; f.y = sp.y; f.pad = -1;
          this.cats.push(f);
        }
      }
      if (!f) return;
      used.add(f);
      if (f.pad === pad && !f.air) { f.pawT = now; f.used = now; }       // already here: a paw tap
      else this.jump(f, pad, now, () => { f.pawT = performance.now() / 1000; });
    });
    keepApart(this.cats, used, was, (f, to) => this.jump(f, to, now, null), f => this.leave(f, now));
    if (live && main) main.used = now;
  }
  updateCat(f, now, dt) {
    if (f.air && now - f.air.t0 >= f.air.dur) {
      f.x = f.air.x1; f.y = f.air.y1; f.air = null; f.landT = now;
      if (f.leaving) { this.cats.splice(this.cats.indexOf(f), 1); return; }
      f.onLand?.(); f.onLand = null;
    }
    f.nextBlink -= dt;
    if (f.nextBlink <= 0) { f.blinkT = now; f.nextBlink = 2.5 + Math.random() * 4; }
    if (!f.main && !f.air && !f.leaving && now - f.used > 3.5) this.leave(f, now);
  }
  leave(f, now) {
    const pos = this.catPos(f, now);
    f.leaving = true; f.onLand = null;
    const edge = pos.x < this.w / 2 ? -60 : this.w + 60;
    f.dir = edge > pos.x ? 1 : -1;
    f.air = { x0: pos.x, y0: pos.y, x1: edge, y1: pos.y + 20, t0: now, dur: 0.45, h: this.cell * 0.5 };
    f.pad = -1;
  }
  updateIdle(now, dt) {
    const idle = !this.playing && now - this.lastInput > 8;
    if (!idle) { this.idleAct = null; return; }
    if (this.idleAct) { if (now - this.idleAct.t0 > this.idleAct.dur) { this.idleAct = null; this.nextIdle = 9 + Math.random() * 10; } return; }
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    const r = Math.random();
    const kind = r < 0.35 ? 'yawn' : r < 0.65 ? 'wash' : 'meow';
    this.idleAct = { kind, t0: now, dur: kind === 'wash' ? 2.4 : kind === 'yawn' ? 1.6 : 0.8 };
    if (kind === 'meow') this.onIdleSound?.();
  }

  // ------------------------------------------------------------------ frame
  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.bump *= Math.exp(-dt * 5);
    g.drawImage(this.bg, 0, 0, w, h);
    this.drawLights(now);
    if (this.side) { this.drawWindow(now, dt); this.drawTurntable(now, dt); }

    // Crates, back row first so nearer rows overlap
    const seqMode = this.mode === 'seq';
    for (let row = 0; row < 4; row++) {
      const y = this.gy + (row + 0.5) * c + c * 0.2;
      const x0 = this.gx + c * 0.02, x1 = this.gx + 4 * c - c * 0.02;
      // crate back
      g.fillStyle = rgb(shade(WOOD_DARK, -0.25)); g.fillRect(x0 + 6, y - c * 0.5, x1 - x0 - 12, c * 0.5);
      for (let col = 0; col < 4; col++) {
        const i = (3 - row) * 4 + col, p = this.pads[i];
        this.flash[i] *= Math.exp(-dt * 5);
        this.pop[i] *= Math.exp(-dt * 7);
        this.out[i] *= Math.exp(-dt * 2.2);
        this.spin[i] += dt * (1.5 + this.out[i] * 9);
        const muted = this.isMuted(i), empty = this.empty.has(i), dimmed = seqMode && i > 3;
        const lift = this.pop[i] * c * 0.14 + Math.sin(now * 1.2 + i) * 0.8 + this.bump * 3 * Math.sin(i + now * 20);
        // the record sliding out of the top
        if (this.out[i] > 0.03 && !muted) {
          const rs = this.record, oy = p.y - lift - this.out[i] * c * 0.32;
          g.save(); g.translate(p.x, oy); g.rotate(this.spin[i]);
          g.drawImage(rs.c, -rs.half, -rs.half, rs.half * 2, rs.half * 2);
          g.fillStyle = this.colours[i]; g.beginPath(); g.arc(0, 0, rs.r * 0.3, 0, TAU); g.fill();
          g.fillStyle = '#141218'; g.beginPath(); g.arc(0, 0, rs.r * 0.04, 0, TAU); g.fill();
          g.restore();
        }
        if (this.flash[i] > 0.02 && !muted) {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.flash[i] * 0.5;
          const R = c * 0.75; g.drawImage(this.tinted(i), p.x - R, p.y - lift - R, R * 2, R * 2);
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        const spr = this.sleeves[i][muted ? 1 : 0];
        g.save();
        g.globalAlpha = dimmed ? 0.35 : empty ? 0.55 : 1;
        g.translate(p.x, p.y - lift); g.rotate((col - 1.5) * 0.025 + Math.sin(now * 0.7 + i) * 0.006);
        g.drawImage(spr.c, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
        g.restore();
      }
      // crate front board
      const fy = y - c * 0.06, fh = c * 0.28;
      const wg = g.createLinearGradient(0, fy, 0, fy + fh);
      wg.addColorStop(0, rgb(WOOD_LIGHT)); wg.addColorStop(1, rgb(WOOD));
      g.fillStyle = wg; g.beginPath(); g.roundRect(x0, fy, x1 - x0, fh, 5); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x0, fy + fh * 0.48, x1 - x0, 2);
      g.fillStyle = rgb(shade(WOOD_DARK, -0.2));
      for (const hx of [x0 + 10, x1 - 16]) { g.beginPath(); g.roundRect(hx, fy + 5, 6, fh - 10, 3); g.fill(); }
      // cats sitting on this crate
      for (const f of this.cats) if (!f.air && Math.abs(f.y - (y + c * 0.02)) < 2) this.drawCat(f, now);
    }

    // Marks on pads (selected, muted, letters, hearts, sampling) above the crates
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));

    // Notes rising
    for (let k = this.notes.length - 1; k >= 0; k--) {
      const n = this.notes[k];
      n.t += dt; n.y -= dt * 60; n.x += n.vx * dt + Math.sin(n.t * 6) * 0.4;
      if (n.t > 1.2) { this.notes.splice(k, 1); continue; }
      g.globalAlpha = 1 - n.t / 1.2;
      this.drawNote(n.x, n.y, c * 0.11, n.col, n.kind);
    }
    g.globalAlpha = 1;

    // Cats in the air, on top of everything
    this.updateIdle(now, dt);
    for (const f of [...this.cats]) this.updateCat(f, now, dt);
    for (const f of this.cats) if (f.air) this.drawCat(f, now);
  }

  drawNote(x, y, s, col, two) {
    const g = this.g;
    g.fillStyle = rgb(shade(col, 0.3)); g.strokeStyle = rgb(shade(col, 0.3)); g.lineWidth = s * 0.22; g.lineCap = 'round';
    g.beginPath(); g.ellipse(x, y, s * 0.55, s * 0.42, -0.4, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x + s * 0.48, y); g.lineTo(x + s * 0.48, y - s * 1.6); g.stroke();
    if (two) {
      g.beginPath(); g.ellipse(x + s * 1.3, y + s * 0.2, s * 0.55, s * 0.42, -0.4, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(x + s * 1.78, y + s * 0.2); g.lineTo(x + s * 1.78, y - s * 1.4); g.stroke();
      g.beginPath(); g.moveTo(x + s * 0.48, y - s * 1.6); g.lineTo(x + s * 1.78, y - s * 1.4); g.stroke();
    } else {
      g.beginPath(); g.moveTo(x + s * 0.48, y - s * 1.6); g.quadraticCurveTo(x + s * 1.2, y - s * 1.2, x + s * 1.0, y - s * 0.7); g.stroke();
    }
  }

  drawLights(now) {
    const g = this.g, w = this.w, n = this.bulbs.length;
    const y0 = 6, sag = 26;
    g.strokeStyle = 'rgba(30,20,20,0.8)'; g.lineWidth = 1.5;
    g.beginPath();
    for (let k = 0; k <= 40; k++) { const t = k / 40, x = t * w, y = y0 + Math.sin(t * Math.PI * 3) ** 2 * sag; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (const b of this.bulbs) {
      const t = (b.k + 0.5) / n, x = t * w, y = y0 + Math.sin(t * Math.PI * 3) ** 2 * sag + 6;
      const a = 0.45 + 0.2 * Math.sin(now * 1.5 + b.p) + this.pulse * 0.5;
      const R = 14 + this.pulse * 10;
      g.globalAlpha = clamp(a * 0.6, 0, 1); g.drawImage(this.tintedRgb(b.c), x - R, y - R, R * 2, R * 2);
      g.globalAlpha = 1; g.fillStyle = rgb(shade(b.c, 0.3)); g.beginPath(); g.ellipse(x, y, 3.5, 4.5, 0, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }

  drawWindow(now, dt) {
    const g = this.g, b = this.windowBox();
    if (b.h < 70 || b.w < 90) return;
    g.save();
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 8); g.clip();
    const sky = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    sky.addColorStop(0, '#16213d'); sky.addColorStop(1, '#2d3561');
    g.fillStyle = sky; g.fillRect(b.x, b.y, b.w, b.h);
    // city: blocks and blurry lights
    g.fillStyle = '#10162b';
    const rr = rand(3);
    for (let x = b.x; x < b.x + b.w; ) { const bw = 18 + rr() * 30, bh = b.h * (0.25 + rr() * 0.4); g.fillRect(x, b.y + b.h - bh, bw - 3, bh); x += bw; }
    g.globalCompositeOperation = 'lighter';
    for (const L of this.cityLights) {
      const R = L.r * b.w * (1 + 0.15 * Math.sin(now * 0.8 + L.p));
      g.globalAlpha = 0.28; g.drawImage(this.tintedRgb(L.c), b.x + L.x * b.w - R, b.y + L.y * b.h - R, R * 2, R * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // rain streaks
    g.strokeStyle = 'rgba(190,210,255,0.35)'; g.lineWidth = 1.2; g.lineCap = 'round';
    for (const d of this.drops) {
      d.y += dt * d.sp * 1.6; if (d.y > 1.1) { d.y = -0.1; d.x = Math.random(); }
      const x = b.x + d.x * b.w, y = b.y + d.y * b.h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + d.len * b.h); g.stroke();
    }
    // drops sliding down the glass
    for (const d of this.beads) {
      d.y += dt * d.sp; if (d.y > 1.05) { d.y = -0.05; d.x = Math.random(); }
      const x = b.x + d.x * b.w, y = b.y + d.y * b.h;
      g.fillStyle = 'rgba(220,235,255,0.45)'; g.beginPath(); g.arc(x, y, d.r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(220,235,255,0.15)'; g.lineWidth = d.r * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - d.r * 6); g.stroke();
    }
    g.restore();
    // frame and sill
    g.strokeStyle = rgb(WOOD_LIGHT); g.lineWidth = 8;
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 8); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(b.x + b.w / 2, b.y); g.lineTo(b.x + b.w / 2, b.y + b.h); g.moveTo(b.x, b.y + b.h * 0.45); g.lineTo(b.x + b.w, b.y + b.h * 0.45); g.stroke();
    g.fillStyle = rgb(WOOD); g.fillRect(b.x - 10, b.y + b.h + 2, b.w + 20, 9);
    // a plant on the sill
    const px = b.x + b.w * 0.82, py = b.y + b.h + 2;
    g.fillStyle = '#c4674a'; g.beginPath(); g.moveTo(px - 12, py); g.lineTo(px + 12, py); g.lineTo(px + 9, py - 16); g.lineTo(px - 9, py - 16); g.fill();
    g.fillStyle = '#5fae6a';
    for (let k = -2; k <= 2; k++) { g.save(); g.translate(px, py - 16); g.rotate(k * 0.35 + Math.sin(now * 0.9 + k) * 0.04 + this.pulse * 0.05 * k); g.beginPath(); g.ellipse(0, -14, 4.5, 14, 0, 0, TAU); g.fill(); g.restore(); }
  }

  drawTurntable(now, dt) {
    const g = this.g, { x, y, s } = this.turntableBox();
    if (s < 90) return;
    const target = this.playing ? 1 : 0;
    this.platterSpeed += (target - this.platterSpeed) * Math.min(1, dt * (this.playing ? 2.5 : 1.2));
    this.platter += dt * this.platterSpeed * 3.5;
    this.arm += ((this.playing ? 1 : 0) - this.arm) * Math.min(1, dt * 3);
    // body
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(x + 6, y + 8, s, s * 0.62, 12); g.fill();
    const bg = g.createLinearGradient(0, y, 0, y + s * 0.62);
    bg.addColorStop(0, '#d9c2a3'); bg.addColorStop(1, '#b49a7a');
    g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, s, s * 0.62, 12); g.fill();
    // platter (seen at an angle: an ellipse)
    const cx = x + s * 0.42, cy = y + s * 0.3, R = s * 0.3;
    g.fillStyle = '#2b2b31'; g.beginPath(); g.ellipse(cx, cy + 3, R * 1.04, R * 0.62, 0, 0, TAU); g.fill();
    g.fillStyle = '#141218'; g.beginPath(); g.ellipse(cx, cy, R, R * 0.58, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    for (let k = 0.45; k < 0.98; k += 0.07) { g.beginPath(); g.ellipse(cx, cy, R * k, R * 0.58 * k, 0, 0, TAU); g.stroke(); }
    // spinning streak
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = R * 0.1;
    g.beginPath(); g.ellipse(cx, cy, R * 0.72, R * 0.58 * 0.72, 0, this.platter, this.platter + 0.7); g.stroke();
    // label in the sound's colour, with a dot that shows the spin
    g.fillStyle = this.accent; g.beginPath(); g.ellipse(cx, cy, R * 0.3, R * 0.3 * 0.58, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(cx + Math.cos(this.platter) * R * 0.18, cy + Math.sin(this.platter) * R * 0.18 * 0.58, R * 0.04, R * 0.03, 0, 0, TAU); g.fill();
    // tone arm: rests outside when stopped, swings onto the record when playing
    const ax = x + s * 0.86, ay = y + s * 0.1;
    const ang = lerp(1.62, 2.3, this.arm) + (this.playing ? Math.sin(now * 2) * 0.004 : 0);
    const L = s * 0.48;
    g.strokeStyle = '#e8e8ee'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(ang) * L, ay + Math.sin(ang) * L * 0.62); g.stroke();
    g.fillStyle = '#e8e8ee'; g.beginPath(); g.arc(ax, ay, 7, 0, TAU); g.fill();
    g.fillStyle = '#4a4a55'; g.beginPath(); g.roundRect(ax + Math.cos(ang) * L - 5, ay + Math.sin(ang) * L * 0.62 - 3, 10, 7, 2); g.fill();
    // speaker next to it pumps with the beat
    const sx = x + s * 0.82, sy = y + s * 0.42, sr = s * 0.1 * (1 + this.pulse * 0.12);
    g.fillStyle = '#3a3036'; g.beginPath(); g.arc(sx, sy, s * 0.12, 0, TAU); g.fill();
    g.fillStyle = '#211b20'; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    g.fillStyle = '#4b4048'; g.beginPath(); g.arc(sx, sy, sr * 0.35, 0, TAU); g.fill();
  }

  drawCat(f, now) {
    const g = this.g, pos = this.catPos(f, now), s = this.cell * 0.42 * f.size;
    const { fur, stripe, eye } = f.look;
    const dark = shade(fur, -0.3), chest = shade(fur, 0.6);
    let sx = 1, sy = 1;
    const sinceLand = now - f.landT;
    if (pos.z > 0) { sx = 0.92; sy = 1.1; }
    else if (sinceLand < 0.14) { const k = sinceLand / 0.14; sy = 1 - 0.16 * (1 - k); sx = 1 + 0.12 * (1 - k); }
    const act = f.main ? this.idleAct : null, actU = act ? clamp((now - act.t0) / act.dur, 0, 1) : 0;
    const breathe = 1 + Math.sin(now * 2 + f.size * 7) * 0.012 + this.pulse * 0.02;
    // shadow
    g.beginPath(); g.ellipse(pos.x, pos.y + s * 0.02, s * 0.45 * (1 - pos.z / (this.cell * 1.2)), s * 0.1, 0, 0, TAU);
    g.fillStyle = 'rgba(20,0,10,0.3)'; g.fill();
    g.save();
    g.translate(pos.x, pos.y - pos.z);
    g.scale(s * sx * f.dir, s * sy * breathe);
    g.lineJoin = 'round'; g.lineCap = 'round';
    // tail: swishes, faster when the music plays
    const sw = Math.sin(now * (this.playing ? 4 : 1.6) + f.size * 5) * 0.35;
    g.strokeStyle = rgb(fur); g.lineWidth = 0.13;
    g.beginPath(); g.moveTo(-0.22, -0.12); g.bezierCurveTo(-0.65, -0.05, -0.7 + sw * 0.3, -0.55, -0.52 + sw, -0.85); g.stroke();
    g.strokeStyle = rgb(stripe); g.lineWidth = 0.13; g.setLineDash([0.06, 0.1]);
    g.beginPath(); g.moveTo(-0.22, -0.12); g.bezierCurveTo(-0.65, -0.05, -0.7 + sw * 0.3, -0.55, -0.52 + sw, -0.85); g.stroke();
    g.setLineDash([]);
    // body
    const bgr = g.createRadialGradient(-0.08, -0.5, 0.05, 0, -0.35, 0.5);
    bgr.addColorStop(0, rgb(shade(fur, 0.15))); bgr.addColorStop(1, rgb(fur));
    g.fillStyle = bgr;
    g.beginPath(); g.moveTo(0, -0.72); g.bezierCurveTo(0.34, -0.72, 0.4, -0.05, 0.3, 0); g.lineTo(-0.3, 0); g.bezierCurveTo(-0.4, -0.05, -0.34, -0.72, 0, -0.72); g.fill();
    // stripes on the back
    g.strokeStyle = rgb(stripe, 0.8); g.lineWidth = 0.05;
    for (const k of [-0.48, -0.34, -0.2]) { g.beginPath(); g.moveTo(-0.33, k); g.quadraticCurveTo(-0.22, k - 0.04, -0.16, k + 0.02); g.stroke(); }
    // chest
    g.fillStyle = rgb(chest, 0.95);
    g.beginPath(); g.ellipse(0.02, -0.33, 0.16, 0.24, 0, 0, TAU); g.fill();
    // front paws: one lifts to paw the sleeve after landing (or washes its face when idle)
    const pawU = clamp((now - f.pawT) / 0.28, 0, 1), paw = pawU < 1 ? Math.sin(pawU * Math.PI) : 0;
    const wash = act?.kind === 'wash' ? Math.abs(Math.sin(actU * Math.PI * 4)) * (actU < 0.95 ? 1 : 0) : 0;
    g.fillStyle = rgb(shade(chest, -0.05));
    g.beginPath(); g.ellipse(-0.1, -0.03, 0.09, 0.06, 0, 0, TAU); g.fill();
    const lift = Math.max(paw, wash);
    g.beginPath(); g.ellipse(0.12 + lift * 0.06, -0.03 - lift * (wash ? 0.62 : 0.42), 0.09, 0.065, -lift * 0.6, 0, TAU); g.fill();
    // head
    const hy = -0.88 + (act?.kind === 'yawn' ? -Math.sin(actU * Math.PI) * 0.04 : 0);
    g.fillStyle = rgb(fur);
    g.beginPath(); g.ellipse(0, hy, 0.33, 0.28, 0, 0, TAU); g.fill();
    // ears
    for (const k of [-1, 1]) {
      g.fillStyle = rgb(fur);
      g.beginPath(); g.moveTo(k * 0.3, hy - 0.06); g.lineTo(k * 0.25, hy - 0.4); g.lineTo(k * 0.06, hy - 0.22); g.fill();
      g.fillStyle = 'rgba(255,150,170,0.75)';
      g.beginPath(); g.moveTo(k * 0.25, hy - 0.1); g.lineTo(k * 0.23, hy - 0.31); g.lineTo(k * 0.11, hy - 0.2); g.fill();
    }
    // head stripes
    g.strokeStyle = rgb(stripe, 0.85); g.lineWidth = 0.04;
    for (const k of [-0.07, 0, 0.07]) { g.beginPath(); g.moveTo(k, hy - 0.27); g.lineTo(k * 0.8, hy - 0.17); g.stroke(); }
    // muzzle
    g.fillStyle = rgb(chest, 0.9);
    g.beginPath(); g.ellipse(0, hy + 0.1, 0.15, 0.1, 0, 0, TAU); g.fill();
    // eyes: blink, closed while yawning
    const blink = clamp(1 - Math.abs(now - f.blinkT - 0.07) / 0.07, 0, 1);
    const closed = act?.kind === 'yawn' && actU > 0.15 && actU < 0.85 ? 1 : blink;
    for (const k of [-1, 1]) {
      const ex = k * 0.13, ey = hy - 0.02;
      if (closed > 0.6) {
        g.strokeStyle = rgb(shade(fur, -0.6)); g.lineWidth = 0.035;
        g.beginPath(); g.arc(ex, ey - 0.01, 0.06, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      } else {
        g.fillStyle = rgb(eye); g.beginPath(); g.ellipse(ex, ey, 0.075, 0.085, 0, 0, TAU); g.fill();
        g.fillStyle = '#16141c'; g.beginPath(); g.ellipse(ex + 0.012, ey + 0.005, 0.03, 0.065, 0, 0, TAU); g.fill();
        g.fillStyle = 'white'; g.beginPath(); g.arc(ex - 0.02, ey - 0.03, 0.02, 0, TAU); g.fill();
      }
    }
    // nose, mouth (open for a yawn or a meow), whiskers, cheeks
    const open = act?.kind === 'yawn' ? Math.sin(actU * Math.PI) : act?.kind === 'meow' ? Math.sin(actU * Math.PI) * 0.7 : 0;
    g.fillStyle = '#ff8fa3'; g.beginPath(); g.moveTo(-0.035, hy + 0.06); g.lineTo(0.035, hy + 0.06); g.lineTo(0, hy + 0.1); g.fill();
    if (open > 0.05) {
      g.fillStyle = '#6b2737'; g.beginPath(); g.ellipse(0, hy + 0.15, 0.05 + open * 0.02, 0.02 + open * 0.06, 0, 0, TAU); g.fill();
      g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(0, hy + 0.17 + open * 0.03, 0.03, 0.015 + open * 0.02, 0, 0, TAU); g.fill();
    } else {
      g.strokeStyle = rgb(shade(fur, -0.6)); g.lineWidth = 0.025;
      g.beginPath(); g.moveTo(0, hy + 0.1); g.quadraticCurveTo(-0.03, hy + 0.15, -0.065, hy + 0.13); g.moveTo(0, hy + 0.1); g.quadraticCurveTo(0.03, hy + 0.15, 0.065, hy + 0.13); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.014;
    for (const k of [-1, 1]) for (const d of [-0.03, 0.02]) { g.beginPath(); g.moveTo(k * 0.12, hy + 0.1 + d); g.lineTo(k * 0.36, hy + 0.06 + d * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,120,140,0.35)';
    for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 0.2, hy + 0.08, 0.04, 0, TAU); g.fill(); }
    g.restore();
  }

  tintedRgb(c) { return this.tinted16('#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')); }
}
