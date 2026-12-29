// Firefly catch: a timing game (EXTENSIONS.md, game C). On a summer night, fireflies drift in towards
// the flowers (the pads) and glow bright when it is time to hit. Catch one on the beat and it sings its
// note and flies into a jar. Each full jar brings in another part of the song: it starts with just
// drums, then the bass joins, then the chords, then everything. Four full jars and the band plays out.
// Missed fireflies simply float away: no fail sound, no lives. The round ends with one to three stars.
//
// The song is the current sound's own (its fullest beat), the fireflies' notes are its keys set, low
// notes bottom left as in keys mode. All art is drawn here.
import { SceneView, TAU, clamp, hexRgb, rgb, mix, shade, rand } from './scene-view.js';
import { Sequencer } from './sequencer.js';
import { stepsFromTracks } from './beat.js';
import { SPEEDS } from './moles.js';

const INPUT_LAG = 0.015, PERFECT = 0.11;
const SPEED_KEY = 'firefly-speed', LEVEL_KEY = 'firefly-level';
const NORMAL = SPEEDS.indexOf(1);
const PER_JAR = 6, JARS = 4, MAX_BARS = 40;
const DRUMS = new Set(['kick', 'snare', 'hat', 'rim', 'snap', 'shaker']);

/** Which layer of the song a hit belongs to: 0 drums, 1 bass, 2 chords, 3 everything else. */
function layerOf(h, kit) {
  if (h.bank === 'bass') return 1;
  if (typeof h.bank === 'string' || h.bank) return 3;
  const role = kit.byPad[h.pad]?.role;
  return DRUMS.has(role) ? 0 : role === 'bass' ? 1 : role === 'chord' ? 2 : 3;
}

/** The firefly tune: a two-bar idea, repeated and moved up and down, in steps of the keys set. */
function makeTune(level, bars) {
  const r = Math.random, motif = [];
  let d = 5 + Math.floor(r() * 3);
  for (let st = 0; st < 32; st += 2) {
    const beat = st % 4 === 0, strong = st % 8 === 0;
    const keep = strong || (level >= 2 && beat) || (level >= 3 && !beat && r() < 0.3);
    if (!keep) continue;
    d = clamp(d + [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)], 3, 12);
    motif.push([st, d]);
  }
  const notes = [];
  for (let b = 0; b < bars; b += 2) {
    const shift = [0, 0, 2, -1, 0, 3, 1, 0][(b / 2) % 8];
    for (const [st, dd] of motif) notes.push([b * 16 + st, clamp(dd + shift, 2, 13)]);
  }
  return notes;
}

export class FireflyCatch {
  constructor(engine, canvas) {
    this.engine = engine;
    this.canvas = canvas;
    this.view = null;
    this.round = null;
    this.seq = null;
    this.onChange = null;
    this.onSpeed = null;
    const v = localStorage.getItem(SPEED_KEY);
    this.speed = v == null ? NORMAL : clamp(+v || 0, 0, SPEEDS.length - 1);
  }

  get gameBpm() { return clamp(Math.round(this.bpm * SPEEDS[this.speed]), 40, 170); }
  setSpeed(d) {
    const k = clamp(this.speed + d, 0, SPEEDS.length - 1);
    if (k === this.speed) return;
    this.speed = k;
    localStorage.setItem(SPEED_KEY, String(k));
    if (this.playing) this.retime(this.gameBpm);
    this.onSpeed?.();
  }

  get open() { return !!this.view; }
  get playing() { return !!this.round && !this.round.done; }
  get heard() { return this.engine.now - this.engine.latency; }

  start({ kit, project, bpm, swing }) {
    this.kit = kit;
    this.keys = kit.setKits?.keys || kit.setKits?.lead || kit;
    this.project = project;
    this.bpm = bpm; this.swing = swing;
    this.minor = /minor/i.test(kit.key || '');
    this.view = new FireflyView(this.canvas);
    this.view.setPads(kit);
    this.round = null;
  }
  close() { this.stop(); this.view?.destroy(); this.view = null; }
  toggle() { if (this.playing) this.stop(); else this.begin(); }

