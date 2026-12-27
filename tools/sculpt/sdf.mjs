// Sculpt characters as signed-distance shapes and turn them into smooth,
// joined, skinned meshes. Pure JS, runs in Node at bake time only.
//
// A model is { bones, parts }. A part is one draw call: a list of primitives
// blended into each other in order. Each primitive may name the bone it
// belongs to (`.on('elbowL')`); vertices near two bones' primitives share
// their weights, so joints bend instead of showing a seam.
const { min, max, abs, sqrt, hypot, sin, cos } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// row-major 3x3 from XYZ euler angles; inverse = transpose
function euler([x, y, z]) {
  const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z);
  return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c];
}
class Prim {
  constructor(f, lo, hi, k) { this.f = f; this.lo = lo; this.hi = hi; this.k = k; this.bone = null; this.op = 'add'; }
  on(bone) { const p = this.copy(); p.bone = bone; return p; }
  cut() { const p = this.copy(); p.op = 'cut'; return p; }           // carve this shape out
  copy() { return Object.assign(new Prim(this.f, this.lo, this.hi, this.k), { bone: this.bone, op: this.op }); }
}
const box = (c, R) => [c.map(v => v - R), c.map(v => v + R)];
/** Tapered capsule from a (radius r1) to b (radius r2). k = blend radius into the shapes before it. */
export function cap(a, b, r1, r2 = r1, k = 0.03) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = dx * dx + dy * dy + dz * dz || 1e-9, R = max(r1, r2);
  return new Prim((x, y, z) => {
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / L, 0, 1);
    return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r1 - (r2 - r1) * t;
  }, a.map((v, i) => min(v, b[i]) - R), a.map((v, i) => max(v, b[i]) + R), k);
}
/** Ellipsoid at c with radii r, optionally rotated (euler XYZ). */
export function ell(c, r, k = 0.03, rot = null) {
  const m = rot && euler(rot), R = max(...r), [lo, hi] = m ? box(c, R) : [c.map((v, i) => v - r[i]), c.map((v, i) => v + r[i])];
  return new Prim((x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2];
    if (m) { const X = m[0] * x + m[3] * y + m[6] * z, Y = m[1] * x + m[4] * y + m[7] * z; z = m[2] * x + m[5] * y + m[8] * z; x = X; y = Y; }
    const a = hypot(x / r[0], y / r[1], z / r[2]), b = hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
    return b < 1e-6 ? -min(...r) : a * (a - 1) / b;
  }, lo, hi, k);
}
/** Ring lying in XZ (rotate with rot); squash = [x, z] makes it oval. */
export function ring(c, R, r, k = 0.02, rot = null, squash = [1, 1]) {
  const m = rot && euler(rot), [lo, hi] = box(c, (R + r) * max(...squash, 1));
  return new Prim((x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2];
    if (m) { const X = m[0] * x + m[3] * y + m[6] * z, Y = m[1] * x + m[4] * y + m[7] * z; z = m[2] * x + m[5] * y + m[8] * z; x = X; y = Y; }
    return hypot(hypot(x / squash[0], z / squash[1]) - R, y) - r;
  }, lo, hi, k);
}
/** Rounded box: half-extents h, corner radius r. */
export function slab(c, h, r, k = 0.02, rot = null) {
  const m = rot && euler(rot), [lo, hi] = box(c, hypot(...h) + r);
  return new Prim((x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2];
    if (m) { const X = m[0] * x + m[3] * y + m[6] * z, Y = m[1] * x + m[4] * y + m[7] * z; z = m[2] * x + m[5] * y + m[8] * z; x = X; y = Y; }
    const a = abs(x) - h[0] + r, b = abs(y) - h[1] + r, d = abs(z) - h[2] + r;
    return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r;
  }, lo, hi, k);
}
/** A tube through points, tapering r1 -> r2. */
export const tube = (pts, r1, r2 = r1, k = 0.02) => pts.slice(1).map((p, i) => { const n = pts.length - 1; return cap(pts[i], p, r1 + (r2 - r1) * i / n, r1 + (r2 - r1) * (i + 1) / n, k); });
/** Keep only the half-space n.p < d. Applies to everything before it in the part. */
export function keep(n, d) { const p = new Prim((x, y, z) => x * n[0] + y * n[1] + z * n[2] - d, null, null, 0); p.op = 'keep'; return p; }
/** Both sides: mirror(s => shape(s)) with s = +1 then -1. */
export const mirror = f => [f(1), f(-1)];

