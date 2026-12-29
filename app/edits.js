// Her changes to a character's pads: trim, pitch, level, filter, echo, and her own sounds.
// Stored apart from the kits (IndexedDB "pad-sampler-mine"); kit files are never touched.
// A pad's own sound (mic or dropped file) is kept as the original bytes; trim and level are settings.
import { kvStore } from '../lib/kv-store.js';
import { decodeAudio } from '../lib/audio-file.js';

export const PARAMS = ['start', 'end', 'pitch', 'level', 'filter', 'echo'];   // knobs 1-6
const RANGE = {
  pitch: { min: -12, max: 12, step: 1 },
  level: { min: -24, max: 6, step: 1 },     // dB on top of the pad's volume
  filter: { min: -1, max: 1, step: 0.05 },
  echo: { min: 0, max: 1, step: 0.05 },
};
const MIN_LEN = 0.01;
const UNDO_MAX = 40;
const GESTURE_GAP = 1.0;   // seconds: turns closer than this are one undo step

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snap = (v, step) => Math.round(v / step) * step;

export class Edits {
  constructor(engine, sceneId) {
    this.engine = engine;
    this.sceneId = sceneId;
    this.db = kvStore('pad-sampler-mine');
    this.edits = new Map();      // key → edit object
    this.undo = new Map();       // key → [snapshots]
    this.last = new Map();       // key → { param, t }
    this.buffers = new WeakMap(); // sample bytes → AudioBuffer
    this.saveTimers = new Map();
    this.persistAsked = false;
  }

  key(kit, i) { return `${this.sceneId}/${kit.charId}/${i + 1}`; }
  edit(kit, i) { return this.edits.get(this.key(kit, i)) || {}; }
  has(kit, i) { return Object.keys(this.edit(kit, i)).length > 0; }
  ownSound(kit, i) { return this.edit(kit, i).sample?.kind || null; }

  /** Remember the kit's own pads and apply any saved edits. */
  async attach(kit, charId) {
    kit.charId = charId;
    kit.orig = kit.byPad.slice();
    await Promise.all([...Array(16)].map(async (_, i) => {
      const k = this.key(kit, i);
      const e = await this.db.get(k).catch(() => null);
      if (e) {
        this.edits.set(k, e);
        if (e.sample) await this.decode(e.sample).catch(err => { console.warn('own sound lost', k, err); delete e.sample; });
      }
      this.apply(kit, i);
    }));
  }

  async decode(sample) {
    if (this.buffers.has(sample.bytes)) return this.buffers.get(sample.bytes);
    const { buffer } = await decodeAudio(this.engine.ctx, sample.bytes.slice().buffer, sample.name || '');
    this.buffers.set(sample.bytes, buffer);
    return buffer;
  }

  /** The pad as it sounds with no settings of hers: kit sound, or her own sound with its auto trim. */
  base(kit, i) {
    const o = kit.orig[i] || { pad: i + 1, colour: '#7bd389', volume: 1 };
    const s = this.edit(kit, i).sample;
    const buf = s && this.buffers.get(s.bytes);
    if (buf) return { ...o, buffer: buf, start: s.start, end: s.end, pitch: 0, volume: s.volume, own: s.kind };
    return { ...o, start: o.start || 0, end: o.end ?? o.buffer?.duration ?? 0, pitch: o.pitch || 0, volume: o.volume ?? 1 };
  }

  apply(kit, i) {
    const b = this.base(kit, i), e = this.edit(kit, i);
    const p = { ...b, level: 0, filter: 0, echo: 0 };
    for (const k of PARAMS) if (e[k] != null) p[k] = e[k];
    if (p.buffer) {
      const d = p.buffer.duration;
      p.start = clamp(p.start, 0, d - MIN_LEN);
      p.end = clamp(p.end, p.start + MIN_LEN, d);
    }
    p.base = b;
    kit.byPad[i] = p;
  }

