// The things that stand on the course: windmill, crazy golf, graves,
// billboards, docks, supply chests and tee markers. Each is built in a Kit
// (kit.js), so each is one or two draws. Sizes and places come from holes.js
// and trees.js, which also make the colliders: a prop always fills its own.

import * as THREE from 'three';
import { miniRails } from '../trees.js';
import { Kit, box, turned, ball, tube, slab, beam, place, lettering } from './kit.js';
import { glowTexture } from './effects.js';

const OAK = 0x54402c, DARK = 0x35281c, PINE = 0x9a6a3c, CREAM = 0xf1e2c4, RED = 0xc02a20, IRON = 0x24262a, BRASS = 0xd9a441, STONE = 0x9b9688, LAMP = 0xffa63c;
const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil } = Math, TAU = PI * 2;
const clamp = (v, a, b) => max(a, min(b, v));

// A window- or door-shaped outline: straight sides under a rounded top.
function arch(w, h, rise = w / 2, n = 8) {
  const p = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i <= n; i++) { const a = i / n * PI; p.push([cos(a) * w / 2, h - rise + sin(a) * rise]); }
  return p;
}
// A cloth or skin over (u, v) in 0..1.
function sheet(nu, nv, f) {
  const P = [], I = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
// An iron-framed lantern hanging from or standing on its origin.
function lantern(k, at, s = 1, glow = 6) {
  k.within(place(at, [0, 0, 0], s), () => {
    k.add('glow', LAMP, turned([[0.035, 0.05], [0.055, 0.1], [0.05, 0.17], [0.02, 0.21]], 8), { glow });
    k.add('iron', IRON, turned([[0.085, 0], [0.085, 0.03], [0.05, 0.04]], 6)).add('iron', IRON, turned([[0.1, 0.22], [0.06, 0.27], [0.015, 0.31], [0.015, 0.34]], 6));
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; k.add('iron', IRON, box(0.01, 0.2, 0.01), { at: [sin(a) * 0.075, 0.13, cos(a) * 0.075] }); }
  });
}

