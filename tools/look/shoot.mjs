#!/usr/bin/env node
// Look-dev camera: photograph fixed views of the game on the real GPU, so any
// change to the graphics has a before/after. No dependencies: Node 20.10+ and an
// installed Chrome. Serves web/ itself with the API stubbed, so nothing is
// scored and no Go toolchain is needed. This is NOT proof that gameplay works
// (it teleports); /verify is.
//
//   node --experimental-websocket tools/look/shoot.mjs <outdir> [view ...] [--query a=b] [--size 1600x900] [--touch] [--web dir] [--bench] [--play]
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VIEWS } from './views.mjs';
import { PLAY } from './play.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const play = argv.includes('--play') && !!argv.splice(argv.indexOf('--play'), 1);
const bench = argv.includes('--bench') && !!argv.splice(argv.indexOf('--bench'), 1);
const query = opt('query', ''), web = path.resolve(opt('web', path.join(root, 'web')));
const [W, H] = opt('size', '1600x900').split('x').map(Number);
const touch = argv.includes('--touch') && !!argv.splice(argv.indexOf('--touch'), 1);
const out = path.resolve(argv.shift() ?? 'shots');
const wanted = argv.length ? argv : play ? ['h1-tee'] : Object.keys(VIEWS);
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.startsWith('/api/')) { r.writeHead(p.endsWith('events') ? 204 : 200, { 'content-type': 'application/json' }); return r.end(p.endsWith('events') ? undefined : '[]'); }
  const f = path.join(web, p === '/' ? 'index.html' : p);
  if (!f.startsWith(web) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(r);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}/${query ? '?' + query : ''}`;

const exe = process.env.CHROMIUM ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(fs.existsSync);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'golf-look-'));
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu', '--force-device-scale-factor=1', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('chrome did not start: ' + s)), 20000); });
const targets = await (await fetch(`http://${new URL(ws).host}/json`)).json();
const sock = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(ok => sock.onopen = ok);
let id = 0; const waits = new Map(), errors = [];
sock.onmessage = m => {
  const d = JSON.parse(m.data);
  if (d.id) { waits.get(d.id)?.(d); waits.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value ?? a.description).join(' '));
};
const cdp = (method, params = {}) => new Promise(ok => { waits.set(++id, ok); sock.send(JSON.stringify({ id, method, params })); });
const js = async expression => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval failed'); return r.result?.result?.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (expr, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(expr).catch(() => false)) return; await sleep(50); } throw new Error('timed out waiting for ' + expr); };

let failed = 0;
try {
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 700 });
  if (touch) { await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] }); }
  for (const name of wanted) {
    // "page.html?x=1" photographs a standalone study page that sets window.ready
    if (name.includes('.html')) {
      try { await cdp('Page.navigate', { url: new URL(name, base).href }); await until('window.ready === true', 45000); const s = await cdp('Page.captureScreenshot', { format: 'png' }); const f = name.replace(/\W+/g, '-') + '.png'; fs.writeFileSync(path.join(out, f), Buffer.from(s.result.data, 'base64')); console.log(f); } catch (e) { failed++; console.error(name, 'FAILED', e.message); }
      continue;
    }
    const v = VIEWS[name]; if (!v) { console.error('no such view: ' + name); failed++; continue; }
    try {
      await cdp('Page.navigate', { url: base }); await sleep(300);
      await until(`!!window.golf && golf.state().mode === 'title'`);
      if (!v.title) {
        await js(`golf.start('Look')`); await sleep(150);
        await js(`golf.jumpTo(${v.hole - 1})`); await sleep(200);
        if (!v.flyover) { for (let i = 0; i < 150 && await js(`golf.state().mode`) !== 'address'; i++) { await js('golf.skip()'); await sleep(60); } }
        if (v.run) await js(v.run);
      }
      if (v.title && v.run) await js(v.run);
      await sleep(v.wait ?? 1000);
      if (v.hideHud !== false && !v.title) await js(`document.getElementById('hud').style.visibility='hidden'`);
      await sleep(60);
      const s = await cdp('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(s.result.data, 'base64'));
      console.log(name, JSON.stringify(await js(`({mode:golf.state().mode, fps:Math.round(golf.state().fps)})`)));
      if (bench) console.log('  ' + await js('golf.gfx.bench()'));
    } catch (e) { failed++; console.error(name, 'FAILED', e.message); }
  }
  if (play) { const r = await js(PLAY); console.log(r); if (/NOT|REFUSED/.test(r)) failed++; }
  // a warm-up that never gives an object back leaves it invisible for good
  const lost = await js(`(async () => { await new Promise(ok => setTimeout(ok, 6000)); const l = []; golf.gfx.scene.traverse(o => { if (o.material && !o.layers.mask) l.push(o.name || o.type); }); return l.length + ' ' + [...new Set(l)].join(); })()`);
  if (!lost.startsWith('0 ')) { failed++; console.error('invisible for good: ' + lost); }
  console.log('gpu:', await js(`(()=>{const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`));
  if (errors.length) { failed++; console.error('page errors:\n' + [...new Set(errors)].slice(0, 10).join('\n')); }
} finally {
  await cdp('Browser.close').catch(() => {}); server.close(); server.closeAllConnections();
}
process.exit(failed ? 1 : 0);
