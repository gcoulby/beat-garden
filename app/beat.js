// A project's beat: sequences A-D as a grid of steps, each a list of hits { pad (0-based), vel, nudge }.
// Demo sequences come from the project file; once she records or clears a sequence, that sequence
// is saved as her own copy (IndexedDB "pad-sampler-mine"). The project file is never changed, so
// the original is always one press away.
import { kvStore } from '../lib/kv-store.js';

const VEL = { X: 1, x: 0.78, o: 0.5 };
const UNDO_MAX = 30;

/** Project notation ("X..x o..." per pad) → steps[]. */
export function stepsFromTracks(def, spb) {
  const bars = def.bars || 1;
  const steps = [...Array(bars * spb)].map(() => []);
  for (const [key, str] of Object.entries(def.tracks || {})) {
    // "5" is pad 5 of the home bank; "bass:5" is pad 5 of the bass keys set; "1:5" pad 5 of bank +1.
    const [where, padNo] = key.includes(':') ? key.split(':') : [null, key];
    const pad = +padNo, bank = where == null ? 0 : (isNaN(+where) ? where : +where);
    const parts = str.trim().split(/\s+/);
    parts.forEach((b, bi) => {
      if (b.length !== spb) console.warn(`pad ${pad}: bar ${bi + 1} has ${b.length} steps`);
      for (let s = 0; s < spb; s++) {
        const v = VEL[b[s]];
        if (v && bi < bars) steps[bi * spb + s].push({ pad: pad - 1, vel: v, nudge: 0, ...(bank ? { bank } : {}) });
      }
    });
  }
  return steps;
}

const toEvents = steps => steps.flatMap((list, i) => list.map(h => ({ i, pad: h.pad, vel: h.vel, nudge: h.nudge || 0, ...(h.bank ? { bank: h.bank } : {}) })));
function fromEvents(events, len) {
  const steps = [...Array(len)].map(() => []);
  for (const e of events) if (e.i >= 0 && e.i < len) steps[e.i].push({ pad: e.pad, vel: e.vel, nudge: e.nudge || 0, ...(e.bank ? { bank: e.bank } : {}) });
  return steps;
}

export class Beat {
  constructor(project, sceneId) {
    this.project = project;
    this.spb = project.steps_per_bar || 16;
    this.key = `beat:${sceneId}/${project.name}`;
    this.db = kvStore('pad-sampler-mine');
    this.sequences = {};       // id → { bars, steps }; the sequencer plays these
    this.mine = new Set();     // ids she has changed
    this.undo = {};
    for (const [id, def] of Object.entries(project.sequences)) this.sequences[id] = { bars: def.bars || 1, steps: stepsFromTracks(def, this.spb) };
  }

  /** Apply her saved copy, if there is one. */
  async load() {
    const saved = await this.db.get(this.key).catch(() => null);
    for (const [id, s] of Object.entries(saved?.sequences || {})) {
      const seq = this.sequences[id];
      if (!seq) continue;
      seq.steps.splice(0, seq.steps.length, ...fromEvents(s.events, seq.steps.length));
      this.mine.add(id);
    }
  }

  /** Remember the sequence as it is now, for undo. */
  snapshot(id) {
    const st = (this.undo[id] ??= []);
    st.push({ events: toEvents(this.sequences[id].steps), mine: this.mine.has(id) });
    if (st.length > UNDO_MAX) st.shift();
  }
  canUndo(id) { return !!this.undo[id]?.length; }

  undoLast(id) {
    const snap = this.undo[id]?.pop();
    if (!snap) return false;
    this.replace(id, fromEvents(snap.events, this.sequences[id].steps.length), snap.mine);
    return true;
  }

  /** Add a hit at step i (bank 0 = home). Same pad on the same step: keep the louder one. */
  add(id, i, pad, vel, nudge, bank = 0) {
    const list = this.sequences[id].steps[i];
    const old = list.find(h => h.pad === pad && (h.bank || 0) === bank);
    let hit;
    if (old) { old.vel = Math.max(old.vel, vel); old.nudge = (old.nudge + nudge) / 2; hit = old; }
    else { hit = { pad, vel, nudge, ...(bank ? { bank } : {}) }; list.push(hit); }
    this.mine.add(id);
    this.save();
    return hit;
  }

  /** Empty the whole sequence, or one pad's hits in it. */
  clear(id, pad = null, bank = 0) {
    this.snapshot(id);
    const steps = this.sequences[id].steps;
    for (let i = 0; i < steps.length; i++) steps[i] = pad == null ? [] : steps[i].filter(h => h.pad !== pad || (h.bank || 0) !== bank);
    this.mine.add(id);
    this.save();
  }

  /** Put the demo's version of this sequence back (undoable). */
  original(id) {
    if (!this.mine.has(id)) return false;
    this.snapshot(id);
    this.replace(id, stepsFromTracks(this.project.sequences[id], this.spb), false);
    return true;
  }

  replace(id, steps, mine) {
    const seq = this.sequences[id];
    seq.steps.splice(0, seq.steps.length, ...steps);   // same array: the sequencer keeps its reference
    if (mine) this.mine.add(id); else this.mine.delete(id);
    this.save();
  }

  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const sequences = {};
      for (const id of this.mine) sequences[id] = { events: toEvents(this.sequences[id].steps) };
      (this.mine.size ? this.db.set(this.key, { version: 1, sequences }) : this.db.del(this.key))
        .catch(err => console.warn('beat not saved', err));
    }, 400);
  }
}
