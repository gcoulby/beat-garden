// Pack a built kit folder into a zip the app can download (grown-up settings → Download kits).
//
//   node tools/kit-builder/pack.mjs <kit folder> <out.zip> [project.json]
//
// The zip holds kit.json, every audio file it names (pads and keys sets), CREDITS if present,
// and optionally project.json (the sound's beat, A to D). Then list it in kits.json:
//   { "kits": [{ "id": "my-kit", "name": "My kit", "version": 1, "url": "my-kit.zip", "scene": "frog-pond", "colour": "#b48cff" }] }
// Bump "version" to offer an update. "url" is relative to kits.json.
import fs from 'node:fs';
import path from 'node:path';
import { makeZip } from '../../lib/zip.js';

const [dir, out, projectFile] = process.argv.slice(2);
if (!dir || !out) { console.error('usage: node tools/kit-builder/pack.mjs <kit folder> <out.zip> [project.json]'); process.exit(1); }
const kit = JSON.parse(fs.readFileSync(path.join(dir, 'kit.json'), 'utf8'));
const names = new Set(['kit.json']);
for (const p of kit.pads) if (p.file) names.add(p.file);
for (const s of Object.values(kit.sets || {})) for (const p of s.pads || []) if (p.file) names.add(p.file);
for (const extra of ['CREDITS.md', 'CREDITS.txt', 'CREDITS']) if (fs.existsSync(path.join(dir, extra))) names.add(extra);
const files = [...names].map(n => ({ name: n, data: new Uint8Array(fs.readFileSync(path.join(dir, n))) }));
if (projectFile) files.push({ name: 'project.json', data: fs.readFileSync(projectFile, 'utf8') });
const blob = makeZip(files);
fs.writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
console.log(`${out}: ${files.length} files, ${(blob.size / 1048576).toFixed(1)} MB`);
