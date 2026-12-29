import { decodeAudio, encodeWav, wavRate, AUDIO_EXT } from '../../lib/audio-file.js';
import { analyse, matchGain, TARGET_LUFS } from '../../lib/loudness.js';
import { makeZip, readZip } from '../../lib/zip.js';
import { connectSK12 } from '../../lib/sk12-midi.js';
import { kvStore } from '../../lib/kv-store.js';
import { LICENCES, effectiveLicence, setOverride, getOverride } from './licence.js';
import * as FS from './freesound.js';
import * as GH from './github.js';
import * as LOCAL from './local.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDur = s => s == null || isNaN(s) ? '' : s < 10 ? s.toFixed(2) + ' s' : s < 60 ? s.toFixed(1) + ' s' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const fmtSize = b => b == null ? '' : b < 1e6 ? Math.round(b / 1024) + ' KB' : (b / 1e6).toFixed(1) + ' MB';
const round = (x, n = 4) => Math.round(x * 10 ** n) / 10 ** n;
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'sound';

const PALETTE = ['#ff6b6b', '#ff9f43', '#feca57', '#c8e05a', '#1dd1a1', '#2ec4b6', '#48dbfb', '#54a0ff',
  '#7d6bff', '#a29bfe', '#d980fa', '#ff9ff3', '#fd79a8', '#e17055', '#b5a48b', '#c8d6e5'];

const kv = kvStore('sk12-sound-browser');

// ---------------------------------------------------------------- audio engine
const ctx = new AudioContext({ latencyHint: 'interactive' });
const master = ctx.createGain();
const limiter = ctx.createDynamicsCompressor();
limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20;
limiter.attack.value = 0.001; limiter.release.value = 0.12;
master.connect(limiter).connect(ctx.destination);

function ensureAudio() {
  if (ctx.state !== 'running') ctx.resume().then(renderAudioState);
}
function renderAudioState() {
  const el = $('#audioState');
  const on = ctx.state === 'running';
  el.textContent = on ? 'Sound on' : 'Click anywhere to turn sound on';
  el.className = 'chip ' + (on ? 'ok' : 'warn');
}
document.addEventListener('pointerdown', ensureAudio, true);
document.addEventListener('keydown', ensureAudio, true);
ctx.onstatechange = renderAudioState;

const matched = () => $('#matchLoud').checked;
$('#matchLoud').checked = localStorage.getItem('sk12-browser-match') !== '0';
$('#matchLoud').addEventListener('change', () => localStorage.setItem('sk12-browser-match', matched() ? '1' : '0'));

function play(buffer, { start = 0, end, pitch = 0, gain = 1 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const rate = 2 ** (pitch / 12);
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  src.connect(g).connect(master);
  const t = ctx.currentTime;
  const stopEnd = end != null && end < buffer.duration - 0.001;
  const dur = Math.max(0.005, (end ?? buffer.duration) - start);
  if (start > 0) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.0015); }
  else g.gain.setValueAtTime(gain, t);
  if (stopEnd) {
    const stopAt = t + dur / rate;
    g.gain.setValueAtTime(gain, Math.max(t + 0.002, stopAt - 0.004));
    g.gain.linearRampToValueAtTime(0, stopAt);
  }
  src.start(t, start, dur);
  return { src, g };
}
function fadeStop(v) {
  if (!v) return;
  const t = ctx.currentTime;
  v.g.gain.cancelScheduledValues(t);
  v.g.gain.setTargetAtTime(0, t, 0.01);
  try { v.src.stop(t + 0.08); } catch { /* already stopped */ }
}

// Decoded audio per item, most recently used last.
const cache = new Map();
const CACHE_MAX = 150;

async function fetchBytes(item) {
  if (item.source === 'local') return item.file.arrayBuffer();
  const r = await fetch(item.audioUrl);
  if (!r.ok) throw new Error(`Download failed (${r.status})`);
  let ab = await r.arrayBuffer();
  if (item.source === 'github' && ab.byteLength < 400 && new TextDecoder().decode(ab).startsWith('version https://git-lfs')) {
    const r2 = await fetch(item.lfsUrl);
    if (!r2.ok) throw new Error(`LFS download failed (${r2.status})`);
    ab = await r2.arrayBuffer();
  }
  return ab;
}

function getAudio(item) {
  let p = cache.get(item.id);
  if (p) { cache.delete(item.id); cache.set(item.id, p); return p; }
  p = (async () => {
    const bytes = await fetchBytes(item);
    const dec = await decodeAudio(ctx, bytes, item.fileName || ('x.' + (item.ext || '')));
    return { bytes, ...dec, analysis: analyse(dec.buffer), quality: item.source === 'freesound' ? 'preview' : 'original' };
  })();
  cache.set(item.id, p);
  p.catch(() => cache.delete(item.id));
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return p;
}

let auditionVoice = null, auditionToken = 0;
async function audition(item) {
  ensureAudio();
  fadeStop(auditionVoice); auditionVoice = null;
  const token = ++auditionToken;
  try {
    const a = await getAudio(item);
    if (token !== auditionToken) return;
    auditionVoice = play(a.buffer, { start: a.analysis.start, gain: matched() ? matchGain(a.analysis.lufs) : 1 });
  } catch (e) {
    if (token === auditionToken) showCurrentError(item, e);
  }
}
function stopAll() { auditionToken++; fadeStop(auditionVoice); auditionVoice = null; }

// ---------------------------------------------------------------- state
const state = {
  source: 'freesound',
  view: 'results',
  results: { freesound: [], github: [], local: [] },
  cursors: { freesound: -1, github: -1, local: -1, shortlist: -1 },
  fsNext: null,
  shortlist: [],
  pads: Array(16).fill(null),
  target: 0,
};
const gh = { repos: null, repo: null, cwd: '', filter: '' };
const local = { folder: null, cwd: '', filter: '' };
const itemsById = new Map();

const curKey = () => state.view === 'shortlist' ? 'shortlist' : state.source;
const list = () => state.view === 'shortlist' ? state.shortlist : state.results[state.source];
const cur = () => list()[state.cursors[curKey()]] || null;
const inShortlist = item => state.shortlist.some(x => x.id === item.id);

function licBadge(item) {
  const l = effectiveLicence(item);
  const info = LICENCES[l.code] || LICENCES.unknown;
  return `<span class="badge ${info.ok ? 'ok' : 'bad'}" title="${esc(l.how)}">${esc(info.label)}${l.manual ? ' ✓' : ''}</span>`;
}

