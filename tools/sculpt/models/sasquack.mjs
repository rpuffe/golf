// The Sasquack: a 3 m yeti-goose the forest has started to grow on.
// Bind pose: feet on y = 0, facing +Z, arms held OUT from the sides so the
// coat of the arms and the flanks don't share weights.
//
// The coat is not a distance field. A plain body is sculpted first, then locks
// of fur and moss are planted on it as curved blades. In the `coat` parts the
// tint is not a colour but the blade's own coordinates, read by the coat
// shader in web/js/sasquack.js:
//   r = 0 root .. 1 tip, g = 0..1 across, b = (clump id * 16 + mossiness 0..15) / 255
import { cap, ell, tube, mirror, keep, mesh, field } from '../sdf.mjs';

const { min, max, abs, sin, cos, hypot, sqrt, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const lin = h => [16, 8, 0].map(q => (((h >> q) & 255) / 255) ** 2.2);
// cheap smooth 3D noise, -1..1
const wob = (x, y, z, f = 1) => (sin(x * f * 1.7 + sin(z * f * 1.3) * 1.4) + sin(y * f * 1.9 + sin(x * f * 1.1 + 2) * 1.3) + sin(z * f * 2.1 + sin(y * f * 0.9 + 4) * 1.2)) / 3;

// ---------------------------------------------------------------- the rig
const OUT = 0.5, UA = 0.62, FA = 0.58, sideOf = s => (s > 0 ? 'L' : 'R');
const sideX = p => (p[0] > 0 ? 1 : -1);
const armDir = s => [s * sin(OUT), -cos(OUT), 0];
const SH = s => [s * 0.68, 1.98, -0.02], EL = s => add(SH(s), armDir(s), UA), HA = s => add(SH(s), armDir(s), UA + FA);
// a point in the hand's own space (y down the fingers, palm toward the body)
const inHand = (s, [x, y, z]) => { const a = s * OUT, h = HA(s); return [h[0] + x * cos(a) - y * sin(a), h[1] + x * sin(a) + y * cos(a), h[2] + z]; };
const FZ = [-0.125, 0, 0.125], F0 = -0.27, F1 = [0.15, 0.175, 0.15], F2 = [0.13, 0.15, 0.13];
const EYE = s => [s * 0.128, 2.782, 0.49], EYER = s => (s > 0 ? 0.078 : 0.07);      // one eye is bigger than the other
const bones = {
  body: [0, 1.0, 0], neck: [0, 2.2, 0.14], head: [0, 2.64, 0.2],
  beakTop: [0, 2.61, 0.44], beakBottom: [0, 2.57, 0.42], beard: [0, 2.47, 0.56], brow: [0, 2.87, 0.5],
};
for (const s of [1, -1]) {
  const q = sideOf(s);
  Object.assign(bones, { ['eye' + q]: EYE(s), ['lid' + q]: EYE(s), ['arm' + q]: SH(s), ['elbow' + q]: EL(s), ['hand' + q]: HA(s) });
  FZ.forEach((z, i) => { bones[`f${i}${q}`] = inHand(s, [0, F0, z]); bones[`g${i}${q}`] = inHand(s, [0, F0 - F1[i], z]); });
  bones['thumb' + q] = inHand(s, [-s * 0.03, -0.11, 0.14]);
  Object.assign(bones, { ['leg' + q]: [s * 0.34, 1.0, 0], ['knee' + q]: [s * 0.34, 0.52, 0], ['foot' + q]: [s * 0.34, 0.1, 0] });
}

// ---------------------------------------------------------------- the body under the coat
const torso = [
  ell([0, 1.36, 0.07], [0.55, 0.52, 0.47]).on('body'),
  ell([0, 1.05, 0.0], [0.46, 0.26, 0.38], 0.12).on('body'),
  ell([0, 1.88, -0.03], [0.68, 0.38, 0.41], 0.2).on('body'),
  ell([0, 2.1, -0.2], [0.44, 0.28, 0.32], 0.16).on('body'),                 // the hump
  [-0.55, 0, 0.55].map(a => cap([a * 0.16, 1.3, -0.4], [a * 0.42, 1.6 - abs(a) * 0.12, -0.7], 0.1, 0.05, 0.08).on('body')),   // still a goose at the back
];
const neckHead = [
  cap([0, 2.1, 0.04], [0, 2.5, 0.2], 0.3, 0.22, 0.14).on('neck'),
  ell([0, 2.72, 0.25], [0.285, 0.27, 0.28], 0.08).on('head'),
  ell([0, 2.9, 0.1], [0.2, 0.17, 0.21], 0.1).on('head'),                                // a high crown behind the brow
  mirror(s => ell([s * 0.19, 2.6, 0.34], [0.13, 0.14, 0.13], 0.07).on('head')),       // jowls
  mirror(s => cap([s * 0.05, 2.885, 0.475], [s * 0.25, 2.93, 0.36], 0.062, 0.05, 0.06).on('head')),   // brow bone
  mirror(s => ell(EYE(s).map((v, i) => v + [0, 0.005, 0.045][i]), [0.082, 0.078, 0.06], 0.035).cut()),
];
const limbs = mirror(s => {
  const q = sideOf(s);
  return [
    ell(add(SH(s), [0, -0.02, 0]), [0.25, 0.25, 0.25], 0.1).on('arm' + q),
    cap(SH(s), EL(s), 0.2, 0.165, 0.08).on('arm' + q),
    cap(EL(s), add(HA(s), armDir(s), -0.06), 0.175, 0.15, 0.07).on('elbow' + q),
    ell(add(EL(s), armDir(s), 0.22), [0.19, 0.24, 0.19], 0.08).on('elbow' + q),
    cap([s * 0.3, 1.0, 0], [s * 0.34, 0.52, 0.01], 0.25, 0.2, 0.1).on('leg' + q),
    cap([s * 0.34, 0.52, 0.01], [s * 0.34, 0.29, 0], 0.2, 0.17, 0.06).on('knee' + q),
  ];
});
const bodyShapes = [torso, neckHead, limbs];

// ---------------------------------------------------------------- bare parts
const beakTopShapes = [
  ell([0, 2.625, 0.49], [0.185, 0.09, 0.13], 0.05).on('beakTop'),
  ell([0, 2.65, 0.63], [0.145, 0.07, 0.2], 0.08, [0.16, 0, 0]).on('beakTop'),
  ell([0, 2.61, 0.8], [0.125, 0.045, 0.1], 0.07, [0.1, 0, 0]).on('beakTop'),
  ell([0, 2.715, 0.52], [0.062, 0.05, 0.085], 0.05).on('beakTop'),                    // the goose knob
  ell([0, 2.6, 0.885], [0.05, 0.036, 0.04], 0.018).on('beakTop'),                     // the nail
  mirror(s => cap([s * 0.15, 2.63, 0.5], [s * 0.115, 2.605, 0.78], 0.028, 0.02, 0.03).on('beakTop')),   // a rolled lip
  mirror(s => ell([s * 0.066, 2.705, 0.675], [0.017, 0.013, 0.036], 0.012, [0.3, s * 0.2, 0]).cut()),
  ell([0, 2.55, 0.65], [0.12, 0.048, 0.22], 0.02).cut(),
];
const beakBottomShapes = [
  ell([0, 2.53, 0.5], [0.175, 0.065, 0.13], 0.05).on('beakBottom'),
  ell([0, 2.51, 0.68], [0.155, 0.058, 0.21], 0.08, [-0.04, 0, 0]).on('beakBottom'),
  ell([0, 2.525, 0.86], [0.14, 0.05, 0.1], 0.07, [-0.25, 0, 0]).on('beakBottom'),     // the underbite
  mirror(s => cap([s * 0.155, 2.55, 0.52], [s * 0.128, 2.555, 0.86], 0.024, 0.022, 0.03).on('beakBottom')),
  cap([-0.09, 2.56, 0.92], [0.09, 2.56, 0.92], 0.022, 0.022, 0.03).on('beakBottom'),
  ell([0, 2.575, 0.69], [0.112, 0.05, 0.23], 0.02).cut(),
];
const hand = s => {
  const q = sideOf(s), H = p => inHand(s, p), turn = [0, 0, s * OUT], h = 'hand' + q;
  return [
    cap(H([0, 0.1, 0]), H([0, -0.08, 0]), 0.085, 0.09, 0.05).on(h),
    ell(H([s * 0.01, -0.15, 0]), [0.078, 0.15, 0.17], 0.06, turn).on(h),
    ell(H([-s * 0.04, -0.12, 0.11]), [0.06, 0.09, 0.07], 0.05, turn).on(h),             // heel of the thumb
    FZ.map((z, i) => [
      cap(H([s * 0.035, F0 + 0.1, z * 0.92]), H([s * 0.03, F0 + 0.01, z]), 0.03, 0.045, 0.035).on(h),   // knuckles
      cap(H([0, F0, z]), H([0, F0 - F1[i], z]), 0.056, 0.05, 0.03).on(`f${i}${q}`),
      ell(H([s * 0.012, F0 - F1[i], z]), [0.053, 0.045, 0.055], 0.025, turn).on(`f${i}${q}`),
      cap(H([0, F0 - F1[i], z]), H([-s * 0.012, F0 - F1[i] - F2[i], z]), 0.049, 0.043, 0.02).on(`g${i}${q}`),
    ]),
    cap(H([-s * 0.03, -0.11, 0.14]), H([-s * 0.05, -0.2, 0.225]), 0.058, 0.05, 0.05).on('thumb' + q),
    cap(H([-s * 0.05, -0.2, 0.225]), H([-s * 0.07, -0.31, 0.25]), 0.05, 0.043, 0.02).on('thumb' + q),
  ];
};
const toes = s => [-1, 0, 1].map(i => { const x = s * 0.34 + i * 0.04; return [[x, 0.1, 0.05], [x + i * 0.13, 0.115, 0.3 - abs(i) * 0.03], [x + i * 0.235, 0.062, 0.62 - abs(i) * 0.09]]; });
const foot = s => {
  const f = 'foot' + sideOf(s), x = s * 0.34;
  return [
    cap([x, 0.32, 0], [x, 0.1, 0.01], 0.085, 0.1, 0.05).on(f),
    ell([x, 0.09, 0.03], [0.15, 0.095, 0.17], 0.06).on(f),
    toes(s).map(t => [tube(t, 0.066, 0.052, 0.05).map(p => p.on(f)), ell(t[1], [0.07, 0.06, 0.075], 0.03).on(f), ell(t[2], [0.062, 0.052, 0.068], 0.03).on(f)]),
    [-1, 1].map(i => [ell([x + i * 0.1, 0.055, 0.33], [0.12, 0.036, 0.22], 0.06, [0.05, i * 0.35, 0]).on(f), ell([x + i * 0.135, 0.04, 0.47], [0.115, 0.03, 0.115], 0.05, [0.05, i * 0.3, 0]).on(f)]),
    cap([x, 0.09, -0.08], [x, 0.045, -0.24], 0.055, 0.04, 0.05).on(f),
    keep([0, -1, 0], 0),
  ];
};
// eyelids: a thick cap over each eye that rolls shut
const lid = s => { const [x, y, z] = EYE(s), r = EYER(s) * 1.16; return [ell([x, y, z], [r, r, r], 0).on('lid' + sideOf(s)), keep(unit([s * 0.55, -1, -0.3]), dot(unit([s * 0.55, -1, -0.3]), [x, y + 0.034, z]))]; };

// ---------------------------------------------------------------- paint
const ORANGE = lin(0xef7d14), AMBER = lin(0xffa62b), RUST = lin(0xa8440d), SLATE = lin(0x6b5a58), HORN = lin(0x3a2a24), IVORY = lin(0xf6e6bd), STAIN = lin(0xb98a45);
const beakPaint = (x, y, z, n) => {
  let c = lerp3(ORANGE, AMBER, clamp(0.45 + wob(x, y, z, 9) * 0.4 + n[1] * 0.25));
  c = lerp3(c, RUST, 0.75 * smooth(0.53, 0.44, z) + 0.35 * smooth(0.2, 0.9, wob(x, y, z, 23)));
  if (y > 2.57) c = lerp3(c, lin(0xc55a18), smooth(0.865, 0.885, z) * 0.8);
  return c;
};
const limbPaint = (x, y, z, n) => lerp3(lerp3(ORANGE, AMBER, clamp(0.35 + n[1] * 0.4 + wob(x, y, z, 11) * 0.35)), RUST, clamp(smooth(0.25, 0.9, wob(x, y, z, 17)) * 0.45 + smooth(0.03, 0, y) * 0.5));

// ---------------------------------------------------------------- geometry helpers
const blank = () => ({ pos: [], nor: [], col: [], si: [], sw: [], idx: [] });
function merge(list) {
  const o = blank();
  for (const m of list) { const n = o.pos.length / 3; for (const k of ['pos', 'nor', 'col', 'si', 'sw']) for (const v of m[k]) o[k].push(v); for (const i of m.idx) o.idx.push(i + n); }
  return o;
}
function gradient(sd, p, e = 0.012) { return unit([sd(p[0] + e, p[1], p[2]) - sd(p[0] - e, p[1], p[2]), sd(p[0], p[1] + e, p[2]) - sd(p[0], p[1] - e, p[2]), sd(p[0], p[1], p[2] + e) - sd(p[0], p[1], p[2] - e)]); }
function tri(o, a, b, c, up) {   // wound so its front faces `up`
  const P = i => o.pos.slice(i * 3, i * 3 + 3), pa = P(a), f = cross(add(P(b), pa, -1), add(P(c), pa, -1));
  if (dot(f, up) >= 0) o.idx.push(a, b, c); else o.idx.push(a, c, b);
}
/** One lock: a tapering, ridged blade (or a flat ribbon at half the cost) along `pts`. rgb per vertex = root..tip, across, packed id. */
function blade(o, pts, up, width, { si, sw, ao, pack, soft = 0.4, ridge = 0.42, flat = false }) {
  const n = pts.length - 1, rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, d = unit(add(pts[min(n, i + 1)], pts[max(0, i - 1)], -1));
    let N = add(up, d, -dot(up, d)); N = unit(N);
    const S = unit(cross(d, N)), w = width * (0.62 + 0.75 * t) * (1 - t ** 2.6) + width * 0.07, row = [];
    for (const u of flat ? [-1, 1] : [-1, 0, 1]) {
      const p = add(add(pts[i], S, u * w), N, u ? (flat ? 0 : -w * 0.22) : w * ridge);
      const nn = unit(lerp3(unit(add(N, S, u * 0.95)), up, soft));
      row.push(o.pos.length / 3);
      o.pos.push(...p); o.nor.push(...nn); o.col.push(t, (u + 1) / 2, pack, ao * mix(0.42, 1, smooth(0, 0.6, t))); o.si.push(...si); o.sw.push(...sw);
    }
    rows.push({ row, N });
  }
  for (let i = 0; i < n; i++) for (const q of flat ? [0] : [0, 1]) { const a = rows[i].row, b = rows[i + 1].row, N = rows[i].N; tri(o, a[q], a[q + 1], b[q], N); tri(o, a[q + 1], b[q + 1], b[q], N); }
}
/** The cheapest blade: one triangle. */
function sprig(o, p, d, up, len, w, { si, sw, ao, pack }) {
  const S = unit(cross(d, up)), v = o.pos.length / 3, N = unit(add(up, d, 0.3));
  for (const [q, t, u] of [[add(p, S, -w), 0.12, 0], [add(p, S, w), 0.12, 1], [add(add(p, d, len), [0, -1, 0], len * 0.25), 0.9, 0.5]]) { o.pos.push(...q); o.nor.push(...N); o.col.push(t, u, pack, ao); o.si.push(...si); o.sw.push(...sw); }
  tri(o, v, v + 1, v + 2, up);
}
/** Evenly scattered vertices of a mesh, `gap(p)` metres apart. */
function scatter(m, gap, seed) {
  const R = rng(seed), n = m.pos.length / 3, order = Array.from({ length: n }, (_, i) => i), out = [], cells = new Map(), C = 0.12;
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const i of order) {
    const p = m.pos.slice(i * 3, i * 3 + 3), nn = m.nor.slice(i * 3, i * 3 + 3), g = gap(p, nn); if (!g) continue;
    const [a, b, c] = p.map(v => Math.floor(v / C)), k = Math.ceil(g / C); let ok = true;
    for (let x = a - k; ok && x <= a + k; x++) for (let y = b - k; ok && y <= b + k; y++) for (let z = c - k; ok && z <= c + k; z++) for (const q of cells.get(x + ',' + y + ',' + z) ?? []) if (hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < g) { ok = false; break; }
    if (!ok) continue;
    const key = a + ',' + b + ',' + c; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(p);
    out.push({ p, n: nn, ao: m.col[i * 4 + 3], si: m.si.slice(i * 4, i * 4 + 4), sw: m.sw.slice(i * 4, i * 4 + 4) });
  }
  return out;
}
const names = Object.keys(bones), pack = (id, moss) => (Math.floor(id) % 15 * 16 + Math.round(clamp(moss) * 15)) / 255;

