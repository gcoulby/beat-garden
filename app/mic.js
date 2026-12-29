// Microphone takes. arm() opens the mic and keeps a short pre-roll; take() starts keeping audio;
// finish() returns the raw take. The mic closes again a while after the last use.
// Nothing recorded leaves the browser.
import { analyse, matchGain } from '../lib/loudness.js';

const PREROLL = 0.12;     // seconds kept from before the pad hit
const MAX_TAKE = 8;       // seconds
const CLOSE_AFTER = 25000;
const WORKLET = `class Grab extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const x = inputs[0] && inputs[0][0];
    if (x) for (let i = 0; i < x.length; i++) { this.b[this.n++] = x[i]; if (this.n === 1024) { this.port.postMessage(this.b.slice()); this.n = 0; } }
    return true;
  }
}
registerProcessor('grab', Grab);`;

export class Mic {
  constructor(ctx) {
    this.ctx = ctx;
    this.level = 0;          // 0..1, for the picture
    this.state = 'off';      // off | armed | taking
    this.chunks = [];
    this.pre = [];
    this.onAutoStop = null;
  }

  async open() {
    if (this.node) return;
    this.opening ??= (async () => {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
      if (!this.moduleLoaded) {
        await this.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })));
        this.moduleLoaded = true;
      }
      this.src = this.ctx.createMediaStreamSource(this.stream);
      this.node = new AudioWorkletNode(this.ctx, 'grab');
      const sink = this.ctx.createGain(); sink.gain.value = 0;   // keep the node pulled, silently
      this.src.connect(this.node).connect(sink).connect(this.ctx.destination);
      this.node.port.onmessage = e => this.chunk(e.data);
    })().finally(() => { this.opening = null; });
    return this.opening;
  }

  close() {
    clearTimeout(this.closeTimer);
    this.stream?.getTracks().forEach(t => t.stop());
    this.src?.disconnect(); this.node?.disconnect();
    this.stream = this.src = this.node = null;
    this.state = 'off'; this.level = 0;
  }

  chunk(x) {
    let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    const rms = Math.sqrt(s / x.length);
    this.level = Math.max(rms * 4, this.level * 0.8);
    if (this.state === 'armed') {
      this.pre.push(x);
      const keep = Math.ceil(PREROLL * this.ctx.sampleRate / x.length);
      while (this.pre.length > keep) this.pre.shift();
    } else if (this.state === 'taking') {
      this.chunks.push(x);
      if (this.chunks.length * x.length >= MAX_TAKE * this.ctx.sampleRate) this.onAutoStop?.();
    }
  }

  /** Get ready (asks for the microphone the first time). */
  async arm() {
    clearTimeout(this.closeTimer);
    this.state = 'armed'; this.pre = []; this.chunks = [];
    await this.open();
  }

  take() {
    if (this.state === 'off') return;
    this.chunks = this.pre.slice(); this.pre = [];
    this.state = 'taking';
  }

  /** Stop. Returns Float32Array of the take, or null if there wasn't one. */
  finish() {
    const had = this.state === 'taking';
    const chunks = this.chunks;
    this.state = 'off'; this.chunks = []; this.pre = []; this.level = 0;
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.close(), CLOSE_AFTER);
    if (!had || !chunks.length) return null;
    const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
    let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }
}

/**
 * Trim silence and normalise as settings: → { start, end, volume } or null if it is silent.
 * `kitGain` is the kit's makeup gain, so the pad lands at the same loudness as the others.
 */
export function autoSettings(buffer, kitGain = 1) {
  const fs = buffer.sampleRate, n = buffer.length;
  const chans = [...Array(buffer.numberOfChannels)].map((_, c) => buffer.getChannelData(c));
  let peak = 0;
  for (const x of chans) for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; }
  if (peak < 0.004) return null;
  // Room noise sits well above -45 dB on a laptop mic, so trim against the take's own noise floor.
  const win = Math.max(1, Math.round(fs * 0.01));
  const env = [];
  for (let s = 0; s < n; s += win) {
    let m = 0;
    for (const x of chans) for (let i = s; i < Math.min(n, s + win); i++) m = Math.max(m, Math.abs(x[i]));
    env.push(m);
  }
  const sorted = [...env].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const tStart = Math.max(peak * 0.06, floor * 3), tEnd = Math.max(peak * 0.02, floor * 2);
  let first = env.findIndex(v => v > tStart); if (first < 0) first = 0;
  let last = env.length - 1; while (last > first && env[last] < tEnd) last--;
  const start = Math.max(0, first * win / fs - 0.012);
  const end = Math.min(buffer.duration, (last + 1) * win / fs + 0.08);
  const { lufs } = analyse(buffer);
  let volume = matchGain(lufs) / kitGain;
  volume = Math.min(volume, 0.95 / (peak * kitGain), 16);
  return { start, end, volume };
}
