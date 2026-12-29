// Offline audio helpers for the kit builder (Node, no dependencies).
// Audio is { rate, ch: [Float32Array, ...] }.

// ---------------------------------------------------------------- WAV
export function readWav(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const str = (o, n) => String.fromCharCode(...buf.subarray(o, o + n));
  if (str(0, 4) !== 'RIFF' || str(8, 4) !== 'WAVE') throw new Error('not a WAV file');
  let p = 12, fmt = null, data = null;
  while (p + 8 <= buf.length) {
    const id = str(p, 4), size = dv.getUint32(p + 4, true), body = p + 8;
    if (id === 'fmt ') {
      let tag = dv.getUint16(body, true);
      const channels = dv.getUint16(body + 2, true), rate = dv.getUint32(body + 4, true), bits = dv.getUint16(body + 14, true);
      if (tag === 0xFFFE && size >= 40) tag = dv.getUint16(body + 24, true);
      fmt = { tag, channels, rate, bits };
    } else if (id === 'data') {
      data = { off: body, size: Math.min(size, buf.length - body) };
    }
    p = body + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('WAV missing fmt or data');
  const { tag, channels, rate, bits } = fmt;
  const bps = bits / 8, frames = Math.floor(data.size / (bps * channels));
  const ch = [...Array(channels)].map(() => new Float32Array(frames));
  let o = data.off;
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < channels; c++) {
      let v;
      if (tag === 3) v = bits === 64 ? dv.getFloat64(o, true) : dv.getFloat32(o, true);
      else if (bits === 8) v = (dv.getUint8(o) - 128) / 128;
      else if (bits === 16) v = dv.getInt16(o, true) / 32768;
      else if (bits === 24) { let x = dv.getUint8(o) | (dv.getUint8(o + 1) << 8) | (dv.getUint8(o + 2) << 16); if (x & 0x800000) x -= 0x1000000; v = x / 8388608; }
      else v = dv.getInt32(o, true) / 2147483648;
      ch[c][f] = v;
      o += bps;
    }
  }
  return { rate, ch, bits };
}

/** 16-bit PCM with TPDF dither. */
export function writeWav16(a) {
  const n = a.ch[0].length, nc = a.ch.length;
  const out = Buffer.alloc(44 + n * nc * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * nc * 2, 4); out.write('WAVE', 8);
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(nc, 22);
  out.writeUInt32LE(a.rate, 24); out.writeUInt32LE(a.rate * nc * 2, 28); out.writeUInt16LE(nc * 2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(n * nc * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    const d = (Math.random() - Math.random()) / 32768;
    const s = Math.max(-1, Math.min(1, a.ch[c][i] + d));
    out.writeInt16LE(Math.round(s * 32767), o); o += 2;
  }
  return out;
}

// ---------------------------------------------------------------- basic ops
export const len = a => a.ch[0].length;
export const dur = a => len(a) / a.rate;
export function silence(rate, seconds, channels = 1) {
  const n = Math.max(1, Math.round(rate * seconds));
  return { rate, ch: [...Array(channels)].map(() => new Float32Array(n)) };
}
export function toChannels(a, nc) {
  if (a.ch.length === nc) return a;
  if (nc === 1) { const m = new Float32Array(len(a)); for (const c of a.ch) for (let i = 0; i < m.length; i++) m[i] += c[i] / a.ch.length; return { rate: a.rate, ch: [m] }; }
  return { rate: a.rate, ch: [...Array(nc)].map((_, k) => a.ch[k % a.ch.length].slice()) };
}
export function peak(a) { let p = 0; for (const c of a.ch) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > p) p = v; } return p; }
export function gain(a, g) { for (const c of a.ch) for (let i = 0; i < c.length; i++) c[i] *= g; return a; }
export const dbToGain = db => 10 ** (db / 20);

/** Mix src into dst at time t (s) with gain and constant-power pan (-1..1). dst must be stereo or mono. */
export function mixInto(dst, src, t, g = 1, pan = 0) {
  const off = Math.round(t * dst.rate);
  const n = Math.min(len(src), len(dst) - off);
  if (n <= 0) return;
  if (dst.ch.length === 1) {
    const s = toChannels(src, 1).ch[0], d = dst.ch[0];
    for (let i = 0; i < n; i++) d[off + i] += s[i] * g;
    return;
  }
  const a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * Math.SQRT2, gr = Math.sin(a) * Math.SQRT2;
  const L = src.ch[0], R = src.ch[1] || src.ch[0];
  for (let i = 0; i < n; i++) { dst.ch[0][off + i] += L[i] * g * gl; dst.ch[1][off + i] += R[i] * g * gr; }
}

/** Cut [start, start+length) seconds, with fades (s). */
export function cut(a, start, length, fadeIn = 0.002, fadeOut = 0.05) {
  const s = Math.max(0, Math.round(start * a.rate));
  const e = Math.min(len(a), length == null ? len(a) : s + Math.round(length * a.rate));
  const out = { rate: a.rate, ch: a.ch.map(c => c.slice(s, e)) };
  fade(out, fadeIn, fadeOut);
  return out;
}
export function fade(a, fadeIn, fadeOut) {
  const n = len(a), fi = Math.min(n, Math.round(fadeIn * a.rate)), fo = Math.min(n, Math.round(fadeOut * a.rate));
  for (const c of a.ch) {
    for (let i = 0; i < fi; i++) c[i] *= i / fi;
    for (let i = 0; i < fo; i++) c[n - 1 - i] *= Math.sin((i / fo) * Math.PI / 2) ** 2;
  }
  return a;
}
/** Release envelope: hold until t, then exponential-ish fade over r seconds; truncate after. */
export function release(a, t, r) {
  const s = Math.round(t * a.rate), e = Math.min(len(a), s + Math.round(r * a.rate));
  for (const c of a.ch) {
    for (let i = s; i < e; i++) { const x = (i - s) / (e - s); c[i] *= (1 - x) ** 2; }
    c.fill(0, e);
  }
  return { rate: a.rate, ch: a.ch.map(c => c.slice(0, e)) };
}

