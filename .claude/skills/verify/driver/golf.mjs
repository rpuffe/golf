#!/usr/bin/env node
// Drive Golden Hour Golf like a player: real clicks, typing and mouse drags.
// window.golf is used only to READ state (golf.state) and as a read-only
// caddie (golf.simulate predicts a shot, it changes nothing). Never call its
// setters (place, jumpTo, swing, aimPin, skip...) in a proof.
//
//   node golf.mjs <journey> [--port 8082] [--headed]
//   journeys: tee-shot | hole | room | leaderboard
//
// Evidence: <repo>/.verify-out/runs/<timestamp>-<journey>/ (screenshots,
// states.json, console.log). Exit 0 = journey passed.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const ROOT = execSync('git rev-parse --show-toplevel', { cwd: here }).toString().trim();

function loadPlaywright() {
  const from = [here, process.env.PLAYWRIGHT_DIR].filter(Boolean);
  for (const dir of from) {
    try { return createRequire(path.join(dir, 'x.js'))('playwright'); } catch { /* next */ }
  }
  console.error('playwright not found. Run `npm install` in ' + here + ', or set PLAYWRIGHT_DIR to a dir whose node_modules has it.');
  process.exit(2);
}
// Newest cached Chromium, so a playwright/browser revision mismatch doesn't force a download.
function chromiumPath() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  if (!fs.existsSync(cache)) return undefined;
  const dirs = fs.readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split('-')[1] - +a.split('-')[1]);
  for (const d of dirs) {
    for (const app of ['chrome-mac-arm64', 'chrome-mac', 'chrome-mac-x64']) {
      const exe = path.join(cache, d, app, 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
      if (fs.existsSync(exe)) return exe;
    }
  }
  return undefined;
}

const args = process.argv.slice(2);
const journey = args[0];
const port = +(args[args.indexOf('--port') + 1] || 0) || 8082;
const headed = args.includes('--headed');
const BASE = `http://localhost:${port}/`;
const RUN = path.join(ROOT, '.verify-out/runs', new Date().toISOString().replace(/[:.]/g, '-') + '-' + journey);
fs.mkdirSync(RUN, { recursive: true });

const { chromium } = loadPlaywright();
const browser = await chromium.launch({
  headless: !headed, executablePath: chromiumPath(),
  // WebGL in headless Chromium needs SwiftShader
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const log = [], states = [], pages = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const state = page => page.evaluate(() => golf.state());
let shotN = 0;
const snap = async (page, name) => { const f = path.join(RUN, `${String(++shotN).padStart(2, '0')}-${name}.png`); await page.screenshot({ path: f }); return f; };
const record = async (page, label) => { const s = await state(page); states.push({ label, mode: s.mode, hole: s.hole, strokes: s.strokes, ball: s.ball, club: s.club, holeScores: s.holeScores }); return s; };

async function openPage(name = 'p1') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  pages.push([name, page]);
  page.on('console', m => log.push(`[${name}] ${m.type()}: ${m.text()}`));
  page.on('pageerror', e => log.push(`[${name}] PAGEERROR ${e.message}`));
  await page.goto(BASE);
  await page.waitForFunction(() => window.golf && golf.state().mode === 'title', null, { timeout: 90000 });   // SwiftShader: a second page can take ~40 s
  return page;
}

// Title card: name, Single player, Tee off (default golfer and balls).
async function teeOff(page, name = 'Verify') {
  await page.fill('#name', name);
  await page.click('#soloBtn');
  await page.click('#play');
}

// Click through cut-scenes (flyover, linger, celebrations) the way a player does, until we can swing.
async function waitAddress(page, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state(page);
    // 'goose' + canSwing = a spare swing: Old Tom grabbed your ball (play his, toward the cup) or a Boss bonk
    if ((s.mode === 'address' || s.mode === 'goose') && s.canSwing && !s.shot) return s;
    if (['flyover', 'linger', 'scare', 'sasquack', 'holed'].includes(s.mode) || s.shot?.bullet) await page.mouse.click(640, 400);
    await sleep(250);
  }
  throw new Error('never reached address; mode=' + (await state(page)).mode);
}

