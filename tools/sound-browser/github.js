// GitHub sample repos, read anonymously (60 API calls an hour; each repo costs about 3).
// Licence is decided per file: the nearest licence file above it in the tree, else the repo's.

import { classifyText, fromSpdx } from './licence.js';
import { AUDIO_EXT } from '../../lib/audio-file.js';

const API = 'https://api.github.com';
const LICENCE_FILE = /(^|\/)(licen[cs]e|copying|unlicense)([._-][^/]*)?$/i;
const README_FILE = /(^|\/)readme(\.[^/]*)?$/i;

export const PRESET_REPOS = ['sgossner/VCSL'];
export const PRESET_ORGS = ['smpldsnds'];

async function gh(path) {
  const r = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
  if (r.status === 403 || r.status === 429) throw new Error('GitHub rate limit reached (60 requests an hour without login). Try again later.');
  if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status} for ${path}`), { status: r.status });
  return r.json();
}

export function rawUrl(full, branch, path) {
  return `https://raw.githubusercontent.com/${full}/${branch}/${path.split('/').map(encodeURIComponent).join('/')}`;
}
export function blobUrl(full, branch, path) {
  return `https://github.com/${full}/blob/${branch}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export async function listRepos() {
  const out = PRESET_REPOS.map(full => ({ full, desc: 'Versilian Community Sample Library', spdx: null }));
  for (const org of PRESET_ORGS) {
    try {
      const repos = await gh(`/users/${org}/repos?per_page=100`);
      for (const r of repos) if (r.name !== '.github') out.push({ full: r.full_name, desc: r.description || '', spdx: r.license?.spdx_id || null, sizeKB: r.size });
    } catch (e) { console.warn(e); }
  }
  return out;
}

const repoCache = new Map();

/** → { full, branch, files: [{path, size}], licences: Map(dir → {path, code, text}), repoLicence, readme } */
export async function loadRepo(full) {
  if (repoCache.has(full)) return repoCache.get(full);
  const p = (async () => {
    const info = await gh(`/repos/${full}`);
    const branch = info.default_branch;
    const tree = await gh(`/repos/${full}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    const blobs = tree.tree.filter(x => x.type === 'blob');
    const files = blobs.filter(x => AUDIO_EXT.test(x.path)).map(x => ({ path: x.path, size: x.size }));

    // Every licence file in the tree, read and classified.
    const licences = new Map();
    const licFiles = blobs.filter(x => LICENCE_FILE.test(x.path)).slice(0, 25);
    await Promise.all(licFiles.map(async x => {
      const dir = x.path.includes('/') ? x.path.slice(0, x.path.lastIndexOf('/')) : '';
      try {
        const text = await (await fetch(rawUrl(full, branch, x.path))).text();
        const code = classifyText(text);
        const prev = licences.get(dir);
        if (!prev || (prev.code !== 'CC0-1.0' && code === 'CC0-1.0')) licences.set(dir, { path: x.path, code, text });
      } catch { /* ignore */ }
    }));
    const spdx = info.license?.spdx_id || null;
    const repoLicence = { spdx, code: fromSpdx(spdx) };

    const readmePath = blobs.find(x => README_FILE.test(x.path) && !x.path.includes('/'))?.path;
    let readme = null;
    if (readmePath) {
      try { readme = { path: readmePath, text: await (await fetch(rawUrl(full, branch, readmePath))).text() }; } catch { /* ignore */ }
    }
    return { full, branch, desc: info.description || '', files, licences, repoLicence, readme, truncated: tree.truncated };
  })();
  repoCache.set(full, p);
  p.catch(() => repoCache.delete(full));
  return p;
}

export function licenceFor(repo, path) {
  let dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
  for (;;) {
    const l = repo.licences.get(dir);
    if (l) return {
      code: l.code,
      packKey: `gh:${repo.full}:${l.path}`,
      fileUrl: blobUrl(repo.full, repo.branch, l.path),
      how: `Licence file ${repo.full}/${l.path} reads as ${l.code}${repo.repoLicence.spdx ? ` (GitHub detects the repo licence as ${repo.repoLicence.spdx})` : ''}.`,
    };
    if (dir === '') break;
    dir = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : '';
  }
  const hint = repo.readme && /\bCC0\b|public domain/i.test(repo.readme.text) ? ' The README mentions CC0 or public domain: read it and decide by hand.' : '';
  return {
    code: repo.repoLicence.code || 'unknown',
    packKey: `gh:${repo.full}:(no licence file)`,
    fileUrl: repo.readme ? blobUrl(repo.full, repo.branch, repo.readme.path) : `https://github.com/${repo.full}`,
    how: `No licence file found above this file in ${repo.full}.${hint}`,
  };
}

export function toItem(repo, f) {
  const name = f.path.split('/').pop();
  const dir = f.path.slice(0, Math.max(0, f.path.length - name.length - 1));
  return {
    id: `gh:${repo.full}:${f.path}`,
    source: 'github',
    name: name.replace(AUDIO_EXT, ''),
    fileName: name,
    sub: `${repo.full} › ${dir}`,
    author: repo.full.split('/')[0],
    pageUrl: blobUrl(repo.full, repo.branch, f.path),
    audioUrl: rawUrl(repo.full, repo.branch, f.path),
    lfsUrl: `https://media.githubusercontent.com/media/${repo.full}/${repo.branch}/${f.path.split('/').map(encodeURIComponent).join('/')}`,
    ext: name.split('.').pop().toLowerCase(),
    sizeBytes: f.size,
    meta: {},
    licence: licenceFor(repo, f.path),
  };
}