// ---------------------------------------------------------------- list
function padsUsing() {
  const m = new Map();
  state.pads.forEach((p, i) => { if (p) { const a = m.get(p.item.id) || []; a.push(i + 1); m.set(p.item.id, a); } });
  return m;
}

function renderList() {
  const items = list();
  const el = $('#list');
  const using = padsUsing();
  const ci = state.cursors[curKey()];
  $('#resCount').textContent = state.results[state.source].length ? `(${state.results[state.source].length}${state.source === 'freesound' && state.fsNext ? '+' : ''})` : '';
  $('#slCount').textContent = state.shortlist.length ? `(${state.shortlist.length})` : '';
  if (!items.length) {
    el.innerHTML = `<div class="dim small" style="padding:12px">${state.view === 'shortlist' ? 'Nothing shortlisted yet. Press S on a sound.' : 'No sounds here yet.'}</div>`;
    return;
  }
  el.innerHTML = items.map((it, i) => {
    itemsById.set(it.id, it);
    const meta = [fmtDur(it.duration), it.meta?.key, it.meta?.bpm ? it.meta.bpm + ' bpm' : '', !it.duration ? fmtSize(it.sizeBytes) : ''].filter(Boolean).join(' · ');
    const pads = using.get(it.id);
    return `<div class="it ${i === ci ? 'cur' : ''}" data-i="${i}" draggable="true">
      <span class="star ${inShortlist(it) ? 'on' : ''}">${inShortlist(it) ? '★' : '☆'}</span>
      <div style="min-width:0"><div class="nm">${esc(it.name)}</div><div class="sb">${esc(it.sub)}</div></div>
      <div class="mt">${esc(meta)}${pads ? `<div class="onpad">pad ${pads.join(', ')}</div>` : ''}</div>
      ${licBadge(it)}</div>`;
  }).join('') + (state.view === 'results' && state.source === 'freesound' && state.fsNext ? '<button class="more" id="fsMore">More results</button>' : '');
  $('#fsMore')?.addEventListener('click', () => fsSearch(true));
}

$('#list').addEventListener('click', e => {
  const row = e.target.closest('.it');
  if (!row) return;
  const i = +row.dataset.i;
  if (e.target.closest('.star')) { toggleShortlist(list()[i]); return; }
  select(i, true);
});
$('#list').addEventListener('dragstart', e => {
  const row = e.target.closest('.it');
  if (!row) return;
  e.dataTransfer.setData('text/x-sk12-item', list()[+row.dataset.i].id);
  e.dataTransfer.effectAllowed = 'copy';
});

function select(i, doPlay) {
  const items = list();
  if (!items.length) return;
  i = Math.max(0, Math.min(items.length - 1, i));
  state.cursors[curKey()] = i;
  const rows = $('#list').querySelectorAll('.it');
  rows.forEach(r => r.classList.toggle('cur', +r.dataset.i === i));
  rows[i]?.scrollIntoView({ block: 'nearest' });
  renderCurrent();
  if (doPlay) audition(items[i]);
  for (const j of [i + 1, i + 2]) {
    const n = items[j];
    if (n && (n.sizeBytes == null || n.sizeBytes < 5e6)) getAudio(n).catch(() => {});
  }
}
function move(d) {
  const i = state.cursors[curKey()];
  select(i < 0 ? 0 : i + d, true);
}