// Horizontal mouse drag turns the view: yaw -= dx * 1.6 * 0.0022 (main.js look()).
async function aimAt(page, x, z) {
  for (let i = 0; i < 6; i++) {
    const s = await state(page);
    const want = Math.atan2(-(x - s.ball.x), -(z - s.ball.z));
    let d = want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < 0.004) return;
    const px = Math.max(-500, Math.min(500, -d / (1.6 * 0.0022)));
    const sx = 640 - px / 2;
    await page.mouse.move(sx, 300); await page.mouse.down();
    await page.mouse.move(sx + Math.sign(px) * 10, 300);   // first move decides aim vs swing
    await page.mouse.move(sx + px, 300, { steps: 10 });
    await page.mouse.up();
  }
}

// Caddie (read-only): best power for the current club toward the cup.
const caddie = page => page.evaluate(() => {
  const s = golf.state(); let best = null;
  for (let p = 0.05; p <= 1.0001; p += 0.025) {
    const r = golf.simulate(s.club, p, s.yaw);
    const bad = ['water', 'oob', 'lava'].includes(r.result) ? 500 : 0;
    const d = Math.hypot(r.end.x - s.cup.x, r.end.z - s.cup.z) + bad - (r.result === 'holed' ? 100 : 0);
    if (!best || d < best.d) best = { d, p, result: r.result };
  }
  return best;
});

// Pull the mouse back (down) to set power, then flick it forward (up) to strike (main.js swingMove).
async function mouseSwing(page, power) {
  const back = power * 260 / 1.4;
  await page.mouse.move(640, 250); await page.mouse.down();
  await page.mouse.move(640, 260);                          // vertical first move = swing, not aim
  await page.mouse.move(640, 250 + back, { steps: 12 });
  await sleep(150);
  await page.mouse.move(640, 250 - back - 20, { steps: 4 }); // fast downswing = good tempo
  await page.mouse.up();
}

async function waitRest(page, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state(page);
    if (!s.shot && s.mode !== 'address' || !s.shot && s.strokes > 0) return s;
    await sleep(250);
  }
  return state(page);
}

function check(cond, msg) { if (!cond) throw new Error('CHECK FAILED: ' + msg); console.log('ok  ' + msg); }

