// Licence per file or pack. Only CC0 and our own recordings may ship in starter kits.

export const LICENCES = {
  'CC0-1.0': { label: 'CC0', ok: true, url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  own: { label: 'Our own', ok: true },
  'CC-BY': { label: 'CC BY', ok: false, url: 'https://creativecommons.org/licenses/by/4.0/' },
  'CC-BY-SA': { label: 'CC BY-SA', ok: false },
  'CC-BY-NC': { label: 'CC BY-NC', ok: false },
  GPL: { label: 'GPL', ok: false },
  MIT: { label: 'MIT', ok: false },
  other: { label: 'Other licence', ok: false },
  unknown: { label: 'No licence found', ok: false },
  unusable: { label: 'Not usable', ok: false },
};

/** Classify a licence file's text. Conservative: anything unclear is 'other' or 'unknown'. */
export function classifyText(text) {
  if (!text || !text.trim()) return 'unknown';
  const t = text.slice(0, 20000);
  // Any sign of a stricter licence wins over a CC0 mention: files like
  // "samples: CC BY-NC, everything else: CC0" must not read as CC0.
  if (/GNU\s+(GENERAL|LESSER)\s+PUBLIC\s+LICENSE/i.test(t)) return 'GPL';
  if (/Attribution-NonCommercial|\bBY-NC\b|licenses\/by-nc|Creative\s+Commons[\s\S]{0,300}NonCommercial/i.test(t)) return 'CC-BY-NC';
  if (/Attribution-ShareAlike|\bBY-SA\b|licenses\/by-sa|Creative\s+Commons[\s\S]{0,300}ShareAlike/i.test(t)) return 'CC-BY-SA';
  if (/\bCC[- ]BY\b|Attribution\s+\d\.\d|licenses\/by\//i.test(t)) return 'CC-BY';
  if (/\bCC0\b|Creative\s+Commons\s+Zero|publicdomain\/zero/i.test(t)) return 'CC0-1.0';
  if (/\bMIT License\b|Permission is hereby granted, free of charge/i.test(t)) return 'MIT';
  return 'other';
}

export function fromSpdx(spdx) {
  if (!spdx || spdx === 'NOASSERTION') return null;
  if (spdx === 'CC0-1.0') return 'CC0-1.0';
  if (/^CC-BY-NC/.test(spdx)) return 'CC-BY-NC';
  if (/^CC-BY-SA/.test(spdx)) return 'CC-BY-SA';
  if (/^CC-BY/.test(spdx)) return 'CC-BY';
  if (/^[AL]?GPL/.test(spdx)) return 'GPL';
  if (spdx === 'MIT') return 'MIT';
  return 'other';
}

/** Freesound gives a licence URL (or name) per sound. */
export function fromFreesound(lic) {
  const s = String(lic || '');
  if (/publicdomain\/zero|Creative Commons 0/i.test(s)) return 'CC0-1.0';
  if (/by-nc|NonCommercial/i.test(s)) return 'CC-BY-NC';
  if (/licenses\/by\/|^Attribution$/i.test(s)) return 'CC-BY';
  return 'other';
}

// Manual decisions by the grown-up, per pack key (a repo's licence file, a local folder, …).
const OVR_KEY = 'sk12-browser-licence-overrides';
let overrides = {};
try { overrides = JSON.parse(localStorage.getItem(OVR_KEY) || '{}'); } catch { overrides = {}; }

export function getOverride(packKey) { return overrides[packKey] || null; }
export function setOverride(packKey, code) {
  if (!code) delete overrides[packKey];
  else overrides[packKey] = { code, at: new Date().toISOString() };
  localStorage.setItem(OVR_KEY, JSON.stringify(overrides));
}

/** The licence that counts for an item: a manual decision beats detection. */
export function effectiveLicence(item) {
  const o = item.licence?.packKey ? getOverride(item.licence.packKey) : null;
  if (o) return { code: o.code, how: `Checked by hand (${o.at.slice(0, 10)}). Detected: ${LICENCES[item.licence.code]?.label || item.licence.code}. ${item.licence.how || ''}`, manual: true };
  return { code: item.licence?.code || 'unknown', how: item.licence?.how || '', manual: false };
}
