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
    // Echo bus: dotted-eighth delay, darkening repeats.
    const c = this.ctx;
    this.echoIn = c.createGain();
    this.delay = c.createDelay(3);
    const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3200;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
    this.feedback = c.createGain(); this.feedback.gain.value = 0.42;
    const wet = c.createGain(); wet.gain.value = 0.7;
    this.echoIn.connect(this.delay).connect(tone).connect(hp).connect(this.feedback).connect(this.delay);
    hp.connect(wet).connect(this.master);
    this.setTempo(80);
  }

  setTempo(bpm) { this.delay.delayTime.setTargetAtTime(0.75 * 60 / bpm, this.ctx.currentTime, 0.05); }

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

  /**
   * Play pad index 0..15 of kit at time `when` (0 = now), velocity 0..1.
   * Pad fields used: buffer, start, end (s), pitch (st), volume, level (dB), filter (-1 low-pass … 0 off … 1 high-pass), echo (0..1 send).
   */
  play(kit, i, when = 0, vel = 1) {
    const p = kit?.byPad[i];
    if (!p?.buffer) return null;
    const ctx = this.ctx;
    const t = Math.max(when, ctx.currentTime);
    if (p.choke) this.choke(p.choke, t);
    const src = ctx.createBufferSource();
    src.buffer = p.buffer;
    const rate = 2 ** ((p.pitch || 0) / 12);
    src.playbackRate.value = rate;
    const start = Math.max(0, p.start || 0);
    const dur = Math.max(0.005, Math.min(p.end ?? p.buffer.duration, p.buffer.duration) - start);
    const out = dur / rate;
    // Envelope: no clicks where a trim cuts into the sound.
    const env = ctx.createGain();
    const fi = start > 0.0005 ? 0.002 : 0, fo = Math.min(0.006, out / 3);
    env.gain.setValueAtTime(fi ? 0 : 1, t);
    if (fi) env.gain.linearRampToValueAtTime(1, t + fi);
    env.gain.setValueAtTime(1, t + out - fo);
    env.gain.linearRampToValueAtTime(0, t + out);
    let node = src.connect(env);
    const f = p.filter || 0;
    if (Math.abs(f) > 0.01) {
      const bq = ctx.createBiquadFilter();
      if (f < 0) { bq.type = 'lowpass'; bq.frequency.value = 18000 * (220 / 18000) ** -f; bq.Q.value = 0.9; }
      else { bq.type = 'highpass'; bq.frequency.value = 30 * (3000 / 30) ** f; bq.Q.value = 0.8; }
      node = node.connect(bq);
    }
    const g = ctx.createGain();
    g.gain.value = (p.volume ?? 1) * 10 ** ((p.level || 0) / 20) * kit.gain * (0.2 + 0.8 * vel ** 1.4);
    node.connect(g).connect(this.master);
    if (p.echo > 0.005) { const send = ctx.createGain(); send.gain.value = p.echo; g.connect(send).connect(this.echoIn); }
    src.start(t, start, dur);
    const v = { src, g, choke: p.choke, t, rate, start, end: start + dur };
    this.voices.push(v);
    src.onended = () => { const k = this.voices.indexOf(v); if (k >= 0) this.voices.splice(k, 1); };
    return v;
  }

  /** Fade one voice out now. */
  release(v, fade = 0.03) {
    if (!v || v.choked) return;
    v.choked = true;
    const t = this.ctx.currentTime;
    v.g.gain.setTargetAtTime(0, t, fade / 3);
    try { v.src.stop(t + fade * 3); } catch { /* ignore */ }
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
