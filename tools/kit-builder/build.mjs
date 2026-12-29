#!/usr/bin/env node
// Builds character kits from a recipe: fetches CC0 sources, verifies each licence and sample pitch,
// renders pads (one-shots, chords, phrases, textures), normalises and writes kit.json + sources.json.
//
//   FREESOUND_KEY=... node tools/kit-builder/build.mjs scenes/frog-pond/recipe.mjs [character-id]
//
// Downloads are cached in scratch/sources (gitignored). The key is read from the environment only.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import * as D from './dsp.mjs';
import { classifyText } from '../sound-browser/licence.js';
import { analyse, matchGain } from '../../lib/loudness.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CACHE = path.join(ROOT, 'scratch/sources');
const OUT_RATE = 48000;
fs.mkdirSync(CACHE, { recursive: true });

const log = (...a) => console.log(...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const safe = s => s.replace(/[^\w.-]+/g, '_');

// ---------------------------------------------------------------- fetching with cache
async function cachedFetch(url, file, headers = {}) {
  if (fs.existsSync(file)) return fs.readFileSync(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { headers });
    if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(file, b); return b; }
    if (attempt < 3 && (r.status === 429 || r.status >= 500)) { await sleep(1500 * (attempt + 1)); continue; }
    throw new Error(`${r.status} for ${url}`);
  }
}
const cachedJson = async (url, file, headers) => JSON.parse((await cachedFetch(url, file, headers)).toString());

// ---------------------------------------------------------------- decoding
function decodeFile(file) {
  const buf = fs.readFileSync(file);
  if (buf.subarray(0, 4).toString() === 'RIFF') {
    try { return D.readWav(buf); } catch { /* fall through to afconvert */ }
  }
  const wav = file + '.decoded.wav';
  if (!fs.existsSync(wav)) execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEF32', file, wav]);
  return D.readWav(fs.readFileSync(wav));
}

