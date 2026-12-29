// Grown-up settings, opened by a long press on the scene picture. Not part of her play screen.
//  - Backup: all her stuff (edits, own sounds, beats, tempo/swing, chosen sound) as one file; restore it.
//  - Storage: ask the browser to keep it (persistent storage), show how much is used.
//  - Downloads: read a kits.json list ({ kits: [{ id, name, version, url, scene?, colour? }] }), download kit zips,
//    keep them in IndexedDB "pad-sampler-kits". They join the scene as extra sounds. Her edits are stored
//    apart (by sound id), so updating or removing a kit never touches them.
import { kvStore } from '../lib/kv-store.js';
import { makeZip, readZip } from '../lib/zip.js';

const mine = kvStore('pad-sampler-mine');
const kitsDb = kvStore('pad-sampler-kits');
const LOCAL_PREFIXES = ['pond-', 'pad-'];
const KITS_URL_KEY = 'pad-kits-url';
const BACKUP_FORMAT = 'pad-sampler-backup';

// ------------------------------------------------------------------ long press
/** Calls fn after the element is held for ms. The element gets class "holding" while held (for a fill ring). */
export function longPress(el, ms, fn) {
  let timer = null;
  const end = () => { clearTimeout(timer); timer = null; el.classList.remove('holding'); };
  el.style.setProperty('--hold', `${ms}ms`);
  el.addEventListener('pointerdown', e => {
    end();
    el.classList.add('holding');
    timer = setTimeout(() => { end(); fn(); }, ms);
    e.preventDefault();
  });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(t, end);
  el.addEventListener('contextmenu', e => e.preventDefault());
}

// ------------------------------------------------------------------ backup
const isBytes = v => v instanceof Uint8Array || v instanceof ArrayBuffer;

function pack(value, bins) {
  if (isBytes(value)) {
    const name = `bin/${bins.length}.bin`;
    bins.push({ name, data: value instanceof ArrayBuffer ? new Uint8Array(value) : value, ab: value instanceof ArrayBuffer });
    return { $bin: name, ab: value instanceof ArrayBuffer || undefined };
  }
  if (Array.isArray(value)) return value.map(v => pack(v, bins));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v, bins)]));
  return value;
}

function unpack(value, files) {
  if (Array.isArray(value)) return value.map(v => unpack(v, files));
  if (value && typeof value === 'object') {
    if (typeof value.$bin === 'string') {
      const d = files.get(value.$bin);
      if (!d) throw new Error(`Backup is missing ${value.$bin}`);
      return value.ab ? d.slice().buffer : d.slice();
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, unpack(v, files)]));
  }
  return value;
}

const localKeys = () => Object.keys(localStorage).filter(k => LOCAL_PREFIXES.some(p => k.startsWith(p)));

export async function makeBackup() {
  const bins = [];
  const entries = (await mine.entries()).map(([k, v]) => [k, pack(v, bins)]);
  const local = Object.fromEntries(localKeys().map(k => [k, localStorage.getItem(k)]));
  const manifest = { format: BACKUP_FORMAT, version: 1, created: new Date().toISOString(), mine: entries, local };
  return makeZip([{ name: 'backup.json', data: JSON.stringify(manifest) }, ...bins.map(b => ({ name: b.name, data: b.data }))]);
}

/** Read a backup file → { manifest, apply() }. apply() replaces everything of hers with the backup. */
export async function readBackup(arrayBuffer) {
  const files = await readZip(arrayBuffer);
  const raw = files.get('backup.json');
  if (!raw) throw new Error('Not a backup file');
  const manifest = JSON.parse(new TextDecoder().decode(raw));
  if (manifest.format !== BACKUP_FORMAT) throw new Error('Not a backup file');
  if (manifest.version > 1) throw new Error('This backup was made by a newer version');
  const entries = manifest.mine.map(([k, v]) => [k, unpack(v, files)]);   // check it all before touching anything
  return {
    manifest,
    async apply() {
      await mine.clear();
      for (const [k, v] of entries) await mine.set(k, v);
      for (const k of localKeys()) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(manifest.local || {})) localStorage.setItem(k, v);
    },
  };
}

// ------------------------------------------------------------------ downloaded kits
export const installedKits = async () => (await kitsDb.get('installed').catch(() => null)) || [];

