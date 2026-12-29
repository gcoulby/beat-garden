// What every scene's picture shares: the 4x4 pad grid (pad 1 bottom left), hit testing, and the
// marks drawn on pads (selected, muted, sequence letters in seq mode, her own sound, empty pads,
// drop target, sampling). A scene subclass draws its world and decides where each pad sits.
import { muteKey } from './sequencer.js'

export const TAU = Math.PI * 2
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const easeOut = (t) => 1 - (1 - t) ** 3

export function hexRgb(h) {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const rgb = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`
export const mix = (a, b, t) => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]
export const shade = (c, k) =>
  k >= 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k)

export function rand(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// One animal per pad. After a hit has sent some animals off, anyone left sitting (or landing) where a
// sent one is going moves aside: to a pad a sent animal just left, or out of the picture.
export function keepApart(all, sent, was, move, leave) {
  const going = new Set([...sent].map((a) => a.pad))
  const taken = new Set(all.filter((a) => !a.leaving).map((a) => a.pad))
  const vacated = [...sent]
    .map((a) => was.get(a))
    .filter((p) => p != null && p >= 0 && !going.has(p))
  for (const a of all) {
    if (a.leaving || sent.has(a) || !going.has(a.pad)) continue
    const to = vacated.find((p) => !taken.has(p))
    if (to != null) {
      taken.add(to)
      move(a, to)
    } else leave(a)
  }
}

export class SceneView {
  constructor(canvas, opts = {}) {
    this.canvas = canvas
    this.g = canvas.getContext('2d')
    this.opts = opts
    this.colours = Array(16).fill('#7bd389')
    this.roles = Array(16).fill('')
    this.flash = new Float32Array(16)
    this.muted = new Set()
    this.mode = 'play'
    this.selected = -1
    this.seq = { current: 'A', pending: null }
    this.playing = false
    this.pulse = 0
    this.lastInput = performance.now() / 1000
    this.bump = 0
    this.sampling = null // { pad: -1 armed | i taking, level }
    this.own = new Set() // pads (0-based) holding her own sound
    this.empty = new Set() // pads with no sound yet (her banks)
    this.bank = 0
    this.dropTarget = -1
    this.pads = []
    this.onResize = () => this.resize()
  }

  /** Call at the end of the subclass constructor. */
  start() {
    this.resize()
    addEventListener('resize', this.onResize)
  }
  destroy() {
    removeEventListener('resize', this.onResize)
  }

  /** The state main.js keeps on the view, to hand over when the scene changes. */
  static SHARED = [
    'muted',
    'mode',
    'selected',
    'seq',
    'playing',
    'sampling',
    'own',
    'empty',
    'bank',
    'dropTarget',
  ]
  takeOver(old) {
    for (const k of SceneView.SHARED) this[k] = old[k]
    this.lastInput = old.lastInput
  }

  setPads(kit) {
    for (let i = 0; i < 16; i++) {
      const p = kit.byPad[i]
      this.colours[i] = p?.colour || '#7bd389'
      this.roles[i] = p?.role || ''
    }
    this.padsChanged()
  }
  padsChanged() {}
  setLook() {}
  setPlaying(p) {
    this.playing = p
  }
  touch() {
    this.lastInput = performance.now() / 1000
  }
  bumpScene() {
    this.bump = 1
  }
  beat(strong) {
    this.pulse = strong ? 1 : 0.6
  }
  ripple() {}
  hit() {}
  frame() {}
  isMuted(i) {
    return this.muted.has(muteKey(this.bank, i))
  }

  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1)
    const w = innerWidth,
      h = innerHeight
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.canvas.style.width = w + 'px'
    this.canvas.style.height = h + 'px'
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.w = w
    this.h = h
    this.dpr = dpr
    // Grid: a square in the middle, leaving room for the controls along the bottom.
    // A little breathing room along the top, so the grid doesn't touch the edge.
    const size = Math.min(w * 0.9, h - 165)
    this.cell = size / 4
    this.gx = (w - size) / 2
    this.gy = Math.max(36, (h - 118 - size) / 2 + 24)
    this.layout()
  }
  /** Set this.pads: [{ x, y, r }] ×16 (centre and hit radius). */
  layout() {
    this.pads = [...Array(16)].map((_, i) => ({
      x: this.gx + ((i % 4) + 0.5) * this.cell,
      y: this.gy + (3 - Math.floor(i / 4) + 0.5) * this.cell,
      r: this.cell * 0.42,
    }))
  }

  padAt(x, y) {
    let best = -1,
      bd = Infinity
    this.pads.forEach((p, i) => {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d < p.r * 1.15 && d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }

  /** The marks every scene draws on pad i (centre p.x, p.y, radius p.r). */
  padOverlays(i, p, now, { muted, empty }) {
    const g = this.g,
      seqMode = this.mode === 'seq'
    if (i === this.selected) {
      g.beginPath()
      g.arc(p.x, p.y, p.r * 1.08, 0, TAU)
      g.strokeStyle = 'rgba(255,255,255,0.7)'
      g.lineWidth = 3
      g.setLineDash([8, 8])
      g.lineDashOffset = -now * 20
      g.stroke()
      g.setLineDash([])
    }
    if (empty && !this.sampling) {
      // A space for her own sound: a ghost pad with a little mic.
      g.beginPath()
      g.arc(p.x, p.y, p.r * 0.98, 0, TAU)
      g.strokeStyle = 'rgba(255,255,255,0.45)'
      g.lineWidth = 2.5
      g.setLineDash([6, 8])
      g.stroke()
      g.setLineDash([])
      g.globalAlpha = 0.55
      this.drawMic(p.x, p.y, p.r * 0.22, false)
      g.globalAlpha = 1
    }
    if (muted) this.drawMuteMark(p, now)
    if (seqMode && i < 4) this.drawSeqLetter(p, 'ABCD'[i], now)
    if (this.own.has(i))
      this.drawHeart(p.x - p.r * 0.5, p.y - p.r * 0.5, p.r * 0.17)
    if (i === this.dropTarget) {
      g.beginPath()
      g.arc(p.x, p.y, p.r * (1.12 + 0.04 * Math.sin(now * 8)), 0, TAU)
      g.strokeStyle = 'rgba(255,255,255,0.95)'
      g.lineWidth = 5
      g.stroke()
    }
    const smp = this.sampling
    if (smp) {
      if (smp.pad === i) {
        const R = p.r * (1.06 + Math.min(1, smp.level) * 0.35)
        g.beginPath()
        g.arc(p.x, p.y, R, 0, TAU)
        g.fillStyle = 'rgba(255,70,90,0.18)'
        g.fill()
        g.strokeStyle = 'rgba(255,80,100,0.95)'
        g.lineWidth = 5
        g.stroke()
        this.drawMic(p.x + p.r * 0.5, p.y - p.r * 0.55, p.r * 0.28, true)
      } else if (smp.pad < 0) {
        // Armed: every pad waits for a hit, with a glowing red ring and a little mic.
        const k = 0.5 + 0.5 * Math.sin(now * 5 - i * 0.35)
        g.beginPath()
        g.arc(p.x, p.y, p.r * (1.04 + 0.03 * k), 0, TAU)
        g.strokeStyle = `rgba(255,70,95,${0.65 + 0.35 * k})`
        g.lineWidth = 4 + 2 * k
        g.stroke()
        this.drawMic(p.x + p.r * 0.5, p.y - p.r * 0.55, p.r * 0.22, true)
      }
    }
  }

  tinted(i) {
    this.tints ??= {}
    const key = this.colours[i]
    if (!this.tints[key]) {
      const n = 64,
        c = document.createElement('canvas')
      c.width = c.height = n
      const g = c.getContext('2d'),
        col = hexRgb(key)
      const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
      grd.addColorStop(0, rgb(shade(col, 0.4), 1))
      grd.addColorStop(0.5, rgb(col, 0.5))
      grd.addColorStop(1, rgb(col, 0))
      g.fillStyle = grd
      g.fillRect(0, 0, n, n)
      this.tints[key] = c
    }
    return this.tints[key]
  }

  drawMuteMark(p, now) {
    const g = this.g,
      s = p.r * 0.32
    g.save()
    g.translate(p.x + p.r * 0.45, p.y - p.r * 0.45)
    g.fillStyle = 'rgba(20,30,40,0.75)'
    g.beginPath()
    g.arc(0, 0, s, 0, TAU)
    g.fill()
    g.strokeStyle = 'white'
    g.lineWidth = s * 0.16
    g.lineCap = 'round'
    // closed eye "sleeping" mark: z z
    g.font = `bold ${s * 1.1}px ui-rounded, system-ui`
    g.fillStyle = 'white'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('z', -s * 0.15, s * 0.1 + Math.sin(now * 3) * s * 0.06)
    g.font = `bold ${s * 0.7}px ui-rounded, system-ui`
    g.fillText('z', s * 0.42, -s * 0.35 + Math.sin(now * 3 + 1) * s * 0.06)
    g.restore()
  }

  drawHeart(x, y, s) {
    const g = this.g
    g.save()
    g.translate(x, y)
    g.scale(s / 10, s / 10)
    g.beginPath()
    g.moveTo(0, 9)
    g.bezierCurveTo(-14, 0, -8, -11, 0, -4)
    g.bezierCurveTo(8, -11, 14, 0, 0, 9)
    g.fillStyle = '#ff5c8a'
    g.strokeStyle = 'white'
    g.lineWidth = 2.4
    g.fill()
    g.stroke()
    g.restore()
  }

  drawMic(x, y, s, live) {
    const g = this.g
    g.save()
    g.translate(x, y)
    g.fillStyle = live ? '#ff4d6a' : 'rgba(20,30,40,0.8)'
    g.beginPath()
    g.arc(0, 0, s, 0, TAU)
    g.fill()
    g.fillStyle = 'white'
    g.strokeStyle = 'white'
    g.lineWidth = s * 0.12
    g.lineCap = 'round'
    const w = s * 0.32,
      hgt = s * 0.62
    g.beginPath()
    g.roundRect(-w / 2, -hgt * 0.75, w, hgt, w / 2)
    g.fill()
    g.beginPath()
    g.arc(0, -hgt * 0.2, w * 0.95, 0.15 * Math.PI, 0.85 * Math.PI)
    g.stroke()
    g.beginPath()
    g.moveTo(0, hgt * 0.42)
    g.lineTo(0, hgt * 0.62)
    g.stroke()
    g.restore()
  }

  drawSeqLetter(p, letter, now) {
    const g = this.g,
      cur = this.seq.current === letter,
      pend = this.seq.pending === letter
    g.save()
    g.font = `800 ${p.r * 0.9}px ui-rounded, system-ui`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = p.r * 0.08
    g.strokeStyle = 'rgba(0,30,40,0.6)'
    g.globalAlpha = pend ? 0.6 + 0.4 * Math.sin(now * 10) : cur ? 1 : 0.7
    g.strokeText(letter, p.x, p.y)
    g.fillStyle = cur ? '#fff6c2' : 'white'
    g.fillText(letter, p.x, p.y)
    g.restore()
  }

  tinted16(hex) {
    this.tints ??= {}
    if (!this.tints['ff' + hex]) {
      const save = this.colours[0]
      this.colours[0] = hex
      this.tints['ff' + hex] = this.tinted(0)
      this.colours[0] = save
    }
    return this.tints['ff' + hex]
  }
}
