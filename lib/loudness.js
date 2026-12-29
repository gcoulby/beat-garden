// Loudness and auto-trim for one-shots and phrases.
// Loudness: K-weighted (ITU-R BS.1770 filters) maximum momentary loudness over 400 ms windows,
// so a short drum hit and a long pad are judged by their loudest moment. Not gated, not certified.

export const TARGET_LUFS = -14;

function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

function kWeight(x, fs) {
  // High shelf (+4 dB above ~1.7 kHz)
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan(Math.PI * f0 / fs);
  const Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const s = biquad(x, (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0,
    2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
  // High pass (~38 Hz)
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan(Math.PI * f0 / fs);
  a0 = 1 + K / Q + K * K;
  return biquad(s, 1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
}

/**
 * → { lufs, peak, start, end } (times in seconds)
 * Analyses at most the first 30 s.
 */
export function analyse(buffer) {
  const fs = buffer.sampleRate;
  const n = Math.min(buffer.length, Math.floor(fs * 30));
  const chans = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c).subarray(0, n));

  let peak = 0;
  for (const x of chans) for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; }

  // Momentary loudness
  const win = Math.min(n, Math.round(fs * 0.4));
  const hop = Math.max(1, Math.round(fs * 0.1));
  const energy = new Float64Array(n);
  for (const x of chans) {
    const y = kWeight(x, fs);
    for (let i = 0; i < n; i++) energy[i] += y[i] * y[i];
  }
  let best = 0;
  if (win > 0) {
    let sum = 0;
    for (let i = 0; i < win; i++) sum += energy[i];
    best = sum;
    for (let s = hop; s + win <= n; s += hop) {
      sum = 0;
      for (let i = s; i < s + win; i++) sum += energy[i];
      if (sum > best) best = sum;
    }
    best /= win;
  }
  const lufs = best > 0 ? -0.691 + 10 * Math.log10(best) : -Infinity;

  // Auto trim: start at the first sound above -45 dB re peak (minus 2 ms),
  // end where the tail falls below -60 dB re peak (plus 10 ms).
  let start = 0, end = buffer.duration;
  if (peak > 0) {
    const tS = peak * 10 ** (-45 / 20), tE = peak * 10 ** (-60 / 20);
    let first = 0, last = n - 1;
    outer: for (let i = 0; i < n; i++) for (const x of chans) if (Math.abs(x[i]) > tS) { first = i; break outer; }
    outer2: for (let i = n - 1; i >= 0; i--) for (const x of chans) if (Math.abs(x[i]) > tE) { last = i; break outer2; }
    start = Math.max(0, first - fs * 0.002) / fs;
    end = n < buffer.length ? buffer.duration : Math.min(buffer.length, last + fs * 0.01) / fs;
    if (end <= start) end = buffer.duration;
  }
  return { lufs, peak, start, end };
}

/** Linear gain that brings this sound to TARGET_LUFS, limited to ±30 dB. */
export function matchGain(lufs) {
  if (!isFinite(lufs)) return 1;
  const db = Math.max(-30, Math.min(30, TARGET_LUFS - lufs));
  return 10 ** (db / 20);
}