  /** The song, every hit tagged with its layer; and the steps the sequencer plays (the layers let in). */
  song() {
    const spb = this.project.steps_per_bar || 16, seqs = this.project.sequences;
    const def = seqs.D || seqs.A || Object.values(seqs)[0];
    const full = stepsFromTracks(def, spb).map(list => list.map(h => ({ ...h, layer: layerOf(h, this.kit) })));
    return { bars: def.bars || 1, full, steps: full.map(list => list.filter(h => h.layer === 0)) };
  }
  setLayer(n) {
    const s = this.round.song;
    for (let i = 0; i < s.full.length; i++) s.steps[i] = s.full[i].filter(h => h.layer <= n);
    this.round.layer = n;
  }

  begin() {
    this.stop();
    const song = this.song();
    this.seq ??= new Sequencer(this.engine, { getKit: b => (typeof b === 'string' ? this.kit.setKits?.[b] : b ? null : this.kit) });
    this.seq.load({ bpm: this.gameBpm, swing: this.swing, steps_per_bar: 16 }, { A: { bars: song.bars, steps: song.steps } });
    this.engine.setTempo(this.gameBpm);
    this.engine.resume();
    this.seq.start();
    const level = clamp(+localStorage.getItem(LEVEL_KEY) || 1, 1, 3), shift = this.minor ? -1 : 0;
    const t0 = this.seq.log[0]?.time ?? this.engine.now + 0.05, sd = this.seq.stepDur;
    const map = [{ pos: 0, t: t0, sd }];
    const seg = pos => { let m = map[0]; for (const x of map) if (x.pos <= pos) m = x; return m; };
    const at = pos => { const m = seg(pos); return m.t + (pos - m.pos) * m.sd + (pos % 2 ? (this.swing - 0.5) * 2 * m.sd : 0); };
    const posAt = t => { let m = map[0]; for (const x of map) if (x.t <= t) m = x; return m.pos + (t - m.t) / m.sd; };
    const notes = makeTune(level, MAX_BARS - 1).map(([pos, d]) => ({ pos: pos + 16, T: at(pos + 16), pad: clamp(d + shift, 0, 15), state: null }));
    const r = this.round = { t0, beat: sd * 4, map, at, posAt, notes, level, song, layer: 0, caught: 0, done: false, stars: 0, endPos: MAX_BARS * 16, finale: false };
    r.end = at(r.endPos);
    this.windows();
    const v = this.view;
    v.round = r; v.stars = null; v.reset();
    this.onChange?.();
  }

  retime(bpm) {
    const r = this.round, sq = this.seq;
    const pos = sq.bar * 16 + sq.step, t = sq.nextTime;
    sq.bpm = bpm;
    this.engine.setTempo(bpm);
    r.map.push({ pos, t, sd: sq.stepDur });
    for (const n of r.notes) if (n.pos >= pos && !n.state) n.T = r.at(n.pos);
    r.beat = sq.stepDur * 4;
    r.end = r.at(r.endPos);
    this.windows();
  }

  windows() {
    const r = this.round, beat = r.beat;
    for (let p = 0; p < 16; p++) {
      const mine = r.notes.filter(n => n.pad === p).sort((a, b) => a.T - b.T);
      mine.forEach((n, k) => {
        if (n.state) return;
        n.from = Math.max(n.T - beat * 0.5, k ? (mine[k - 1].T + n.T) / 2 : -Infinity);
        n.to = Math.min(n.T + beat * 0.9, k + 1 < mine.length ? (n.T + mine[k + 1].T) / 2 : Infinity);
      });
    }
  }

  stop() {
    if (this.seq?.playing) this.seq.stop();
    if (this.round && !this.round.done) { this.round.done = true; this.round.stopped = true; if (this.view) this.view.round = null; this.onChange?.(); }
  }

  play(i, vel, when = 0) { return this.engine.play(this.keys, i, when, vel); }