// ----------------------------------------------------------------- windmill
// A plaster tower in a timber frame under a shingled cap. The sails turn in
// the plane z = wm.face; the tower's collider is a cylinder of radius
// wm.tower, and each sail's is a row of balls 0.8 m round its spar.
export function buildWindmill(course, wm) {
  const g = new THREE.Group(), k = new Kit(6), H = wm.towerH, T = wm.tower;
  g.position.set(wm.at[0], course.h(wm.at[0], wm.at[1]), wm.at[1]);
  const R = y => T + 0.07 - 0.1 * y / H, on = (a, y, e = 0) => [sin(a) * (R(y) + e), y, cos(a) * (R(y) + e)], out = a => [sin(a), 0, cos(a)];
  const low = y => clamp(0.55 + y * 0.12, 0.55, 1);
  // tower: stone foot, plaster, then the frame
  k.add('blocks', STONE, turned([[T + 0.38, -0.8], [T + 0.34, 0.25], [T + 0.2, 0.42], [T + 0.02, 0.5]], 32), { keep: true, moss: (x, y) => 0.75 - y, shade: (x, y) => low(y) });
  k.add('plaster', 0xf6e7c8, turned([0.4, 3, 6, 9, H].map(y => [R(y), y]), 40), { keep: true, vary: 0, shade: (x, y) => low(y) * (1 - 0.35 * clamp((y - H + 1.4) / 1.4, 0, 1)) });
  const strut = (a0, y0, a1, y1, w, d, bow = 0) => {
    const n = 6, P = [], O = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + (a1 - a0) * t + sin(t * PI) * bow, y = y0 + (y1 - y0) * t; P.push(on(a, y)); O.push(out(a)); }
    k.add('wood', OAK, beam(P, O, w, d));
  };
  const rows = [0.5, 2.95, 7.1, H - 0.1], bays = 8;
  for (const y of rows) { const P = [], O = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; P.push(on(a, y)); O.push(out(a)); } k.add('wood', OAK, beam(P, O, 0.24, 0.13)); }
  for (let b = 0; b < bays; b++) {
    const a = (b + 0.5) / bays * TAU, w = TAU / bays;
    strut(a, 0.45, a, H, 0.25, 0.16);
    const up = b % 2 ? 0 : w;
    strut(a + up, 7.2, a + w - up, H - 0.2, 0.16, 0.1, b % 2 ? 0.08 : -0.08);                       // one long curved brace above...
    if (b !== bays - 1) { strut(a + w / 2, 3.05, a, 5.2, 0.15, 0.1); strut(a + w / 2, 3.05, a + w, 5.2, 0.15, 0.1); }   // ...and a V below
  }
  const facing = (a, y, e = 0) => place(on(a, y, e), [0, a, 0]);
  const lit = (a, y, w, h, flowers) => k.within(facing(a, y, -0.02), () => {
    k.add('glow', 0xffa94a, slab(arch(w, h), 0.1, 0.01), { glow: 2.6 });
    const o = arch(w + 0.1, h + 0.05); k.add('wood', DARK, beam([...o.slice(1), o[0], o[1]].map(p => [p[0], p[1], 0.05]), [...o, o[0]].map(() => [0, 0, 1]), 0.11, 0.18));
    k.add('wood', DARK, box(0.045, h, 0.05), { at: [0, h / 2, 0.07] }).add('wood', DARK, box(w, 0.045, 0.05), { at: [0, h * 0.5, 0.07] });
    for (const s of [-1, 1]) k.add('paint', 0x2f6b62, box(w * 0.52, h * 0.86, 0.05), { at: [s * (w * 0.8 + 0.06), h * 0.46, 0.0], rot: [0, s * 0.42, 0] });
    if (!flowers) return;
    k.add('wood', PINE, box(w + 0.3, 0.17, 0.2), { at: [0, -0.12, 0.13] });
    for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * (w + 0.16); k.add('paint', 0x4d7a2a, ball(0.075, 6), { at: [x, -0.01, 0.13 + (i % 2) * 0.05], vary: 0.4 }).add('paint', i % 3 ? 0xe2402f : 0xffc83a, ball(0.045, 6), { at: [x + 0.03, 0.06, 0.17 + (i % 2) * 0.05] }); }
  });
  lit(-PI / 4, 1.05, 0.5, 0.95); lit(PI / 4, 1.05, 0.5, 0.95);
  for (const s of [-1, 1]) { lit(s * PI / 4, 8.3, 0.62, 1.15, true); lit(s * PI / 2, 4.6, 0.62, 1.15, true); }
  lit(PI, 8.3, 0.62, 1.15, true); lit(PI, 4.0, 0.62, 1.15, true);
  // the door, its steps and its lamp
  k.within(facing(0, 0.42, -0.06), () => {
    const o = arch(1.16, 2.2); k.add('wood', 0x7a3b1e, slab(o, 0.14, 0.02), { grain: (x, y, z) => [floor(x * 5.2) * 3 + x, y, z] });
    k.add('wood', DARK, beam([...o.slice(1), o[0]].map(p => [p[0] * 1.07, p[1] * 1.03, 0.03]), o.map(() => [0, 0, 1]), 0.16, 0.2));
    for (const y of [0.45, 1.45]) k.add('iron', IRON, box(0.95, 0.07, 0.03), { at: [-0.05, y, 0.08] });
    k.add('brass', BRASS, ball(0.05, 8), { at: [0.4, 1.0, 0.12] });
  });
  k.add('stone', STONE, box(1.7, 0.2, 0.7), { at: [0, 0.3, T + 0.42], moss: 0.3 }).add('stone', STONE, box(2.1, 0.3, 1.0), { at: [0, 0.05, T + 0.62], moss: 0.45 });
  for (const s of [-1, 1]) lantern(k, [s * 0.86, 1.75, R(2) * 0.95], 1.15);
  // the cap: shingles on an onion curve, cut flat in front so the sails clear it
  const capY = H - 0.12, front = 2.3, curve = [[0, 3.05], [0.07, 2.72], [0.2, 2.36], [0.4, 1.84], [0.6, 1.28], [0.8, 0.68], [0.93, 0.3], [1, 0.1]];
  const rad = t => { let i = 1; while (i < curve.length - 1 && curve[i][0] < t) i++; const [a, b] = [curve[i - 1], curve[i]]; return a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1); };
  const under = turned([[2.2, capY - 0.1], ...curve.map(([t, r]) => [r * 0.97, capY + t * 3.2])], 40), up = under.attributes.position;
  for (let i = 0; i < up.count; i++) if (up.getZ(i) > front) up.setZ(i, front);
  under.computeVertexNormals(); k.add('wood', DARK, under);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), rowsN = 15;
  for (let i = 0; i < rowsN; i++) {
    const t = i / rowsN, r = rad(t), dr = rad(min(1, t + 0.08)) - r, dy = 0.08 * 3.2, n = max(7, floor(r * TAU / 0.36)), w = r * TAU / n;
    for (let j = 0; j < n; j++) {
      const a = (j + (i % 2) * 0.5) / n * TAU; if (cos(a) * r > front - 0.04) continue;
      X.set(cos(a), 0, -sin(a)); Y.set(sin(a) * dr, dy, cos(a) * dr).normalize(); Z.crossVectors(X, Y);
      const m = new THREE.Matrix4().makeBasis(X, Y, Z).multiply(place([0, 0.12, 0.035], [-0.1, 0, (k.rnd() - 0.5) * 0.09])); m.premultiply(place([sin(a) * r, capY + t * 3.2, cos(a) * r]));
      k.add('wood', [0xb4442a, 0xa23a26, 0xc25a34, 0x8e3424][floor(k.rnd() * 4)], box(w * 0.96, 0.34, 0.055, 0.014), { m, vary: 0.25, moss: 0.12 });
    }
  }
  { // the barge board along the cut
    const P = []; for (let i = 0; i <= 12; i++) { const y = i / 12 * 0.235, r = rad(y), x = Math.sqrt(max(0, r * r - front * front)); P.push([x, capY + y * 3.2, front + 0.06]); }
    const full = [...P, ...P.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])]; k.add('wood', 0xe9d6b0, beam(full, full.map(() => [0, 0, 1]), 0.2, 0.1));
  }
  k.add('brass', BRASS, turned([[0.13, capY + 3.1], [0.16, capY + 3.25], [0.05, capY + 3.36], [0.03, capY + 4.1], [0.01, capY + 4.14]], 10));
  k.within(place([0, capY + 4.2, 0], [0, 0.6, 0], 1.5), () => {    // a goose for a weathervane
    k.add('brass', BRASS, ball(0.2, 14), { scale: [1.35, 0.7, 0.45], at: [0, 0.1, 0] }).add('brass', BRASS, tube([[0.18, 0.12, 0], [0.32, 0.26, 0], [0.3, 0.44, 0], [0.4, 0.5, 0]], 0.045, 7));
    k.add('brass', BRASS, ball(0.07, 8), { at: [0.4, 0.5, 0] }).add('brass', BRASS, turned([[0.035, 0], [0.004, 0.14]], 6), { at: [0.45, 0.49, 0], rot: [0, 0, -1.6] }).add('brass', BRASS, turned([[0.09, 0], [0.004, 0.24]], 6), { at: [-0.2, 0.13, 0], rot: [0, 0, 1.2] });
  });
  // the housing the shaft comes out of
  k.within(place([0, wm.hubH, 0]), () => {
    k.add('wood', PINE, box(1.7, 1.7, 0.5), { at: [0, 0, 2.22] });
    for (const s of [-1, 1]) k.add('wood', 0xa23a26, box(1.25, 0.09, 0.62), { at: [s * 0.52, 1.08, 2.2], rot: [0, 0, -s * 0.5] });
  });
  if (wm.sign) {   // owner: the Lookers windmill. The board stands off the tower so the sails pass behind it.
    const w = T * 2.1, h = w / 1.575, y = H * 0.42, z = wm.face + 0.42, e = 0.17;
    k.add('glow', 0xfff6e6, box(w + 0.1, h + 0.1, 0.1), { at: [0, y, z - 0.02], glow: 0.12 });
    for (const s of [-1, 1]) {
      k.add('wood', OAK, box(w + 0.5, e, 0.2), { at: [0, y + s * (h / 2 + 0.1), z] }).add('wood', OAK, box(e, h + 0.42, 0.18), { at: [s * (w / 2 + 0.1), y, z] });
      for (const t of [-1, 1]) k.add('brass', BRASS, ball(0.07, 8), { at: [s * (w / 2 + 0.1), y + t * (h / 2 + 0.1), z + 0.1] }).add('iron', IRON, beam([[s * 1.5, y + t * h * 0.42, 1.7], [s * 2.1, y + t * h * 0.42, z]], [[0, 1, 0], [0, 1, 0]], 0.08, 0.08));
      k.add('iron', IRON, tube([[s * 1.5, y + h / 2 + 0.15, z], [s * 1.5, y + h / 2 + 0.55, z + 0.1], [s * 1.5, y + h / 2 + 0.5, z + 0.4]], 0.025)).add('iron', IRON, turned([[0.17, 0], [0.1, 0.1], [0.03, 0.16]], 10), { at: [s * 1.5, y + h / 2 + 0.36, z + 0.42] }).add('glow', LAMP, ball(0.07, 8), { at: [s * 1.5, y + h / 2 + 0.36, z + 0.42], glow: 6 });
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
    new THREE.TextureLoader().load(wm.sign, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat.map = t; mat.needsUpdate = true; });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pic.position.set(0, y, z + 0.045); g.add(pic);
  }
  g.add(k.mesh());

  const r = new Kit(7), L = wm.len, half = 0.78;
  r.add('iron', IRON, turned([[0.42, -0.35], [0.46, 0.1], [0.4, 0.2]], 16), { rot: [PI / 2, 0, 0] }).add('wood', RED, turned([[0.52, 0.02], [0.56, 0.16], [0.4, 0.34], [0.16, 0.5], [0.05, 0.6]], 20), { rot: [PI / 2, 0, 0] });
  for (let b = 0; b < wm.blades; b++) r.within(place([0, 0, 0.05], [0, 0, b * TAU / wm.blades]), () => {
    r.add('wood', OAK, beam([[0, 0, 0], [L * 0.5, 0, 0], [L, 0, 0]], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], 0.3, 0.17)).add('wood', OAK, box(2.6, 0.42, 0.13), { at: [1.4, 0, 0.02] });
    for (const s of [-1, 1]) {
      for (const y of [0.42, half]) r.add('wood', PINE, box(L - 1.75, 0.075, 0.06), { at: [(L + 1.7) / 2, s * y, -0.02] });
      const cloth = (u0, u1, col) => r.add('cloth', col, sheet(ceil((u1 - u0) * 26), 4, (u, v) => {
        const t = u0 + (u1 - u0) * u, x = 1.95 + t * (L - 2.15); return [x, s * (0.13 + v * (half - 0.13 - 0.07 * abs(sin(t * PI * 6)))), 0.045 + sin(v * PI) * 0.11 + 0.05 * sin(t * 9 + b)];
      }), { both: true, vary: 0.05, glow: 0.07 });
      cloth(0, 0.7, CREAM); cloth(0.7, 0.84, RED); cloth(0.84, 1, CREAM);
    }
    for (let i = 0; i < 9; i++) r.add('wood', PINE, box(0.07, half * 2 + 0.06, 0.07), { at: [1.8 + i * (L - 1.9) / 8, 0, -0.03] });
  });
  const rotor = new THREE.Group(); rotor.position.set(0, wm.hubH, wm.face); rotor.add(r.mesh());
  g.add(rotor); g.userData.rotor = rotor;
  return g;
}