// ---------------------------------------------------------------- where the forest has taken hold
// 0..1: thick over the shoulders, hump and crown, thinning raggedly down the chest, back and arms
function mossiness([x, y, z], n) {
  const rag = wob(x, y * 0.35, z, 4.2) * 0.2 + wob(x, y * 0.6, z, 11) * 0.09;
  const cape = smooth(1.6, 2.02, y + rag + n[1] * 0.16 - max(0, z) * 0.32) * smooth(1.12, 0.92, abs(x) + rag * 0.6) * smooth(2.5, 2.3, y);
  const crown = smooth(2.93, 3.0, y + rag * 0.3 - max(0, z - 0.16) * 0.5);
  const nape = smooth(0.12, -0.04, z) * smooth(2.3, 2.45, y);
  return clamp(max(cape, crown, nape));
}
const bare = field([beakTopShapes, beakBottomShapes].map(l => l.flat(9).filter(p => p.op === 'add')));
const paws = field(mirror(s => [hand(s), foot(s)]).flat(9).filter(p => p.op === 'add'));
const eyes = field(mirror(s => ell(EYE(s), [0.085, 0.08, 0.085], 0)));
const inFace = p => min(bare(...p), eyes(...p));
const skinSd = field(bodyShapes);

// which way the coat lies at a point
function flow(s) {
  const f = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const w = s.sw[i], b = names[s.si[i]]; if (!w) continue;
    const d = /^(arm|elbow)/.test(b) ? unit(add(armDir(b.endsWith('L') ? 1 : -1), [0, -0.35, -0.05]))
      : b === 'head' ? unit(add(unit(add(s.p, [0, 2.68, 0.62], -1)), [0, -0.35, -0.35])) : [0, -1, 0];
    for (let q = 0; q < 3; q++) f[q] += d[q] * w;
  }
  const out = unit([s.p[0], 0, s.p[2] + 0.02]);
  let t = add(f, s.n, -dot(f, s.n)); if (hypot(...t) < 0.35) t = add(t, add(out, s.n, -dot(out, s.n)), 0.6);
  return unit(t);
}
/** Walk a lock over the body: out from the root, over onto the lie of the coat, then hanging. */
function drape(p, n, dir, len, segs, { lift = 0.6, hang = 0.5, gap = 0.02 } = {}) {
  const pts = [add(p, n, -0.012)]; let d = unit(add(dir, n, lift)), q = pts[0];
  for (let i = 1; i <= segs; i++) {
    q = add(q, d, len / segs);
    const s = skinSd(...q); if (s < gap) q = add(q, gradient(skinSd, q), gap - s);
    pts.push(q); d = unit(add(lerp3(d, dir, 0.5), [0, -1, 0], hang * i / segs));
  }
  return pts;
}