function setView(v) {
  state.view = v;
  document.querySelectorAll('.list-tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  renderList(); renderCurrent();
}
document.querySelectorAll('.list-tabs button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));

function toggleShortlist(item) {
  if (!item) return;
  const i = state.shortlist.findIndex(x => x.id === item.id);
  if (i >= 0) state.shortlist.splice(i, 1); else state.shortlist.push(item);
  if (state.view === 'shortlist') state.cursors.shortlist = Math.min(state.cursors.shortlist, state.shortlist.length - 1);
  kv.set('shortlist', state.shortlist.map(storableItem)).catch(console.error);
  renderList(); renderCurrent();
}
function storableItem(it) { return { ...it }; }   // File objects store fine in IndexedDB

// ---------------------------------------------------------------- current sound
function renderCurrent() {
  const item = cur();
  const el = $('#current');
  if (!item) {
    el.innerHTML = '<div class="empty dim">Pick a source and a sound. ↑ ↓ to move and hear, <b>S</b> to shortlist, <b>Enter</b> to put it on the target pad.</div>';
    return;
  }
  const l = effectiveLicence(item);
  const info = LICENCES[l.code] || LICENCES.unknown;
  const ovr = getOverride(item.licence.packKey)?.code || '';
  const m = item.meta || {};
  const rows = [
    ['Source', item.source === 'freesound' ? 'Freesound' : item.source === 'github' ? 'GitHub' : item.source === 'local' ? 'Local folder' : item.source],
    ['Where', item.sub],
    ['Length', fmtDur(item.duration)],
    ['File', [m.type || item.ext, m.rate ? m.rate + ' Hz' : '', m.bits ? m.bits + '-bit' : '', m.channels ? (m.channels === 1 ? 'mono' : m.channels + ' ch') : '', fmtSize(item.sizeBytes)].filter(Boolean).join(' · ')],
    ['Key', m.key], ['Note', m.note], ['BPM', m.bpm],
  ].filter(r => r[1]);
  el.innerHTML = `
    <div class="cur-name">${esc(item.name)}</div>
    <div class="cur-sub">${item.pageUrl ? `<a href="${esc(item.pageUrl)}" target="_blank" rel="noopener">${esc(item.sub || item.pageUrl)}</a>` : esc(item.sub)}</div>
    <canvas class="wave" id="curWave"></canvas>
    <div class="small dim" id="curLoud">Loading…</div>
    <div class="row">
      <button id="curPlay">▶ Play (Space)</button>
      <button id="curStar">${inShortlist(item) ? '★ Shortlisted' : '☆ Shortlist (S)'}</button>
      <button id="curAssign" class="primary">Put on pad ${state.target + 1} (Enter)</button>
    </div>
    <div class="lic ${info.ok ? 'ok' : 'bad'}">
      <div><b>Licence: ${esc(info.label)}</b> ${info.ok ? '' : '· <span style="color:var(--bad)">not OK for starter kits</span>'}</div>
      <div class="dim">${esc(l.how)}</div>
      <div class="row">
        ${item.licence.fileUrl ? `<a href="${esc(item.licence.fileUrl)}" target="_blank" rel="noopener">Read the licence / README</a>` : ''}
        ${item.licence.licenceText ? '<a href="#" id="curLicText">Read the licence file</a>' : ''}
        <label>Decide by hand <select id="curOvr">
          <option value="">use what was detected</option>
          <option value="CC0-1.0" ${ovr === 'CC0-1.0' ? 'selected' : ''}>I checked: CC0</option>
          <option value="own" ${ovr === 'own' ? 'selected' : ''}>Our own recording</option>
          <option value="unusable" ${ovr === 'unusable' ? 'selected' : ''}>Not usable</option>
        </select></label>
      </div>
      <div class="dim">${item.source === 'freesound' ? 'Applies to this sound only.' : 'Applies to every file under the same licence file or folder.'}</div>
    </div>
    <dl class="meta">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${m.tags?.length ? `<div class="tags">${m.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
    <div id="curErr" class="small" style="color:var(--bad)"></div>`;
  $('#curPlay').onclick = () => audition(item);
  $('#curStar').onclick = () => toggleShortlist(item);
  $('#curAssign').onclick = () => assign(state.target, item);
  $('#curOvr').onchange = e => { setOverride(item.licence.packKey, e.target.value); renderList(); renderCurrent(); renderPads(); renderPadDetail(); };
  $('#curLicText')?.addEventListener('click', e => { e.preventDefault(); showText(item.licence.licenceText); });
  getAudio(item).then(a => {
    if (cur() !== item) return;
    drawWave($('#curWave'), a.buffer, { start: a.analysis.start, end: a.analysis.end });
    if (!item.duration) item.duration = a.buffer.duration;
    const gdb = 20 * Math.log10(matchGain(a.analysis.lufs));
    $('#curLoud').textContent = `${fmtDur(a.buffer.duration)} · loudest moment ${a.analysis.lufs.toFixed(1)} LUFS · peak ${(20 * Math.log10(a.analysis.peak || 1e-9)).toFixed(1)} dBFS · matched gain ${gdb >= 0 ? '+' : ''}${gdb.toFixed(1)} dB · ${a.quality === 'preview' ? 'Freesound preview (original on export if logged in)' : a.format}`;
  }).catch(e => showCurrentError(item, e));
}
function showCurrentError(item, e) {
  if (cur() !== item) return;
  const el = $('#curErr');
  if (el) el.textContent = 'Could not play this: ' + (e.message || e);
  const ld = $('#curLoud'); if (ld) ld.textContent = '';
}
function showText(t) { $('#textBody').textContent = t; $('#textDialog').showModal(); }

// ---------------------------------------------------------------- waveform
function drawWave(canvas, buffer, { start = 0, end = buffer.duration, colour = '#3d9bff' } = {}) {
  if (!canvas) return;
  const dpr = devicePixelRatio || 1;
  const W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr));
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const d0 = buffer.getChannelData(0), d1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const n = buffer.length, per = n / W, mid = H / 2;
  let peak = 0;
  for (let i = 0; i < n; i += 7) { const v = Math.abs(d0[i]); if (v > peak) peak = v; }
  const scale = peak > 0 ? 0.95 / peak : 1;
  const x0 = start / buffer.duration * W, x1 = end / buffer.duration * W;
  for (let x = 0; x < W; x++) {
    let mn = 0, mx = 0;
    const a = Math.floor(x * per), b = Math.min(n, Math.floor((x + 1) * per) + 1);
    const step = Math.max(1, Math.floor((b - a) / 256));
    for (let i = a; i < b; i += step) { let v = d0[i]; if (d1) v = (v + d1[i]) / 2; if (v < mn) mn = v; if (v > mx) mx = v; }
    g.fillStyle = x >= x0 && x <= x1 ? colour : '#3a404c';
    g.fillRect(x, mid - mx * scale * mid, 1, Math.max(1, (mx - mn) * scale * mid));
  }
  g.fillStyle = '#ffd23d';
  g.fillRect(Math.round(x0), 0, Math.ceil(dpr), H);
  g.fillRect(Math.min(W - Math.ceil(dpr), Math.round(x1)), 0, Math.ceil(dpr), H);
}

// ---------------------------------------------------------------- pads
const padEls = [];
(function buildPads() {
  const box = $('#pads');
  for (let i = 0; i < 16; i++) {
    const el = document.createElement('div');
    el.className = 'pad';
    el.style.gridRow = String(4 - Math.floor(i / 4));
    el.style.gridColumn = String((i % 4) + 1);
    el.addEventListener('click', () => { setTarget(i); playPad(i); });
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drag'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag'));
    el.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('drag'); dropOnPad(i, e.dataTransfer); });
    box.appendChild(el);
    padEls.push(el);
  }
})();

function renderPads() {
  state.pads.forEach((p, i) => {
    const el = padEls[i];
    el.classList.toggle('target', i === state.target);
    el.classList.toggle('full', !!p);
    el.style.setProperty('--c', p?.colour || PALETTE[i]);
    let flag = '';
    if (p) {
      if (!LICENCES[effectiveLicence(p.item).code]?.ok) flag = '<span class="flag bad" title="Licence not OK for starter kits">!</span>';
      else if (p.quality === 'preview') flag = '<span class="flag pv" title="Freesound preview, not the original file">pv</span>';
    }
    el.classList.toggle('loading', !!p?.upgrading || el.dataset.loading === '1');
    el.innerHTML = `<div class="pn">${i + 1}</div><div class="pl">${p ? esc(p.item.name) : '<span class="dim">empty</span>'}</div>${flag}`;
  });
}

function setTarget(i) {
  state.target = (i + 16) % 16;
  renderPads(); renderPadDetail();
  const b = $('#curAssign'); if (b) b.textContent = `Put on pad ${state.target + 1} (Enter)`;
}

const velGain = v => 0.15 + 0.85 * (v / 127) ** 1.5;
function playPad(i, vel = 127) {
  const p = state.pads[i];
  const el = padEls[i];
  el.classList.add('hit');
  setTimeout(() => el.classList.remove('hit'), 90);
  if (!p?.buffer) return;
  ensureAudio();
  const gain = (matched() ? matchGain(p.lufs) : 1) * 10 ** (p.volDb / 20) * velGain(vel);
  play(p.buffer, { start: p.start, end: p.end, pitch: p.pitch, gain });
}

function cleanItem(it) { const { file, ...rest } = it; return rest; }

async function assign(i, item) {
  if (!item) return;
  padEls[i].dataset.loading = '1'; renderPads();
  try {
    const a = await getAudio(item);
    const prev = state.pads[i];
    const p = {
      item: cleanItem(item), bytes: a.bytes, format: a.format, bits: a.bits, buffer: a.buffer,
      lufs: a.analysis.lufs, start: a.analysis.start, end: a.analysis.end, pitch: 0, volDb: 0,
      colour: prev?.colour || PALETTE[i], quality: a.quality, trimEdited: false,
    };
    state.pads[i] = p;
    saveKit();
    renderList(); renderPadDetail();
    playPad(i);
    upgradeOriginal(i);
  } catch (e) {
    $('#kitMsg').innerHTML = `<span style="color:var(--bad)">Could not load ${esc(item.name)}: ${esc(e.message)}</span>`;
  } finally {
    delete padEls[i].dataset.loading; renderPads();
  }
}

async function upgradeOriginal(i) {
  const p = state.pads[i];
  if (!p || p.item.source !== 'freesound' || p.quality === 'original' || !FS.loggedIn()) return false;
  p.upgrading = true; renderPads();
  try {
    const ab = await FS.downloadOriginal(p.item.fsId);
    if (!ab) return false;
    const dec = await decodeAudio(ctx, ab, 'x.' + (p.item.ext || ''));
    if (state.pads[i] !== p) return false;
    const an = analyse(dec.buffer);
    Object.assign(p, { bytes: ab, format: dec.format, bits: dec.bits, buffer: dec.buffer, lufs: an.lufs, quality: 'original' });
    if (!p.trimEdited) { p.start = an.start; p.end = an.end; }
    p.upgradeError = '';
    saveKit();
    return true;
  } catch (e) {
    p.upgradeError = e.message;
    return false;
  } finally {
    p.upgrading = false; renderPads(); if (state.target === i) renderPadDetail();
  }
}

async function dropOnPad(i, dt) {
  const id = dt.getData('text/x-sk12-item');
  if (id && itemsById.get(id)) return assign(i, itemsById.get(id));
  const file = [...dt.files].find(f => AUDIO_EXT.test(f.name));
  if (file) {
    const item = LOCAL.toItem({ root: 'Dropped files', licences: new Map() }, { path: file.name, file });
    item.licence.packKey = `local:dropped:${file.name}:${file.size}`;
    return assign(i, item);
  }
}

// ---------------------------------------------------------------- pad detail
function renderPadDetail() {
  const i = state.target, p = state.pads[i];
  const el = $('#padDetail');
  if (!p) {
    el.innerHTML = `<div class="small dim">Pad ${i + 1} is empty. Pick a sound and press Enter, drag one here, or drop an audio file on the pad.</div>`;
    return;
  }
  const l = effectiveLicence(p.item);
  const info = LICENCES[l.code] || LICENCES.unknown;
  el.innerHTML = `
    <div class="row"><b>Pad ${i + 1}</b> <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${esc(p.item.name)}</span> ${licBadge(p.item)}</div>
    <canvas class="wave edit" id="pdWave" title="Drag to set start and end"></canvas>
    <div class="small dim" id="pdTimes"></div>
    <div class="row">
      <label>Pitch <input type="number" id="pdPitch" min="-24" max="24" step="1" value="${p.pitch}"> st</label>
      <label>Volume <input type="range" id="pdVol" min="-18" max="12" step="0.5" value="${p.volDb}"> <span id="pdVolV"></span></label>
      <label>Colour <input type="color" id="pdCol" value="${p.colour}"></label>
    </div>
    <div class="row">
      <button id="pdPlay">▶ Play</button>
      <button id="pdAuto">Auto trim</button>
      ${p.item.source === 'freesound' && p.quality === 'preview' ? `<button id="pdOrig" ${FS.loggedIn() ? '' : 'disabled title="Log in to Freesound in Settings"'}>Get original file</button>` : ''}
      <button id="pdClear" class="danger">Clear pad</button>
    </div>
    <div class="small dim">${p.quality === 'preview' ? 'Freesound preview (lossy). ' : ''}${p.upgradeError ? `<span style="color:var(--bad)">Original download failed: ${esc(p.upgradeError)}</span> ` : ''}${p.item.pageUrl ? `<a href="${esc(p.item.pageUrl)}" target="_blank" rel="noopener">Source</a> · ` : ''}${esc(info.label)}: ${esc(l.how)}</div>`;

  const canvas = $('#pdWave');
  const redraw = () => {
    drawWave(canvas, p.buffer, { start: p.start, end: p.end, colour: p.colour });
    $('#pdTimes').textContent = `start ${p.start.toFixed(3)} s · end ${p.end.toFixed(3)} s · length ${(p.end - p.start).toFixed(3)} s of ${p.buffer.duration.toFixed(3)} s`;
    $('#pdVolV').textContent = `${p.volDb >= 0 ? '+' : ''}${p.volDb} dB`;
  };
  redraw();
  let which = null;
  const tAt = e => { const r = canvas.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * p.buffer.duration; };
  const setMarker = t => {
    if (which === 'start') p.start = Math.max(0, Math.min(t, p.end - 0.005));
    else p.end = Math.min(p.buffer.duration, Math.max(t, p.start + 0.005));
    redraw();
  };
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    const t = tAt(e);
    which = Math.abs(t - p.start) <= Math.abs(t - p.end) ? 'start' : 'end';
    setMarker(t);
  };
  canvas.onpointermove = e => { if (which) setMarker(tAt(e)); };
  canvas.onpointerup = () => { if (!which) return; which = null; p.trimEdited = true; saveKit(); playPad(i); };
  $('#pdPitch').onchange = e => { p.pitch = Math.max(-24, Math.min(24, Math.round(+e.target.value || 0))); e.target.value = p.pitch; saveKit(); playPad(i); };
  $('#pdVol').oninput = e => { p.volDb = +e.target.value; redraw(); };
  $('#pdVol').onchange = () => { saveKit(); playPad(i); };
  $('#pdCol').oninput = e => { p.colour = e.target.value; renderPads(); redraw(); };
  $('#pdCol').onchange = saveKit;
  $('#pdPlay').onclick = () => playPad(i);
  $('#pdAuto').onclick = () => { const an = analyse(p.buffer); p.start = an.start; p.end = an.end; p.trimEdited = false; redraw(); saveKit(); playPad(i); };
  $('#pdOrig')?.addEventListener('click', async () => { if (await upgradeOriginal(i)) playPad(i); });
  $('#pdClear').onclick = () => { state.pads[i] = null; saveKit(); renderPads(); renderPadDetail(); renderList(); };
}

// ---------------------------------------------------------------- persistence
let saveTimer = 0;
function saveKit() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const pads = state.pads.map(p => { if (!p) return null; const { buffer, upgrading, upgradeError, ...rest } = p; return rest; });
    kv.set('kit', { name: $('#kitName').value, target: state.target, pads }).catch(e => console.error('save failed', e));
  }, 300);
}
$('#kitName').addEventListener('change', saveKit);

async function restore() {
  try {
    const sl = await kv.get('shortlist');
    if (Array.isArray(sl)) state.shortlist = sl;
    const kit = await kv.get('kit');
    if (kit) {
      $('#kitName').value = kit.name || 'New kit';
      state.target = kit.target || 0;
      await Promise.all((kit.pads || []).map(async (p, i) => {
        if (!p) return;
        try { const dec = await decodeAudio(ctx, p.bytes, 'x.' + p.format); state.pads[i] = { ...p, buffer: dec.buffer }; }
        catch (e) { console.warn('pad', i + 1, e); }
      }));
    }
  } catch (e) { console.error(e); }
  renderPads(); renderPadDetail(); renderList();
}

// ---------------------------------------------------------------- kit export / import
function exportAudio(p) {
  if (['wav', 'ogg', 'flac', 'mp3', 'm4a'].includes(p.format)) return { data: new Uint8Array(p.bytes), ext: p.format };
  return { data: encodeWav(p.buffer, p.bits && p.bits <= 16 ? 16 : 24), ext: 'wav' };   // AIFF → WAV, same samples and rate
}

// Peak-normalise to -1 dBFS (a plain level change, capped at +30 dB) as 24-bit WAV.
// WAV and AIFF keep their own sample rate; compressed formats use the decoded rate.
async function normalisedAudio(p) {
  let buf = p.buffer;
  if (p.format === 'wav') {
    const rate = wavRate(new Uint8Array(p.bytes));
    try {
      if (rate && rate !== buf.sampleRate) buf = await new OfflineAudioContext(1, 1, rate).decodeAudioData(p.bytes.slice(0));
    } catch { /* keep decoded buffer */ }
  }
  let peak = 0;
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; }
    chans.push(d);
  }
  const normDb = peak > 0 ? Math.min(30, -1 - 20 * Math.log10(peak)) : 0;
  const k = 10 ** (normDb / 20);
  const scaled = chans.map(d => { const o = new Float32Array(d.length); for (let i = 0; i < d.length; i++) o[i] = d[i] * k; return o; });
  const view = { numberOfChannels: scaled.length, length: buf.length, sampleRate: buf.sampleRate, getChannelData: c => scaled[c] };
  return { data: encodeWav(view, 24), ext: 'wav', normDb };
}

async function exportKit() {
  const msg = $('#kitMsg');
  const used = state.pads.map((p, i) => p && { p, i }).filter(Boolean);
  if (!used.length) { msg.textContent = 'Put some sounds on pads first.'; return; }
  const bad = used.filter(({ p }) => !LICENCES[effectiveLicence(p.item).code]?.ok);
  if (bad.length && !$('#allowNonCC0').checked) {
    msg.innerHTML = `<span style="color:var(--bad)">Not exported. These pads aren't CC0 or our own: ${bad.map(({ p, i }) => `pad ${i + 1} (${esc(LICENCES[effectiveLicence(p.item).code]?.label)})`).join(', ')}.</span> Swap them, decide by hand after reading the licence, or tick "allow non-CC0" for a private test kit.`;
    return;
  }
  const empty = 16 - used.length;
  msg.textContent = 'Preparing…';
  for (const { i } of used) await upgradeOriginal(i);

  const kitName = $('#kitName').value.trim() || 'Kit';
  const normalise = $('#normalise').checked;
  const audio = [];
  for (const { p } of used) audio.push(normalise ? await normalisedAudio(p) : { ...exportAudio(p), normDb: 0 });
  const gains = used.map(({ p }, k) => matchGain(p.lufs + audio[k].normDb) * 10 ** (p.volDb / 20));
  const gMax = Math.max(...gains);
  const files = [], pads = [], sources = [];
  used.forEach(({ p, i }, k) => {
    const { data, ext, normDb } = audio[k];
    const file = `${String(i + 1).padStart(2, '0')}-${slug(p.item.name)}.${ext}`;
    files.push({ name: file, data });
    pads.push({ pad: i + 1, file, colour: p.colour, start: round(p.start), end: round(p.end), pitch: p.pitch, volume: round(gains[k] / gMax) });
    const l = effectiveLicence(p.item);
    const info = LICENCES[l.code] || LICENCES.unknown;
    sources.push({
      pad: i + 1, file, title: p.item.name, author: p.item.author || '', source: p.item.source, source_detail: p.item.sub || '',
      url: p.item.pageUrl || '', freesound_id: p.item.fsId, original_name: p.item.fileName || p.item.name,
      licence: l.code, licence_name: info.label, licence_url: info.url || p.item.licence?.url || '',
      licence_check: l.how, licence_key: p.item.licence?.packKey || '',
      quality: p.quality, normalised_db: round(normDb, 2),
      processing: normDb ? `Level ${normDb > 0 ? 'raised' : 'lowered'} by ${round(Math.abs(normDb), 2)} dB to peak at ${normDb >= 30 ? 'the +30 dB cap' : '-1 dBFS'}; written as 24-bit WAV. No other change.` : (ext === p.format ? 'None: original file' : 'Converted to WAV, same samples'),
      browser: { vol_db: p.volDb, lufs: round(p.lufs + normDb, 2) },
    });
  });
  const kit = { name: kitName, makeup_db: round(20 * Math.log10(gMax), 2), loudness_target_lufs: TARGET_LUFS, pads };
  const credits = [`# ${kitName}: sources and licences`, '', `Exported ${new Date().toISOString().slice(0, 10)} from the sound browser.`, '',
    '| Pad | File | Sound | Author | Licence | Source | Quality |', '|---|---|---|---|---|---|---|',
    ...sources.map(s => `| ${s.pad} | ${s.file} | ${s.title} | ${s.author} | ${s.licence_name} | ${s.url || s.source_detail} | ${s.quality} |`),
    '', '## How each licence was checked', '', ...sources.map(s => `- Pad ${s.pad}: ${s.licence_check}`)].join('\n');
  files.unshift({ name: 'kit.json', data: JSON.stringify(kit, null, 2) }, { name: 'sources.json', data: JSON.stringify(sources, null, 2) }, { name: 'CREDITS.md', data: credits });

  const blob = makeZip(files);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slug(kitName)}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  const previews = used.filter(({ p }) => p.quality === 'preview').length;
  msg.innerHTML = `Exported ${esc(a.download)} (${fmtSize(blob.size)}).` +
    (empty ? ` <span style="color:var(--warn)">${empty} empty pad${empty > 1 ? 's' : ''}: starter kits need all 16.</span>` : '') +
    (previews ? ` <span style="color:var(--warn)">${previews} Freesound preview${previews > 1 ? 's' : ''} (lossy): log in to get originals.</span>` : '') +
    (bad.length ? ` <span style="color:var(--bad)">Contains non-CC0 sounds: not for shipping.</span>` : '');
}
$('#exportBtn').addEventListener('click', exportKit);

async function openKit(file) {
  const msg = $('#kitMsg');
  try {
    const files = await readZip(await file.arrayBuffer());
    const kitPath = [...files.keys()].find(n => n.split('/').pop() === 'kit.json');
    if (!kitPath) throw new Error('No kit.json in this zip');
    const base = kitPath.slice(0, kitPath.length - 'kit.json'.length);
    const kit = JSON.parse(new TextDecoder().decode(files.get(kitPath)));
    let sources = [];
    if (files.has(base + 'sources.json')) sources = JSON.parse(new TextDecoder().decode(files.get(base + 'sources.json')));
    const srcBy = new Map(sources.map(s => [s.pad, s]));
    const pads = Array(16).fill(null);
    for (const kp of kit.pads || []) {
      const u8 = files.get(base + kp.file);
      if (!u8 || kp.pad < 1 || kp.pad > 16) continue;
      const ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
      const dec = await decodeAudio(ctx, ab, kp.file);
      const an = analyse(dec.buffer);
      const s = srcBy.get(kp.pad);
      const item = {
        id: `kit:${kit.name}:${kp.pad}:${kp.file}`, source: s?.source || 'kit', name: s?.title || kp.file.replace(AUDIO_EXT, ''),
        sub: s?.source_detail || `from kit ${kit.name}`, author: s?.author || '', pageUrl: s?.url || '', fsId: s?.freesound_id,
        fileName: s?.original_name || kp.file, ext: dec.format, meta: {},
        licence: { code: s?.licence || 'unknown', how: s ? `From the kit's sources.json: ${s.licence_check || ''}` : 'This kit has no sources.json.', packKey: s?.licence_key || `kit:${kit.name}:${kp.file}` },
      };
      pads[kp.pad - 1] = {
        item, bytes: ab, format: dec.format, bits: dec.bits, buffer: dec.buffer, lufs: an.lufs,
        start: kp.start ?? an.start, end: kp.end ?? an.end, pitch: kp.pitch || 0, volDb: s?.browser?.vol_db ?? 0,
        colour: kp.colour || PALETTE[kp.pad - 1], quality: s?.quality || 'original', trimEdited: kp.start != null,
      };
    }
    state.pads = pads;
    $('#kitName').value = kit.name || file.name.replace(/\.zip$/i, '');
    saveKit(); renderPads(); renderPadDetail(); renderList();
    msg.textContent = `Opened ${file.name}.`;
  } catch (e) {
    msg.innerHTML = `<span style="color:var(--bad)">Could not open ${esc(file.name)}: ${esc(e.message)}</span>`;
  }
}
$('#openKit').addEventListener('change', e => { const f = e.target.files[0]; if (f) openKit(f); e.target.value = ''; });
$('#newKit').addEventListener('click', () => {
  if (state.pads.some(Boolean) && !confirm('Clear all 16 pads and start a new kit? Export first if you want to keep this one.')) return;
  state.pads = Array(16).fill(null);
  $('#kitName').value = 'New kit';
  saveKit(); renderPads(); renderPadDetail(); renderList();
});

// ---------------------------------------------------------------- sources: tabs
function setSource(src) {
  state.source = src;
  document.querySelectorAll('#sourceTabs button').forEach(b => b.classList.toggle('on', b.dataset.src === src));
  for (const s of ['freesound', 'github', 'local']) $('#src-' + s).hidden = s !== src;
  if (src === 'github' && !gh.repos) loadRepoList();
  if (state.view !== 'results') setView('results'); else { renderList(); renderCurrent(); }
}
document.querySelectorAll('#sourceTabs button').forEach(b => b.addEventListener('click', () => setSource(b.dataset.src)));

// ---------------------------------------------------------------- Freesound
const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
for (const mode of ['minor', 'major']) for (const k of KEYS) $('#fsKeySel').insertAdjacentHTML('beforeend', `<option>${k} ${mode}</option>`);

async function fsSearch(more = false) {
  const info = $('#fsInfo');
  const url = more ? state.fsNext : FS.buildSearchUrl({
    query: $('#fsQuery').value, maxDur: $('#fsDur').value, singleEvent: $('#fsSingle').checked, key: $('#fsKeySel').value,
    bpmMin: $('#fsBpmMin').value, bpmMax: $('#fsBpmMax').value, sort: $('#fsSort').value,
  });
  if (!url) return;
  info.textContent = 'Searching…';
  try {
    const r = await FS.search(url);
    state.fsNext = r.next;
    const notCC0 = r.results.filter(x => x.licence.code !== 'CC0-1.0').length;
    state.results.freesound = more ? state.results.freesound.concat(r.results) : r.results;
    info.innerHTML = `${r.count.toLocaleString()} CC0 sounds.${notCC0 ? ` <span style="color:var(--bad)">${notCC0} result(s) came back with another licence and are marked.</span>` : ''}`;
    if (state.source === 'freesound' && state.view === 'results') {
      renderList();
      if (!more && state.results.freesound.length) { $('#fsQuery').blur(); select(0, true); }
    }
  } catch (e) {
    info.innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`;
    if (/API key/.test(e.message)) $('#settings').hidden = false;
  }
}
$('#fsSearch').addEventListener('click', () => fsSearch());
$('#fsQuery').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fsSearch(); } });
for (const id of ['fsDur', 'fsSingle', 'fsKeySel', 'fsSort']) $('#' + id).addEventListener('change', e => { e.target.blur(); if (state.results.freesound.length || $('#fsQuery').value) fsSearch(); });

// Settings
$('#settingsBtn').addEventListener('click', () => { $('#settings').hidden = !$('#settings').hidden; });
$('#fsKey').value = FS.settings.key;
$('#fsClient').value = FS.settings.clientId;
$('#fsRedirect').value = FS.settings.redirect;
$('#selfUrl').textContent = location.origin + location.pathname;
$('#fsKey').addEventListener('change', e => { FS.settings.key = e.target.value; });
$('#fsClient').addEventListener('change', e => { FS.settings.clientId = e.target.value; });
$('#fsRedirect').addEventListener('change', e => { FS.settings.redirect = e.target.value; e.target.value = FS.settings.redirect; });
function renderAuth(text) {
  $('#fsAuthState').innerHTML = text || (FS.loggedIn() ? '<span style="color:var(--ok)">Logged in: exports use original files.</span>' : '<span class="dim">Not logged in: exports use previews.</span>');
}
$('#fsLogin').addEventListener('click', async () => { try { await FS.startLogin(); renderAuth('Finish in the Freesound tab, then paste the code here (or it finishes by itself).'); } catch (e) { renderAuth(`<span style="color:var(--bad)">${esc(e.message)}</span>`); } });
$('#fsFinish').addEventListener('click', async () => {
  try { await FS.finishLogin($('#fsCode').value); $('#fsCode').value = ''; renderAuth(); renderPadDetail(); }
  catch (e) { renderAuth(`<span style="color:var(--bad)">${esc(e.message)}</span>`); }
});
$('#fsLogout').addEventListener('click', () => { FS.logout(); renderAuth(); renderPadDetail(); });
window.addEventListener('storage', e => { if (e.key?.startsWith('sk12-fs-')) { renderAuth(); renderPadDetail(); } });

async function handleOAuthRedirect() {
  const qp = new URLSearchParams(location.search);
  if (!qp.has('code') && !qp.has('error')) return;
  history.replaceState(null, '', location.pathname);
  $('#settings').hidden = false;
  if (qp.get('error')) { renderAuth(`<span style="color:var(--bad)">Freesound login: ${esc(qp.get('error'))}</span>`); return; }
  try { await FS.finishLogin(qp.get('code'), qp.get('state')); renderAuth('<span style="color:var(--ok)">Logged in to Freesound. You can close this tab.</span>'); }
  catch (e) { renderAuth(`<span style="color:var(--bad)">${esc(e.message)}</span>`); }
}

// ---------------------------------------------------------------- tree browsing (GitHub and local)
function browse(files, cwd, filter, toItem) {
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) {
    const items = [];
    for (const f of files) {
      const p = f.path.toLowerCase();
      if (words.every(w => p.includes(w))) { items.push(toItem(f)); if (items.length >= 500) break; }
    }
    return { folders: [], items };
  }
  const prefix = cwd ? cwd + '/' : '';
  const folders = new Map(), items = [];
  for (const f of files) {
    if (!f.path.startsWith(prefix)) continue;
    const rest = f.path.slice(prefix.length);
    const k = rest.indexOf('/');
    if (k >= 0) { const d = rest.slice(0, k); folders.set(d, (folders.get(d) || 0) + 1); }
    else items.push(toItem(f));
  }
  return { folders: [...folders].sort((a, b) => a[0].localeCompare(b[0])), items };
}

function renderTree(kind) {
  const st = kind === 'github' ? gh : local;
  const data = kind === 'github' ? st.repo : st.folder;
  const crumbs = $(kind === 'github' ? '#ghCrumbs' : '#localCrumbs');
  const folders = $(kind === 'github' ? '#ghFolders' : '#localFolders');
  if (!data) { crumbs.innerHTML = ''; folders.innerHTML = ''; return; }
  const toItem = kind === 'github' ? f => GH.toItem(data, f) : f => LOCAL.toItem(data, f);
  const r = browse(data.files, st.cwd, st.filter, toItem);
  const parts = st.cwd ? st.cwd.split('/') : [];
  crumbs.innerHTML = st.filter ? `${r.items.length}${r.items.length >= 500 ? '+' : ''} matches in ${data.files.length.toLocaleString()} audio files`
    : [`<a data-cwd="">${esc(kind === 'github' ? data.full : 'top')}</a>`, ...parts.map((p, k) => `<a data-cwd="${esc(parts.slice(0, k + 1).join('/'))}">${esc(p)}</a>`)].join(' › ');
  folders.innerHTML = r.folders.map(([d, n]) => `<button data-dir="${esc(d)}">${esc(d)} <span class="dim">${n}</span></button>`).join('');
  crumbs.querySelectorAll('a').forEach(a => a.onclick = () => { st.cwd = a.dataset.cwd; renderTree(kind); });
  folders.querySelectorAll('button').forEach(b => b.onclick = () => { st.cwd = (st.cwd ? st.cwd + '/' : '') + b.dataset.dir; renderTree(kind); });
  state.results[kind] = r.items;
  state.cursors[kind] = -1;
  if (state.source === kind && state.view === 'results') { renderList(); renderCurrent(); }
}

// GitHub
async function loadRepoList() {
  const sel = $('#ghRepo');
  try {
    gh.repos = await GH.listRepos();
    const extra = JSON.parse(localStorage.getItem('sk12-browser-repos') || '[]');
    for (const full of extra) if (!gh.repos.some(r => r.full === full)) gh.repos.push({ full, desc: '' });
    sel.innerHTML = '<option value="">Choose a repo…</option>' + gh.repos.map(r =>
      `<option value="${esc(r.full)}">${esc(r.full)}${r.spdx ? ` · ${esc(r.spdx)}` : ' · no licence detected'}${r.sizeKB ? ` · ${fmtSize(r.sizeKB * 1024)}` : ''}${r.desc ? ` · ${esc(r.desc.slice(0, 50))}` : ''}</option>`).join('');
  } catch (e) {
    sel.innerHTML = `<option value="">${esc(e.message)}</option>`;
  }
}
async function openRepo(full) {
  if (!full) return;
  const lic = $('#ghLicence');
  lic.textContent = `Loading ${full}…`;
  try {
    gh.repo = await GH.loadRepo(full);
    gh.cwd = ''; gh.filter = ''; $('#ghFilter').value = '';
    const ls = [...gh.repo.licences.values()];
    const shown = ls.slice(0, 4).map(l => `${esc(l.path)} → <b style="color:${LICENCES[l.code]?.ok ? 'var(--ok)' : 'var(--bad)'}">${esc(LICENCES[l.code]?.label || l.code)}</b>`).join(' · ');
    lic.innerHTML = `${gh.repo.files.length.toLocaleString()} audio files. ` +
      (ls.length ? `Licence files: ${shown}${ls.length > 4 ? ` and ${ls.length - 4} more` : ''}.` : '<span style="color:var(--bad)">No licence file in this repo: its sounds count as unlicensed.</span>') +
      (gh.repo.readme ? ` <a href="${esc(GH.blobUrl(full, gh.repo.branch, gh.repo.readme.path))}" target="_blank" rel="noopener">README</a>` : '');
    renderTree('github');
  } catch (e) {
    lic.innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`;
  }
}
$('#ghRepo').addEventListener('change', e => openRepo(e.target.value));
$('#ghAddBtn').addEventListener('click', () => {
  const full = $('#ghAdd').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(full)) return;
  const extra = JSON.parse(localStorage.getItem('sk12-browser-repos') || '[]');
  if (!extra.includes(full)) { extra.push(full); localStorage.setItem('sk12-browser-repos', JSON.stringify(extra)); }
  if (gh.repos && !gh.repos.some(r => r.full === full)) {
    gh.repos.push({ full, desc: '' });
    $('#ghRepo').insertAdjacentHTML('beforeend', `<option value="${esc(full)}">${esc(full)}</option>`);
  }
  $('#ghRepo').value = full; $('#ghAdd').value = '';
  openRepo(full);
});
let filterTimer = 0;
$('#ghFilter').addEventListener('input', e => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { gh.filter = e.target.value; renderTree('github'); }, 150); });
$('#ghFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); select(0, true); } });

// Local
async function openLocal(all) {
  if (!all.length) return;
  local.folder = await LOCAL.buildFolder(all);
  local.cwd = ''; local.filter = ''; $('#localFilter').value = '';
  const ls = [...local.folder.licences.values()];
  $('#localLicence').innerHTML = `${local.folder.files.length.toLocaleString()} audio files in “${esc(local.folder.root)}”. ` +
    (ls.length ? `Licence files: ${ls.slice(0, 4).map(l => `${esc(l.path)} → <b>${esc(LICENCES[l.code]?.label || l.code)}</b>`).join(' · ')}` :
      '<span style="color:var(--bad)">No licence file found.</span> If they are our own recordings, choose “Our own recording” on any sound: it applies to the folder.');
  if (state.source !== 'local') setSource('local');
  renderTree('local');
}
$('#localPick').addEventListener('change', e => openLocal(LOCAL.filesFromInput(e.target)));
$('#localFilter').addEventListener('input', e => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { local.filter = e.target.value; renderTree('local'); }, 150); });
$('#localFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); select(0, true); } });
const dz = $('#dropZone');
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
// Anything dropped outside a pad goes into the local tab (and the browser never opens the file).
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', async e => {
  e.preventDefault();
  dz.classList.remove('over');
  if (e.dataTransfer.types.includes('text/x-sk12-item')) return;
  const all = await LOCAL.filesFromDrop(e.dataTransfer);
  openLocal(all);
});