// ---------------------------------------------------------------- billboards
// Two braced posts and a moulded frame round each picture, turned to face the
// fairway back toward the tee. The frame shows until the picture arrives.
export function buildBillboards(course, list) {
  const g = new THREE.Group(), loader = new THREE.TextureLoader(), k = new Kit(44);
  for (const b of list ?? []) {
    const [x, z] = b.at, y = course.h(x, z), lift = 2.6, mid = lift + b.h / 2, yaw = atan2(0 - x, 60), at = place([x, y, z], [0, yaw, 0]);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    loader.load(b.img, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat.map = t; mat.needsUpdate = true; });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat); pic.applyMatrix4(at.clone().multiply(place([0, mid, 0]))); g.add(pic);
    k.within(at, () => {
      const n = ceil(b.h / 0.5), low = (px, py) => clamp(0.55 + (py - y) * 0.2, 0.55, 1);
      for (let i = 0; i < n; i++) k.add('wood', 0x6b4a30, box(b.w + 0.3, (b.h + 0.3) / n - 0.02, 0.1), { at: [0, lift - 0.15 + (i + 0.5) * (b.h + 0.3) / n, -0.09] });
      const gilt = b.light ? 0xf4e8d0 : 0x7a4a26;
      for (const s of [-1, 1]) {
        k.add('wood', gilt, box(b.w + 0.62, 0.3, 0.3, 0.06), { at: [0, mid + s * (b.h / 2 + 0.13), -0.03] }).add('wood', gilt, box(0.3, b.h + 0.5, 0.28, 0.06), { at: [s * (b.w / 2 + 0.13), mid, -0.03] });
        for (const t of [-1, 1]) k.add('brass', BRASS, turned([[0.13, 0], [0.1, 0.05], [0.04, 0.09]], 10), { at: [s * (b.w / 2 + 0.13), mid + t * (b.h / 2 + 0.13), 0.12], rot: [PI / 2, 0, 0] });
        const px = s * b.w * 0.32, top = lift + b.h * 0.9;
        k.add('wood', OAK, box(0.34, top + 0.6, 0.34, 0.05), { at: [px, top / 2 - 0.3, -0.36], shade: low });
        k.add('stone', STONE, box(0.72, 0.5, 0.72, 0.08), { at: [px, 0.02, -0.36], moss: 0.5 });
        k.add('wood', OAK, beam([[px, 0.1, -2.0], [px, lift + b.h * 0.45, -0.5]], [[0, 0, -1], [0, 0, -1]], 0.2, 0.2), { shade: low }).add('wood', OAK, beam([[px, lift - 1.2, -0.3], [px + s * 0.9, lift - 0.2, -0.2]], [[0, 0, 1], [0, 0, 1]], 0.16, 0.16));
      }
      k.add('wood', 0xa23a26, box(b.w + 1.0, 0.1, 0.72), { at: [0, mid + b.h / 2 + 0.4, 0], rot: [0.28, 0, 0] });   // a little roof keeps the rain off
    });
  }
  if (k.verts) g.add(k.mesh());
  return g;
}