function coat({ lod, body }) {
  const base = mesh(bodyShapes, { cell: lod ? 0.15 : 0.1, bones: names, occluders: body, soft: 0.2 });
  const far = lod ? 1.7 : 1, R = rng(71), o = blank();
  // the undercoat: dark, mostly hidden
  for (let i = 0; i < base.pos.length / 3; i++) { const p = base.pos.slice(i * 3, i * 3 + 3), n = base.nor.slice(i * 3, i * 3 + 3); base.col.splice(i * 4, 3, p[2] > 0.3 && p[1] > 2.4 ? 0.3 : 0.12, 0.5, pack(0, mossiness(p, n) * 0.8)); }
  // fine sampling surface so locks aren't tied to the coarse undercoat's vertices
  const fine = mesh(bodyShapes, { cell: 0.026, bones: names, occluders: body, soft: 0.2 });
  const isHead = p => smooth(2.42, 2.58, p[1]) * smooth(-0.12, 0.05, p[2]);
  const isShin = p => smooth(0.75, 0.55, p[1]);
  const clumps = scatter(fine, p => mix(0.27, 0.15, isHead(p)), 5).map((c, i) => ({ ...c, id: 1 + (i * 7) % 14, dir: flow(c), len: 0.8 + R() * 0.45 }));
  const size = p => mix(mix(1, 0.8, isShin(p)), mix(0.8, 0.58, smooth(0.1, 0.35, p[2])), isHead(p));
  const roots = scatter(fine, p => { const f = inFace(p); if (f < 0.012 || paws(...p) < 0.0) return 0; return 0.077 * far * mix(1, 0.5, isHead(p)) * (p[2] < -0.5 && p[1] < 1.7 ? 0.62 : 1); }, 9);   // the tail is thin: cover it well
  for (const s of roots) {
    let c = null, best = 9; for (const q of clumps) { const d = hypot(q.p[0] - s.p[0], q.p[1] - s.p[1], q.p[2] - s.p[2]); if (d < best && dot(q.n, s.n) > 0.3) { best = d; c = q; } }
    const z = size(s.p), m = mossiness(s.p, s.n), jitter = [(R() - 0.5) * 0.4, (R() - 0.5) * 0.2, (R() - 0.5) * 0.4];
    const near = clamp(inFace(s.p) / 0.16);                                          // short round the eyes and beak
    let len = 0.33 * z * (0.75 + R() * 0.5) * (c?.len ?? 1) * mix(0.4, 1, near);
    if (/^elbow/.test(names[s.si[0]])) len *= mix(0.42, 1.25, smooth(0.14, 0.4, hypot(...add(s.p, HA(sideX(s.p)), -1))));   // long sleeves, but clear of the fingers
    // locks of one clump lean together into a point
    let dir = unit(add(flow(s), jitter, 0.7));
    if (c) { const goal = add(add(c.p, c.dir, len * 1.5), c.n, 0.05), to = unit(add(goal, s.p, -1)); dir = unit(lerp3(dir, to, 0.62)); }
    // the middle of a clump stands proud and catches the light; between clumps is a dark parting
    const core = 1 - smooth(0.2, 1, best / mix(0.2, 0.11, isHead(s.p)));
    const pts = drape(s.p, s.n, dir, len * mix(0.85, 1.2, core), lod ? 2 : 3, { lift: (0.3 + core * 0.45 + R() * 0.2) * mix(0.6, 1, near), hang: 0.45 * (1 - isHead(s.p) * 0.6), gap: 0.014 + core * 0.03 + R() * 0.012 });
    if (pts.some(q => inFace(q) < 0.014)) continue;
    blade(o, pts, s.n, 0.057 * mix(1, 0.5, isHead(s.p)) * (0.8 + R() * 0.5) * (lod ? 1.7 : 1), { flat: !!lod, si: s.si, sw: s.sw, ao: s.ao * mix(0.55, 1, core), pack: pack(c?.id ?? 1, m * (0.75 + R() * 0.5) - 0.12) });
  }
  return merge([base, o]);
}