// ---------------------------------------------------------------- GitHub sources
const repoTrees = new Map();
async function repoTree(repo, branch) {
  const key = `${repo}@${branch}`;
  if (!repoTrees.has(key)) {
    const file = path.join(CACHE, 'github', safe(repo), `tree-${safe(branch)}.json`);
    repoTrees.set(key, cachedJson(`https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, file));
  }
  return repoTrees.get(key);
}
const rawUrl = (repo, branch, p) => `https://raw.githubusercontent.com/${repo}/${branch}/${p.split('/').map(encodeURIComponent).join('/')}`;
const blobUrl = (repo, branch, p) => `https://github.com/${repo}/blob/${branch}/${p.split('/').map(encodeURIComponent).join('/')}`;

const licenceCache = new Map();
/** Nearest licence file above `p` in the repo. Must read as CC0. */
async function githubLicence(repo, branch, p) {
  const tree = await repoTree(repo, branch);
  const lic = tree.tree.filter(x => x.type === 'blob' && /(^|\/)(licen[cs]e|copying)([._-][^/]*)?$/i.test(x.path));
  let dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  for (;;) {
    const hit = lic.find(x => (x.path.includes('/') ? x.path.slice(0, x.path.lastIndexOf('/')) : '') === dir);
    if (hit) {
      const key = `${repo}:${hit.path}`;
      if (!licenceCache.has(key)) {
        const text = (await cachedFetch(rawUrl(repo, branch, hit.path), path.join(CACHE, 'github', safe(repo), 'licences', safe(hit.path)))).toString();
        licenceCache.set(key, { code: classifyText(text), file: hit.path });
      }
      return licenceCache.get(key);
    }
    if (dir === '') return { code: 'unknown', file: null };
    dir = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : '';
  }
}

async function githubFile(repo, branch, p) {
  const lic = await githubLicence(repo, branch, p);
  if (lic.code !== 'CC0-1.0') throw new Error(`${repo}/${p}: licence ${lic.code} (${lic.file}). Only CC0 may ship.`);
  const file = path.join(CACHE, 'github', safe(repo), ...p.split('/').map(safe));
  await cachedFetch(rawUrl(repo, branch, p), file);
  return {
    file,
    credit: {
      title: p.split('/').pop(), author: repo.split('/')[0], source: `github:${repo}`, url: blobUrl(repo, branch, p),
      licence: 'CC0-1.0', licence_check: `Licence file ${repo}/${lic.file} reads as CC0.`, quality: 'original',
    },
  };
}

// ---------------------------------------------------------------- Freesound sources
async function freesoundFile(id) {
  const key = process.env.FREESOUND_KEY;
  const dir = path.join(CACHE, 'freesound', String(id));
  const infoFile = path.join(dir, 'info.json');
  if (!fs.existsSync(infoFile) && !key) throw new Error(`Freesound ${id} not cached and FREESOUND_KEY not set`);
  const info = await cachedJson(`https://freesound.org/apiv2/sounds/${id}/?fields=id,name,username,license,url,previews,type,samplerate,duration`, infoFile, { Authorization: 'Token ' + key });
  if (!/publicdomain\/zero/.test(info.license)) throw new Error(`Freesound ${id} "${info.name}" is ${info.license}, not CC0`);
  // Previews only (originals need an OAuth login). Prefer the 192 kbps ogg; fall back to mp3.
  let file;
  for (const k of ['preview-hq-ogg', 'preview-hq-mp3']) {
    const f = path.join(dir, k + (k.endsWith('ogg') ? '.ogg' : '.mp3'));
    try { await cachedFetch(info.previews[k], f); decodeFile(f); file = f; break; } catch (e) { log(`  (freesound ${id} ${k}: ${e.message.split('\n')[0]})`); }
  }
  if (!file) throw new Error(`Freesound ${id}: no decodable preview`);
  return {
    file,
    credit: {
      title: info.name, author: info.username, source: 'freesound', freesound_id: info.id, url: info.url,
      licence: 'CC0-1.0', licence_check: `Freesound reports ${info.license} for this sound.`,
      quality: `preview (${path.basename(file)})`,
    },
  };
}

// ---------------------------------------------------------------- source and instrument loading
const loaded = new Map();
async function loadSource(def) {
  const key = JSON.stringify(def);
  if (loaded.has(key)) return loaded.get(key);
  const p = (async () => {
    const got = def.freesound ? await freesoundFile(def.freesound) : await githubFile(def.repo, def.branch || 'master', def.path);
    return { audio: decodeFile(got.file), credit: got.credit };
  })();
  loaded.set(key, p);
  return p;
}

const instruments = new Map();
async function loadInstrument(name, def) {
  if (instruments.has(name)) return instruments.get(name);
  const p = (async () => {
    const samples = [];
    if (def.freesound) {
      // A handful of Freesound notes: [{ id, note }]
      for (const s of def.freesound) samples.push({ src: { freesound: s.id }, path: `freesound:${s.id}`, nominal: D.noteToMidi(s.note), layer: 1, rr: 0, ...(s.tune ? { tuned: s.tune } : {}), ...(s.start != null ? { slice: [s.start, s.length ?? null] } : {}) });   // tune: measured MIDI pitch, for sounds that glide; start/length: one call out of a longer recording
    } else {
      const tree = await repoTree(def.repo, def.branch || 'master');
      for (const x of tree.tree) {
      if (x.type !== 'blob' || !x.path.startsWith(def.dir)) continue;
      const rest = x.path.slice(def.dir.length);
      if (rest.includes('/')) continue;
      const m = def.match.exec(rest);
      if (!m) continue;
      samples.push({ src: { repo: def.repo, branch: def.branch, path: x.path }, path: x.path, nominal: D.noteToMidi(def.note(m)), layer: def.layer ? def.layer(m) : 1, rr: def.rr ? def.rr(m) : 0 });
      }
    }
    if (!samples.length) throw new Error(`instrument ${name}: no samples matched in ${def.repo}/${def.dir}`);
    // Verify pitch on a few samples to catch octave-naming differences.
    const offsets = [];
    for (const s of samples.filter((_, i) => i % Math.max(1, Math.floor(samples.length / 8)) === 0).slice(0, 10)) {
      const audio = sliceOf(s, (await loadSource(s.src)).audio);
      const hz = D.detectPitch(audio);
      if (hz) offsets.push(Math.round(D.hzToMidi(hz) - s.nominal));
    }
    const counts = {};
    for (const o of offsets) counts[o] = (counts[o] || 0) + 1;
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    // Trust a measured offset only when at least 3 readings agree; otherwise the recipe must say.
    if (def.pitchOffset == null && (!best || best[1] < 3 || best[1] < offsets.length / 2))
      throw new Error(`instrument ${name}: pitch check inconclusive ${JSON.stringify(counts)}; measure the samples and set pitchOffset`);
    const offset = def.pitchOffset ?? +best[0];
    log(`  instrument ${name}: ${samples.length} samples; pitch check offsets ${JSON.stringify(counts)} → using ${offset >= 0 ? '+' : ''}${offset}`);
    for (const s of samples) s.midi = s.nominal + offset;
    // tunes: { 'C#3': 61.7 } sets the measured pitch of one note (by its file name) that sits off its name.
    for (const [n, m] of Object.entries(def.tunes || {})) for (const s of samples) if (s.nominal === D.noteToMidi(n)) s.tuned = m;
    const layers = [...new Set(samples.map(s => s.layer))].sort((a, b) => a - b);
    return { name, def, samples, layers };
  })();
  instruments.set(name, p);
  return p;
}

/** A sample's own part of its file (Freesound entries may name one call out of a longer recording). */
const sliceOf = (s, audio) => (s.slice ? D.cut(audio, s.slice[0], s.slice[1], 0.004, 0.04) : audio);

/** Nearest sample for a MIDI note at velocity 0..1, pitched to fit. */
async function instNote(inst, midi, vel, rrSeed = 0) {
  const layer = inst.layers[Math.min(inst.layers.length - 1, Math.round(vel * (inst.layers.length - 1)))];
  const inLayer = inst.samples.filter(s => s.layer === layer);
  let bestD = Infinity;
  for (const s of inLayer) bestD = Math.min(bestD, Math.abs(s.midi - midi));
  const cands = inLayer.filter(s => Math.abs(s.midi - midi) === bestD);
  // Prefer the sample below when equidistant (pitching up sounds brighter but thinner); vary round robins.
  cands.sort((a, b) => a.midi - b.midi || a.rr - b.rr);
  const s = cands[rrSeed % cands.length];
  const { credit } = await loadSource(s.src);
  const audio = sliceOf(s, (await loadSource(s.src)).audio);
  // Tune from the sample's measured pitch when it agrees with its name (within 0.7 st).
  if (s.tuned == null) {
    const hz = D.detectPitch(audio);
    const m = hz ? D.hzToMidi(hz) : null;
    s.tuned = m != null && Math.abs(m - s.midi) < 0.7 ? m : s.midi;
    if (m != null && Math.abs(m - s.midi) >= 0.7 && Math.abs(m - s.midi) < 5) log(`  WARNING ${inst.name} ${s.path}: measured ${m.toFixed(2)}, expected ${s.midi}; using its name`);
  }
  const st = D.onset(audio, -45);
  const shift = midi - s.tuned;
  const shifted = D.resample(D.cut(audio, Math.max(0, st - 0.002), null, 0.001, 0.01), OUT_RATE, shift);
  return { audio: shifted, credit, shift: Math.round(shift * 100) / 100, sample: s.path };
}

// ---------------------------------------------------------------- pad rendering
async function renderPad(pad, recipe) {
  const r = pad.render;
  const credits = [], notes = [];
  let out;
  if (r.type === 'one' || r.type === 'texture') {
    const { audio, credit } = await loadSource(recipe.sources[r.src]);
    credits.push(credit);
    let a = audio;
    const st = r.start ?? Math.max(0, D.onset(a, r.onsetDb ?? -45) - 0.002);
    a = D.cut(a, st, r.length ?? null, r.fadeIn ?? 0.001, r.fadeOut ?? (r.type === 'texture' ? 0.08 : 0.02));
    a = D.resample(a, OUT_RATE, r.semitones || 0);
    if (r.type !== 'texture') a = D.trimTail(a, -60, 0.02);
    out = a;
    notes.push(`cut from ${st.toFixed(3)} s${r.length ? ` for ${r.length} s` : ''}${r.semitones ? `, pitched ${r.semitones} st` : ''}`);
  } else if (r.type === 'chord' || r.type === 'note' || r.type === 'phrase') {
    const inst = await loadInstrument(r.inst, recipe.sources[r.inst]);
    const beat = 60 / (r.bpm || recipe.bpm);
    const events = r.type === 'phrase'
      ? r.events.map(([b, n, v, hold]) => ({ t: b * beat, n, v: v ?? r.vel ?? 0.7, hold: (hold ?? r.holdBeats ?? 2) * beat }))
      : (r.type === 'note' ? [r.note] : r.notes).map((n, i) => ({ t: (r.strum || 0) * i, n, v: (r.vel ?? 0.6) * (r.velSpread ? 1 - r.velSpread * (i / Math.max(1, r.notes.length - 1)) : 1), hold: r.hold ?? 3 }));
    const total = Math.max(...events.map(e => e.t + e.hold)) + (r.release ?? 0.6) + 0.05;
    out = D.silence(OUT_RATE, total, r.stereo === false ? 1 : 2);
    let k = 0;
    for (const e of events) {
      const { audio, credit, shift, sample } = await instNote(inst, e.n, e.v, k);
      let a = D.release(audio, e.hold, r.release ?? 0.6);
      const pan = r.type === 'phrase' ? 0 : (r.spread ?? 0.35) * (k === 0 ? 0 : (k % 2 ? -1 : 1) * (0.5 + 0.5 * k / events.length));
      D.mixInto(out, a, e.t, D.dbToGain(r.noteDb ?? -6) * (0.4 + 0.6 * e.v), pan);
      if (!credits.some(c => c.url === credit.url)) credits.push(credit);
      notes.push(`${midiName(e.n)} from ${sample.split('/').pop()}${shift ? ` (${shift > 0 ? '+' : ''}${shift} st)` : ''}`);
      k++;
    }
    out = D.trimTail(out, -60, 0.05);
  } else throw new Error(`pad ${pad.pad}: unknown render type ${r.type}`);

  D.highpass(out, r.highpass ?? 30);
  if (r.lowpass) D.lowpass(out, r.lowpass);
  const pk = D.peak(out);
  const norm = pk > 0 ? D.dbToGain(-1) / pk : 1;
  D.gain(out, norm);
  return { audio: out, credits, notes };
}

/** count notes of a scale (semitone offsets from the root) upwards from `low`. */
function scaleNotes(low, scale, count) {
  const out = [];
  for (let oct = 0; out.length < count; oct++) for (const s of scale) { const n = low + oct * 12 + s; if (out.length < count) out.push(n); }
  return out;
}
/** A colour ramp for a keys set: darker low notes, lighter high ones. */
function setColour(hue, k) {
  const l = 0.38 + 0.32 * (k / 15), s = 0.62;
  const f = n => { const kk = (n + hue / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(kk - 3, 9 - kk, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const midiName = n => NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1);

// ---------------------------------------------------------------- build
function asBuffer(a) {
  return { sampleRate: a.rate, length: D.len(a), duration: D.dur(a), numberOfChannels: a.ch.length, getChannelData: c => a.ch[c] };
}

async function buildCharacter(recipe, ch, baseDir) {
  const dir = path.join(baseDir, 'characters', ch.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  log(`\n== ${ch.id}: ${ch.name}`);
  const pads = [], sources = [];
  const gains = [];
  const live = [];
  for (const pad of ch.pads) {
    const t0 = Date.now();
    if (pad.render.type === 'live-phrase') {
      // Played note by note from a keys set by the app, at whatever tempo is playing.
      const r = pad.render;
      live.push(pad);
      pads.push({ pad: pad.pad, name: pad.name, colour: pad.colour, volume: +D.dbToGain(pad.mixDb || 0).toFixed(4), ...(pad.choke ? { choke: pad.choke } : {}), role: pad.role,
        phrase: { set: r.set, events: r.events, holdBeats: r.holdBeats ?? 1, release: r.release ?? 0.4, vel: r.vel ?? 0.7 } });
      sources.push({ pad: pad.pad, name: pad.name, made_by: 'kit-builder', processing: `phrase played live from the "${r.set}" keys set`, sources: [] });
      log(`  pad ${String(pad.pad).padStart(2)} ${pad.name.padEnd(14)} live phrase from ${r.set}`);
      continue;
    }
    const { audio, credits, notes } = await renderPad(pad, recipe);
    const file = `${String(pad.pad).padStart(2, '0')}-${pad.name.toLowerCase().replace(/[^\w]+/g, '-')}.wav`;
    fs.writeFileSync(path.join(dir, file), D.writeWav16(audio));
    const an = analyse(asBuffer(audio));
    gains.push(matchGain(an.lufs) * D.dbToGain(pad.mixDb || 0));
    pads.push({ pad: pad.pad, name: pad.name, file, colour: pad.colour, start: 0, end: +D.dur(audio).toFixed(4), pitch: 0, volume: 1, ...(pad.choke ? { choke: pad.choke } : {}), role: pad.role });
    sources.push({ pad: pad.pad, file, name: pad.name, made_by: 'kit-builder from the sources listed', processing: notes.join('; ') + '; peak-normalised to -1 dBFS; 48 kHz 16-bit', sources: credits });
    log(`  pad ${String(pad.pad).padStart(2)} ${pad.name.padEnd(14)} ${D.dur(audio).toFixed(2)} s  ${an.lufs.toFixed(1)} LUFS  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  const gMax = Math.max(...gains);
  let gi = 0;
  pads.forEach(p => { if (!p.phrase) p.volume = +(gains[gi++] / gMax).toFixed(4); });
  const kit = { name: ch.name, key: recipe.key, bpm: recipe.bpm, makeup_db: +(20 * Math.log10(gMax)).toFixed(2), pads };
  // Keys sets: 16 notes of a scale, one sound across the pads (keys mode, and live phrases).
  if (ch.sets) {
    kit.sets = {};
    fs.mkdirSync(path.join(dir, 'keys'), { recursive: true });
    for (const [slot, set] of Object.entries(ch.sets)) {
      // Notes past the instrument's comfortable top (maxNote) drop an octave rather than being stretched.
      const notes = scaleNotes(set.low, recipe.scale || [0, 2, 4, 7, 9], 16).map(n => (set.maxNote && n > set.maxNote ? n - 12 : n));
      const setPads = [], lufs = [];
      log(`  set ${slot}: ${set.name} (${set.inst}) ${midiName(notes[0])}–${midiName(notes[15])}`);
      for (let k = 0; k < 16; k++) {
        const render = { type: 'note', inst: set.inst, note: notes[k], vel: set.vel ?? 0.6, hold: set.hold ?? 1.6, release: set.release ?? 0.5, stereo: false, lowpass: set.lowpass, highpass: set.highpass };
        const { audio, credits, notes: how } = await renderPad({ pad: k + 1, render }, recipe);
        const file = `keys/${slot}-${String(k + 1).padStart(2, '0')}-${midiName(notes[k]).replace('#', 's').toLowerCase()}.wav`;
        fs.writeFileSync(path.join(dir, file), D.writeWav16(audio));
        lufs.push(analyse(asBuffer(audio)).lufs);
        setPads.push({ pad: k + 1, name: midiName(notes[k]), note: notes[k], file, colour: setColour(set.hue ?? 200, k), start: 0, end: +D.dur(audio).toFixed(4) });
        sources.push({ set: slot, pad: k + 1, file, name: midiName(notes[k]), made_by: 'kit-builder from the sources listed', processing: how.join('; ') + '; peak-normalised to -1 dBFS; 48 kHz 16-bit mono', sources: credits });
      }
      // One level for the whole set, so a tune stays even from pad to pad.
      const median = [...lufs].sort((a, b) => a - b)[8];
      const vol = +(matchGain(median) * D.dbToGain(set.mixDb || 0) / gMax).toFixed(4);
      setPads.forEach(p => { p.volume = vol; });
      kit.sets[slot] = { name: set.name, icon: set.icon, scale: recipe.scaleName || 'pentatonic', pads: setPads };
    }
  }
  for (const p of live) if (!kit.sets?.[p.render.set]) throw new Error(`pad ${p.pad}: live phrase needs keys set "${p.render.set}"`);
  fs.writeFileSync(path.join(dir, 'kit.json'), JSON.stringify(kit, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'sources.json'), JSON.stringify(sources, null, 2) + '\n');
  const lines = [`# ${ch.name}: sources and licences`, '', 'Every source below is CC0. Pads were rendered by tools/kit-builder from these files.', ''];
  for (const s of sources) {
    lines.push(s.set ? `- **Keys "${s.set}" ${s.pad} ${s.name}**: ${s.processing}` : `- **Pad ${s.pad} ${s.name}**: ${s.processing}`);
    for (const c of s.sources) lines.push(`  - ${c.title} by ${c.author} (${c.url}): ${c.licence}, ${c.quality}. ${c.licence_check}`);
  }
  fs.writeFileSync(path.join(dir, 'CREDITS.md'), lines.join('\n') + '\n');
}

const [recipePath, only] = process.argv.slice(2);
if (!recipePath) { console.error('usage: build.mjs <recipe.mjs> [character-id]'); process.exit(1); }
const recipe = (await import(pathToFileURL(path.resolve(recipePath)).href)).default;
const baseDir = path.dirname(path.resolve(recipePath));
for (const ch of recipe.characters) if (!only || ch.id === only) await buildCharacter(recipe, ch, baseDir);
if (recipe.sfx && (!only || only === 'sfx')) {
  const dir = path.join(baseDir, 'sfx');
  fs.mkdirSync(dir, { recursive: true });
  const sources = [];
  log('\n== sfx');
  for (const fx of recipe.sfx) {
    const { audio, credits, notes } = await renderPad({ pad: 0, ...fx }, recipe);
    const file = `${fx.name}.wav`;
    fs.writeFileSync(path.join(dir, file), D.writeWav16(audio));
    sources.push({ file, processing: notes.join('; ') + '; peak-normalised to -1 dBFS; 48 kHz 16-bit', sources: credits });
    log(`  ${fx.name} ${D.dur(audio).toFixed(2)} s`);
  }
  fs.writeFileSync(path.join(dir, 'sources.json'), JSON.stringify(sources, null, 2) + '\n');
}
log('\ndone');