// ---------------------------------------------------------------- keyboard
document.addEventListener('keydown', e => {
  const t = e.target;
  const typing = t.matches?.('input:not([type=checkbox]):not([type=range]):not([type=color]), textarea, select');
  if (typing) { if (e.key === 'Escape') t.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  let done = true;
  if (k === 'ArrowDown' || k === 'j') move(1);
  else if (k === 'ArrowUp' || k === 'k') move(-1);
  else if (k === 'ArrowLeft' || k === 'ArrowRight') setView(state.view === 'results' ? 'shortlist' : 'results');
  else if (k === ' ') { const c = cur(); if (c) audition(c); }
  else if (k === 'Escape') stopAll();
  else if (k === 's' || k === 'S') toggleShortlist(cur());
  else if (k === 'Enter') assign(state.target, cur());
  else if (k === '[') setTarget(state.target - 1);
  else if (k === ']') setTarget(state.target + 1);
  else if (k === '/') { const q = { freesound: '#fsQuery', github: '#ghFilter', local: '#localFilter' }[state.source]; $(q).focus(); $(q).select(); }
  else done = false;
  if (done) e.preventDefault();
});

// ---------------------------------------------------------------- MIDI
const midi = connectSK12({
  onPad: (i, v) => { if ($('#followHits').checked) setTarget(i); playPad(i, v); },
  onCC: (cc, v) => { if (v < 64) return; if (cc === 25) move(-1); else if (cc === 26) move(1); },
  onStatus: s => {
    const el = $('#midiState');
    $('#padBase').value = localStorage.getItem('sk12-pad-base') || '52';
    if (!s.ok) { el.textContent = 'MIDI: ' + s.error; el.className = 'chip bad'; return; }
    const pad = s.inputs.filter(n => /SMC/i.test(n));
    el.textContent = pad.length ? 'SK12 connected' : 'SK12 not connected';
    el.className = 'chip ' + (pad.length ? 'ok' : 'warn');
    $('#midiPorts').textContent = s.inputs.length ? 'Inputs: ' + s.inputs.join(', ') : 'No MIDI inputs.';
  },
});
$('#padBase').value = String(midi.padBase);
$('#padBase').addEventListener('change', e => midi.setPadBase(+e.target.value));
$('#followHits').checked = localStorage.getItem('sk12-browser-follow') !== '0';
$('#followHits').addEventListener('change', e => localStorage.setItem('sk12-browser-follow', e.target.checked ? '1' : '0'));

// ---------------------------------------------------------------- start
renderAudioState();
renderAuth();
if (!FS.settings.key) $('#fsInfo').innerHTML = 'Add a Freesound API key in <a href="#" id="openSettings">Settings</a> to search.';
$('#openSettings')?.addEventListener('click', e => { e.preventDefault(); $('#settings').hidden = false; $('#fsKey').focus(); });
renderPads(); renderPadDetail(); renderList();
handleOAuthRedirect();
restore();
window.addEventListener('resize', () => { renderCurrent(); renderPadDetail(); });