/** Download a kit zip, check it, and keep it. entry: { id, name, version, url, scene?, colour? } */
export async function installKit(entry, listUrl) {
  if (!/^[\w-]+$/.test(entry.id || '')) throw new Error('Kit id must be letters, numbers, - or _');
  const url = new URL(entry.url, listUrl).href;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const zip = await readZip(await res.arrayBuffer());
  const kitPath = [...zip.keys()].filter(n => n.endsWith('kit.json') && !n.includes('__MACOSX')).sort((a, b) => a.length - b.length)[0];
  if (!kitPath) throw new Error('No kit.json in the zip');
  const root = kitPath.slice(0, -'kit.json'.length);
  const files = {};
  for (const [n, d] of zip) if (n.startsWith(root) && !n.includes('__MACOSX')) files[n.slice(root.length)] = d;
  const kit = JSON.parse(new TextDecoder().decode(files['kit.json']));
  if (!Array.isArray(kit.pads) || !kit.pads.length) throw new Error('kit.json has no pads');
  const need = [...kit.pads, ...Object.values(kit.sets || {}).flatMap(s => s.pads || [])].map(p => p.file).filter(Boolean);
  const missing = need.filter(f => !files[f]);
  if (missing.length) throw new Error(`Missing in the zip: ${missing.slice(0, 3).join(', ')}`);
  if (files['project.json']) JSON.parse(new TextDecoder().decode(files['project.json']));
  await kitsDb.set(`files:${entry.id}`, files);
  const list = (await installedKits()).filter(k => k.id !== entry.id);
  list.push({ id: entry.id, name: entry.name || kit.name, version: entry.version ?? 1, scene: entry.scene || null, colour: entry.colour || null, url, installed: new Date().toISOString() });
  await kitsDb.set('installed', list);
}

export async function removeKit(id) {
  await kitsDb.del(`files:${id}`);
  await kitsDb.set('installed', (await installedKits()).filter(k => k.id !== id));
}

/** Add the downloaded kits meant for this scene to scene.characters (each brings its beat, or an empty one). */
export async function addDownloadedSounds(scene, engine) {
  for (const k of await installedKits().catch(() => [])) {
    if (k.scene && k.scene !== scene.id) continue;
    const files = await kitsDb.get(`files:${k.id}`).catch(() => null);
    if (!files?.['kit.json']) continue;
    const text = n => new TextDecoder().decode(files[n]);
    const id = `dl-${k.id}`;
    const project = files['project.json'] ? JSON.parse(text('project.json')) : emptyProject(k.name);
    project.name = `${id}:${project.name || k.name}`;     // her beat copy is keyed by name: keep it apart from the demos
    scene.characters.push({
      id, name: k.name, colour: k.colour || '#b48cff', downloaded: true, projectData: project,
      kitData: () => engine.loadKitFrom(JSON.parse(text('kit.json')), async n => files[n].slice().buffer),
    });
  }
}

function emptyProject(name) {
  const seq = { bars: 1, tracks: {} };
  return { name, bpm: 88, swing: 0.56, steps_per_bar: 16, sequences: { A: seq, B: { ...seq }, C: { ...seq }, D: { ...seq } } };
}

// ------------------------------------------------------------------ the settings screen
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mb = n => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;