/** First sample above thresholdDb re peak. */
export function onset(a, thresholdDb = -40) {
  const t = peak(a) * dbToGain(thresholdDb);
  for (let i = 0; i < len(a); i++) for (const c of a.ch) if (Math.abs(c[i]) > t) return i / a.rate;
  return 0;
}
/** Trim the silent tail below thresholdDb re peak. */
export function trimTail(a, thresholdDb = -60, pad = 0.02) {
  const t = peak(a) * dbToGain(thresholdDb);
  let last = 0;
  for (let i = len(a) - 1; i >= 0 && !last; i--) for (const c of a.ch) if (Math.abs(c[i]) > t) { last = i; break; }
  const e = Math.min(len(a), last + Math.round(pad * a.rate));
  return fade({ rate: a.rate, ch: a.ch.map(c => c.slice(0, e)) }, 0, Math.min(pad, e / a.rate));
}

// ---------------------------------------------------------------- filters
function biquadRun(x, b0, b1, b2, a1, a2) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; x[i] = v; }
}
export function lowpass(a, f, q = 0.707) {
  const w = 2 * Math.PI * f / a.rate, al = Math.sin(w) / (2 * q), cw = Math.cos(w), a0 = 1 + al;
  for (const c of a.ch) biquadRun(c, (1 - cw) / 2 / a0, (1 - cw) / a0, (1 - cw) / 2 / a0, -2 * cw / a0, (1 - al) / a0);
  return a;
}
export function highpass(a, f, q = 0.707) {
  const w = 2 * Math.PI * f / a.rate, al = Math.sin(w) / (2 * q), cw = Math.cos(w), a0 = 1 + al;
  for (const c of a.ch) biquadRun(c, (1 + cw) / 2 / a0, -(1 + cw) / a0, (1 + cw) / 2 / a0, -2 * cw / a0, (1 - al) / a0);
  return a;
}

// ---------------------------------------------------------------- resampling
// Windowed-sinc (Blackman, 32 taps). ratio = output samples per input sample... expressed as `step`:
// each output sample advances `step` input samples. step = srcRate/outRate * 2^(semitones/12).
const TAPS = 16;
export function resample(a, outRate, semitones = 0) {
  const step = (a.rate / outRate) * 2 ** (semitones / 12);
  const fc = Math.min(1, 1 / step);                       // anti-alias when reading faster
  const nOut = Math.floor((len(a) - 1) / step);
  const out = { rate: outRate, ch: a.ch.map(() => new Float32Array(nOut)) };
  for (let k = 0; k < a.ch.length; k++) {
    const x = a.ch[k], y = out.ch[k], N = x.length;
    for (let i = 0; i < nOut; i++) {
      const pos = i * step, i0 = Math.floor(pos), frac = pos - i0;
      let s = 0, wsum = 0;
      for (let j = -TAPS + 1; j <= TAPS; j++) {
        const idx = i0 + j;
        if (idx < 0 || idx >= N) continue;
        const t = j - frac;
        const sinc = t === 0 ? 1 : Math.sin(Math.PI * fc * t) / (Math.PI * fc * t);
        const wn = 0.42 + 0.5 * Math.cos(Math.PI * t / TAPS) + 0.08 * Math.cos(2 * Math.PI * t / TAPS);
        const w = sinc * wn;
        s += x[idx] * w; wsum += w;
      }
      y[i] = wsum ? s / wsum : 0;
    }
  }
  return out;
}

// ---------------------------------------------------------------- pitch (YIN)
/** Fundamental in Hz from a window starting `at` seconds after onset; null if unclear. */
export function detectPitch(a, { at = 0.08, minHz = 35, maxHz = 2000 } = {}) {
  const m = toChannels(a, 1).ch[0];
  const start = Math.round((onset(a) + at) * a.rate);
  const W = Math.min(8192, Math.round(a.rate / minHz) * 3);
  if (start + 2 * W > m.length) return null;
  const tauMax = Math.min(W, Math.round(a.rate / minHz)), tauMin = Math.max(2, Math.floor(a.rate / maxHz));
  const d = new Float64Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const v = m[start + i] - m[start + i + tau]; s += v * v; }
    d[tau] = s;
  }
  let run = 0;
  const cm = new Float64Array(tauMax + 1); cm[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = d[tau] * tau / (run || 1); }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (cm[t] < 0.15) { while (t + 1 <= tauMax && cm[t + 1] < cm[t]) t++; tau = t; break; }
  }
  if (tau < 0) { let best = Infinity; for (let t = tauMin; t <= tauMax; t++) if (cm[t] < best) { best = cm[t]; tau = t; } if (best > 0.4) return null; }
  const a0 = cm[tau - 1] ?? cm[tau], b0 = cm[tau], c0 = cm[tau + 1] ?? cm[tau];
  const shift = (a0 - c0) / (2 * (a0 - 2 * b0 + c0) || 1);
  return a.rate / (tau + (isFinite(shift) ? shift : 0));
}
export const hzToMidi = hz => 69 + 12 * Math.log2(hz / 440);
export const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** "F#3", "bb1", "Eb4" → MIDI (C4 = 60) */
export function noteToMidi(name) {
  const m = /^([a-gA-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error('bad note ' + name);
  return 12 * (+m[3] + 1) + NOTE[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