// --------------------------------------------------------------- crazy golf
// Candy-striped rails along the felt, pinball bumpers, voxel blocks with
// faces, a painted sign and strings of bulbs. No lights: the bulbs are
// brighter than white and the bloom does the rest. All of it is one mesh.
const SINK = 0.4;   // the drawn ground is a mesh and can sit under course.h on a bank, so bases go deep
export function buildCrazyGolf(course, h) {
  const k = new Kit(8), M = h.mini, TIMBER = 0xf6ead2;
  const joints = new Map();
  for (const [x1, z1, x2, z2] of miniRails(h)) {
    const len = hypot(x2 - x1, z2 - z1), yaw = atan2(x2 - x1, z2 - z1);
    let top = -Infinity, bot = Infinity;
    for (let i = 0; i <= 8; i++) { const y = course.h(x1 + (x2 - x1) * i / 8, z1 + (z2 - z1) * i / 8); top = max(top, y); bot = min(bot, y); }
    const hgt = top + M.railH - (bot - 0.05), rim = bot - 0.05 + hgt;
    for (const [x, z] of [[x1, z1], [x2, z2]]) joints.set(`${x.toFixed(2)},${z.toFixed(2)}`, [x, z, rim, bot]);
    k.within(place([(x1 + x2) / 2, bot - 0.05, (z1 + z2) / 2], [0, yaw, 0]), () => {
      k.add('paint', TIMBER, box(M.rail * 2, hgt + SINK, len + M.rail * 2, 0.012), { at: [0, (hgt - SINK) / 2, 0], shade: (x, y) => clamp(0.6 + (y - bot) * 2.2, 0.6, 1) });
      const n = max(1, Math.round(len / 0.55)), step = (len + M.rail * 2.4) / n;
      for (let i = 0; i < n; i++) k.add('paint', i % 2 ? TIMBER : 0xd8322a, box(M.rail * 2.4, 0.05, step - 0.006, 0.014), { at: [0, hgt + 0.018, (i + 0.5) * step - (len + M.rail * 2.4) / 2], vary: 0.08 });
    });
  }
  for (const [x, z, rim, bot] of joints.values()) k.add('paint', 0x2c6f8f, box(0.23, rim - bot + 0.1 + SINK, 0.23, 0.02), { at: [x, (rim + bot - SINK) / 2, z] }).add('brass', BRASS, turned([[0.05, 0], [0.075, 0.04], [0.075, 0.07], [0.03, 0.12]], 10), { at: [x, rim + 0.05, z] });
  // the felt ends in a half circle past the end rails: a boardwalk covers it
  for (const [[x, z], [px, pz], from] of [[h.path[0], h.path[1], 0.6], [h.path.at(-1), h.path.at(-2), 0.8]]) {
    const l = hypot(x - px, z - pz), ux = (x - px) / l, uz = (z - pz) / l, R = max(0, M.w / 2 + 0.12 - from), n = Math.ceil(R / 0.2);
    for (let i = 0; i < n; i++) {
      const d = from + (i + 0.5) * R / n, q = [x + ux * d, z + uz * d], s = M.w / 2 + 0.06, a = course.h(q[0] + uz * s, q[1] - ux * s), b = course.h(q[0] - uz * s, q[1] + ux * s);
      k.add('wood', 0x8a6a48, box(s * 2 / Math.cos(Math.atan2(a - b, s * 2)), 0.3, R / n - 0.004, 0.008), { at: [q[0], (a + b) / 2 - 0.135, q[1]], rot: [0, atan2(ux, uz), Math.atan2(a - b, s * 2)], vary: 0.14 });
    }
  }
  for (const [x, z, r] of h.bumpers ?? []) k.within(place([x, course.h(x, z), z]), () => {
    k.add('paint', 0xe03a30, turned([[r * 0.98, -0.02], [r, 0.02], [r, 0.085], [r * 0.96, 0.1]], 28)).add('paint', TIMBER, turned([[r * 0.95, 0.1], [r * 0.99, 0.115], [r * 0.99, 0.185], [r * 0.95, 0.2]], 28)).add('paint', 0xe03a30, turned([[r * 0.96, 0.2], [r, 0.215], [r, 0.28], [r * 0.9, 0.31]], 28));
    k.add('brass', BRASS, turned([[r * 0.8, 0.3], [r * 0.8, 0.335], [r * 0.7, 0.345]], 28)).add('glow', 0xffa928, turned([[r * 0.7, 0.33], [r * 0.68, 0.39], [r * 0.5, 0.45], [r * 0.2, 0.48]], 24), { glow: 2.2 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.add('glow', 0xfff0c0, ball(0.018, 6), { at: [sin(a) * r, 0.15, cos(a) * r], glow: 5 }); }
  });
  // the Block Party: every cube is 8 x 8 x 8 voxels, and pleased to see you
  const blockCols = [0xff5a48, 0xffbe2e, 0x3aa4f4, 0x66c856, 0xb478f6];
  (h.blocks ?? []).forEach(([x, z, s], i) => k.within(place([x, course.h(x, z), z]), () => {
    const u = s / 8, col = blockCols[i % blockCols.length];
    k.add('voxel', col, box(s, s, s, 0.016), { at: [0, s / 2, 0], keep: true, grain: (a, b, c) => [a / u + 8 + i * 8, b / u + 8, c / u + 8], vary: 0, glow: 0.05 });
    const px = (cx, cy, c, d = 0.022, w = 1, t = 1) => k.add('voxel', c, box(u * w, u * t, d, 0.004), { at: [(cx - 4 + w / 2) * u, (cy + t / 2) * u, s / 2 + d / 2 - 0.006], keep: true, vary: 0, glow: 0.08 });
    for (const e of [1, 5]) { px(e, 4, 0xffffff, 0.02, 2, 2); px(e + (i % 2), 4, 0x15121c, 0.03, 1, 1 + (i % 3 ? 1 : 0)); }
    [[2, 2], [3, 1], [4, 1], [5, 2]].forEach(([cx, cy]) => px(cx, cy, 0x2a1020)); if (i % 2) px(3, 1, 0xffffff, 0.026, 1, 1);
  }));
  // string lights on posts down both sides of the lane
  const bulbCols = [0xff3f66, 0xffb526, 0x35b8ff, 0x62f04e], P = h.path, off = M.w / 2 + 1.4, posts = [];
  for (const side of [-1, 1]) for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = hypot(dx, dz);
    for (let t = 0; t <= (i === P.length - 2 ? 1 : 0.99); t += 0.5) posts.push([P[i][0] + dx * t - dz / l * off * side, P[i][1] + dz * t + dx / l * off * side, side]);
  }
  for (const [x, z] of posts) k.within(place([x, course.h(x, z), z], [(k.rnd() - 0.5) * 0.05, 0, (k.rnd() - 0.5) * 0.05]), () => {
    k.add('wood', 0x6a4630, turned([[0.055, -0.1], [0.05, 1.2], [0.042, 2.38]], 8)).add('stone', STONE, turned([[0.19, -SINK], [0.16, 0.08], [0.1, 0.16], [0.06, 0.17]], 10), { moss: 0.3 });
    for (const y of [0.5, 0.75, 1.0]) k.add('paint', y === 0.75 ? TIMBER : RED, turned([[0.056, y], [0.058, y + 0.02], [0.057, y + 0.23], [0.052, y + 0.25]], 8));
    k.add('brass', BRASS, turned([[0.05, 2.36], [0.07, 2.4], [0.06, 2.46], [0.015, 2.54]], 8));
  });
  for (const side of [-1, 1]) {
    const ps = posts.filter(p => p[2] === side);
    for (let i = 0; i < ps.length - 1; i++) {
      const [ax, az] = ps[i], [bx, bz] = ps[i + 1], ay = course.h(ax, az) + 2.35, by = course.h(bx, bz) + 2.35;
      const at = t => [ax + (bx - ax) * t, ay + (by - ay) * t - sin(t * PI) * 0.35, az + (bz - az) * t];
      k.add('iron', 0x1c1a22, tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.009, 4, 14));
      for (let q = 0; q < 8; q++) {
        const [x, y, z] = at((q + 0.5) / 8);
        k.add('iron', 0x1c1a22, turned([[0.022, -0.035], [0.022, 0.012]], 6), { at: [x, y, z] }).add('glow', bulbCols[(i * 8 + q) % 4], turned([[0.012, -0.15], [0.042, -0.125], [0.056, -0.09], [0.042, -0.05], [0.02, -0.03]], 10), { at: [x, y, z], glow: 5, vary: 0 });
      }
    }
  }
  // the sign by the first tee
  const deck = h.deck ? h.deck.replace(/^The /, '').toUpperCase() : 'TONIGHT';
  const { map, uv } = lettering([{ big: true, draw(c) {
    c.font = '900 41px Georgia, serif'; c.fillText('CRAZY GOLF', 128, 108, 236);
    c.font = 'bold 24px Georgia, serif'; c.fillText(`· ${deck} ·`, 128, 150, 220);
  } }]);
  const sx = h.tee[0] - 4.4, sz = h.tee[1] + 0.5, w = 2.7, sh = 1.1;
  k.within(place([sx, course.h(sx, sz), sz], [0, 0.5, 0]), () => {
    const o = arch(w, sh, 0.34, 14); k.add('paint', 0x4a1a6e, slab(o, 0.09, 0.015, [0, sh * 0.42]), { at: [0, 1.45, 0], uv: [uv[0][0], uv[0][1] + uv[0][3] * 0.31, uv[0][2], uv[0][3] * 0.4], glow: 0.1 });
    const rim = [...o, o[0]].map(p => [p[0] * 1.02, 1.45 + p[1], 0]); k.add('wood', 0xc9402c, beam(rim, rim.map(() => [0, 0, 1]), 0.11, 0.16));
    rim.forEach((p, i) => { const q = rim[(i + 1) % rim.length], n = max(1, Math.round(hypot(q[0] - p[0], q[1] - p[1]) / 0.2)); for (let j = 0; j < n; j++) k.add('glow', 0xffc45a, ball(0.03, 6), { at: [p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n, 0.09], glow: 5 }); });
    for (const s of [-1, 1]) k.add('wood', 0x6a4630, box(0.13, 2.55, 0.13), { at: [s * (w / 2 - 0.35), 1.2, -0.12] }).add('stone', STONE, box(0.34, 0.24, 0.34, 0.05), { at: [s * (w / 2 - 0.35), 0.05, -0.12], moss: 0.3 });
  });
  const g = new THREE.Group(); g.add(k.mesh({ map }));
  return g;
}
// The turnstile: a post and three striped arms sweeping the felt. The rotor
// turns with rotation.y = -angle, matching the flat windmill in physics.
export function buildTurnstile(course, wm) {
  const g = new THREE.Group(), k = new Kit(81), r = new Kit(82), T = wm.tower, H = wm.towerH;
  g.position.set(wm.at[0], course.h(wm.at[0], wm.at[1]), wm.at[1]);
  k.add('paint', 0xffc93a, turned([[T * 1.5, -0.03], [T * 1.5, 0.02], [T * 1.15, 0.05], [T, 0.1], [T, H - 0.06], [T * 1.25, H - 0.02], [T * 1.1, H + 0.02]], 20)).add('brass', BRASS, turned([[T * 1.2, H], [T * 1.2, H + 0.03]], 20));
  k.add('glow', 0xff4a34, turned([[T * 1.0, H + 0.02], [T * 1.35, H + 0.1], [T * 1.2, H + 0.2], [T * 0.6, H + 0.27]], 20), { glow: 1.6 });
  r.add('brass', BRASS, turned([[T * 1.25, -0.1], [T * 1.35, -0.05], [T * 1.35, 0.05], [T * 1.25, 0.1]], 20));
  const b = wm.bladeR;
  for (let i = 0; i < wm.blades; i++) r.within(place([0, 0, 0], [0, -i * TAU / wm.blades, 0]), () => {
    for (let q = 0; q < 5; q++) { const a = wm.len * q / 5, e = wm.len * (q + 1) / 5, end = q === 4; r.add('paint', q % 2 ? 0xfff1d8 : 0xe0342a, turned(end ? [[b * 0.94, a], [b, a + 0.02], [b, e - 0.08], [b * 0.8, e - 0.03], [b * 0.4, e]] : [[b * 0.94, a], [b, a + 0.02], [b, e - 0.02], [b * 0.94, e]], 16), { rot: [0, 0, -PI / 2], glow: 0.06 }); }
  });
  const rotor = new THREE.Group(); rotor.position.y = wm.hubH; rotor.add(r.mesh());
  g.add(k.mesh(), rotor); g.userData.rotor = rotor;
  return g;
}

