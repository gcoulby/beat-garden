// City rooftops: a picture you play. Evening over the city; 16 windows in four buildings of a block
// (pad 1 bottom left), each window lit in its pad's colour. A hit lights that window up at once and
// someone inside dances. A train crosses the bridge at the back on the first beat of each bar, and the
// pigeons on the window sills bob to the beat. Left alone, the windows dim one by one and a pigeon coos.
// All art is drawn here; nothing is copied.
import { SceneView, TAU, clamp, lerp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';

const WHO = ['cat', 'kid', 'plant', 'dj'];
const BRICK = [hexRgb('#7a4a52'), hexRgb('#4f5d75'), hexRgb('#8a6a4a'), hexRgb('#5b4a72')];

export class Roof extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.onIdleSound = opts.onIdleSound;
    this.wake = new Float32Array(16).fill(-9);
    this.train = null;
    this.bob = 0;
    this.nextIdle = 9; this.cooAt = -9;
    const r = rand(5);
    this.who = [...Array(16)].map((_, i) => WHO[(i * 3 + Math.floor(i / 4) * 2) % 4]);
    this.pigeons = [5, 2, 11, 12, 7].map((pad, k) => ({ pad, side: k % 2 ? -1 : 1, dir: r() < 0.5 ? -1 : 1, ph: r() * TAU, col: [hexRgb('#9aa0b5'), hexRgb('#b7b9c6'), hexRgb('#8c8fa3')][k % 3] }));
    this.stars = [...Array(60)].map(() => ({ x: r(), y: r() * 0.3, p: r() * TAU }));
    this.start();
  }

  layout() {
    const c = this.cell;
    this.pads = [...Array(16)].map((_, i) => ({ x: this.gx + (i % 4 + 0.5) * c, y: this.gy + (3 - Math.floor(i / 4) + 0.55) * c, r: c * 0.42 }));
    this.buildBackground();
  }

  hit(pads, live) {
    if (live) this.touch();
    const t = performance.now() / 1000;
    for (const i of pads) { this.flash[i] = 1; this.wake[i] = t; }
  }
  ripple(i, strength = 1) { this.flash[i] = Math.max(this.flash[i], strength); }
  beat(strong) {
    super.beat(strong);
    this.bob = 1;
    if (strong && !this.train) this.train = { x: -this.w * 0.7, v: this.w * 0.55 };
  }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr, c = this.cell;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1d1b4a'); sky.addColorStop(0.45, '#6b3f7a'); sky.addColorStop(0.75, '#e07a6a'); sky.addColorStop(1, '#f6b26b');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // far skyline with tiny windows
    const r = rand(12);
    for (const [y0, col, n] of [[0.5, '#3b2f5c', 18], [0.62, '#2c2448', 12]]) {
      let x = -10;
      while (x < w) {
        const bw = w / n * (0.6 + r() * 0.8), bh = h * (0.12 + r() * 0.25);
        g.fillStyle = col; g.fillRect(x, h * y0 - bh, bw, h);
        g.fillStyle = 'rgba(255,220,140,0.35)';
        for (let k = 0; k < 6; k++) if (r() < 0.5) g.fillRect(x + 4 + r() * (bw - 10), h * y0 - bh + 6 + r() * bh * 0.8, 3, 4);
        x += bw + 2;
      }
    }
    // the bridge the train runs on
    const by = h * 0.42;
    this.bridgeY = by;
    g.fillStyle = '#2a2040'; g.fillRect(0, by, w, 8);
    for (let x = 0; x < w; x += 60) { g.fillRect(x, by, 6, h * 0.2); g.beginPath(); g.moveTo(x, by + 8); g.quadraticCurveTo(x + 30, by + 40, x + 60, by + 8); g.lineTo(x + 60, by + 12); g.quadraticCurveTo(x + 30, by + 44, x, by + 12); g.fill(); }
    // our block: four buildings, one per column, each a different brick
    this.roofY = this.gy - c * 0.05;
    for (let col = 0; col < 4; col++) {
      const x = this.gx + col * c + 2, top = this.roofY + (col % 2 ? c * 0.12 : 0), B = BRICK[col];
      const bg = g.createLinearGradient(x, 0, x + c, 0);
      bg.addColorStop(0, rgb(shade(B, 0.1))); bg.addColorStop(1, rgb(shade(B, -0.15)));
      g.fillStyle = bg; g.fillRect(x, top, c - 4, h - top);
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1;
      for (let y = top + 8; y < h; y += 10) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + c - 4, y); g.stroke(); }
      g.fillStyle = rgb(shade(B, -0.3)); g.fillRect(x - 4, top - 8, c + 4, 10);    // the roof ledge
      if (col === 1) { g.fillStyle = '#3a3048'; g.fillRect(x + c * 0.55, top - c * 0.45, c * 0.25, c * 0.38); g.fillRect(x + c * 0.5, top - c * 0.5, c * 0.35, c * 0.06); }    // water tank
      if (col === 3) { g.strokeStyle = '#3a3048'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + c * 0.3, top - 8); g.lineTo(x + c * 0.3, top - c * 0.5); g.moveTo(x + c * 0.15, top - c * 0.4); g.lineTo(x + c * 0.45, top - c * 0.4); g.stroke(); }  // aerial
    }
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, w = this.w, h = this.h, c = this.cell;
    this.pulse *= Math.exp(-dt * 6);
    this.bob *= Math.exp(-dt * 7);
    g.drawImage(this.bg, 0, 0, w, h);
    for (const s of this.stars) { g.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(now * 1.5 + s.p)})`; g.fillRect(s.x * w, s.y * h, 1.5, 1.5); }
    this.drawTrain(dt);
    this.updateIdle(now, dt);
    for (let i = 0; i < 16; i++) this.drawWindow(i, now, dt);
    this.drawPigeons(now, dt);
    this.pads.forEach((p, i) => this.padOverlays(i, p, now, { muted: this.isMuted(i), empty: this.empty.has(i) }));
  }

  drawTrain(dt) {
    const T = this.train; if (!T) return;
    const g = this.g, c = this.cell, y = this.bridgeY;
    T.x += T.v * dt;
    if (T.x > this.w + 20) { this.train = null; return; }
    const carW = c * 0.9, carH = c * 0.28;
    for (let k = 0; k < 4; k++) {
      const x = T.x - k * (carW + 6);
      g.fillStyle = k === 0 ? '#ffd166' : '#e9c46a'; g.beginPath(); g.roundRect(x, y - carH, carW, carH, k === 0 ? [4, carH * 0.6, 4, 4] : 4); g.fill();
      g.fillStyle = '#fff3c4'; for (let j = 0; j < 4; j++) g.fillRect(x + 6 + j * carW / 4.4, y - carH * 0.78, carW / 6, carH * 0.35);
      g.fillStyle = '#2a2040'; for (const wx of [0.2, 0.8]) { g.beginPath(); g.arc(x + carW * wx, y, 4, 0, TAU); g.fill(); }
    }
  }

  drawPigeons(now, dt) {
    const g = this.g, c = this.cell;
    for (const P of this.pigeons) {
      const p = this.pads[P.pad], top = p.y + c * 0.27 + 2;   // on a window sill
      const x = p.x + P.side * c * 0.22, s = c * 0.13;
      if (!this.playing && Math.random() < dt * 0.1) P.dir = -P.dir;
      const peck = this.playing ? this.bob * 0.5 : Math.max(0, Math.sin(now * 1.3 + P.ph * 3)) ** 8 * 0.8;
      g.save(); g.translate(x, top); g.scale(P.dir, 1);
      g.fillStyle = rgb(P.col); g.beginPath(); g.ellipse(0, -s * 0.6, s * 0.75, s * 0.55, -0.1, 0, TAU); g.fill();
      g.fillStyle = rgb(shade(P.col, -0.25)); g.beginPath(); g.moveTo(-s * 0.6, -s * 0.7); g.lineTo(-s * 1.1, -s * 0.5); g.lineTo(-s * 0.6, -s * 0.4); g.fill();
      const hx = s * 0.55 + peck * s * 0.25, hy = -s * 1.1 + peck * s * 0.45;
      g.fillStyle = rgb(mix(P.col, [120, 170, 150], 0.4)); g.beginPath(); g.ellipse(s * 0.35, -s * 0.85 + peck * s * 0.2, s * 0.25, s * 0.3, 0.4, 0, TAU); g.fill();
      g.fillStyle = rgb(P.col); g.beginPath(); g.arc(hx, hy, s * 0.3, 0, TAU); g.fill();
      g.fillStyle = '#ff9f43'; g.beginPath(); g.arc(hx + s * 0.18, hy - s * 0.05, s * 0.07, 0, TAU); g.fill();
      g.fillStyle = '#1b1418'; g.beginPath(); g.arc(hx + s * 0.1, hy - s * 0.07, s * 0.05, 0, TAU); g.fill();
      g.fillStyle = '#e8a090'; g.beginPath(); g.moveTo(hx + s * 0.25, hy - s * 0.02); g.lineTo(hx + s * 0.45, hy + s * 0.04); g.lineTo(hx + s * 0.25, hy + s * 0.08); g.fill();
      g.restore();
    }
    const coo = Math.max(0, 1 - (performance.now() / 1000 - this.cooAt) / 1.4);
    if (coo > 0) { const P = this.pigeons[2], x = this.pads[P.pad].x + P.side * c * 0.22; g.fillStyle = `rgba(255,255,255,${coo})`; g.font = `700 ${Math.max(12, c * 0.15)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.fillText('coo', x, this.pads[P.pad].y - c * 0.05 - (1 - coo) * 12); }
  }

  drawWindow(i, now, dt) {
    const g = this.g, p = this.pads[i], c = this.cell;
    const col = this.isMuted(i) ? [150, 150, 160] : hexRgb(this.colours[i]);
    const seqDim = this.mode === 'seq' && i > 3;
    this.flash[i] *= Math.exp(-dt * 3);
    const since = now - this.wake[i], awake = Math.max(0, 1 - since / 1.2);
    const quiet = !this.playing ? now - this.lastInput : 0;
    const dim = clamp((quiet - 10 - ((i * 7) % 16) * 0.8) / 3, 0, 0.7);
    const ww = c * 0.62, wh = c * 0.6, x = p.x - ww / 2, y = p.y - wh / 2 - c * 0.04;
    g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1;
    // a glow spills out when it's played
    if (this.flash[i] > 0.05) { const R = c * (0.5 + this.flash[i] * 0.2); g.globalAlpha *= this.flash[i] * 0.8; g.drawImage(this.tinted(i), p.x - R, p.y - R, R * 2, R * 2); g.globalAlpha = seqDim ? 0.4 : this.empty.has(i) ? 0.5 : 1; }
    const lit = clamp(0.55 + this.flash[i] * 0.45 + (this.playing ? this.pulse * 0.08 : 0) - dim, 0.1, 1);
    const wg = g.createLinearGradient(0, y, 0, y + wh);
    wg.addColorStop(0, rgb(mix(col, [255, 245, 220], 0.5), lit)); wg.addColorStop(1, rgb(col, lit));
    g.fillStyle = '#1a1424'; g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
    g.fillStyle = wg; g.fillRect(x, y, ww, wh);
    // who's inside, as a silhouette
    g.save(); g.beginPath(); g.rect(x, y, ww, wh); g.clip();
    this.drawWho(this.who[i], p.x, y + wh, wh, rgb(shade(col, -0.65), 0.85), since, awake, now + i);
    g.restore();
    // frame, sill and a little curtain
    g.strokeStyle = '#e8dccb'; g.lineWidth = 2; g.strokeRect(x, y, ww, wh);
    g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x, y + wh); g.moveTo(x, y + wh * 0.45); g.lineTo(x + ww, y + wh * 0.45); g.stroke();
    g.fillStyle = '#e8dccb'; g.fillRect(x - 5, y + wh + 2, ww + 10, 5);
    g.fillStyle = rgb(mix(col, [255, 255, 255], 0.2), 0.7); g.beginPath(); g.moveTo(x, y); g.lineTo(x + ww * 0.25, y); g.quadraticCurveTo(x + ww * 0.12, y + wh * 0.5, x, y + wh * 0.8); g.fill();
    g.globalAlpha = 1;
  }

  /** Silhouettes in the windows; each moves when its window is played. */
  drawWho(kind, cx, floor, H, fill, since, awake, t) {
    const g = this.g, s = H * 0.45, dance = since < 1.2 ? Math.sin(since * 14) * awake : 0;
    g.fillStyle = fill; g.strokeStyle = fill; g.lineCap = 'round';
    if (kind === 'cat') {
      const x = cx + s * 0.3, y = floor - s * 0.05 - Math.abs(dance) * s * 0.2;
      g.beginPath(); g.ellipse(x, y - s * 0.35, s * 0.3, s * 0.35, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(x, y - s * 0.85, s * 0.22, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.95); g.lineTo(x - s * 0.15, y - s * 1.2); g.lineTo(x - s * 0.02, y - s * 1.02); g.moveTo(x + s * 0.2, y - s * 0.95); g.lineTo(x + s * 0.15, y - s * 1.2); g.lineTo(x + s * 0.02, y - s * 1.02); g.fill();
      g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x + s * 0.25, y - s * 0.15); g.quadraticCurveTo(x + s * 0.7, y - s * 0.3 + dance * s * 0.3, x + s * 0.55, y - s * 0.8); g.stroke();
    } else if (kind === 'kid') {
      const x = cx - s * 0.1, y = floor - Math.abs(dance) * s * 0.15;
      g.beginPath(); g.arc(x, y - s * 1.25, s * 0.22, 0, TAU); g.fill();
      g.beginPath(); g.roundRect(x - s * 0.25, y - s * 1.0, s * 0.5, s * 0.8, s * 0.15); g.fill();
      g.lineWidth = s * 0.12;
      for (const d of [-1, 1]) { const up = dance * d > 0 ? 1 : 0.2; g.beginPath(); g.moveTo(x + d * s * 0.22, y - s * 0.85); g.lineTo(x + d * s * 0.5, y - s * (0.6 + up * 0.7)); g.stroke(); }
    } else if (kind === 'plant') {
      const x = cx + s * 0.2, y = floor;
      g.beginPath(); g.moveTo(x - s * 0.25, y); g.lineTo(x - s * 0.3, y - s * 0.4); g.lineTo(x + s * 0.3, y - s * 0.4); g.lineTo(x + s * 0.25, y); g.fill();
      g.lineWidth = s * 0.08;
      for (let k = -2; k <= 2; k++) { const a = -Math.PI / 2 + k * 0.4 + dance * 0.3 + Math.sin(t) * 0.05; g.beginPath(); g.moveTo(x, y - s * 0.4); g.quadraticCurveTo(x + Math.cos(a) * s * 0.4, y - s * 0.4 + Math.sin(a) * s * 0.6, x + Math.cos(a) * s * 0.7, y - s * 0.4 + Math.sin(a) * s * 0.8); g.stroke(); }
    } else {   // a DJ behind decks, nodding
      const x = cx, y = floor;
      g.beginPath(); g.arc(x, y - s * 1.1 + dance * s * 0.08, s * 0.22, 0, TAU); g.fill();
      g.lineWidth = s * 0.06; g.beginPath(); g.arc(x, y - s * 1.1 + dance * s * 0.08, s * 0.28, Math.PI * 1.1, Math.PI * 1.9); g.stroke();   // headphones
      g.beginPath(); g.roundRect(x - s * 0.25, y - s * 0.9, s * 0.5, s * 0.5, s * 0.12); g.fill();
      g.fillRect(x - s * 0.8, y - s * 0.4, s * 1.6, s * 0.4);
    }
  }

  updateIdle(now, dt) {
    if (this.playing || now - this.lastInput < 10) return;
    this.nextIdle -= dt;
    if (this.nextIdle > 0) return;
    this.nextIdle = 12 + Math.random() * 10;
    this.cooAt = now;
    this.onIdleSound?.();
  }
}