// ---------------------------------------------------------------- moss
const W = b => ({ si: [names.indexOf(b), 0, 0, 0], sw: [1, 0, 0, 0] });
function moss({ lod, body }) {
  const R = rng(303), o = blank(), fine = mesh(bodyShapes, { cell: 0.026, bones: names, occluders: body, soft: 0.2 });
  // cushions, swollen where it's wettest
  const pads = scatter(fine, (p, n) => (mossiness(p, n) > 0.62 && inFace(p) > 0.05 ? 0.085 : 0), 21);
  const shapes = pads.map(s => { const r = mix(0.05, 0.1, R()) * mix(0.75, 1, smooth(2.6, 2.4, s.p[1])), b = names[s.si[0]]; return ell(add(s.p, s.n, 0.045), [r * 1.15, r * 0.8, r * 1.15], 0.035).on(b); });
  const brow = mirror(s => [0, 1, 2, 3, 4].map(i => { const t = i / 4; return ell([s * mix(0.02, 0.29, t), mix(2.872, 2.985, t) + 0.012 * (i % 2), mix(0.565, 0.38, t)], [0.07, mix(0.062, 0.04, t), 0.062], 0.035, [0, s * t * 0.8, s * 0.4]).on('brow'); }));
  const chin = [ell([0, 2.475, 0.6], [0.12, 0.04, 0.17], 0.03).on('beakBottom'), mirror(s => ell([s * 0.09, 2.48, 0.5], [0.08, 0.05, 0.09], 0.03).on('beakBottom'))];
  const all = [shapes, brow, chin], top = mesh(all, { cell: 0.054 * (lod ? 2.2 : 1), bones: names, occluders: body, soft: 0.12 });
  const paint = m => { for (let i = 0; i < m.pos.length / 3; i++) { const [x, y, z] = m.pos.slice(i * 3, i * 3 + 3); m.col.splice(i * 4, 3, clamp(0.34 + wob(x, y, z, 16) * 0.2 + m.nor[i * 3 + 1] * 0.16, 0.05, 0.7), 0.5, pack(0, 1)); } return m; };
  // little upright tufts all over the cushions
  const surf = lod ? top : mesh(all, { cell: 0.02, bones: names, occluders: body, soft: 0.12 });
  for (const s of scatter(surf, () => (lod ? 0.1 : 0.038), 31)) {
    const small = /^(brow|beakBottom)$/.test(names[s.si[0]]) ? 0.75 : 1, l = (0.04 + R() * 0.045) * small * (lod ? 1.5 : 1), up = unit(add(s.n, [R() - 0.5, R() * 0.6 - 0.4, R() - 0.5], 1.1));
    sprig(o, add(s.p, s.n, -0.008), unit(add(up, flow(s), 0.6)), s.n, l, (0.009 + R() * 0.007) * (lod ? 2.8 : 1), { ...s, pack: pack(1 + R() * 13, 1) });
  }
  // wet strings: hanging off the ragged edge of the cape, the brow, and as the beard
  const hangs = scatter(fine, (p, n) => { const m = mossiness(p, n); return m > 0.3 && m < 0.93 && p[1] < 2.3 && p[1] > 1.5 ? (lod ? 0.115 : 0.08) : 0; }, 41);
  for (const s of hangs) {
    const len = (0.14 + R() ** 2 * 0.5), pts = drape(add(s.p, s.n, 0.045), s.n, unit(add(flow(s), [(R() - 0.5) * 0.3, -0.7, (R() - 0.5) * 0.3])), len, lod ? 2 : 3, { lift: 0.35, hang: 1, gap: 0.065 });
    blade(o, pts, s.n, (0.017 + R() * 0.02) * (lod ? 1.9 : 1), { ...s, pack: pack(1 + R() * 13, 1), soft: 0.45, ridge: 0.6, flat: !!lod });
  }
  const strand = (root, up, len, w, bone, sway = 0.12) => {
    const pts = [root], k = lod ? 2 : 4; let d = unit(add([(R() - 0.5) * sway * 3, -1, (R() - 0.2) * sway * 2], up, 0.25));
    for (let i = 1; i <= k; i++) { pts.push(add(pts[i - 1], d, len / k)); d = unit(add(d, [(R() - 0.5) * sway * 2, -0.6, (R() - 0.5) * sway])); }
    blade(o, pts, up, w, { ...W(bone), ao: 0.95, pack: pack(1 + R() * 13, 1), soft: 0.4, ridge: 0.6 });
  };
  for (let i = 0, n = lod ? 14 : 52; i < n; i++) {
    const a = i * 2.39996, r = sqrt((i + 0.5) / n), x = cos(a) * r * 0.13, z = 0.6 + sin(a) * r * 0.15, mid = 1 - abs(x) / 0.16;
    strand([x, 2.47, z], unit([x * 5, 0.1, (z - 0.56) * 4 + 0.5]), 0.16 + mid * 0.3 + R() * 0.12, (0.012 + R() * 0.014) * (lod ? 2.2 : 1), 'beard', 0.2);
  }
  for (const s of [1, -1]) for (let i = 0, n = lod ? 7 : 20; i < n; i++) {
    const t = (i + 0.5) / n, k = (i * 0.618) % 1, up = unit([s * t * 0.5, 0.35 + k * 0.5, 1 - t * 0.5]), root = [s * mix(0.02, 0.27, t), mix(2.875, 2.97, t) + (k - 0.5) * 0.06, mix(0.6, 0.43, t) - k * 0.03];
    const d = unit([s * (0.75 + R() * 0.3), 0.18 + k * 0.55, 0.1 - t * 0.35]), l = 0.1 + t * 0.1 + R() * 0.05, b = add(root, d, l * 0.55);
    blade(o, [root, b, add(b, unit(add(d, [0, -0.35, 0])), l * 0.5)], up, (0.026 + R() * 0.012) * (lod ? 1.7 : 1), { ...W('brow'), ao: 1, pack: pack(1 + R() * 13, 1), soft: 0.4 });
  }
  if (!lod) for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const t = i / 6; strand([s * mix(0.1, 0.3, t), mix(2.87, 2.94, t), mix(0.58, 0.4, t)], unit([s * t, 0.2, 1 - t * 0.6]), 0.05 + t * 0.09 + R() * 0.03, 0.014, 'brow', 0.08); }
  return merge([paint(top), o]);
}