export function openSettings({ onClose } = {}) {
  if (document.getElementById('settings')) return;
  let changed = false;
  const el = document.createElement('div');
  el.id = 'settings';
  el.innerHTML = `
  <div class="sheet" role="dialog" aria-label="Grown-up settings">
    <button class="close" aria-label="Close">×</button>
    <h2>Grown-up settings</h2>
    <section>
      <h3>Backup</h3>
      <p>Everything she has made: her sounds, trims, beats and tempos. Downloaded kits are not included; download them again after restoring.</p>
      <button class="save">Save backup</button>
      <label class="btn">Restore backup…<input type="file" class="restore" accept=".zip,.padbackup,application/zip" hidden></label>
      <p class="msg backup-msg"></p>
    </section>
    <section>
      <h3>Storage</h3>
      <p class="storage">…</p>
      <button class="persist">Keep her stuff (ask the browser)</button>
    </section>
    <section>
      <h3>Download kits</h3>
      <p>Address of a <code>kits.json</code> list. It must allow cross-origin requests (GitHub Pages and raw.githubusercontent.com do).</p>
      <div class="row"><input class="url" type="url" placeholder="https://…/kits.json" spellcheck="false"><button class="check">Check</button></div>
      <p class="msg kits-msg"></p>
      <ul class="kits"></ul>
    </section>
  </div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s);
  const say = (sel, text, bad) => { const m = $(sel); m.textContent = text; m.classList.toggle('bad', !!bad); };
  const close = () => { el.remove(); onClose?.(changed); };
  $('.close').addEventListener('click', close);
  el.addEventListener('pointerdown', e => { if (e.target === el) close(); });
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  el.addEventListener('keyup', e => e.stopPropagation());

  // backup
  $('.save').addEventListener('click', async () => {
    try {
      navigator.storage?.persist?.().catch(() => {});
      const blob = await makeBackup();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `pad-sampler-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      say('.backup-msg', `Saved (${mb(blob.size)}).`);
    } catch (e) { say('.backup-msg', `Could not save: ${e.message}`, true); }
  });
  $('.restore').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const b = await readBackup(await f.arrayBuffer());
      const when = new Date(b.manifest.created).toLocaleString();
      if (!confirm(`Replace everything she has made on this computer with the backup from ${when}?`)) return;
      await b.apply();
      say('.backup-msg', 'Restored. Reloading…');
      setTimeout(() => location.reload(), 600);
    } catch (err) { say('.backup-msg', `Could not restore: ${err.message}`, true); }
  });

  // storage
  const showStorage = async () => {
    const persisted = await navigator.storage?.persisted?.().catch(() => false);
    const est = await navigator.storage?.estimate?.().catch(() => null);
    $('.storage').textContent = `${persisted ? 'Kept: the browser will not clear it on its own.' : 'Not protected: the browser may clear it if the disk gets full.'}${est ? ` Using ${mb(est.usage || 0)}.` : ''}`;
    $('.persist').hidden = !!persisted;
  };
  $('.persist').addEventListener('click', async () => { await navigator.storage?.persist?.().catch(() => false); showStorage(); });
  showStorage();

  // downloads
  let listUrl = localStorage.getItem(KITS_URL_KEY) || '';
  let remote = [];
  $('.url').value = listUrl;
  const renderKits = async () => {
    const inst = await installedKits();
    const byId = new Map(inst.map(k => [k.id, k]));
    const rows = remote.map(r => ({ r, have: byId.get(r.id) }));
    for (const k of inst) if (!remote.some(r => r.id === k.id)) rows.push({ r: null, have: k });
    $('.kits').innerHTML = rows.map(({ r, have }) => {
      const name = esc(r?.name || have.name), id = esc(r?.id || have.id);
      const newer = r && have && (r.version ?? 1) > (have.version ?? 1);
      const status = have ? `installed v${esc(have.version)}${newer ? `, v${esc(r.version)} available` : ''}` : `v${esc(r.version ?? 1)}`;
      return `<li data-id="${id}"><span class="name">${name}</span> <span class="ver">${status}</span>
        ${r && (!have || newer) ? `<button class="get">${have ? 'Update' : 'Download'}</button>` : ''}
        ${have ? '<button class="del">Remove</button>' : ''}</li>`;
    }).join('') || '';
    el.querySelectorAll('.kits li').forEach(li => {
      const id = li.dataset.id;
      li.querySelector('.get')?.addEventListener('click', async ev => {
        ev.target.disabled = true; ev.target.textContent = 'Downloading…';
        try { await installKit(remote.find(r => r.id === id), listUrl); changed = true; say('.kits-msg', 'Done. It appears as a new sound when you close this.'); }
        catch (err) { say('.kits-msg', `${id}: ${err.message}`, true); }
        renderKits();
      });
      li.querySelector('.del')?.addEventListener('click', async () => {
        if (!confirm('Remove this kit? Her changes to it are kept and come back if it is downloaded again.')) return;
        await removeKit(id); changed = true; renderKits();
      });
    });
  };
  $('.check').addEventListener('click', async () => {
    listUrl = $('.url').value.trim();
    if (!listUrl) return;
    say('.kits-msg', 'Checking…');
    try {
      const res = await fetch(listUrl, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      remote = (Array.isArray(j) ? j : j.kits || []).filter(k => k && k.id && k.url);
      localStorage.setItem(KITS_URL_KEY, listUrl);
      say('.kits-msg', remote.length ? `${remote.length} kit${remote.length > 1 ? 's' : ''} in the list.` : 'The list is empty.');
    } catch (err) { remote = []; say('.kits-msg', `Could not read the list: ${err.message}`, true); }
    renderKits();
  });
  renderKits();
  $('.close').focus();
}
