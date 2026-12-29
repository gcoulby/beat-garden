// Renders the site's icons and social card with headless Microsoft Edge (or Chrome) over CDP.
//   python3 tools/serve.py 8765        (in another terminal)
//   node tools/og/render.mjs [browser path]
// Writes assets/favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png and og.png, and
// tools/og/shot.png (the app playing the frog pond, used by the card).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = 'http://127.0.0.1:8765';
const BROWSER = process.argv[2] || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
const PORT = 9334;
const profile = mkdtempSync(join(tmpdir(), 'og-'));
const browser = spawn(BROWSER, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
process.on('exit', () => { try { browser.kill(); rmSync(profile, { recursive: true, force: true }); } catch {} });
process.on('uncaughtException', e => { console.error(e.message); process.exit(1); });
process.on('unhandledRejection', e => { console.error(e?.message || e); process.exit(1); });

let page;
for (let i = 0; i < 40 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page'); } catch {} await sleep(250); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const until = async (expr, ms = 40000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr)) return; await sleep(200); } throw new Error('timed out: ' + expr); };
const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
const shot = async (file, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); writeFileSync(join(ROOT, file), Buffer.from(r.result.data, 'base64')); console.log('wrote', file); };
const go = async url => { await send('Page.navigate', { url }); await sleep(300); };
await send('Page.enable'); await send('Runtime.enable');

// 1. the app, playing its demo beat in the frog pond, with a few pads hit
await size(1280, 720);
await go(`${BASE}/#test`);
await until(`document.body.classList.contains('ready')`);
await ev(`__t.switchScene('frog-pond')`); await until(`__t.scene?.id === 'frog-pond'`);
await ev(`document.querySelector('#playBtn').click()`); await until(`__t.seq.playing`);
await sleep(2500);
await ev(`[2, 7, 9, 12].forEach((p, k) => setTimeout(() => __t.pressPad(p, 0.9, 0), k * 120))`);
await sleep(450);
await shot('tools/og/shot.png');

// 2. the social card
await size(1200, 630);
await go(`${BASE}/tools/og/card.html`);
await until(`document.body.dataset.ready === '1' && [...document.images].every(i => i.complete && i.naturalWidth)`);
await sleep(300);
await shot('assets/og.png');

// 3. icons from favicon.svg: transparent ones, and the apple one on a solid background (iOS adds no transparency)
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
for (const [file, px, bg] of [['assets/favicon-32.png', 32], ['assets/icon-192.png', 192], ['assets/icon-512.png', 512], ['assets/apple-touch-icon.png', 180, '#1f3d3a']]) {
  await size(px, px);
  await go(`${BASE}/tools/og/icon.html?px=${px}${bg ? '&bg=' + encodeURIComponent(bg) : ''}`);
  await until(`document.images[0]?.complete && document.images[0].naturalWidth`);
  await shot(file, { x: 0, y: 0, width: px, height: px });
}

browser.kill();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