  snapshot(kit, i) {
    const k = this.key(kit, i);
    const stack = this.undo.get(k) || [];
    stack.push(structuredCloneShallow(this.edit(kit, i)));
    if (stack.length > UNDO_MAX) stack.shift();
    this.undo.set(k, stack);
  }

  /** Turn knob `param` on pad i by `delta` detents. Returns true if anything changed. */
  turn(kit, i, param, delta) {
    const p = kit.byPad[i];
    const trim = param === 'start' || param === 'end';
    if (!delta || !p || (!p.buffer && !(p.phrase && !trim))) return false;   // live phrases: no trim, the rest works
    let v;
    if (param === 'start' || param === 'end') {
      const d = p.buffer.duration;
      const step = Math.max(0.002, d / 250) * (Math.abs(delta) > 1 ? 2 : 1);
      v = param === 'start' ? clamp(p.start + delta * step, 0, p.end - MIN_LEN) : clamp(p.end + delta * step, p.start + MIN_LEN, d);
    } else {
      const r = RANGE[param];
      v = clamp(snap(p[param] + delta * r.step, r.step), r.min, r.max);
    }
    if (Math.abs(v - p[param]) < 1e-9) return false;
    this.set(kit, i, param, v);
    return true;
  }

  set(kit, i, param, v) {
    const k = this.key(kit, i), now = performance.now() / 1000;
    const last = this.last.get(k);
    if (!last || last.param !== param || now - last.t > GESTURE_GAP) this.snapshot(kit, i);
    this.last.set(k, { param, t: now });
    const e = { ...this.edit(kit, i) };
    const b = this.base(kit, i), dflt = { level: 0, filter: 0, echo: 0, ...b }[param];
    if (Math.abs(v - dflt) < 1e-9) delete e[param]; else e[param] = v;
    this.store(kit, i, e);
  }

  /** Put one setting back to how the sound came. */
  resetParam(kit, i, param) {
    const e = this.edit(kit, i);
    if (e[param] == null) return false;
    this.snapshot(kit, i); this.last.delete(this.key(kit, i));
    const n = { ...e }; delete n[param];
    this.store(kit, i, n);
    return true;
  }

  /** Give the pad her own sound. auto = { start, end, volume } from the trim and normalise step. */
  async setSample(kit, i, bytes, meta, buffer, auto) {
    this.buffers.set(bytes, buffer);
    this.snapshot(kit, i); this.last.delete(this.key(kit, i));
    this.store(kit, i, { sample: { bytes, name: meta.name || '', kind: meta.kind, start: auto.start, end: auto.end, volume: auto.volume, made: Date.now() } });
  }

  undoPad(kit, i) {
    const k = this.key(kit, i), stack = this.undo.get(k);
    if (!stack?.length) return false;
    this.last.delete(k);
    this.store(kit, i, stack.pop());
    return true;
  }
  canUndo(kit, i) { return !!this.undo.get(this.key(kit, i))?.length; }

  /** Put the original back (itself undoable). */
  resetPad(kit, i) {
    if (!this.has(kit, i)) return false;
    this.snapshot(kit, i); this.last.delete(this.key(kit, i));
    this.store(kit, i, {});
    return true;
  }

  store(kit, i, e) {
    const k = this.key(kit, i);
    if (Object.keys(e).length) this.edits.set(k, e); else this.edits.delete(k);
    this.apply(kit, i);
    clearTimeout(this.saveTimers.get(k));
    this.saveTimers.set(k, setTimeout(() => {
      const cur = this.edits.get(k);
      (cur ? this.db.set(k, cur) : this.db.del(k)).catch(err => console.warn('save failed', k, err));
    }, 300));
    if (!this.persistAsked) { this.persistAsked = true; navigator.storage?.persist?.().catch(() => {}); }
  }
}

// Edit objects hold plain numbers and one sample object whose bytes never change, so a shallow copy is a safe snapshot.
function structuredCloneShallow(e) { const c = { ...e }; if (e.sample) c.sample = { ...e.sample }; return c; }
