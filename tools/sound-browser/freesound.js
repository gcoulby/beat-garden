// Freesound APIv2. API key and tokens live in this browser's localStorage only.
// Search + previews need only the API key. Original files need OAuth2 (PKCE, public client).

import { fromFreesound } from './licence.js';

const API = 'https://freesound.org/apiv2';
const ls = k => 'sk12-fs-' + k;
export const DEFAULT_REDIRECT = 'https://freesound.org/home/app_permissions/permission_granted/';

export const settings = {
  get key() { return localStorage.getItem(ls('key')) || ''; },
  set key(v) { localStorage.setItem(ls('key'), v.trim()); },
  get clientId() { return localStorage.getItem(ls('client')) || ''; },
  set clientId(v) { localStorage.setItem(ls('client'), v.trim()); },
  get redirect() { return localStorage.getItem(ls('redirect')) || DEFAULT_REDIRECT; },
  set redirect(v) { localStorage.setItem(ls('redirect'), v.trim() || DEFAULT_REDIRECT); },
};

function getToken() { try { return JSON.parse(localStorage.getItem(ls('token')) || 'null'); } catch { return null; } }
function saveToken(t) {
  localStorage.setItem(ls('token'), JSON.stringify({ access: t.access_token, refresh: t.refresh_token, expires: Date.now() + (t.expires_in - 60) * 1000 }));
}
export function loggedIn() { return !!getToken()?.refresh; }
export function logout() { localStorage.removeItem(ls('token')); }

const FIELDS = 'id,name,username,license,duration,previews,type,samplerate,channels,bitdepth,filesize,tags,url,bpm,tonality,note_name,loudness,single_event';

function authHeader() {
  const t = getToken();
  if (t && t.expires > Date.now()) return { Authorization: 'Bearer ' + t.access };
  if (settings.key) return { Authorization: 'Token ' + settings.key };
  return null;
}

/** opts: { query, maxDur, singleEvent, key, bpmMin, bpmMax, sort } */
export function buildSearchUrl(o) {
  const f = ['license:"Creative Commons 0"'];
  if (o.maxDur) f.push(`duration:[0 TO ${o.maxDur}]`);
  if (o.singleEvent) f.push('single_event:true');
  if (o.key) f.push(`tonality:"${o.key}"`);
  if (o.bpmMin || o.bpmMax) f.push(`bpm:[${o.bpmMin || '*'} TO ${o.bpmMax || '*'}]`);
  const p = new URLSearchParams({ query: o.query || '', filter: f.join(' '), fields: FIELDS, page_size: '60', sort: o.sort || 'score' });
  return `${API}/search/?${p}`;
}

export async function search(url) {
  const h = authHeader();
  if (!h) throw new Error('Enter a Freesound API key in Settings first.');
  const r = await fetch(url, { headers: h });
  if (r.status === 401 && h.Authorization.startsWith('Bearer') && settings.key) {
    const r2 = await fetch(url, { headers: { Authorization: 'Token ' + settings.key } });
    return parse(r2);
  }
  return parse(r);
}

async function parse(r) {
  if (!r.ok) {
    let msg = `${r.status}`;
    try { const j = await r.json(); msg += ': ' + (j.detail || JSON.stringify(j)); } catch { /* ignore */ }
    throw new Error('Freesound ' + msg);
  }
  const j = await r.json();
  return { count: j.count, next: j.next, results: j.results.map(toItem) };
}

function toItem(s) {
  const code = fromFreesound(s.license);
  return {
    id: 'fs:' + s.id,
    source: 'freesound',
    fsId: s.id,
    name: s.name,
    sub: `by ${s.username}`,
    author: s.username,
    pageUrl: s.url,
    audioUrl: s.previews?.['preview-hq-ogg'] || s.previews?.['preview-hq-mp3'],
    ext: s.type,
    duration: s.duration,
    sizeBytes: s.filesize,
    meta: {
      key: s.tonality || '', note: s.note_name || '', bpm: s.bpm || '', lufs: s.loudness,
      type: s.type, rate: s.samplerate, bits: s.bitdepth, channels: s.channels, tags: (s.tags || []).slice(0, 12),
      singleEvent: s.single_event,
    },
    licence: {
      code,
      url: s.license,
      packKey: 'fs:' + s.id,
      how: `Freesound reports this file's licence as ${s.license}`,
    },
  };
}

// ---------- OAuth2 (authorization code + PKCE) ----------
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function startLogin() {
  if (!settings.clientId) throw new Error('Enter your Freesound client ID first.');
  const state = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  localStorage.setItem(ls('pkce'), JSON.stringify({ state, verifier, redirect: settings.redirect }));
  const p = new URLSearchParams({
    client_id: settings.clientId, response_type: 'code', redirect_uri: settings.redirect,
    code_challenge: challenge, code_challenge_method: 'S256', state,
  });
  window.open(`${API}/oauth2/authorize/?${p}`, '_blank');
}

export async function finishLogin(code, state) {
  const pk = JSON.parse(localStorage.getItem(ls('pkce')) || 'null');
  if (!pk) throw new Error('Start the login again: no login attempt found.');
  if (state && state !== pk.state) throw new Error('Login state did not match. Start again.');
  const body = new URLSearchParams({
    client_id: settings.clientId, grant_type: 'authorization_code', code: code.trim(),
    redirect_uri: pk.redirect, code_verifier: pk.verifier,
  });
  const r = await fetch(`${API}/oauth2/access_token/`, { method: 'POST', body });
  if (!r.ok) throw new Error('Freesound login failed: ' + r.status + ' ' + (await r.text()).slice(0, 200));
  saveToken(await r.json());
  localStorage.removeItem(ls('pkce'));
}

async function freshAccess() {
  const t = getToken();
  if (!t) return null;
  if (t.expires > Date.now()) return t.access;
  const body = new URLSearchParams({ client_id: settings.clientId, grant_type: 'refresh_token', refresh_token: t.refresh });
  const r = await fetch(`${API}/oauth2/access_token/`, { method: 'POST', body });
  if (!r.ok) { logout(); return null; }
  saveToken(await r.json());
  return getToken().access;
}

/** Original file bytes, or null when not logged in. */
export async function downloadOriginal(fsId) {
  const access = await freshAccess();
  if (!access) return null;
  const r = await fetch(`${API}/sounds/${fsId}/download/`, { headers: { Authorization: 'Bearer ' + access } });
  if (!r.ok) throw new Error(`Freesound download ${r.status}`);
  return r.arrayBuffer();
}
