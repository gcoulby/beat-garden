// SK12 input over Web MIDI. See docs/sk12-hardware.md for what the unit really sends.
// - Pads: ch 10, 16 consecutive notes per pad bank. Shift+16 / Shift+15 on the SK12 step the bank
//   (the pad says nothing about it; we only learn the bank from the notes). Seven banks, home = 52–67:
//   bank b (−3…+3) uses notes 52 + 16b … 67 + 16b, i.e. 4–19 … 100–115.
// - Knobs CC 30–37, buttons CC 25–29, ch 1.
// - USB delivers every message on two ports (Master + Private), and USB + Bluetooth may both be
//   connected: a message identical to one from another port within DEDUPE_MS is dropped.
// Sends nothing to the device except ordinary CC messages back to its own knobs (see Encoders):
// never SysEx, never notes, never config writes.

const DEDUPE_MS = 45;

export const HOME_NOTE = 52, BANK_MIN = -3, BANK_MAX = 3;
/** Note → { pad 0..15, bank −3..3 } or null. */
export function padFromNote(n) {
  const k = n - (HOME_NOTE + 16 * BANK_MIN);
  if (k < 0 || k >= 16 * (BANK_MAX - BANK_MIN + 1)) return null;
  return { pad: k % 16, bank: Math.floor(k / 16) + BANK_MIN };
}

/** onPad(pad 0..15, velocity, bank), onPadUp(pad, bank), onCC(cc, value, portName). */
export function connectSK12({ onPad, onPadUp, onCC, onStatus } = {}) {
  let access = null;
  const lastSeen = new Map();   // signature → { portId, t }

  function isDuplicate(portId, sig, t) {
    const prev = lastSeen.get(sig);
    if (prev && prev.portId !== portId && t - prev.t < DEDUPE_MS) return true;   // keep the original's entry
    if (lastSeen.size > 512) lastSeen.clear();
    lastSeen.set(sig, { portId, t });
    return false;
  }

  function handle(port, e) {
    const d = e.data;
    if (d.length < 3) return;
    const t = e.timeStamp || performance.now();
    const type = d[0] & 0xF0;
    const isOn = type === 0x90 && d[2] > 0;
    const isOff = type === 0x80 || (type === 0x90 && d[2] === 0);
    if (isOn || isOff) {
      if (isDuplicate(port.id, `n${isOn ? 1 : 0}:${d[1]}`, t)) return;
      const p = padFromNote(d[1]);
      if (!p) return;
      if (isOn) onPad?.(p.pad, d[2], p.bank); else onPadUp?.(p.pad, p.bank);
    } else if (type === 0xB0) {
      if (isDuplicate(port.id, `c${d[1]}:${d[2]}`, t)) return;
      onCC?.(d[1], d[2], port.name);
    }
  }

  function hook() {
    const names = [];
    for (const input of access.inputs.values()) {
      if (input.state !== 'connected') continue;
      input.onmidimessage = e => handle(input, e);
      names.push(input.name);
    }
    onStatus?.({ ok: true, inputs: names });
  }

  (async () => {
    if (!navigator.requestMIDIAccess) { onStatus?.({ ok: false, error: 'No Web MIDI in this browser' }); return; }
    try {
      access = await navigator.requestMIDIAccess({ sysex: false });
      access.onstatechange = hook;
      hook();
    } catch (err) {
      onStatus?.({ ok: false, error: err.message || String(err) });
    }
  })();

  /** Ordinary CC to the SK12 output with this name (only SMC-PAD ports, never MCP). */
  function sendCC(portName, cc, v, ch = 0) {
    if (!access || !/SMC-PAD/i.test(portName) || /MCP/i.test(portName)) return false;
    for (const o of access.outputs.values()) {
      if (o.name === portName && o.state === 'connected') { o.send([0xB0 | ch, cc & 127, v & 127]); return true; }
    }
    return false;
  }
  function knobPorts() {
    return access ? [...access.inputs.values()].filter(i => i.state === 'connected' && /SMC-PAD/i.test(i.name) && !/MCP/i.test(i.name)).map(i => i.name) : [];
  }

  return { sendCC, knobPorts };
}

/**
 * The SK12 knobs are endless, but each keeps a 0-127 counter that stops at the ends: at 0, turning
 * down sends nothing. So we turn the counters into steps (+1 / -1 per click), and keep each counter
 * near the middle by sending it 64 when the knob rests. Whether the SK12 accepts that is checked on
 * the first turn after we send it; if it doesn't, we stop sending and work from the raw counter.
 *
 * send(port, cc, value) sends a CC; knobCCs are the knob controller numbers.
 */
export class Encoders {
  constructor(send, knobCCs, { centre = 64, rest = 250, tolerance = 5, log = () => {} } = {}) {
    this.send = send; this.ccs = new Set(knobCCs);
    this.centre = centre; this.rest = rest; this.tol = tolerance; this.log = log;
    this.last = new Map(); this.verify = new Set(); this.timers = new Map();
    this.flight = new Map();     // cc → { v, until }: counter before we re-centred, for clicks already on their way
    this.recentreWorks = null;   // null unknown, true, false
  }
  /** Centre every knob on these ports (call when the pad connects). */
  centreAll(ports) {
    if (this.recentreWorks === false) return;
    for (const port of ports) for (const cc of this.ccs) this.recentre(cc, port);
  }
  recentre(cc, port) {
    if (this.recentreWorks === false) return;
    const before = this.last.get(cc);
    if (!this.send(port, cc, this.centre)) return;
    if (before != null) this.flight.set(cc, { v: before, until: performance.now() + 80 });
    this.last.set(cc, this.centre);
    if (this.recentreWorks !== true) this.verify.add(cc);
  }
  /** → steps for this message (negative = down). */
  delta(cc, v, port) {
    let d;
    const f = this.flight.get(cc);
    if (f && performance.now() < f.until && Math.abs(v - f.v) <= 3 && Math.abs(v - this.centre) > this.tol) {
      d = v - f.v; f.v = v;            // sent before the SK12 got our 64
      return Math.max(-3, Math.min(3, d));
    }
    if (this.verify.has(cc)) {
      this.verify.clear();
      if (Math.abs(v - this.centre) <= this.tol) { if (this.recentreWorks !== true) this.log('SK12 knobs re-centre: yes'); this.recentreWorks = true; d = v - this.centre; }
      else { this.recentreWorks = false; this.log('SK12 knobs re-centre: no, using the raw counter'); d = 0; }
    } else {
      const p = this.last.get(cc);
      d = p == null ? (v === 127 ? 1 : v === 0 ? -1 : 0) : v - p;
      if (p != null && d === 0) d = v === 127 ? 1 : v === 0 ? -1 : 0;   // counter stuck at an end
    }
    this.last.set(cc, v);
    if (this.recentreWorks === true && port && (v < 12 || v > 115)) this.recentre(cc, port);   // long turn: don't hit the end
    else if (this.recentreWorks !== false && port) {
      clearTimeout(this.timers.get(cc));
      this.timers.set(cc, setTimeout(() => { if (this.last.get(cc) !== this.centre) this.recentre(cc, port); }, this.rest));
    }
    return Math.max(-3, Math.min(3, d));
  }
}
