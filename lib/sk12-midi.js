// SK12 input over Web MIDI. See docs/sk12-hardware.md for what the unit really sends.
// - Pads: 16 consecutive notes (52–67 on our unit, 36–51 per spectalive), ch 10.
// - Knobs CC 30–37, buttons CC 25–29, ch 1.
// - USB delivers every message on two ports (Master + Private), and USB + Bluetooth may both be
//   connected: a message identical to one from another port within DEDUPE_MS is dropped.
// Sends nothing to the device.

const DEDUPE_MS = 45;

export function connectSK12({ onPad, onPadUp, onCC, onStatus } = {}) {
  let access = null;
  let padBase = +(localStorage.getItem('sk12-pad-base') || 52);
  const lastSeen = new Map();   // signature → { portId, t }

  function setPadBase(b) { padBase = b; localStorage.setItem('sk12-pad-base', String(b)); }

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
      let i = d[1] - padBase;
      if (i < 0 || i > 15) {
        // Follow the pad if it turns out to use the other documented base.
        const other = padBase === 52 ? 36 : 52;
        if (d[1] - other >= 0 && d[1] - other < 16) { setPadBase(other); i = d[1] - other; } else return;
      }
      if (isOn) onPad?.(i, d[2]); else onPadUp?.(i);
    } else if (type === 0xB0) {
      if (isDuplicate(port.id, `c${d[1]}:${d[2]}`, t)) return;
      onCC?.(d[1], d[2]);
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

  return { get padBase() { return padBase; }, setPadBase };
}