  hit(i, vel = 0.9) {
    if (!this.view) return;
    this.view.touch();
    const r = this.round;
    if (!this.playing) { this.play(i, vel); this.view.bloom(i, this.heard); return; }
    const H = this.heard - INPUT_LAG;
    let best = null;
    for (const n of r.notes) if (!n.state && n.pad === i && H >= n.from && H <= n.to && (!best || Math.abs(H - n.T) < Math.abs(H - best.T))) best = n;
    if (!best) { this.view.bloom(i, this.heard, true); return; }
    best.state = Math.abs(H - best.T) < PERFECT ? 'perfect' : 'hit';
    this.play(i, Math.max(0.6, vel));
    this.view.catch(best, this.heard);
    r.caught++;
    const jar = Math.floor(r.caught / PER_JAR);
    if (r.caught % PER_JAR === 0 && jar <= JARS) {
      this.view.jarFull(jar - 1, this.heard);
      if (jar < JARS) this.setLayer(Math.min(3, jar));
      else this.finale();
    }
  }

  /** Four full jars: no more fireflies, the whole band plays two more bars and stops. */
  finale() {
    const r = this.round, pos = r.posAt(this.heard);
    this.setLayer(3);
    r.finale = true;
    r.endPos = Math.ceil(pos / 16) * 16 + 32;
    r.end = r.at(r.endPos);
    for (const n of r.notes) if (!n.state && n.pos > pos) n.state = 'gone';
  }

  frame(now, dt) {
    const v = this.view;
    if (!v) return;
    const r = this.round;
    if (r && !r.done) {
      const heard = this.heard;
      for (const n of r.notes) if (!n.state && heard - INPUT_LAG > n.to) { n.state = 'miss'; v.away(n, heard); }
      if (!r.lastSent && r.end < this.engine.now + 0.25) {
        r.lastSent = true;
        this.seq.stop();
        const first = role => this.kit.byPad.findIndex(p => p?.role === role && (p.buffer || p.phrase));
        for (const [role, vel] of [['kick', 0.9], ['chord', 0.8], ['bass', 0.85]]) { const i = first(role); if (i >= 0) this.engine.play(this.kit, i, r.end, vel); }
      }
      if (heard > r.end + 0.3) this.finish();
    }
    v.heard = this.heard;
    v.frame(now, dt);
  }

  finish() {
    const r = this.round;
    r.done = true;
    const jars = Math.min(JARS, Math.floor(r.caught / PER_JAR));
    r.stars = jars >= 4 ? 3 : jars >= 2 ? 2 : 1;
    localStorage.setItem(LEVEL_KEY, String(clamp(r.level + (r.stars === 3 ? 1 : r.stars === 1 ? -1 : 0), 1, 3)));
    const shift = this.minor ? -1 : 0, t = this.engine.now + 0.35;
    for (let k = 0; k < r.stars; k++) this.play(clamp([5, 7, 10][k] + shift, 0, 15), 0.7, t + k * 0.4);
    this.view.stars = { n: r.stars, at: this.heard + 0.35 + this.engine.latency, gap: 0.4 };
    this.onChange?.();
  }

  padAt(x, y) { return this.view ? this.view.padAt(x, y) : -1; }
}

// ------------------------------------------------------------------ the picture
const GLOW = hexRgb('#e9ff70');

