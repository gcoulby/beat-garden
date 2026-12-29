// Lookahead sequencer. A worker drives the clock so a busy main thread (animation) can't starve it.
// Sequence changes wait for the end of the current bar.
// Sequences are grids of steps, each a list of hits { pad (0-based), vel, nudge (fraction of a step), bank? },
// shared with Beat so recording changes what plays straight away.

const LOOKAHEAD = 0.15;   // seconds scheduled ahead
const TICK_MS = 20;
const LOG_STEPS = 64;

/** Mute id for pad i (0-based) of a bank (number, 0 = home) or keys set ("bass"). Home: 1-16. */
export const muteKey = (b, i) => (typeof b === 'string' ? `${b}:${i + 1}` : (b || 0) * 16 + i + 1);

export class Sequencer {
  constructor(engine, { getKit, onHits, onBar }) {
    this.engine = engine;
    this.getKit = getKit;
    this.onHits = onHits;       // (pads[], time, velocities[], voices[], banks[]) for animation
    this.onBar = onBar;         // (sequenceId, bar, time) at each bar start
    this.playing = false;
    this.muted = new Set();     // bank * 16 + pad + 1 (home bank: 1-16)
    this.log = [];              // recently scheduled steps: { time, i, id }
    this.worker = new Worker(URL.createObjectURL(new Blob(
      [`let t=null;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),${TICK_MS})}`],
      { type: 'text/javascript' })));
    this.worker.onmessage = () => this.tick();
  }

  /** sequences: { id: { bars, steps } } (see Beat). */
  load(project, sequences) {
    this.project = project;
    this.bpm = project.bpm;
    this.swing = project.swing ?? 0.5;
    this.spb = project.steps_per_bar || 16;
    this.sequences = sequences;
    this.current = Object.keys(sequences)[0];
    this.pending = null;
  }

  /**
   * Change to another beat. Stopped: now. Playing: at the start of the next bar, where
   * onSwap() runs just before the first step of the new beat is scheduled.
   */
  swap(project, sequences, onSwap) {
    if (!this.playing) { this.swapping = null; this.load(project, sequences); onSwap?.(); return; }
    this.swapping = { project, sequences, onSwap };
  }

  get stepDur() { return 60 / this.bpm / (this.spb / 4); }
  swingOffset(step) { return step % 2 ? (this.swing - 0.5) * 2 * this.stepDur : 0; }

  start() {
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.bar = 0;
    this.log = [];
    this.nextTime = this.engine.now + 0.05;
    this.worker.postMessage(1);
    this.tick();
  }

  stop() {
    this.playing = false;
    if (this.swapping) { const w = this.swapping; this.swapping = null; this.load(w.project, w.sequences); w.onSwap?.(); }
    this.worker.postMessage(0);
    this.engine.stopAll();
  }

  /** Switch sequence at the end of the bar (immediately if stopped). */
  select(id) {
    if (!this.sequences[id]) return;
    if (!this.playing) { this.current = id; this.pending = null; }
    else this.pending = id === this.current ? null : id;
  }

  toggleMute(pad) { if (this.muted.has(pad)) this.muted.delete(pad); else this.muted.add(pad); }

  tick() {
    if (!this.playing) return;
    const horizon = this.engine.now + LOOKAHEAD;
    while (this.nextTime < horizon) {
      this.schedule(this.step, this.nextTime);
      this.nextTime += this.stepDur;
      if (++this.step >= this.spb) { this.step = 0; this.bar++; }
    }
  }

  /** Index into the current sequence of the next step to be scheduled. */
  nextIndex() {
    const id = this.step === 0 && this.pending ? this.pending : this.current;
    return { id, i: (this.bar % this.sequences[id].bars) * this.spb + this.step };
  }

  schedule(step, time) {
    const first = !this.log.length;
    if (step === 0 && this.swapping) {
      const w = this.swapping;
      this.swapping = null;
      this.load(w.project, w.sequences);
      this.bar = 0;
      w.onSwap?.();
    }
    if (step === 0) {
      if (this.pending) { this.current = this.pending; this.pending = null; }
      this.onBar?.(this.current, this.bar, time);
    }
    const seq = this.sequences[this.current];
    const i = (this.bar % seq.bars) * this.spb + step;
    this.log.push({ time, i, id: this.current });
    if (this.log.length > LOG_STEPS) this.log.shift();
    const dur = this.stepDur, base = time + this.swingOffset(step);
    const out = { pads: [], vels: [], voices: [], banks: [] };
    // This step's hits, except early ones (negative nudge): the step before already played those.
    for (const h of seq.steps[i]) if ((h.nudge || 0) >= 0 || first) this.fire(h, Math.max(time, base + (h.nudge || 0) * dur), out);
    // The next step's early hits, which sound before that step starts.
    const n = this.peekNext(step);
    const nBase = time + dur + this.swingOffset(n.step);
    for (const h of this.sequences[n.id].steps[n.i]) if ((h.nudge || 0) < 0) this.fire(h, nBase + h.nudge * dur, out);
    if (out.pads.length) this.onHits?.(out.pads, base, out.vels, out.voices, out.banks);
  }

  fire(h, t, out) {
    if (h.skip) { h.skip = false; return; }               // just recorded: she already heard it live
    const b = h.bank || 0;
    if (this.muted.has(muteKey(b, h.pad))) return;
    out.voices.push(this.engine.play(this.getKit(b), h.pad, t, h.vel));
    out.pads.push(h.pad); out.vels.push(h.vel); out.banks.push(b);
  }

  /** The step after `step` (in the bar now playing): which sequence, index and step-in-bar. */
  peekNext(step) {
    if (step + 1 < this.spb) {
      const seq = this.sequences[this.current];
      return { id: this.current, i: (this.bar % seq.bars) * this.spb + step + 1, step: step + 1 };
    }
    const id = this.pending || this.current;
    return { id, i: ((this.bar + 1) % this.sequences[id].bars) * this.spb, step: 0 };
  }

  /**
   * Where a hit heard at audio time T belongs: the nearest step of the swung grid, in the sequence
   * that was playing there. strength 1 = hard quantise, 0 = keep her timing exactly.
   * → { id, i, nudge, ahead } or null. `ahead`: that step hasn't been scheduled yet this pass.
   */
  locate(T, strength = 0.75) {
    if (!this.playing) return null;
    const cands = this.log.slice(-6).map(e => ({ id: e.id, i: e.i, grid: e.time + this.swingOffset(e.i % this.spb), ahead: false }));
    const n = this.nextIndex();
    cands.push({ id: n.id, i: n.i, grid: this.nextTime + this.swingOffset(this.step), ahead: true });
    let best = cands[0];
    for (const c of cands) if (Math.abs(T - c.grid) < Math.abs(T - best.grid)) best = c;
    const nudge = Math.max(-0.45, Math.min(0.45, (T - best.grid) / this.stepDur * (1 - strength)));
    return { id: best.id, i: best.i, nudge, ahead: best.ahead };
  }
}
