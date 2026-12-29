// Decoding and encoding audio files. Chrome can't decode AIFF, so we parse it ourselves
// (which also keeps its native sample rate for lossless conversion to WAV).

const str = (dv, o, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(dv.getUint8(o + i)); return s; };

export function sniffFormat(u8, nameHint = '') {
  if (u8.length >= 12) {
    const dv = new DataView(u8.buffer, u8.byteOffset, Math.min(u8.byteLength, 16));
    const a = str(dv, 0, 4), b = str(dv, 8, 4);
    if (a === 'RIFF' && b === 'WAVE') return 'wav';
    if (a === 'FORM' && (b === 'AIFF' || b === 'AIFC')) return 'aiff';
    if (a === 'OggS') return 'ogg';
    if (a === 'fLaC') return 'flac';
    if (str(dv, 4, 4) === 'ftyp') return 'm4a';
    if (a.startsWith('ID3') || (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0)) return 'mp3';
  }
  const ext = (nameHint.split('.').pop() || '').toLowerCase();
  return ext === 'aif' ? 'aiff' : ext || 'bin';
}

export const AUDIO_EXT = /\.(wav|wave|aif|aiff|aifc|flac|ogg|oga|mp3|m4a)$/i;

/** → { buffer: AudioBuffer, format, bits?, nativeRate } */
export async function decodeAudio(ctx, arrayBuffer, nameHint = '') {
  const u8 = new Uint8Array(arrayBuffer);
  const format = sniffFormat(u8, nameHint);
  if (format === 'aiff') {
    const { buffer, bits } = decodeAiff(ctx, arrayBuffer);
    return { buffer, format, bits, nativeRate: buffer.sampleRate };
  }
  // decodeAudioData detaches its argument, so give it a copy.
  const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
  return { buffer, format, bits: format === 'wav' ? wavBits(u8) : undefined, nativeRate: format === 'wav' ? wavRate(u8) : undefined };
}

function wavChunk(u8, id) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let p = 12;
  while (p + 8 <= dv.byteLength) {
    const cid = str(dv, p, 4), size = dv.getUint32(p + 4, true);
    if (cid === id) return { dv, body: p + 8 };
    p += 8 + size + (size & 1);
  }
  return null;
}
function wavBits(u8) { const c = wavChunk(u8, 'fmt '); return c ? c.dv.getUint16(c.body + 14, true) : undefined; }
export function wavRate(u8) { const c = wavChunk(u8, 'fmt '); return c ? c.dv.getUint32(c.body + 4, true) : undefined; }

function ext80(dv, o) {
  const exp = dv.getUint16(o) & 0x7FFF;
  const hi = dv.getUint32(o + 2), lo = dv.getUint32(o + 6);
  if (!exp && !hi && !lo) return 0;
  return (hi * 2 ** 32 + lo) * 2 ** (exp - 16383 - 63);
}

export function decodeAiff(ctx, ab) {
  const dv = new DataView(ab);
  const isC = str(dv, 8, 4) === 'AIFC';
  let p = 12, ch = 0, frames = 0, bits = 0, rate = 0, comp = 'NONE', ssnd = -1;
  while (p + 8 <= dv.byteLength) {
    const id = str(dv, p, 4), size = dv.getUint32(p + 4), body = p + 8;
    if (id === 'COMM') {
      ch = dv.getUint16(body); frames = dv.getUint32(body + 2); bits = dv.getUint16(body + 6); rate = ext80(dv, body + 8);
      if (isC && size >= 22) comp = str(dv, body + 18, 4);
    } else if (id === 'SSND') {
      ssnd = body + 8 + dv.getUint32(body);
    }
    p = body + size + (size & 1);
  }
  if (ssnd < 0 || !ch || !rate) throw new Error('Unreadable AIFF file');
  const little = comp === 'sowt';
  const float = comp === 'fl32' || comp === 'FL32';
  if (!['NONE', 'sowt', 'twos', 'fl32', 'FL32'].includes(comp)) throw new Error(`Unsupported AIFF-C compression "${comp}"`);
  const bps = float ? 4 : Math.ceil(bits / 8);
  frames = Math.min(frames, Math.floor((dv.byteLength - ssnd) / (bps * ch)));
  const buffer = ctx.createBuffer(ch, Math.max(1, frames), Math.round(rate));
  const chans = [...Array(ch)].map((_, c) => buffer.getChannelData(c));
  let o = ssnd;
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < ch; c++) {
      let v;
      if (float) v = dv.getFloat32(o, little);
      else if (bps === 1) v = dv.getInt8(o) / 128;
      else if (bps === 2) v = dv.getInt16(o, little) / 32768;
      else if (bps === 3) {
        const b0 = dv.getUint8(o), b1 = dv.getUint8(o + 1), b2 = dv.getUint8(o + 2);
        let x = little ? (b2 << 16) | (b1 << 8) | b0 : (b0 << 16) | (b1 << 8) | b2;
        if (x & 0x800000) x -= 0x1000000;
        v = x / 8388608;
      } else v = dv.getInt32(o, little) / 2147483648;
      chans[c][f] = v;
      o += bps;
    }
  }
  return { buffer, bits: float ? 32 : bits };
}

/** AudioBuffer → WAV bytes (16 or 24-bit PCM) at the buffer's own sample rate. */
export function encodeWav(buffer, bits = 24) {
  const ch = buffer.numberOfChannels, n = buffer.length, bps = bits / 8;
  const size = n * ch * bps;
  const ab = new ArrayBuffer(44 + size);
  const dv = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + size, true); w(8, 'WAVE');
  w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, buffer.sampleRate, true); dv.setUint32(28, buffer.sampleRate * ch * bps, true);
  dv.setUint16(32, ch * bps, true); dv.setUint16(34, bits, true);
  w(36, 'data'); dv.setUint32(40, size, true);
  const chans = [...Array(ch)].map((_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      if (bits === 16) { dv.setInt16(o, Math.round(s < 0 ? s * 32768 : s * 32767), true); o += 2; }
      else {
        const v = Math.round(s < 0 ? s * 8388608 : s * 8388607);
        dv.setUint8(o, v & 255); dv.setUint8(o + 1, (v >> 8) & 255); dv.setUint8(o + 2, (v >> 16) & 255); o += 3;
      }
    }
  }
  return new Uint8Array(ab);
}
