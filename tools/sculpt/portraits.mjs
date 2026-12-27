#!/usr/bin/env node
// Photograph the five golfers for the character-select card: draws each with
// buildGolferPortrait on the installed Chrome and writes
// web/models/<id>-portrait.webp. Rerun after changing a golfer's looks.
//   node --experimental-websocket tools/sculpt/portraits.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../web');
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/lib/three.module.min.js"}}</script><script type="module">
import { GOLFERS, buildGolferPortrait } from '/js/golfers.js';
for (const { id } of GOLFERS) await fetch('/save/' + id, { method: 'POST', body: await (await fetch(buildGolferPortrait(id, { size: 256 }))).blob() });
await fetch('/done', { method: 'POST' });</script>`;
let done; const finished = new Promise((ok, no) => { done = ok; setTimeout(() => no(new Error('no portraits after 50 s')), 50000).unref(); });
const server = http.createServer((q, r) => {
  const save = q.url.match(/^\/save\/(\w+)$/);
  if (save) return q.pipe(fs.createWriteStream(path.join(web, 'models', save[1] + '-portrait.webp'))).on('finish', () => { console.log(save[1]); r.end(); });
  if (q.url === '/done') { r.end(); return done(); }
  if (q.url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page);
  const f = path.join(web, new URL(q.url, 'http://x').pathname);
  if (!f.startsWith(web) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': /js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const exe = process.env.CHROMIUM ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(fs.existsSync);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'golf-portraits-'));
const chrome = spawn(exe, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--ignore-gpu-blocklist', '--enable-gpu', `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
try { await finished; } finally { chrome.kill(); server.close(); server.closeAllConnections(); }