const flat = prims => prims.flat(9).filter(Boolean);
export function field(prims) {
  prims = flat(prims);
  return (x, y, z) => {
    let d = 9;
    for (const p of prims) {
      if (p.op === 'keep') { d = max(d, p.f(x, y, z)); continue; }
      const M = p.k + 0.06;
      if (x < p.lo[0] - M || y < p.lo[1] - M || z < p.lo[2] - M || x > p.hi[0] + M || y > p.hi[1] + M || z > p.hi[2] + M) continue;
      const e = p.f(x, y, z);
      if (p.op === 'cut') { const h = p.k ? max(p.k - abs(-e - d), 0) / p.k : 0; d = max(d, -e) + h * h * p.k * 0.25; }
      else { const h = p.k ? max(p.k - abs(d - e), 0) / p.k : 0; d = min(d, e) - h * h * p.k * 0.25; }
    }
    return d;
  };
}
/**
 * Surface-nets mesh of a part.
 * cell: metres per grid cell. occluders: a field() of the whole body for AO.
 * soft: distance over which neighbouring bones share a vertex.
 */
export function mesh(prims, { cell = 0.012, bones = [], occluders = null, soft = 0.05, color = null } = {}) {
  prims = flat(prims);
  const solid = prims.filter(p => p.op === 'add');
  if (!solid.length) throw new Error('a part needs at least one additive shape');
  for (const p of solid) if (p.bone && !bones.includes(p.bone)) throw new Error('unknown bone: ' + p.bone);
  const pad = cell * 3 + 0.01;
  const lo = [0, 1, 2].map(i => min(...solid.map(p => p.lo[i])) - pad), hi = [0, 1, 2].map(i => max(...solid.map(p => p.hi[i])) + pad);
  const [nx, ny, nz] = lo.map((a, i) => Math.ceil((hi[i] - a) / cell) + 1);
  const sd = field(prims), F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = sd(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const V = new Int32Array(F.length).fill(-1), pos = [], nor = [], col = [], si = [], sw = [], idx = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { v[c] = F[id(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; m++;
    }
    x = lo[0] + (i + x / m) * cell; y = lo[1] + (j + y / m) * cell; z = lo[2] + (k + z / m) * cell;
    const e = cell * 0.6, gx = sd(x + e, y, z) - sd(x - e, y, z), gy = sd(x, y + e, z) - sd(x, y - e, z), gz = sd(x, y, z + e) - sd(x, y, z - e), l = hypot(gx, gy, gz) || 1;
    // slide onto the true surface: the grid leaves small terraces otherwise
    const d = clamp(sd(x, y, z), -cell, cell); x -= gx / l * d; y -= gy / l * d; z -= gz / l * d;
    V[id(i, j, k)] = pos.length / 3;
    pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l);
    // ambient occlusion straight from the distance field
    let ao = 1;
    if (occluders) { let o = 0; for (let q = 1; q <= 5; q++) { const h = 0.012 * q * q * 0.6; o += max(0, h - occluders(x + gx / l * h, y + gy / l * h, z + gz / l * h)) / h * 0.5 ** (q * 0.5); } ao = clamp(1 - o * 0.42, 0.25, 1); }
    const c = color ? color(x, y, z, [gx / l, gy / l, gz / l]) : [1, 1, 1];
    col.push(c[0], c[1], c[2], ao);
    // weights: how close each bone's own shapes are to this point
    const near = new Map();
    for (const p of solid) { if (!p.bone) continue; const q = p.f(x, y, z), was = near.get(p.bone); if (was === undefined || q < was) near.set(p.bone, q); }
    const best = near.size ? min(...near.values()) : 0;
    let w = [...near].map(([b, q]) => [bones.indexOf(b), max(0, 1 - (q - best) / soft) ** 2]).filter(q => q[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!w.length) w = [[0, 1]];
    const sum = w.reduce((a, q) => a + q[1], 0);
    for (let q = 0; q < 4; q++) { si.push(w[q]?.[0] ?? 0); sw.push((w[q]?.[1] ?? 0) / sum); }
  }
  const quad = (a, b, c, d, f) => (f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = F[id(i, j, k)] < 0;
    if (a !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], a);
    if (a !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], a);
    if (a !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], a);
  }
  return { pos, nor, col, si, sw, idx };
}
