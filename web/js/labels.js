// World labels: little paper tags pinned to points in the 3D world.
//
// A label is an ordinary Object3D (place it, parent it, set .visible), drawn as
// an HTML tag over the canvas, so it stays crisp at one readable size and no
// post effect touches it. layoutLabels() runs once a frame. It keeps tags off
// the ball, off the HUD and off each other, and fades the ones nobody needs.

import * as THREE from 'three';
import { icon as drawIcon } from './icons.js';

// When a tag shows. Every kind also wakes for a moment when it appears or moves.
//   hold  - for as long as it's visible (the carry you're pulling back to)
//   aim   - while you're aiming or moving the mouse, then it fades
//   event - only that moment (who's a goose, where the cemetery is)
const SHOW_MS = 4500, MOVED_MS = 2200, AIM_MS = 3500, GAP = 7;
const layer = document.getElementById('labels');
const live = new Set();
const HUD_PANELS = '#topLeft, #windBox, #iconBtns, #ovBtn, #clubs, #ballChoose, #wheel, #powerChip, #hint, #caption, #touchSwing, #touchScope, #reactBar, #gimme, #strikeClock, #ovLbl, .toast';
let panels = [], panelsAt = -1e9;

// text is written as text, never as markup: a player's name is safe here.
// opts: icon, when ('hold' | 'aim' | 'event'), rank (lower keeps its place), side: true to sit beside its point
export function buildLabel(text, accent = '', opts = {}) {
  const { icon = '', when = 'event', rank = 5, side = false } = typeof opts === 'object' ? opts : {};
  const o = new THREE.Object3D(), el = document.createElement('div'), b = document.createElement('b'), small = document.createElement('small');
  el.className = 'wl';
  if (icon) el.innerHTML = drawIcon(icon);
  const words = document.createElement('span'); words.append(b, small); el.append(words);
  o.isLabel = true; o.opacity = 1;
  o.userData.tag = { el, when, rank, side, w: 0, h: 0, slot: 0, dx: 0, dy: 0, until: 0, on: false, last: new THREE.Vector3(1e9, 0, 0) };
  // big line, optional small line, accent colour; cheap to call every frame
  o.write = (big, sub = '', color = accent) => {
    const key = `${big}|${sub}|${color}`;
    if (o.userData.key === key) return;
    o.userData.key = key;
    b.textContent = big; small.textContent = sub; el.style.setProperty('--accent', color || 'var(--brass)');
    o.userData.tag.w = 0;   // measure again
  };
  o.write(text);
  o.addEventListener('added', () => live.add(o));
  return o;
}

const _v = new THREE.Vector3(), _p = new THREE.Vector3();
const hits = (a, b, m) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
function inScene(o, scene) { for (; o; o = o.parent) { if (o === scene) return true; if (!o.visible) return false; } return null; }
function readPanels(now) {
  if (now - panelsAt < 250) return;
  panelsAt = now; panels = [];
  for (const el of document.querySelectorAll(HUD_PANELS)) {
    const r = el.getBoundingClientRect();
    if (r.width && +getComputedStyle(el).opacity > 0.1) panels.push({ x: r.left, y: r.top, w: r.width, h: r.height });
  }
}
// where a tag may sit around its point, best first: above, stacked higher, beside, below
function* slots(t, x, y, clear) {
  const above = y - t.h - GAP - 4, off = t.side ? clear + GAP : GAP * 2, right = [x + off, y - t.h / 2], left = [x - t.w - off, y - t.h / 2];
  if (t.side) { yield right; yield left; yield [x - t.w / 2, y + off]; yield [x - t.w / 2, y - t.h - off]; return; }
  for (let k = 0; k < 4; k++) yield [x - t.w / 2, above - k * (t.h + 3)];
  yield right; yield left;
}

// ball: { pos, r } to keep clear of (or null). awakeMs: how long since the player last touched anything.
export function layoutLabels(scene, camera, { ball = null, awakeMs = 0 } = {}) {
  if (!live.size) return;
  const now = performance.now(), W = innerWidth, H = innerHeight, tan = Math.tan(camera.fov * Math.PI / 360);
  readPanels(now);
  const taken = [...panels];
  let clear = 0;   // half the ball's patch of screen, in pixels
  if (ball) {
    _v.copy(ball.pos).project(camera);
    if (_v.z < 1) { const r = clear = Math.max(9, ball.r / (camera.position.distanceTo(ball.pos) * tan) * H / 2) + 6; taken.push({ x: (_v.x + 1) / 2 * W - r, y: (1 - _v.y) / 2 * H - r, w: 2 * r, h: 2 * r }); }
  }
  for (const o of [...live].sort((a, b) => a.userData.tag.rank - b.userData.tag.rank)) {
    const t = o.userData.tag, there = inScene(o, scene);
    if (there === null) { t.el.remove(); live.delete(o); continue; }   // its group left the scene
    let show = false, x = 0, y = 0;
    if (there) {
      o.getWorldPosition(_p); _v.copy(_p).project(camera);
      x = (_v.x + 1) / 2 * W; y = (1 - _v.y) / 2 * H;
      show = _v.z < 1 && x > -20 && x < W + 20 && y > -20 && y < H + 20;
    }
    if (show && !t.on) { t.until = now + SHOW_MS; t.last.copy(_p); }
    else if (show && t.last.distanceToSquared(_p) > 0.25) { t.until = Math.max(t.until, now + MOVED_MS); t.last.copy(_p); }
    const fresh = show && !t.on; t.on = show;
    if (show && t.when !== 'hold') show = now < t.until || (t.when === 'aim' && awakeMs < AIM_MS);
    if (show) {
      if (!t.el.isConnected) layer.append(t.el);
      if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
      let k = 0, best = null;
      for (const [sx, sy] of slots(t, x, y, clear)) {
        const r = { x: Math.min(W - t.w - 6, Math.max(6, sx)), y: Math.max(6, sy), w: t.w, h: t.h };
        // stay put unless a better slot is clear with room to spare, so tags don't jitter
        if (!taken.some(b => hits(r, b, k === t.slot ? 2 : 6))) { best = { r, k }; break; }
        k++;
      }
      if (best) {
        const ease = fresh ? 1 : 0.22;
        t.slot = best.k; t.dx += (best.r.x - x - t.dx) * ease; t.dy += (best.r.y - y - t.dy) * ease;
        t.el.style.transform = `translate(${(x + t.dx).toFixed(1)}px, ${(y + t.dy).toFixed(1)}px)`;
        t.el.classList.toggle('tail', best.k === 0 && !t.side);
        taken.push(best.r);
      } else show = false;   // no room: the lesser tag gives way
    }
    t.el.style.opacity = show ? o.opacity : 0;
  }
}