const journeys = {
  async 'tee-shot'() {
    const page = await openPage();
    await snap(page, 'title');
    await teeOff(page);
    const s0 = await waitAddress(page);
    await record(page, 'address');
    await snap(page, 'tee');
    check(s0.hole === 1 && s0.strokes === 0, `on hole 1 tee, 0 strokes (hole ${s0.hole}, strokes ${s0.strokes})`);
    await aimAt(page, s0.cup.x, s0.cup.z);
    const plan = await caddie(page);
    await mouseSwing(page, plan.p);
    await sleep(500);
    const mid = await record(page, 'after swing');
    check(mid.strokes === 1 || mid.shot, `the mouse swing struck the ball (strokes ${mid.strokes}, shot ${!!mid.shot})`);
    await snap(page, 'in-flight');
    await waitAddress(page);
    const s1 = await record(page, 'at rest');
    await snap(page, 'at-rest');
    const moved = Math.hypot(s1.ball.x - s0.ball.x, s1.ball.z - s0.ball.z);
    check(s1.strokes === 1, `stroke counted (strokes ${s1.strokes})`);
    check(moved > 20, `ball travelled ${moved.toFixed(1)} m (caddie planned ${plan.p.toFixed(3)} power, ${plan.result})`);
    check(s1.ball.toPin < s0.ball.toPin, `ball is closer to the pin (${s0.ball.toPin.toFixed(1)} -> ${s1.ball.toPin.toFixed(1)} m)`);
  },
  async hole() {
    const page = await openPage();
    await teeOff(page);
    let s = await waitAddress(page);
    for (let i = 0; i < 12; i++) {
      await aimAt(page, s.cup.x, s.cup.z);
      const plan = await caddie(page);
      await mouseSwing(page, plan.p);
      await sleep(400);
      const after = await waitRest(page);
      await record(page, `stroke ${i + 1}`);
      if (after.holeScores[0] != null || after.hole > 1 || after.mode !== 'address') {
        // holed out (or a cut-scene / hazard); wait until the game hands control back
        await snap(page, `stroke-${i + 1}`);
        s = await waitAddress(page);
        if (s.hole > 1 || s.holeScores[0] != null) break;
        continue;
      }
      s = after;
    }
    s = await record(page, 'end');
    await snap(page, 'hole-2-tee');
    check(s.holeScores[0] != null, `hole 1 scored ${s.holeScores[0]} (par ${(await page.evaluate(() => golf.holes[0].par))})`);
    check(s.hole === 2, `now on hole 2 (hole ${s.hole})`);
  },
  async room() {
    const host = await openPage('host');
    await host.fill('#name', 'Host'); await host.click('#roomBtn'); await host.click('#roomCreate'); await host.click('#play');
    await host.waitForFunction(() => golf.room()?.code, null, { timeout: 15000 });
    const code = (await host.evaluate(() => golf.room())).code;
    const guest = await openPage('guest');
    await guest.fill('#name', 'Guest'); await guest.click('#roomBtn'); await guest.fill('#roomCode', code); await guest.click('#roomJoinBtn'); await guest.click('#play');
    await host.waitForFunction(() => golf.room()?.standings.length >= 2 || document.querySelector('#roomLobby')?.textContent.includes('Guest'), null, { timeout: 15000 });
    await snap(host, 'host-lobby'); await snap(guest, 'guest-lobby');
    const lobby = await host.textContent('#roomLobby');
    check(lobby.includes('Guest'), `host lobby lists the guest in room ${code}`);
    await host.click('#roomStart');
    await waitAddress(host); await waitAddress(guest);
    const [h, g] = [await host.evaluate(() => golf.room()), await guest.evaluate(() => golf.room())];
    states.push({ host: h, guest: g });
    await snap(host, 'host-tee'); await snap(guest, 'guest-tee');
    check(h.inRound && g.inRound && h.round === g.round, `both players are in round ${h.round} of room ${code}`);
  },
  async leaderboard() {
    // A real score needs a full 9-hole round (minutes). Seed one through the same
    // endpoint the end-of-round screen calls; what's under test is the board.
    const name = 'Verify' + Math.floor(Math.random() * 1e4);
    const post = await fetch(BASE + 'api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, strokes: 33 }) });
    check(post.ok, `POST /api/score accepted ${name} (${post.status})`);
    states.push({ seeded: name, api: await (await fetch(BASE + 'api/leaderboard')).json() });
    const page = await openPage();
    await page.click('#lbBtn');
    await page.waitForFunction(n => document.body.innerText.includes(n), name, { timeout: 10000 }).catch(() => {});
    await snap(page, 'leaderboard');
    check((await page.evaluate(() => document.body.innerText)).includes(name), `Leaderboard button shows ${name}`);
  },
};

let failed = null;
try {
  if (!journeys[journey]) throw new Error(`unknown journey '${journey}'; one of: ${Object.keys(journeys).join(', ')}`);
  await journeys[journey]();
} catch (e) {
  failed = e; console.error(e.message);
  for (const [name, page] of pages) await snap(page, 'FAILED-' + name).catch(() => {});   // what the player saw when it broke
}
fs.writeFileSync(path.join(RUN, 'states.json'), JSON.stringify(states, null, 1));
fs.writeFileSync(path.join(RUN, 'console.log'), log.join('\n'));
const errors = log.filter(l => /PAGEERROR| error: /.test(l));
if (errors.length) console.log(`${errors.length} console/page errors, see console.log`);
await browser.close();
console.log((failed ? 'FAIL' : 'PASS') + ` ${journey}: evidence in ${RUN}`);
process.exit(failed ? 1 : 0);
