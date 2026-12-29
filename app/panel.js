// The knob panel: 8 dials laid out like the SK12's knobs (two across, four high, knob 1 bottom left), a small waveform of the selected pad
// with its trim, and undo / put-the-original-back. Pictures only.
// Dials work with the mouse too: drag up/down, scroll, double-click to put that one back.

const S = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICON = {
  start: S('<path d="M5 4v16"/><path d="M9 12h10"/><path d="M15 8l4 4-4 4"/>'),
  end: S('<path d="M19 4v16"/><path d="M15 12H5"/><path d="M9 8l-4 4 4 4"/>'),
  pitch: S('<path d="M9 18V6l9-2v12"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="15.5" cy="16" r="2.5" fill="currentColor"/>'),
  level: S('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
  filter: S('<path d="M2 8h9c4 0 5 9 11 10"/>'),
  echo: S('<circle cx="5" cy="12" r="3" fill="currentColor"/><circle cx="12.5" cy="12" r="2.3" fill="currentColor" opacity=".6"/><circle cx="19" cy="12" r="1.6" fill="currentColor" opacity=".3"/>'),
  swing: S('<path d="M3 17c2-9 5-9 6 0"/><path d="M12 17c3-12 7-12 9 0"/><circle cx="6" cy="19.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="19.5" r="1.4" fill="currentColor"/>'),
  tempo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
     <path d="M8 3h8l4 18H4z"/><g class="arm"><path d="M12 18L16 6"/><circle cx="15" cy="9" r="1.6" fill="currentColor"/></g></svg>`,
  character: '',
};
const UNDO = S('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>');
const ORIGINAL = S('<path d="M12 3l2.4 5.6L20 9l-4.3 3.8L17 19l-5-3-5 3 1.3-6.2L4 9l5.6-.4z" fill="currentColor"/>');

const R = 21, C = 26;
const pt = a => [C + R * Math.cos(a), C + R * Math.sin(a)];
function arc(a0, a1) {
  if (Math.abs(a1 - a0) < 1e-3) return '';
  const [x0, y0] = pt(Math.min(a0, a1)), [x1, y1] = pt(Math.max(a0, a1));
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5, TOP = Math.PI * 1.5;

export class Panel {
  /**
   * knobs: [{ id, label }] in knob order (knob 1 first). rows: knob indices row by row, top row first,
   * so the screen matches the hardware.
   */
  constructor(el, handlers, knobs, rows) {
    this.el = el;
    this.h = handlers;
    this.peaks = new WeakMap();
    const dial = k => `
        <div class="knob">
          <div class="dial" data-k="${k}" data-id="${knobs[k].id}">
            <svg viewBox="0 0 52 52"><path class="track" d="${arc(A0, A0 + SWEEP)}"/><path class="val"/><circle class="dot" r="3.2"/></svg>
            <div class="ic">${ICON[knobs[k].id] || ''}</div>
          </div>
          <div class="cap"><b>${k + 1}</b>${knobs[k].label ? ' ' + knobs[k].label : ''}</div>
        </div>`;
    el.innerHTML = `
      <div class="wave"><canvas></canvas></div>
      <div class="dials">${rows.flat().map(dial).join('')}</div>
      <div class="tools">
        <button class="undo" aria-label="Undo">${UNDO}</button>
        <button class="orig" aria-label="Put the original back">${ORIGINAL}</button>
      </div>`;
    this.dials = [];
    el.querySelectorAll('.dial').forEach(d => { this.dials[+d.dataset.k] = d; });
    this.canvas = el.querySelector('canvas');
    this.g = this.canvas.getContext('2d');
    this.dials.forEach((d, k) => this.bindDial(d, k));
    el.querySelector('.undo').addEventListener('click', () => this.h.onUndo());
    el.querySelector('.orig').addEventListener('click', () => this.h.onResetPad());
    this.bindWave();
    this.head = null;
    this.state = null;
  }

  bindDial(d, k) {
    // Drag up/down. Pointer lock hides the cursor and keeps the dial turning past the screen edge.
    let down = false, acc = 0, moved = 0, lastDown = 0;
    const step = dy => {
      acc += -dy / 6; moved += Math.abs(dy);
      const n = Math.trunc(acc);
      if (n) { acc -= n; this.h.onTurn(k, Math.max(-3, Math.min(3, n))); }
    };
    d.addEventListener('pointerdown', e => {
      e.preventDefault();
      const t = performance.now();
      if (t - lastDown < 350 && moved < 4) { lastDown = 0; this.h.onResetKnob(k); return; }   // double-click: put it back
      lastDown = t;
      down = true; acc = 0; moved = 0;
      d.setPointerCapture(e.pointerId);
      try { d.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed: capture still works inside the window */ }
    });
    d.addEventListener('pointermove', e => { if (down) step(e.movementY); });
    const up = () => {
      if (!down) return;
      down = false;
      if (document.pointerLockElement === d) document.exitPointerLock();
    };
    d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    document.addEventListener('pointerlockchange', () => { if (down && document.pointerLockElement !== d) down = false; });
    let wacc = 0;
    d.addEventListener('wheel', e => {
      e.preventDefault();
      wacc += -e.deltaY / 40;
      const n = Math.trunc(wacc);
      if (n) { wacc -= n; this.h.onTurn(k, Math.max(-3, Math.min(3, n))); }
    }, { passive: false });
  }

  bindWave() {
    let which = null;
    const timeAt = e => {
      const s = this.state; if (!s?.buffer) return null;
      const r = this.canvas.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * s.buffer.duration;
    };
    this.canvas.addEventListener('pointerdown', e => {
      const t = timeAt(e); if (t == null) return;
      const s = this.state;
      which = Math.abs(t - s.start) <= Math.abs(t - s.end) ? 'start' : 'end';
      this.canvas.setPointerCapture(e.pointerId);
      this.h.onTrim(which, t, true);
    });
    this.canvas.addEventListener('pointermove', e => { if (which) { const t = timeAt(e); if (t != null) this.h.onTrim(which, t, false); } });
    const up = () => { if (which) this.h.onTrimEnd(); which = null; };
    this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
  }

  setIcon(k, svg) { this.dials[k].querySelector('.ic').innerHTML = svg; }

  /**
   * state: { buffer, start, end, colour, knobs: [{ frac, bipolar, changed, global, text?, colour? }] ×8, canUndo, hasEdit, bpm }
   * A knob with `text` (a stepped choice: the sound's number, the sequence's letter) shows it in its colour.
   */
  show(state) {
    this.state = state;
    state.knobs.forEach((s, k) => {
      const d = this.dials[k];
      const a = A0 + SWEEP * s.frac;
      d.querySelector('.val').setAttribute('d', s.bipolar ? arc(TOP, a) : arc(A0, a));
      const [x, y] = pt(a);
      const dot = d.querySelector('.dot'); dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      d.classList.toggle('changed', !!s.changed);
      d.classList.toggle('global', !!s.global);
      if (s.text != null) { const ic = d.querySelector('.ic'); if (ic.textContent !== s.text) ic.textContent = s.text; d.style.setProperty('--tc', s.colour || '#fff'); }
    });
    this.el.style.setProperty('--pad', state.colour || '#7bd389');
    this.el.querySelector('.undo').disabled = !state.canUndo;
    this.el.querySelector('.orig').disabled = !state.hasEdit;
    if (state.bpm) this.el.style.setProperty('--beat', `${(60 / state.bpm).toFixed(3)}s`);
    this.dirty = true;
  }

  /** A live phrase has no audio: show its notes as blocks (time across, pitch up). */
  drawPhrase(g, w, h, s) {
    const ev = s.phrase.events || [];
    if (!ev.length) return;
    const hold = s.phrase.holdBeats || 1;
    const end = Math.max(...ev.map(e => e[0] + (e[3] ?? hold)));
    const lo = Math.min(...ev.map(e => e[1])), hi = Math.max(...ev.map(e => e[1]));
    const span = Math.max(1, end), rows = Math.max(1, hi - lo);
    const pad = 6, bh = Math.max(6, (h - pad * 2) / (rows + 2));
    g.fillStyle = s.colour || '#7bd389';
    for (const [b, note, vel = 0.7, len = hold] of ev) {
      const x = pad + b / span * (w - pad * 2);
      const bw = Math.max(6, len / span * (w - pad * 2) - 3);
      const y = h - pad - bh - (note - lo) / rows * (h - pad * 2 - bh);
      g.globalAlpha = 0.55 + 0.45 * vel;
      g.beginPath(); g.roundRect(x, y, bw, bh, bh / 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  /** Flash a dial when its knob is turned on the pad. */
  poke(k) {
    const d = this.dials[k];
    d.classList.remove('poke'); void d.offsetWidth; d.classList.add('poke');
  }

  /** Follow a voice of the selected pad with a playhead. */
  playhead(v) { if (v) { this.head = v; this.dirty = true; } }

  frame(audioNow) {
    if (!this.state) return;
    if (!this.dirty && !this.head) return;
    this.dirty = false;
    const c = this.canvas, dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const s = this.state, buf = s.buffer;
    if (!buf && s.phrase) { this.drawPhrase(g, w, h, s); return; }
    if (!buf) return;
    const pk = this.peaksFor(buf, Math.round(w));
    const x0 = s.start / buf.duration * w, x1 = s.end / buf.duration * w;
    const mid = h / 2;
    for (let x = 0; x < pk.length / 2; x++) {
      const inside = x >= x0 && x <= x1;
      g.fillStyle = inside ? (s.colour || '#7bd389') : 'rgba(255,255,255,0.22)';
      const lo = pk[x * 2], hi = pk[x * 2 + 1];
      g.fillRect(x, mid - hi * mid * 0.92, 1, Math.max(1, (hi - lo) * mid * 0.92));
    }
    g.fillStyle = 'rgba(5,20,30,0.45)';
    g.fillRect(0, 0, x0, h); g.fillRect(x1, 0, w - x1, h);
    g.fillStyle = '#fff';
    g.fillRect(x0 - 1, 0, 2.5, h); g.fillRect(x1 - 1.5, 0, 2.5, h);
    g.beginPath(); g.moveTo(x0 - 1, 0); g.lineTo(x0 + 8, 0); g.lineTo(x0 - 1, 9); g.fill();
    g.beginPath(); g.moveTo(x1 + 1, h); g.lineTo(x1 - 8, h); g.lineTo(x1 + 1, h - 9); g.fill();
    const v = this.head;
    if (v) {
      const pos = v.start + (audioNow - v.t) * v.rate;
      if (audioNow < v.t) return;
      if (pos > v.end || v.choked) { this.head = null; this.dirty = true; return; }
      const x = pos / buf.duration * w;
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(x - 1, 0, 2, h);
    }
  }

  peaksFor(buf, w) {
    let p = this.peaks.get(buf);
    if (p && p.length === w * 2) return p;
    p = new Float32Array(w * 2);
    const d = buf.getChannelData(0), n = d.length, per = n / w;
    let max = 1e-6;
    for (let x = 0; x < w; x++) {
      let lo = 0, hi = 0;
      for (let i = Math.floor(x * per); i < Math.min(n, Math.floor((x + 1) * per)); i++) { const v = d[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      p[x * 2] = lo; p[x * 2 + 1] = hi; max = Math.max(max, hi, -lo);
    }
    for (let i = 0; i < p.length; i++) p[i] /= max;   // the picture is always full height
    this.peaks.set(buf, p);
    return p;
  }
}