// --------------------------------------------------------------- graveyards
// Outlines w wide and H tall, weathered a little differently every time.
function headstone(w, H, style, rnd) {
  const pts = [[-w / 2, 0], [w / 2, 0]], r = w / 2, s = H - r;
  if (style === 0) for (let i = 0; i <= 16; i++) { const a = i / 16 * PI; pts.push([cos(a) * r, s + sin(a) * r]); }
  else if (style === 1) for (let i = 0; i <= 16; i++) { const t = i / 8 - 1, x = -t * r; pts.push([x, s + (1 - abs(t) ** 1.7) * r]); }              // gothic
  else { pts.push([r, s * 1.02], [r * 0.92, s + r * 0.16], [r * 0.68, s + r * 0.2]); for (let i = 0; i <= 12; i++) { const a = i / 12 * PI; pts.push([cos(a) * r * 0.66, s + r * 0.34 + sin(a) * r * 0.66]); } pts.push([-r * 0.68, s + r * 0.2], [-r * 0.92, s + r * 0.16], [-r, s * 1.02]); }   // shouldered
  const out = [], step = 0.045 * (w > 0.7 ? 1.6 : 1), chip = pts.length * rnd() | 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], n = max(1, floor(hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let j = 0; j < n; j++) { const t = j / n, wear = rnd() * 0.012 + (i === chip && i > 2 ? 0.03 * w : 0), x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; out.push([x * (1 - wear / r), y > 0.01 ? y - wear * 0.6 : y]); }
  });
  return out;
}
// What the mason cut: a border, a small emblem and the words, as large as fit.
function epitaph(lines, w, H, style) {
  return c => {
    const tall = 256 * H / w; c.scale(1, w / H);
    c.lineWidth = 5; c.beginPath(); const e = 20, r = 128 - e, sh = tall - 128;   // y runs down from the top here
    c.moveTo(e, tall - e); c.lineTo(e, tall - sh); if (style === 0) c.arc(128, 128, r, PI, 0); else if (style === 1) { c.quadraticCurveTo(e + 26, 52, 128, e + 6); c.quadraticCurveTo(256 - e - 26, 52, 256 - e, 128); } else { c.lineTo(e + 28, 118); c.arc(128, 104, 74, PI, 0); c.lineTo(256 - e, 128); }
    c.lineTo(256 - e, tall - e); c.closePath(); c.stroke();
    // a winged golf ball
    const y0 = 88; c.lineWidth = 5; c.beginPath(); c.arc(128, y0, 17, 0, TAU); c.stroke();
    for (const [x, y] of [[-6, -5], [6, -5], [0, 5]]) { c.beginPath(); c.arc(128 + x, y0 + y, 2.6, 0, TAU); c.fill(); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(128 + s * 22, y0 - 6 + i * 8); c.quadraticCurveTo(128 + s * (46 - i * 5), y0 - 18 + i * 9, 128 + s * (58 - i * 11), y0 - 8 + i * 10); c.stroke(); }
    // words: wrap anything too wide for the stone
    const rows = [];
    lines.forEach((l, i) => {
      const { text, size = i ? 25 : 40, style: st = i ? 'italic bold' : 'bold' } = typeof l === 'string' ? { text: l } : l; if (!text) return;
      const font = n => `${st} ${n}px Georgia, serif`; let row = ''; c.font = font(size);
      for (const word of String(text).split(' ')) { const t = row ? row + ' ' + word : word; if (row && c.measureText(t).width > 232) { rows.push([row, size, font(size)]); row = word; } else row = t; }
      rows.push([row, size, font(size)]);
    });
    const total = rows.reduce((a, q) => a + q[1] * 1.22, 0), room = tall - 30 - 120, k = min(1.25, room / total); let y = 122 + (room - total * k) / 2;
    for (const [t, size, font] of rows) { c.font = font.replace(/\d+px/, `${size * min(k, 1.1)}px`); y += size * 0.61 * k; c.fillText(t, 128, y, 202); y += size * 0.61 * k; }
  };
}
const SMALL = [0.5, 0.87], LARGE = [0.9, 1.65];
/**
 * A whole graveyard as one mesh.
 * stones: [{ lines, big, x, y, z, rot, lean, scale }]; stones that say the same thing share their lettering.
 * extra(kit, uv) adds whatever else stands there; `more` are lettering cells for it.
 */
