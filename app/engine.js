// Audio engine: preloaded, decoded kits; one-shot voices with choke groups; a safety limiter.
// Audio comes first: play() is called before any animation work.

const velCurve = vel => 0.2 + 0.8 * vel ** 1.4;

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

  setTempo(bpm) { this.bpm = bpm; this.delay.delayTime.setTargetAtTime(0.75 * 60 / bpm, this.ctx.currentTime, 0.05); }

  get running() { return this.ctx.state === 'running'; }
  resume() { return this.ctx.resume(); }
  get now() { return this.ctx.currentTime; }
  /** Seconds between a scheduled time and when it is heard. */
  get latency() { return (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0); }

  /**
   * `track` (optional) counts the audio files, { id, total, done, onChange }, for a loading bar. Its id
   * groups the files in the fetch queue, so the scene she is waiting for can go first (see `urgent`).
   */
  async loadKit(url, track, getBytes = u => this.fetchBytes(u, track?.id)) {
    const kit = await (await fetch(url)).json();
    const base = url.slice(0, url.lastIndexOf('/') + 1);
    return this.loadKitFrom(kit, (name, retry) => getBytes(base + name, retry), track);
  }

  /**
   * Audio files go through one queue, a few at a time, so hundreds of background requests never stall the
   * scene she is waiting for: files of the `urgent` group jump the queue, the rest go in order.
   */
  fetchBytes(url, group) {
    this._queue ??= []; this._running ??= 0;
    return new Promise((resolve, reject) => { this._queue.push({ url, group, resolve, reject }); this._pump(); });
  }
  _pump() {
    while (this._running < 8 && this._queue.length) {
      let i = this.urgent != null ? this._queue.findIndex(q => q.group === this.urgent) : -1;
      if (i < 0) i = 0;
      const job = this._queue.splice(i, 1)[0];
      this._running++;
      fetch(job.url).then(r => { if (!r.ok) throw new Error(`${r.status} ${job.url}`); return r.arrayBuffer(); })
        .then(job.resolve, job.reject)
        .finally(() => { this._running--; this._pump(); });
    }
  }

  /** A kit from its kit.json and a way to get each file's bytes (fetch, or a downloaded zip). */
  async loadKitFrom(kit, getFile, track) {
    kit.gain = 10 ** ((kit.makeup_db || 0) / 20);
    if (track) {
      track.total += [kit.pads, ...Object.values(kit.sets || {}).map(s => s.pads)].flat().filter(p => p.file).length;
      track.onChange?.();
    }
    const decodePads = async pads => {
      const byPad = Array(16).fill(null);
      await Promise.all(pads.map(async p => {
        if (p.file) {
          // A file that will not decode (from a pack) gets one more try straight from the network.
          p.buffer = await this.ctx.decodeAudioData(await getFile(p.file))
            .catch(async e => { console.warn('decode', p.file, e); return this.ctx.decodeAudioData(await getFile(p.file, true)); });
          p.end = Math.min(p.end ?? p.buffer.duration, p.buffer.duration);
          if (track) { track.done++; track.onChange?.(); }
        }
        byPad[p.pad - 1] = p;
      }));
      return byPad;
    };
    kit.byPad = await decodePads(kit.pads);
    // Keys sets: each is a kit of its own (16 notes of the scale), sharing the kit's level.
    kit.setKits = {};
    for (const [slot, set] of Object.entries(kit.sets || {})) {
      kit.setKits[slot] = { name: `${kit.name}: ${set.name}`, slot, icon: set.icon, gain: kit.gain, byPad: await decodePads(set.pads), parent: kit };
    }
    return kit;
  }

  async loadBuffer(url, getBytes) {
    return this.ctx.decodeAudioData(getBytes ? await getBytes(url) : await (await fetch(url)).arrayBuffer());
  }

  /**
   * Play pad index 0..15 of kit at time `when` (0 = now), velocity 0..1.
   * Pad fields used: buffer, start, end (s), pitch (st), volume, level (dB), filter (-1 low-pass … 0 off … 1 high-pass), echo (0..1 send).
   * A pad with `phrase` plays its notes from one of the kit's keys sets, timed to the current tempo.
   */
  play(kit, i, when = 0, vel = 1) {
    const p = kit?.byPad[i];
    if (!p) return null;
    const t = Math.max(when, this.ctx.currentTime);
    if (p.phrase && !p.buffer) return this.playPhrase(kit, p, t, vel);
    if (!p.buffer) return null;
    if (p.choke) this.choke(p.choke, t);
    return this.voice({
      buffer: p.buffer, t, trig: t, rate: 2 ** ((p.pitch || 0) / 12), start: p.start, end: p.end,
      gain: (p.volume ?? 1) * 10 ** ((p.level || 0) / 20) * kit.gain * velCurve(vel), filter: p.filter, echo: p.echo, choke: p.choke,
    });
  }

  playPhrase(kit, p, t, vel) {
    const ph = p.phrase, set = (kit.setKits || kit.parent?.setKits)?.[ph.set];
    if (!set) return null;
    if (p.choke) this.choke(p.choke, t);
    const beat = 60 / (this.bpm || 80);
    let first = null;
    for (const [b, n, v, hold] of ph.events) {
      // The set pad nearest the note, pitched the rest of the way (sets are a scale, so usually exact).
      let q = null;
      for (const s of set.byPad) if (s?.buffer && s.note != null && (!q || Math.abs(s.note - n) < Math.abs(q.note - n))) q = s;
      if (!q) continue;
      const voice = this.voice({
        buffer: q.buffer, t: t + b * beat, trig: t, rate: 2 ** ((n - q.note + (q.pitch || 0) + (p.pitch || 0)) / 12), start: q.start, end: q.end,
        gain: (p.volume ?? 1) * (q.volume ?? 1) * 10 ** (((p.level || 0) + (q.level || 0)) / 20) * kit.gain * velCurve((v ?? ph.vel ?? 0.7) * vel),
        filter: p.filter, echo: p.echo, choke: p.choke, hold: (hold ?? ph.holdBeats ?? 1) * beat, release: ph.release ?? 0.4,
      });
      first ??= voice;
    }
    return first;
  }

  /** One sample voice: envelope (no clicks at trims, optional hold + release), filter, level, echo send. */
  voice({ buffer, t, trig, rate = 1, start = 0, end, gain, filter = 0, echo = 0, choke, hold, release = 0.3 }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    start = Math.max(0, start || 0);
    let dur = Math.max(0.005, Math.min(end ?? buffer.duration, buffer.duration) - start);
    if (hold != null) dur = Math.min(dur, (hold + release) * rate);
    const out = dur / rate;
    const env = ctx.createGain();
    const fi = start > 0.0005 ? 0.002 : 0;
    env.gain.setValueAtTime(fi ? 0 : 1, t);
    if (fi) env.gain.linearRampToValueAtTime(1, t + fi);
    if (hold != null && hold < out) {
      env.gain.setValueAtTime(1, t + hold);
      env.gain.linearRampToValueAtTime(0, t + Math.min(out, hold + release));
    } else {
      const fo = Math.min(0.006, out / 3);
      env.gain.setValueAtTime(1, t + out - fo);
      env.gain.linearRampToValueAtTime(0, t + out);
    }
    let node = src.connect(env);
    if (Math.abs(filter) > 0.01) {
      const bq = ctx.createBiquadFilter();
      if (filter < 0) { bq.type = 'lowpass'; bq.frequency.value = 18000 * (220 / 18000) ** -filter; bq.Q.value = 0.9; }
      else { bq.type = 'highpass'; bq.frequency.value = 30 * (3000 / 30) ** filter; bq.Q.value = 0.8; }
      node = node.connect(bq);
    }
    const g = ctx.createGain();
    g.gain.value = gain;
    node.connect(g).connect(this.master);
    if (echo > 0.005) { const send = ctx.createGain(); send.gain.value = echo; g.connect(send).connect(this.echoIn); }
    src.start(t, start, dur);
    const v = { src, g, choke, t, trig: trig ?? t, rate, start, end: start + dur };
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
      if (v.choke !== group || v.trig >= t || v.choked) continue;   // by trigger time: cuts a phrase's later notes too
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