// ---------------------------------------------------------------- antlers, leaves, mushrooms
const TINES = s => {
  const j = s > 0 ? 0 : 0.045;      // nature isn't symmetrical
  return [
    [[[s * 0.15, 2.88, 0.18], [s * 0.25, 3.03, 0.13], [s * 0.37, 3.14 + j, 0.08], [s * 0.42, 3.32, 0.07 + j], [s * 0.53, 3.47 + j, 0.02], [s * 0.55, 3.62, 0.04]], 0.056, 0.014],
    [[[s * 0.36, 3.13 + j, 0.08], [s * 0.53, 3.17, 0.13], [s * 0.66, 3.27 - j, 0.14], [s * 0.76, 3.3, 0.2]], 0.036, 0.011],
    [[[s * 0.25, 3.03, 0.13], [s * 0.24, 3.15, 0.24], [s * 0.3, 3.25, 0.32]], 0.03, 0.01],
    [[[s * 0.42, 3.32, 0.07 + j], [s * 0.31, 3.45, 0.1], [s * 0.29, 3.58 + j, 0.07]], 0.028, 0.01],
    [[[s * 0.6, 3.22, 0.135], [s * 0.64, 3.36, 0.06], [s * 0.73, 3.46, 0.05]], 0.022, 0.009],
    [[[s * 0.52, 3.45 + j, 0.025], [s * 0.64, 3.55, -0.05]], 0.02, 0.009],
  ];
};
const antlers = mirror(s => [
  ell([s * 0.15, 2.9, 0.18], [0.08, 0.05, 0.08], 0.03).on('head'),
  TINES(s).map(([pts, a, b]) => tube(pts, a, b, 0.018).map(p => p.on('head'))),
  [[0.32, 3.1, 0.1, 0.05], [0.4, 3.26, 0.085, 0.043], [0.5, 3.17, 0.12, 0.036]].map(([x, y, z, r]) => ell([s * x, y, z], [r, r, r], 0.03).on('head')),   // knots
]);
const LEAF = [0xe8701c, 0xf09a22, 0xf4bd35, 0xd4481c, 0xc23a20, 0xe88a1e].map(lin);
function leaves({ lod, body }) {
  const o = blank(), R = rng(88), at = [];
  for (const s of [1, -1]) TINES(s).forEach(([pts], t) => {
    const n = pts.length - 1, end = pts[n], dir = unit(add(end, pts[n - 1], -1));
    for (let i = 0; i < 7; i++) at.push([add(end, dir, -i * 0.012), dir]);
    for (let i = 1 + (t === 0 ? 2 : 0); i < n; i++) for (let q = 0; q < 3; q++) at.push([lerp3(pts[i], pts[i + 1] ?? end, R()), dir]);
  });
  at.forEach(([p, dir], i) => {
    if (lod && i % 2) return;
    const a = R() * PI * 2, d = unit(add(add(dir, [cos(a), 0.1 + R() * 0.3, sin(a)], 0.95), [0, -0.35, 0])), up = unit(add([0, 1, 0], [R() - 0.5, 0, R() - 0.5], 0.9));
    const S = unit(cross(d, up)), N = unit(cross(S, d)), L = (0.095 + R() * 0.05) * (lod ? 1.3 : 1), c = lerp3(LEAF[Math.floor(R() * 6)], LEAF[Math.floor(R() * 6)], R() * 0.6), v0 = o.pos.length / 3;
    // stalk, then a lobed blade folded along its midrib and curling at the tip
    const rows = [[0.0, 0.03], [0.2, 0.3], [0.42, 0.2], [0.58, 0.36], [0.8, 0.13], [1, 0.0]];
    for (const [t, w] of rows) for (const u of [-1, 0, 1]) {
      const q = add(add(add(p, d, L * (t + (u && t < 0.9 ? 0.09 : 0))), S, u * w * L), N, (u ? w * 0.4 : 0) * L - t * t * 0.28 * L);
      o.pos.push(...q); o.nor.push(...unit(add(N, S, -u * 0.35)));
      const k = (u ? 1.06 : 0.72) * (0.75 + 0.35 * t); o.col.push(...c.map(v => min(1, v * k)), 1); o.si.push(names.indexOf('head'), 0, 0, 0); o.sw.push(1, 0, 0, 0);
    }
    for (let r = 0; r < rows.length - 1; r++) for (const u of [0, 1]) { const a0 = v0 + r * 3 + u, b0 = a0 + 3; tri(o, a0, a0 + 1, b0, N); tri(o, a0 + 1, b0 + 1, b0, N); }
  });
  return o;
}
// [x, y, z (where it stands), size, lean x, lean z, bone]
const SHROOMS = [
  [0.5, 2.24, 0.1, 0.125, 0.14, 0.1, 'body'], [0.37, 2.3, 0.05, 0.08, -0.12, 0.12, 'body'], [0.6, 2.2, -0.06, 0.07, 0.3, -0.12, 'body'],
  [-0.52, 2.23, 0.06, 0.1, -0.2, 0.12, 'body'], [-0.42, 2.29, -0.05, 0.062, 0.1, -0.05, 'body'], [-0.2, 2.42, -0.4, 0.09, -0.1, -0.35, 'body'],
  [0.02, 2.985, 0.2, 0.06, -0.12, 0.1, 'head'],
];
const shroom = ([x, y, z, r, lx, lz, b]) => {
  const up = unit([lx, 1, lz]), top = add([x, y, z], up, r * 1.35), at = k => add(top, up, k * r), rot = [lz, 0, -lx];
  const a1 = unit(cross(up, [0, 0, 1])), a2 = cross(up, a1);
  const spots = [[0, 0], ...[0, 1, 2, 3, 4].map(i => [0.72, i * 1.257 + x * 9]), ...[0, 1, 2, 3, 4, 5].map(i => [1.14, i * 1.047 + x * 5])];
  return {
    shapes: [
      ell(at(0.02), [r, r * 0.72, r], r * 0.05, rot).on(b), ell(at(-0.42), [r * 0.98, r * 0.42, r * 0.98], r * 0.12, rot).cut(),
    ],
    stalk: [
      tube([[x - lx * 0.03, y - 0.09, z], add([x, y, z], up, r * 0.4), add(top, up, r * 0.1)], r * 0.36, r * 0.24, r * 0.1).map(p => p.on(b)),
      ell(add([x, y, z], up, r * 0.62), [r * 0.38, r * 0.07, r * 0.38], r * 0.1, rot).on(b),                                   // the skirt
    ],
    warts: spots.map(([p, a], i) => { const d = add(add(up.map(v => v * cos(p) * 0.72), a1, sin(p) * cos(a)), a2, sin(p) * sin(a)), q = r * (0.23 - (i % 3) * 0.035); return ell(add(at(0.02), d, r * 0.985), [q, q * 0.55, q], r * 0.03, rot).on(b); }), at: at(0), up, r,
  };
};
// tint: r = nearness to a wart (0.5 at its edge), g = height up the cap, b = cap 1, stalk 0.35, gills 0.1
const mushrooms = ({ mul, body }) => merge(SHROOMS.map(d => {
  const s = shroom(d), warts = field(s.warts);
  return mesh([s.shapes[0], s.warts, s.shapes[1], s.stalk], { cell: 0.0185 * max(0.6, d[3] / 0.125) * (mul > 1 ? 2.4 : 1), bones: names, occluders: body, color: (x, y, z, n) => {
    const h = dot(add([x, y, z], s.at, -1), s.up) / s.r;
    const isCap = h > -0.17 && dot(n, s.up) > -0.35;
    return [clamp(0.5 - warts(x, y, z) / s.r * 1.1), clamp(h), isCap ? 1 : h > -0.4 ? 0.1 : 0.35];
  } });
}));

