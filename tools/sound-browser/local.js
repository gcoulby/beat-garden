// A local folder dragged in (or picked). Files stay on this machine.

import { classifyText } from './licence.js';
import { AUDIO_EXT } from '../../lib/audio-file.js';

const LICENCE_FILE = /^(licen[cs]e|copying|unlicense|readme)([._-].*)?$/i;

async function walk(entry, prefix, out) {
  if (entry.isFile) {
    const file = await new Promise((res, rej) => entry.file(res, rej));
    out.push({ path: prefix + entry.name, file });
  } else if (entry.isDirectory) {
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) break;
      for (const e of batch) await walk(e, prefix + entry.name + '/', out);
    }
  }
}

/** From a drop event's DataTransfer → [{path, file}] */
export async function filesFromDrop(dt) {
  const entries = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  const out = [];
  for (const e of entries) await walk(e, '', out);
  return out;
}

/** From <input type=file webkitdirectory> → [{path, file}] */
export function filesFromInput(input) {
  return [...input.files].map(file => ({ path: file.webkitRelativePath || file.name, file }));
}

/** → { root, files: [{path, file}], licences: Map(dir → {path, code, text}) } */
export async function buildFolder(all) {
  const root = all[0]?.path.split('/')[0] || 'Dropped files';
  const licences = new Map();
  for (const f of all) {
    const name = f.path.split('/').pop();
    if (!LICENCE_FILE.test(name) || f.file.size > 200000) continue;
    const dir = f.path.slice(0, Math.max(0, f.path.length - name.length - 1));
    const text = await f.file.text();
    const isReadme = /^readme/i.test(name);
    const code = classifyText(text);
    // A README only counts if it clearly states CC0. Otherwise it's just a hint.
    if (isReadme && code !== 'CC0-1.0') continue;
    const prev = licences.get(dir);
    if (!prev || (/^readme/i.test(prev.path.split('/').pop()) && !isReadme)) licences.set(dir, { path: f.path, code, text, isReadme });
  }
  return { root, files: all.filter(f => AUDIO_EXT.test(f.path)), licences };
}

export function toItem(folder, f) {
  let dir = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '';
  let lic = null;
  for (;;) {
    lic = folder.licences.get(dir);
    if (lic || dir === '') break;
    dir = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : '';
  }
  const name = f.path.split('/').pop();
  return {
    id: `local:${f.path}:${f.file.size}`,
    source: 'local',
    name: name.replace(AUDIO_EXT, ''),
    fileName: name,
    sub: f.path.slice(0, Math.max(0, f.path.length - name.length - 1)),
    author: '',
    file: f.file,
    ext: name.split('.').pop().toLowerCase(),
    sizeBytes: f.file.size,
    meta: {},
    licence: lic
      ? { code: lic.code, packKey: `local:${folder.root}:${lic.path}`, licenceText: lic.text,
          how: `${lic.isReadme ? 'README' : 'Licence file'} ${lic.path} reads as ${lic.code}.` }
      : { code: 'unknown', packKey: `local:${folder.root}:(none)`, how: `No licence file in ${folder.root}. If these are our own recordings, set the licence to "Our own".` },
  };
}