export function buildGraves(stones, { seed = 1, more = [], extra = null } = {}) {
  const k = new Kit(seed), cells = [], key = new Map();
  for (const s of stones) {
    s.style = (s.big ? 2 : floor(k.rnd() * 3)); const id = JSON.stringify([s.lines, s.big, s.style]);
    if (!key.has(id)) { key.set(id, cells.length); const [w, H] = s.big ? LARGE : SMALL; cells.push({ big: s.big, draw: epitaph(s.lines, w, H, s.style) }); }
    s.cell = key.get(id);
  }
  const { map, uv } = lettering([...cells, ...more]);
  for (const s of stones) {
    const [w, H] = s.big ? LARGE : SMALL, q = s.scale ?? 1, tint = [0xa7a294, 0x98958c, 0xb0a792, 0x8b8c86][floor(k.rnd() * 4)], wet = 0.35 + k.rnd() * 0.5;
    const moss = (x, y) => clamp(wet - (y - s.y) * 0.9, 0.06, 0.95), shade = (x, y) => clamp(0.5 + (y - s.y) * 1.6, 0.5, 1);
    k.within(new THREE.Matrix4().makeTranslation(s.x, s.y, s.z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((k.rnd() - 0.6) * 0.12, s.rot, s.lean ?? 0))).scale(new THREE.Vector3(q, q, q)), () => {
      k.add('stone', tint, slab(headstone(w, H, s.style, k.rnd), 0.14, 0.022, [0, H * 0.5]), { uv: uv[s.cell], moss, shade });
      k.add('stone', STONE, box(w + 0.14, 0.2, 0.3, 0.03), { at: [0, 0.0, 0], moss, shade });
      if (s.candle) lantern(k, [w * 0.42, 0.02, 0.22], 0.85, 7);
      if (s.flowers) for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.03 + i * 0.012; k.add('paint', [0xffd23c, 0xf4efe0, 0xe2553f][i % 3], ball(0.03, 6), { at: [-w * 0.2 + cos(a) * d, 0.17 + (i % 3) * 0.02, 0.22 + sin(a) * d] }).add('paint', 0x4d7a2a, box(0.012, 0.15, 0.012), { at: [-w * 0.2 + cos(a) * d * 0.6, 0.09, 0.22 + sin(a) * d * 0.6] }); }
    });
  }
  extra?.(k, uv.slice(cells.length));
  const g = new THREE.Group(); g.add(k.mesh({ map }));
  return g;
}
// The ball cemetery by the first tee: Old Tom, everyone you lost, iron railings
// and a gate with the count on it. dead: newest first.
export function buildCemetery(course, h, dead, total) {
  const bx = h.tee[0] - 8, bz = h.tee[1] - 9, ground = (x, z) => course.h(x, z) - 0.02;
  const stones = [{ lines: ['OLD TOM', { text: 'Club Pro', size: 30 }, { text: 'Par was his religion', size: 24 }], big: true, x: bx, y: ground(bx, bz), z: bz, rot: 0.6, lean: -0.035, candle: true, flowers: true }];
  dead.forEach((d, i) => {
    const x = bx - 1.6 - i % 6 * 1.1, z = bz + 1.2 + floor(i / 6) * 1.2 - i % 6 * 0.3;
    stones.push({ lines: [d.name, d.trait ?? '', { text: `Hole ${d.hole} ${d.date ?? ''}`, size: 21 }], x, y: ground(x, z), z, rot: 0.55, lean: (i * 37 % 10 - 4.5) * 0.02, flowers: i < 3 });
  });
  const plate = { big: true, draw(c) { c.font = '900 40px Georgia, serif'; c.fillText(total ? `${total} BALL${total === 1 ? '' : 'S'} LOST` : 'BALL CEMETERY', 128, 128, 232); } };
  return buildGraves(stones, { seed: 5, more: [plate], extra(k, [uv]) {
    const at = i => [bx + 1.4 - i * 1.1, bz - 1.2 - i * 0.3], spear = (x, z, tall, r, lean) => k.within(place([x, ground(x, z) - 0.05, z], [lean, 0.27, lean * 0.7]), () => k.add('iron', IRON, turned([[r, 0], [r, tall], [r * 2.1, tall + 0.02], [r * 0.9, tall + 0.05], [r * 2, tall + 0.09], [0.003, tall + 0.2]], 5)));
    for (let i = 0; i < 9; i++) {
      const [x, z] = at(i); spear(x, z, 0.88, 0.028, (i * 7 % 5 - 2) * 0.03);
      if (i === 8 || i === 2) continue;   // the gate stands in the gap
      const [x2, z2] = at(i + 1), a = i * 5 % 3 * 0.02;
      for (const y of [0.22, 0.7]) k.add('iron', IRON, beam([[x, ground(x, z) + y, z], [x2, ground(x2, z2) + y + a, z2]], [[0, 1, 0], [0, 1, 0]], 0.022, 0.035));
      for (let j = 1; j < 7; j++) spear(x + (x2 - x) * j / 7, z + (z2 - z) * j / 7, 0.76 + (j % 2) * 0.05, 0.011, a * (j % 3 - 1));
    }
    const [gx, gz] = at(2.5), gy = ground(gx, gz);
    k.within(place([gx, gy, gz], [0, 0.42, 0]), () => {
      for (const s of [-1, 1]) {
        k.add('blocks', STONE, box(0.36, 1.7, 0.36, 0.03), { at: [s * 1.12, 0.75, 0], keep: true, moss: (x, y) => 0.7 - (y - gy) * 0.5, grain: (x, y, z) => [z * 0.6, y, 0.35 + x] }).add('stone', STONE, box(0.5, 0.12, 0.5, 0.03), { at: [s * 1.12, 1.64, 0], moss: 0.5 });
        lantern(k, [s * 1.12, 1.7, 0], 1.3);
      }
      const o = [-1, -0.5, 0, 0.5, 1].map(t => [t * 1.05, 1.95 + (1 - t * t) * 0.62, 0]); k.add('iron', IRON, beam(o, o.map(() => [0, 0, 1]), 0.05, 0.05));
      k.add('wood', 0x4a2f1f, slab([[-0.98, 0], [0.98, 0], [1.02, 0.17], [0.98, 0.34], [-0.98, 0.34], [-1.02, 0.17]], 0.07, 0.015), { at: [0, 1.98, 0], uv: [uv[0], uv[1] + uv[3] * 0.415, uv[2], uv[3] * 0.17] });
      for (const s of [-1, 1]) k.add('iron', IRON, box(0.03, 0.34, 0.03), { at: [s * 0.7, 2.4, 0] });
    });
  } });
}

