// Lookahead sequencer. A worker drives the clock so a busy main thread (animation) can't starve it.
// Sequence changes wait for the end of the current bar.

const LOOKAHEAD = 0.15;   // seconds scheduled ahead
const TICK_MS = 20;

const VEL = { X: 1, x: 0.78, o: 0.5 };

export function parseSequence(seq, stepsPerBar = 16) {
  const tracks = {};
  for (const [pad, str] of Object.entries(seq.tracks)) {
    const bars = str.trim().split(/\s+/);
    const steps = [];
    bars.forEach((b, bi) => {
      if (b.length !== stepsPerBar) console.warn(`pad ${pad}: bar ${bi + 1} has ${b.length} steps`);
      for (let s = 0; s < stepsPerBar; s++) steps.push(VEL[b[s]] || 0);
    });
    tracks[+pad] = steps;
  }
  return { bars: seq.bars || 1, tracks };
}

export class Sequencer {
  constructor(engine, { getKit, onHits, onBar }) {
    this.engine = engine;
    this.getKit = getKit;
    this.onHits = onHits;       // (pads[], time, velocities[], voices[]) for animation
    this.onBar = onBar;         // (sequenceId, bar) at each bar start
    this.playing = false;
    this.muted = new Set();
    this.worker = new Worker(URL.createObjectURL(new Blob(
      [`let t=null;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),${TICK_MS})}`],
      { type: 'text/javascript' })));
    this.worker.onmessage = () => this.tick();
  }

  load(project) {
    this.project = project;
    this.bpm = project.bpm;
    this.swing = project.swing ?? 0.5;
    this.spb = project.steps_per_bar || 16;
    this.sequences = {};
    for (const [id, s] of Object.entries(project.sequences)) this.sequences[id] = parseSequence(s, this.spb);
    this.current = Object.keys(this.sequences)[0];
    this.pending = null;
  }

  get stepDur() { return 60 / this.bpm / (this.spb / 4); }

  start() {
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.bar = 0;
    this.nextTime = this.engine.now + 0.05;
    this.worker.postMessage(1);
    this.tick();
  }

  stop() {
    this.playing = false;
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

  schedule(step, time) {
    if (step === 0) {
      if (this.pending) { this.current = this.pending; this.pending = null; }
      this.onBar?.(this.current, this.bar, time);
    }
    const seq = this.sequences[this.current];
    const idx = (this.bar % seq.bars) * this.spb + step;
    const t = time + (step % 2 ? (this.swing - 0.5) * 2 * this.stepDur : 0);
    const kit = this.getKit();
    const pads = [], vels = [], voices = [];
    for (const [pad, steps] of Object.entries(seq.tracks)) {
      const v = steps[idx];
      if (!v || this.muted.has(+pad)) continue;
      voices.push(this.engine.play(kit, +pad - 1, t, v));
      pads.push(+pad - 1); vels.push(v);
    }
    if (pads.length) this.onHits?.(pads, t, vels, voices);
  }
}
