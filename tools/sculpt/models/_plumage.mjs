// Shared sculpting helpers for things with feathers. Everything here returns
// the same arrays as sdf.mjs mesh(): { pos, nor, col, si, sw, idx }.
import { field, mesh } from '../sdf.mjs';
const { min, max, abs, sqrt, hypot, sin, cos, PI } = Math;

export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
/** 0xRRGGBB to the linear rgb a vertex tint holds. */
export const lin = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => (v / 255) ** 2.2);
export const mixc = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
/** A repeatable random stream: bakes must always write the same bytes. */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Catmull-Rom through pts, n points per span. */
export function spline(pts, n = 8) {
  const out = [], at = i => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) for (let q = 0; q < n; q++) {
    const t = q / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  return [...out, pts.at(-1)];
}
const empty = () => ({ pos: [], nor: [], col: [], si: [], sw: [], idx: [] });
export function join(list) {
  const o = empty();
  for (const m of list.flat(9)) { if (!m) continue; const at = o.pos.length / 3; for (const k of ['pos', 'nor', 'col', 'si', 'sw']) for (const v of m[k]) o[k].push(v); for (const i of m.idx) o.idx.push(i + at); }
  return o;
}
/** Occlusion from a distance field, the way sdf.mjs mesh() bakes it. */
export function occlusion(sd, p, n) {
  let o = 0; for (let q = 1; q <= 5; q++) { const h = 0.0072 * q * q; o += max(0, h - sd(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h * 0.5 ** (q * 0.5); }
  return clamp(1 - o * 0.42, 0.25, 1);
}
export function gradient(sd, p, e = 0.004) {
  return unit([sd(p[0] + e, p[1], p[2]) - sd(p[0] - e, p[1], p[2]), sd(p[0], p[1] + e, p[2]) - sd(p[0], p[1] - e, p[2]), sd(p[0], p[1], p[2] + e) - sd(p[0], p[1], p[2] - e)]);
}

/**
 * Mesh solids on a grid that gets finer where detail lives: warp(q) maps grid
 * space to model space. weights(p) -> [[boneName, w], ...].
 */
export function warpedMesh(shapes, { cell, warp, lo, hi, bones, weights, color, occluders }) {
  const sd = field(shapes), at = (x, y, z) => { const p = warp([x, y, z]); return sd(p[0], p[1], p[2]) / p[3]; };
  const m = mesh([{ f: at, lo, hi, k: 0, op: 'add', bone: null }], { cell, bones });
  m.col = []; m.si = []; m.sw = [];
  for (let i = 0; i < m.pos.length; i += 3) {
    let p = warp(m.pos.slice(i, i + 3)).slice(0, 3), n = gradient(sd, p);
    for (let q = 0; q < 2; q++) p = add(p, n, -clamp(sd(...p), -cell, cell));
    n = gradient(sd, p);
    for (let a = 0; a < 3; a++) { m.pos[i + a] = p[a]; m.nor[i + a] = n[a]; }
    m.col.push(...(color ? color(p, n) : [1, 1, 1]), occluders ? occlusion(occluders, p, n) : 1);
    pushWeights(m, bones, weights(p));
  }
  return m;
}
function pushWeights(m, bones, w) {
  w = w.filter(q => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = w.reduce((a, q) => a + q[1], 0);
  for (let q = 0; q < 4; q++) { const i = w[q] ? bones.indexOf(w[q][0]) : 0; if (i < 0) throw new Error('unknown bone ' + w[q][0]); m.si.push(i); m.sw.push(w[q] ? w[q][1] / sum : 0); }
}
/** An nu x nv grid of f(u, v) -> [x, y, z], u and v in 0..1, bound to one bone. ao/color take (u, v, p, n). */
export function sheet(nu, nv, f, { bones, bone, color = () => [1, 1, 1], ao = () => 1, flip = false, wrap = false } = {}) {
  const m = empty(), P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
  const id = (i, j) => (wrap ? (i + nu) % nu : clamp(i, 0, nu)) + (nu + 1) * clamp(j, 0, nv);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = P[id(i, j)] ; let du = sub(P[id(i + 1, j)], P[id(i - 1, j)]), dv = sub(P[id(i, j + 1)], P[id(i, j - 1)]);
    if (hypot(...du) < 1e-6) { const k = j ? j - 1 : j + 1; du = sub(P[id(i + 1, k)], P[id(i - 1, k)]); }   // a pinched row borrows its neighbour's
    const n = unit(cross(du, dv)).map(v => (flip ? -v : v));
    m.pos.push(...P[i + (nu + 1) * j]); m.nor.push(...n); m.col.push(...color(i / nu, j / nv, p, n), ao(i / nu, j / nv, p, n));
    pushWeights(m, bones, [[typeof bone === 'function' ? bone(i / nu, j / nv, p) : bone, 1]]);
    if (i < nu && j < nv) { const a = i + (nu + 1) * j, b = a + 1, c = a + nu + 1, d = c + 1; const t = [[a, b, d], [a, d, c]]; for (const q of t) { const [x, y, z] = q.map(k => P[k]); if (hypot(...cross(sub(y, x), sub(z, x))) > 1e-9) m.idx.push(...(flip ? [q[0], q[2], q[1]] : q)); } }
  }
  return m;
}
/** The outline of a feather: half-width (0..1) at v along it. round 0 = pointed, 1 = blunt. */
export const vane = (v, round = 0.7) => v < 0.35 ? mix(0.45, 1, sin(v / 0.35 * PI / 2)) : max(0, 1 - ((v - 0.35) / 0.65) ** mix(1.6, 4.5, round)) ** mix(0.9, 0.55, round);
/**
 * A free-standing feather blade. at: root; dir: where the tip points; up: its
 * outer face; bend: how far the tip curls toward (+) or from (-) that face.
 */
export function blade({ at, dir, up, len, w, bend = 0, cup = 0.25, round = 0.7, nu = 4, nv = 5, ...o }) {
  const d = unit(dir), s = unit(cross(d, up)), n = cross(s, d);
  return sheet(nu, nv, (u, v) => { v = 1 - (1 - v) ** 1.5; const x = (u * 2 - 1) * w * vane(v, round); return at.map((c, i) => c + d[i] * len * v * (1 - abs(bend) * v * v * 0.3) + s[i] * x + n[i] * (bend * len * v * v - cup * x * x / w)); }, o);
}
/** Feather colouring: a darker shaft, pale soft edges and a tip. */
export const barbs = (base, edge, tip = edge, shaft = 0.82) => (u, v) => {
  const x = abs(u * 2 - 1);
  return mixc(mixc(base.map(c => c * mix(shaft, 1, ss(0, 0.5, x))), edge, ss(0.55, 1, x) * 0.8), tip, ss(0.72, 1, v));
};
/** A tube of circles along pts with radii r. */
export function pipe(pts, r, sides, o) {
  return sheet(sides, pts.length - 1, (u, v) => {
    const j = Math.round(v * (pts.length - 1)), d = unit(sub(pts[min(j + 1, pts.length - 1)], pts[max(j - 1, 0)])), x = unit(cross(abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], d)), y = cross(d, x), a = u * PI * 2;
    return pts[j].map((c, i) => c + (x[i] * cos(a) + y[i] * sin(a)) * r[j]);
  }, { wrap: true, ...o });
}
/** A ball (or egg). */
export const ball = (c, r, nu, nv, o) => sheet(nu, nv, (u, v) => { const a = u * PI * 2, b = v * PI; return [c[0] + r[0] * sin(b) * cos(a), c[1] + r[1] * cos(b), c[2] + r[2] * sin(b) * sin(a)]; }, { wrap: true, ...o });
/**
 * A webbed foot with its heel at `heel`: three ridged toes, scalloped web,
 * dark claws. Lies flat on y = heel.y.
 */
export function webFoot(heel, s, { len = 0.2, spread = 0.72, nu = 12, nr = 4, skin, claw, web, bone, bones }) {
  return sheet(nu, nr, (u, v) => {
    const a = u * 2 - 1, toe = 0.5 + 0.5 * cos(a * 2 * PI), R = len * (0.74 + 0.26 * toe) * (1 - 0.1 * abs(a)), q = a * spread + s * 0.12, r = mix(0.02, 1, v);
    return [heel[0] + sin(q) * R * r, heel[1] + 0.006 + toe * 0.02 * (1 - 0.55 * v) + 0.022 * (1 - v) ** 3, heel[2] - 0.02 + cos(q) * R * r];
  }, { bones, bone, color: (u, v) => { const toe = 0.5 + 0.5 * cos((u * 2 - 1) * 2 * PI); return v > 0.95 && toe > 0.9 ? claw : mixc(web, skin, toe); }, flip: true });
}