// --------------------------------------------------------------------- docks
// Runs from the bank to d.tip, planks at the height the angler stands on.
export function buildDock(course, d) {
  const g = new THREE.Group(), k = new Kit(floor(abs(d.land.x * 13 + d.land.z * 7)) + 3);
  const dx = d.tip.x - d.land.x, dz = d.tip.z - d.land.z, L = hypot(dx, dz), top = max(d.level + 0.35, course.h(d.land.x, d.land.z) + 0.15);
  g.position.set(d.land.x, top, d.land.z); g.rotation.y = atan2(dx, dz);
  const n = ceil(L / 0.3), wet = (x, y) => clamp(1 + (y - (d.level - top)) * 0.9 - 0.2, 0.45, 1);
  for (let i = 0; i < n; i++) k.add('wood', [0xa27a4e, 0x94704a, 0xb08a5c, 0x86684a][floor(k.rnd() * 4)], box(1.6 + (k.rnd() - 0.5) * 0.12, 0.07, 0.275, 0.012), { at: [(k.rnd() - 0.5) * 0.05, (k.rnd() - 0.5) * 0.012, 0.15 + i * 0.3], rot: [0, (k.rnd() - 0.5) * 0.03, 0], vary: 0.2 });
  for (const s of [-1, 1]) k.add('wood', DARK, box(0.12, 0.18, n * 0.3), { at: [s * 0.58, -0.12, n * 0.15] });
  const m = ceil(L / 2.4), tops = { '-1': [], 1: [] };
  for (let i = 0; i <= m; i++) for (const s of [-1, 1]) {
    const z = min(L, i * 2.4), wx = d.land.x + dx / L * z, wz = d.land.z + dz / L * z, low = min(course.h(wx, wz), d.level - 0.6) - top, hi = 0.42 + k.rnd() * 0.08, x = s * 0.84;
    k.within(place([x, 0, z], [(k.rnd() - 0.5) * 0.07, 0, (k.rnd() - 0.5) * 0.07]), () => {
      k.add('wood', 0x6b4a30, turned([[0.1, low], [0.088, 0], [0.085, hi - 0.03], [0.06, hi]], 9), { shade: wet, moss: (px, py) => clamp(0.8 - abs(py - d.level + top) * 1.6, 0, 0.8) });
      for (let q = 0; q < 3; q++) k.add('rope', 0xcaa56e, new THREE.TorusGeometry(0.098, 0.018, 5, 12), { at: [0, hi - 0.12 - q * 0.034, 0], rot: [PI / 2, 0, 0], grain: (a, b) => [0.01, atan2(b, a) * 0.1, 0.02] });
    });
    tops[s].push([x, hi - 0.15, z]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const [a, b] = [tops[s][i], tops[s][i + 1]]; if (b[2] - a[2] < 0.3) continue; k.add('rope', 0xcaa56e, tube([a, [a[0], a[1] - 0.13, a[2] + (b[2] - a[2]) * 0.3], [a[0], a[1] - 0.14, a[2] + (b[2] - a[2]) * 0.7], b], 0.018, 6, 14)); }
  // a lamp where the dock meets the bank, behind whoever is fishing
  k.add('wood', DARK, box(0.1, 1.9, 0.1), { at: [0.92, 0.85, 0.35] }).add('wood', DARK, beam([[0.96, 1.72, 0.35], [0.5, 1.8, 0.35]], [[0, 1, 0], [0, 1, 0]], 0.07, 0.07));
  lantern(k, [0.56, 1.36, 0.35], 1.25);
  g.add(k.mesh());
  return g;
}

// ------------------------------------------------------------- supply chests
// A brass-bound chest. main.js swings `lid` open and fades `glow` up.
export function buildChest() {
  const g = new THREE.Group(), k = new Kit(9), q = new Kit(10), OLIVE = 0x6a7434, BAND = 0xffb81f;
  for (let i = 0; i < 4; i++) k.add('wood', OLIVE, box(1.36, 0.185, 0.86, 0.02), { at: [0, 0.12 + i * 0.19, 0], vary: 0.25, shade: (x, y) => clamp(0.55 + y * 0.8, 0.55, 1) });
  for (const x of [-0.42, 0.42]) k.add('brass', BAND, box(0.13, 0.8, 0.93, 0.02), { at: [x, 0.41, 0], glow: 0.06 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add('iron', IRON, box(0.13, 0.8, 0.13, 0.02), { at: [x * 0.65, 0.4, z * 0.4] });
  k.add('brass', BAND, box(1.44, 0.09, 0.94, 0.02), { at: [0, 0.77, 0], glow: 0.06 }).add('glow', 0xffb545, box(1.2, 0.02, 0.72), { at: [0, 0.8, 0], glow: 1.8 });
  k.add('rope', 0xcaa56e, tube([[0.72, 0.55, -0.18], [0.82, 0.38, -0.1], [0.82, 0.38, 0.1], [0.72, 0.55, 0.18]], 0.025, 6)).add('rope', 0xcaa56e, tube([[-0.72, 0.55, -0.18], [-0.82, 0.38, -0.1], [-0.82, 0.38, 0.1], [-0.72, 0.55, 0.18]], 0.025, 6));
  // a lamp on a hook, so it can be found at night
  k.add('iron', IRON, tube([[-0.86, -0.1, -0.25], [-0.86, 1.25, -0.25], [-0.86, 1.48, -0.12], [-0.86, 1.4, 0.02]], 0.022, 6, 18)); lantern(k, [-0.86, 1.03, 0.02], 1.2);
  const half = (r, w) => { const o = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; o.push([cos(a) * r, sin(a) * r * 0.52]); } return slab(o, w, 0.02, [0, r * 0.2]); };
  const across = { at: [0, 0.01, 0.45], rot: [0, PI / 2, 0] };
  q.add('wood', OLIVE, half(0.46, 1.42), { ...across, grain: (x, y, z) => [floor(atan2(y, x) * 2.6) * 3 + x, z, y] });
  for (const x of [-0.42, 0.42]) q.add('brass', BAND, half(0.485, 0.13), { ...across, at: [x, 0.005, 0.45], glow: 0.06 });
  q.add('brass', BAND, box(0.24, 0.26, 0.06, 0.02), { at: [0, -0.02, 0.93] }).add('iron', IRON, box(0.05, 0.1, 0.02), { at: [0, -0.04, 0.965] });
  const lid = new THREE.Group(); lid.position.set(0, 0.8, -0.45); lid.add(q.mesh());
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(0xffc34d).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.y = 1.0; glow.scale.setScalar(2.6);
  g.add(k.mesh(), lid, glow); g.userData = { lid, glow };
  return g;
}

// ------------------------------------------------------------- tee markers
// Two turned wooden acorns, one each side of the tee.
export function buildTeeMarkers(course, tee) {
  const k = new Kit(2);
  for (const dx of [-3.4, 3.4]) k.within(place([tee[0] + dx, course.h(tee[0] + dx, tee[1]) - 0.045, tee[1]], [0.06, 0, dx * 0.02], 1.05), () => {
    k.add('wood', DARK, turned([[0.012, -0.3], [0.016, 0.03]], 6)).add('paint', 0xf0a52a, turned([[0.012, 0.015], [0.045, 0.045], [0.066, 0.085], [0.064, 0.115]], 16), { glow: 0.12 });
    k.add('wood', 0x7a4a26, turned([[0.07, 0.108], [0.078, 0.122], [0.066, 0.15], [0.036, 0.17], [0.012, 0.176], [0.011, 0.2], [0.004, 0.206]], 16));
  });
  return k.mesh();
}