class FireflyView extends SceneView {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.heard = 0;
    this.round = null;
    this.stars = null;
    this.flies = new Map();      // note → its flight
    this.blooms = new Float32Array(16).fill(-9);
    this.wobble = new Float32Array(16).fill(-9);
    this.jars = [];
    const r = rand(52);
    this.sky = [...Array(70)].map(() => ({ x: r(), y: r() * 0.45, s: 0.5 + r(), p: r() * TAU }));
    this.wild = [...Array(10)].map(() => ({ x: r(), y: 0.25 + r() * 0.7, p: r() * TAU, sp: 0.1 + r() * 0.2 }));
    this.reset();
    this.start();
  }

  reset() { this.flies.clear(); this.jars = [...Array(JARS)].map(() => ({ n: 0, full: -9 })); }

  layout() {
    super.layout();
    this.s = this.cell * 0.3;
    // jars stand in a column to the right of the flowers (or along the bottom-left if there is no room)
    const right = this.gx + this.cell * 4, room = this.w - right;
    const jw = clamp(Math.min(room - 30, this.cell * 0.55), 34, 80), jh = jw * 1.25;
    this.jarW = jw; this.jarH = jh;
    const x = room > jw + 30 ? right + Math.min(room / 2, jw + 24) : this.gx - jw - 20;
    this.jarAt = [...Array(JARS)].map((_, k) => ({ x, y: this.gy + this.cell * 4 - jh * 0.55 - k * (jh + 14) }));
    this.buildBackground();
  }

  bloom(i, t, wobble) { this.blooms[i] = t; if (wobble) this.wobble[i] = t; }

  catch(n, t) {
    const f = this.flies.get(n) || this.newFly(n);
    const jar = Math.min(JARS - 1, Math.floor((this.round.caught) / PER_JAR));
    f.caught = t; f.jar = jar; f.perfect = n.state === 'perfect';
    this.blooms[n.pad] = t;
  }
  away(n, t) { const f = this.flies.get(n); if (f) f.away = t; }
  jarFull(k, t) { if (this.jars[k]) this.jars[k].full = t + 0.6; }

  newFly(n) {
    const side = Math.random();
    const sx = side < 0.33 ? -20 : side < 0.66 ? this.w + 20 : Math.random() * this.w, sy = side < 0.66 ? 80 + Math.random() * this.h * 0.6 : -20;
    const f = { n, sx, sy, cx: (sx + this.pads[n.pad].x) / 2 + (Math.random() - 0.5) * this.cell * 2, cy: Math.min(sy, this.pads[n.pad].y) - this.cell * (0.3 + Math.random() * 0.6), caught: -1, away: -1, jar: 0, p: Math.random() * TAU };
    this.flies.set(n, f);
    return f;
  }

  buildBackground() {
    const w = this.w, h = this.h, dpr = this.dpr;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const hz = Math.max(70, this.gy + this.cell * 0.2);
    const sky = g.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#0d1236'); sky.addColorStop(1, '#2c2f6b');
    g.fillStyle = sky; g.fillRect(0, 0, w, hz);
    const field = g.createLinearGradient(0, hz, 0, h);
    field.addColorStop(0, '#1d3b3a'); field.addColorStop(1, '#0f2420');
    g.fillStyle = field; g.fillRect(0, hz, w, h - hz);
    // tree silhouettes on the horizon
    const r = rand(12);
    g.fillStyle = '#0b1a1d';
    for (let x = -20; x < w + 40; x += 40 + r() * 60) { const hh = 30 + r() * 50, rr = 18 + r() * 22; g.fillRect(x - 3, hz - hh * 0.5, 6, hh * 0.5); g.beginPath(); g.arc(x, hz - hh * 0.55, rr, 0, TAU); g.arc(x + rr * 0.6, hz - hh * 0.4, rr * 0.7, 0, TAU); g.fill(); }
    g.fillRect(0, hz - 6, w, 8);
    // long grass
    for (let k = 0; k < 340; k++) {
      const x = r() * w, y = hz + r() * (h - hz), hh = 8 + r() * 16;
      g.strokeStyle = rgb(mix([30, 70, 60], [70, 120, 90], r()), 0.6); g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - hh / 2, x + (r() - 0.5) * 8, y - hh); g.stroke();
    }
    this.hz = hz;
    this.bg = cv;
  }

  frame(now, dt) {
    const g = this.g, t = this.heard, r = this.round;
    g.drawImage(this.bg, 0, 0, this.w, this.h);
    this.drawSky(now);
    const beatPh = r && !r.done ? ((r.posAt(t) / 4) % 1 + 1) % 1 : (now * 0.6) % 1;
    const bob = r && !r.done && t > r.t0 ? (1 - beatPh) ** 3 : 0;
    for (let row = 3; row >= 0; row--) for (let col = 0; col < 4; col++) this.drawFlower(row * 4 + col, now, t, r, bob);
    this.drawJars(now, t);
    if (r) this.drawFlies(now, t, r);
    if (r && !r.done && r.posAt(t) < 16) this.drawCountIn(t, r);
    if (this.stars) this.drawStars(t);
  }

  drawSky(now) {
    const g = this.g;
    g.fillStyle = '#fff';
    for (const s of this.sky) { g.globalAlpha = 0.35 + 0.4 * Math.sin(now * 1.3 + s.p); g.beginPath(); g.arc(s.x * this.w, s.y * this.hz, s.s, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const mx = this.w - 70, my = Math.max(110, this.hz * 0.6);
    g.fillStyle = 'rgba(255,246,200,0.2)'; g.beginPath(); g.arc(mx, my, 32, 0, TAU); g.fill();
    g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(mx, my, 20, 0, TAU); g.fill();
    g.fillStyle = '#2c2f6b'; g.beginPath(); g.arc(mx + 9, my - 5, 17, 0, TAU); g.fill();
    // a few wild fireflies, just for the feel (dim, so the game's own stand out)
    for (const f of this.wild) {
      const x = ((f.x + now * f.sp * 0.02) % 1) * this.w + Math.sin(now * f.sp * 3 + f.p) * 20, y = f.y * this.h + Math.sin(now * 0.9 + f.p) * 10;
      const a = 0.25 * Math.max(0, Math.sin(now * 1.5 + f.p * 2));
      g.fillStyle = rgb(GLOW, a); g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
    }
  }

  drawFlower(i, now, t, r, bob) {
    const g = this.g, p = this.pads[i], s = this.s, C = hexRgb(this.colours[i]);
    const since = t - this.blooms[i], glow = Math.max(0, 1 - since / 0.5);
    const wob = Math.max(0, 1 - (t - this.wobble[i]) / 0.3) * Math.sin((t - this.wobble[i]) * 50) * 0.15;
    const R = this.cell * (0.45 + glow * 0.15);
    g.globalAlpha = 0.25 + glow * 0.55; g.drawImage(this.tinted(i), p.x - R, p.y - R * 0.8, R * 2, R * 1.6); g.globalAlpha = 1;
    // stem and leaves
    const base = p.y + s * 1.3, head = p.y - s * 0.1;
    const sway = Math.sin(now * 1.1 + i * 0.7) * s * 0.08 + wob * s;
    g.strokeStyle = '#3f7a4f'; g.lineWidth = Math.max(2, s * 0.1);
    g.beginPath(); g.moveTo(p.x, base); g.quadraticCurveTo(p.x + sway, (base + head) / 2, p.x + sway, head); g.stroke();
    g.fillStyle = '#4f8f5a';
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(p.x + d * s * 0.3, base - s * 0.5, s * 0.32, s * 0.1, d * -0.6, 0, TAU); g.fill(); }
    // the flower head: petals in the pad's colour, opening wider and brighter on a hit and on the beat
    const open = 0.75 + 0.15 * bob + 0.3 * glow;
    const hx = p.x + sway, hy = head;
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU + now * 0.1;
      g.fillStyle = rgb(shade(C, 0.15 + 0.3 * glow));
      g.beginPath(); g.ellipse(hx + Math.cos(a) * s * 0.42 * open, hy + Math.sin(a) * s * 0.3 * open, s * 0.32 * open, s * 0.2 * open, a, 0, TAU); g.fill();
    }
    g.fillStyle = rgb(mix(C, [255, 240, 150], 0.6 + 0.4 * glow)); g.beginPath(); g.arc(hx, hy, s * 0.2, 0, TAU); g.fill();
    // the ring that lands on the beat when a firefly is due here
    if (r && !r.done) for (const n of r.notes) {
      if (n.state || n.pad !== i) continue;
      const q = (t - (n.T - r.beat)) / r.beat;
      if (q < 0 || t > n.to) continue;
      const k = q < 1 ? 1 + 1.8 * (1 - q) ** 1.5 : 1 + 0.08 * Math.sin(now * 14);
      g.strokeStyle = q < 1 ? rgb(GLOW, 0.2 + 0.7 * q) : 'rgba(255,255,230,0.95)';
      g.lineWidth = s * (q < 1 ? 0.08 : 0.12);
      g.beginPath(); g.ellipse(hx, hy, s * 0.9 * k, s * 0.7 * k, 0, 0, TAU); g.stroke();
    }
    this.flowerHead = this.flowerHead || [];
    this.flowerHead[i] = { x: hx, y: hy };
  }

  /** Each firefly: drifts in over two beats, hovers on its flower, glows bright on its beat. */
  drawFlies(now, t, r) {
    const g = this.g, s = this.s;
    for (const n of r.notes) {
      if (n.state === 'gone') continue;
      const start = n.T - r.beat * 2.5;
      if (t < start) continue;
      let f = this.flies.get(n);
      if (!f) { if (n.state) continue; f = this.newFly(n); }
      const head = this.flowerHead?.[n.pad] || this.pads[n.pad];
      const tx = head.x, ty = head.y - s * 0.55;
      let x, y, bright, alpha = 1;
      if (f.caught >= 0) {
        // caught: zip into its jar
        const u = clamp((t - f.caught) / 0.6, 0, 1), e = u * u * (3 - 2 * u);
        const jar = this.jarAt[f.jar];
        x = tx + (jar.x - tx) * e; y = ty + (jar.y - ty) * e - Math.sin(u * Math.PI) * this.cell * 0.6;
        bright = 1; alpha = 1;
        if (u >= 1) { if (!f.inJar) { f.inJar = true; this.jars[f.jar].n++; } continue; }
      } else if (f.away >= 0) {
        const u = (t - f.away) / 1.2;
        if (u >= 1) { this.flies.delete(n); continue; }
        x = tx + Math.sin(u * 6 + f.p) * s * 0.5; y = ty - u * this.cell * 1.2; bright = 0.3; alpha = 1 - u;
      } else {
        const u = clamp((t - start) / (r.beat * 2.5 - r.beat * 0.3), 0, 1), e = 1 - (1 - u) ** 2;
        const bx = (1 - e) ** 2 * f.sx + 2 * (1 - e) * e * f.cx + e * e * tx, by = (1 - e) ** 2 * f.sy + 2 * (1 - e) * e * f.cy + e * e * ty;
        x = bx + Math.sin(now * 5 + f.p) * s * 0.12; y = by + Math.cos(now * 4 + f.p) * s * 0.1;
        const due = (t - (n.T - r.beat)) / r.beat;
        bright = due < 0 ? 0.25 : due < 1 ? 0.25 + 0.75 * due ** 2 : 1;
      }
      this.drawFly(x, y, s * 0.5, bright, alpha, now + f.p);
    }
  }

  drawFly(x, y, k, bright, alpha, ph) {
    const g = this.g;
    g.globalAlpha = alpha;
    const gr = g.createRadialGradient(x, y + k * 0.3, 0, x, y + k * 0.3, k * (1.4 + bright * 1.6));
    gr.addColorStop(0, rgb(GLOW, 0.55 * bright + 0.15)); gr.addColorStop(1, rgb(GLOW, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y + k * 0.3, k * (1.4 + bright * 1.6), 0, TAU); g.fill();
    // wings flutter
    const fl = 0.6 + 0.4 * Math.sin(ph * 40);
    g.fillStyle = 'rgba(220,235,255,0.6)';
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * k * 0.35, y - k * 0.15, k * 0.35, k * 0.18 * fl, d * 0.6, 0, TAU); g.fill(); }
    // body: dark head, glowing tail
    g.fillStyle = '#3a3040'; g.beginPath(); g.arc(x, y - k * 0.1, k * 0.2, 0, TAU); g.fill();
    g.fillStyle = rgb(mix([150, 160, 90], GLOW, bright)); g.beginPath(); g.ellipse(x, y + k * 0.25, k * 0.2, k * 0.28, 0, 0, TAU); g.fill();
    g.fillStyle = 'white'; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * k * 0.08, y - k * 0.14, k * 0.06, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }

  drawJars(now, t) {
    const g = this.g, w = this.jarW, h = this.jarH;
    this.jarAt.forEach((p, k) => {
      const j = this.jars[k], full = j.n >= PER_JAR, burst = Math.max(0, 1 - (t - j.full) / 0.8);
      const fill = Math.min(1, j.n / PER_JAR);
      // glow inside, brighter as it fills
      if (fill > 0) {
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, w * (0.9 + burst));
        gr.addColorStop(0, rgb(GLOW, 0.15 + 0.45 * fill + 0.3 * burst)); gr.addColorStop(1, rgb(GLOW, 0));
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, w * (0.9 + burst), 0, TAU); g.fill();
      }
      // glass
      g.fillStyle = 'rgba(200,230,255,0.12)'; g.strokeStyle = 'rgba(220,240,255,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(p.x - w / 2, p.y - h / 2, w, h, w * 0.2); g.fill(); g.stroke();
      // the fireflies inside, each a little dot that blinks
      for (let m = 0; m < j.n; m++) {
        const a = m * 2.4 + k, fx = p.x + Math.sin(now * 1.3 + a) * w * 0.25, fy = p.y + h * 0.25 - (m / PER_JAR) * h * 0.55 + Math.cos(now * 1.7 + a) * h * 0.06;
        g.fillStyle = rgb(GLOW, 0.6 + 0.4 * Math.sin(now * 3 + a)); g.beginPath(); g.arc(fx, fy, 3, 0, TAU); g.fill();
      }
      // lid: on when full
      g.fillStyle = full ? '#d9a441' : 'rgba(217,164,65,0.35)';
      g.beginPath(); g.roundRect(p.x - w * 0.42, p.y - h / 2 - 8 - (full ? 0 : 6), w * 0.84, 9, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(p.x - w * 0.32, p.y - h * 0.35, w * 0.08, h * 0.5);
      // what this jar brings in: drums are already playing, then bass, chords, everything
      this.drawLayerIcon(k, p.x + w / 2 + 14, p.y, full);
    });
  }

  drawLayerIcon(k, x, y, on) {
    const g = this.g;
    g.globalAlpha = on ? 1 : 0.45;
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    if (k === 0) { // bass: a big low note
      g.beginPath(); g.ellipse(x - 2, y + 4, 5, 4, -0.4, 0, TAU); g.fill(); g.fillRect(x + 2, y - 9, 2.2, 13);
    } else if (k === 1) { // chords: three stacked dots
      for (let m = 0; m < 3; m++) { g.beginPath(); g.arc(x, y + 6 - m * 6, 3.2, 0, TAU); g.fill(); }
    } else if (k === 2) { // everything: a sparkle
      g.beginPath(); for (let m = 0; m < 8; m++) { const a = m * Math.PI / 4, rr = m % 2 ? 3 : 8; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill();
    } else { // the end: a star
      g.fillStyle = '#ffd23f'; g.beginPath(); for (let m = 0; m < 10; m++) { const a = -Math.PI / 2 + m * Math.PI / 5, rr = m % 2 ? 3.5 : 8; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }

  drawCountIn(t, r) {
    const g = this.g, b4 = r.posAt(t) / 4, k = Math.floor(b4), y = 56, R = 11;
    for (let b = 0; b < 4; b++) {
      const x = this.w / 2 + (b - 1.5) * R * 3.2, on = b <= k && t >= r.t0, pop = on && b === k ? 1 + 0.4 * (1 - (b4 - k)) : 1;
      g.fillStyle = on ? rgb(GLOW) : 'rgba(255,255,255,0.4)';
      g.beginPath(); g.arc(x, y, R * pop, 0, TAU); g.fill();
    }
  }

  drawStars(t) {
    const st = this.stars, g = this.g, R = Math.min(this.cell * 0.42, 70), cx = this.gx + this.cell * 2, cy = this.gy + this.cell * 1.55;
    const shown = clamp((t - st.at) / 0.25, 0, 1);
    if (shown <= 0) return;
    g.globalAlpha = shown * 0.9; g.fillStyle = 'rgba(10,20,40,0.6)';
    g.beginPath(); g.roundRect(cx - R * 4, cy - R * 1.5, R * 8, R * 3, R * 0.8); g.fill();
    g.globalAlpha = 1;
    const star = (x, y, rr, fill, line) => { g.beginPath(); for (let m = 0; m < 10; m++) { const a = -Math.PI / 2 + m * Math.PI / 5, q = m % 2 ? rr * 0.45 : rr; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = rr * 0.12; g.stroke(); };
    for (let k = 0; k < 3; k++) {
      const x = cx + (k - 1) * R * 2.5, y = cy + (k === 1 ? -R * 0.25 : 0), a = t - (st.at + k * st.gap);
      if (k < st.n && a > 0) star(x, y, R * (a < 0.3 ? 1 + 0.5 * Math.sin(a / 0.3 * Math.PI) : 1), '#ffd23f', '#b07a00');
      else star(x, y, R, 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0.5)');
    }
  }
}
