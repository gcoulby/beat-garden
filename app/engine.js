// Audio engine: preloaded, decoded kits; one-shot voices with choke groups; a safety limiter.
// Audio comes first: play() is called before any animation work.

export class Engine {
  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 2; limiter.ratio.value = 12;
    limiter.attack.value = 0.002; limiter.release.value = 0.15;
    this.master.connect(limiter).connect(this.ctx.destination);
    this.voices = [];
  }

  get running() { return this.ctx.state === 'running'; }
  resume() { return this.ctx.resume(); }
  get now() { return this.ctx.currentTime; }
  /** Seconds between a scheduled time and when it is heard. */
  get latency() { return (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0); }

  async loadKit(url) {
    const kit = await (await fetch(url)).json();
    const base = url.slice(0, url.lastIndexOf('/') + 1);
    kit.gain = 10 ** ((kit.makeup_db || 0) / 20);
    const byPad = Array(16).fill(null);
    await Promise.all(kit.pads.map(async p => {
      const ab = await (await fetch(base + p.file)).arrayBuffer();
      p.buffer = await this.ctx.decodeAudioData(ab);
      p.end = Math.min(p.end ?? p.buffer.duration, p.buffer.duration);
      byPad[p.pad - 1] = p;
    }));
    kit.byPad = byPad;
    return kit;
  }

  async loadBuffer(url) {
    return this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  }

  /** Play pad index 0..15 of kit at time `when` (0 = now), velocity 0..1. */
  play(kit, i, when = 0, vel = 1) {
    const p = kit?.byPad[i];
    if (!p?.buffer) return;
    const ctx = this.ctx;
    const t = Math.max(when, ctx.currentTime);
    if (p.choke) this.choke(p.choke, t);
    const src = ctx.createBufferSource();
    src.buffer = p.buffer;
    src.playbackRate.value = 2 ** ((p.pitch || 0) / 12);
    const g = ctx.createGain();
    g.gain.value = (p.volume ?? 1) * kit.gain * (0.2 + 0.8 * vel ** 1.4);
    src.connect(g).connect(this.master);
    const start = p.start || 0;
    src.start(t, start, Math.max(0.005, p.end - start));
    const v = { src, g, choke: p.choke, t };
    this.voices.push(v);
    src.onended = () => { const k = this.voices.indexOf(v); if (k >= 0) this.voices.splice(k, 1); };
  }

  playBuffer(buffer, gain = 1, when = 0) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start(Math.max(when, this.ctx.currentTime));
  }

  /** Fade out voices in a choke group that started before t. */
  choke(group, t) {
    for (const v of this.voices) {
      if (v.choke !== group || v.t >= t || v.choked) continue;
      v.choked = true;
      v.g.gain.setTargetAtTime(0, t, 0.015);
      try { v.src.stop(t + 0.12); } catch { /* already stopping */ }
    }
  }

  /** Gently stop everything (used by stop). */
  stopAll(fade = 0.08) {
    const t = this.ctx.currentTime;
    for (const v of this.voices) {
      v.g.gain.setTargetAtTime(0, t, fade / 3);
      try { v.src.stop(t + fade * 2); } catch { /* ignore */ }
    }
  }
}