// ---------------------------------------------------------------- mouth, teeth, claws
const GUM = lin(0x7d1622), THROAT = lin(0x1c0407), TONGUE = lin(0xd6566a);
const gullet = [
  ell([0, 2.59, 0.46], [0.15, 0.075, 0.09], 0.03).on('beakTop'), ell([0, 2.575, 0.42], [0.15, 0.1, 0.09], 0.05).on('head'), ell([0, 2.54, 0.46], [0.145, 0.065, 0.09], 0.05).on('beakBottom'),
];
const palate = [ell([0, 2.612, 0.63], [0.118, 0.022, 0.2], 0.02, [0.06, 0, 0]).on('beakTop'), [0, 1, 2, 3].map(i => cap([-0.07, 2.592, 0.54 + i * 0.06], [0.07, 2.592, 0.54 + i * 0.06], 0.007, 0.007, 0.012).on('beakTop'))];
const jaw = [ell([0, 2.522, 0.69], [0.12, 0.028, 0.215], 0.02).on('beakBottom'), tube([[0, 2.545, 0.5], [0, 2.565, 0.62], [0, 2.56, 0.74], [0.01, 2.553, 0.83]], 0.058, 0.044, 0.05).map(p => p.on('beakBottom'))];
const tooth = (p, d, l, r, b) => { const e = add(p, d, l); return [cap(add(p, d, -0.012), lerp3(p, e, 0.55), r, r * 0.72, 0.006).on(b), cap(lerp3(p, e, 0.55), e, r * 0.72, r * 0.16, 0.012).on(b)]; };
const teethTop = [
  mirror(s => [[0.135, 0.56, 0.06], [0.13, 0.63, 0.085], [0.122, 0.7, 0.06], [0.112, 0.77, 0.08]].map(([x, z, l], i) => (s < 0 && i === 2 ? null : tooth([s * x, 2.6, z], unit([s * 0.05, -1, 0.1]), l, 0.024, 'beakTop')))),
];
const teethBottom = [
  // the underbite: two tusks outside the upper bill, and a crooked fence between them
  mirror(s => tooth([s * 0.142, 2.55, 0.83], unit([s * 0.28, 1, 0.12]), s > 0 ? 0.15 : 0.125, 0.03, 'beakBottom')),
  [[-0.085, 0.915, 0.055], [-0.035, 0.93, 0.07], [0.055, 0.927, 0.048], [0.1, 0.905, 0.06]].map(([x, z, l], i) => tooth([x, 2.56, z], unit([(i % 2 ? 0.16 : -0.12), 1, 0.15]), l, 0.021, 'beakBottom')),
  mirror(s => [[0.6, 0.045], [0.68, 0.055], [0.755, 0.04]].map(([z, l]) => tooth([s * 0.138, 2.55, z], unit([s * 0.1, 1, 0]), l, 0.018, 'beakBottom'))),
];
const claws = mirror(s => {
  const q = sideOf(s), H = p => inHand(s, p);
  return [
    FZ.map((z, i) => { const y = F0 - F1[i] - F2[i]; return tube([H([s * 0.008, y + 0.02, z]), H([s * 0.0, y - 0.055, z]), H([-s * 0.035, y - 0.105, z])], 0.036, 0.008, 0.01).map(p => p.on(`g${i}${q}`)); }),
    tube([H([-s * 0.065, -0.3, 0.25]), H([-s * 0.085, -0.365, 0.265]), H([-s * 0.115, -0.41, 0.265])], 0.034, 0.008, 0.01).map(p => p.on('thumb' + q)),
    toes(s).map(t => tube([add(t[2], [0, 0.012, 0.01]), add(t[2], [0, 0.0, 0.085]), add(t[2], [0, -0.038, 0.135])], 0.04, 0.01, 0.01).map(p => p.on('foot' + q))),
  ];
});
const bite = ({ mul, body }) => { const c = 0.024 * (mul > 1 ? 1.7 : 1); return merge([
  mesh(gullet, { cell: c * 1.6, bones: names, soft: 0.05, occluders: body, color: () => THROAT }),
  mesh(palate, { cell: c, bones: names, color: (x, y, z) => lerp3(THROAT, GUM, smooth(0.48, 0.62, z)) }),
  mesh(jaw, { cell: c, bones: names, color: (x, y, z) => lerp3(THROAT, y > 2.548 && abs(x) < 0.062 ? lerp3(TONGUE, GUM, smooth(0.008, 0, abs(x)) * 0.6) : GUM, smooth(0.47, 0.62, z)) }),
  ...[teethTop, teethBottom].map(t => mesh(t, { cell: 0.016 * (mul > 1 ? 1.8 : 1), bones: names, color: (x, y, z) => lerp3(lerp3(STAIN, IVORY, smooth(0.008, 0.05, abs(y - 2.575))), STAIN, max(0, wob(x, y, z, 30)) * 0.5) })),
  mesh(claws, { cell: 0.025 * (mul > 1 ? 1.6 : 1), bones: names, color: (x, y, z) => lerp3(HORN, lin(0x8a6a50), clamp(0.3 + wob(x, y, z, 25) * 0.4)) }),
]); };
const skin = ({ mul, body }) => { const k = mul > 1 ? 2.1 : 1, o = { bones: names, occluders: body }; return merge([
  mesh(beakTopShapes, { ...o, cell: 0.022 * k, color: beakPaint }), mesh(beakBottomShapes, { ...o, cell: 0.022 * k, color: beakPaint }),
  ...mirror(s => mesh(hand(s), { ...o, cell: 0.032 * k, soft: 0.04, color: limbPaint })), ...mirror(s => mesh(foot(s), { ...o, cell: 0.041 * k, color: limbPaint })),
  ...mirror(s => mesh(lid(s), { ...o, cell: 0.017 * k, color: (x, y, z) => lerp3(SLATE, lin(0x3d2f31), smooth(0.02, 0, abs(y - EYE(s)[1] - 0.034))) })),
]); };

export default {
  bones, lean: true,
  parts: [
    { name: 'fur', mat: 'coat', shapes: bodyShapes, geo: coat },
    { name: 'moss', mat: 'coat', shapes: [], geo: moss },
    { name: 'skin', mat: 'skin', shapes: [beakTopShapes, beakBottomShapes, mirror(s => [hand(s), foot(s)])], geo: skin },
    { name: 'bite', mat: 'bite', shapes: [], geo: bite },
    { name: 'eyes', mat: 'eye', shapes: mirror(s => ell(EYE(s), [EYER(s), EYER(s), EYER(s)], 0).on('eye' + sideOf(s))), cell: 0.021 },
    { name: 'antlers', mat: 'bark', shapes: antlers, cell: 0.026 },
    { name: 'leaves', mat: 'leaf', shapes: [], geo: leaves },
    { name: 'mushrooms', mat: 'mushroom', shapes: [], geo: mushrooms },
  ],
};
