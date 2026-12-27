// Quadric edge-collapse for sdf.mjs meshes: sculpt on a fine grid, then spend
// triangles only where the shape bends. Vertices are only ever removed, never
// moved, so every survivor keeps its true normal, occlusion, paint and weights.
export function simplify(m, target) {
  const n = m.pos.length / 3; let left = m.idx.length / 3;
  if (left <= target) return m;
  const { pos, nor, col, idx } = m, Q = new Float64Array(n * 10), tris = Array.from({ length: n }, () => new Set()), dead = new Uint8Array(left);
  const P = (v, a) => pos[v * 3 + a], cr = (a, b, c) => {
    const ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2), vx = P(c, 0) - P(a, 0), vy = P(c, 1) - P(a, 1), vz = P(c, 2) - P(a, 2);
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  for (let t = 0; t < left; t++) {
    const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]], c = cr(...v), l = Math.hypot(...c);
    for (const a of v) tris[a].add(t);
    if (l < 1e-14) continue;
    const [A, B, C] = c.map(x => x / l), D = -(A * P(v[0], 0) + B * P(v[0], 1) + C * P(v[0], 2)), k = [A * A, A * B, A * C, A * D, B * B, B * C, B * D, C * C, C * D, D * D];
    for (const a of v) for (let i = 0; i < 10; i++) Q[a * 10 + i] += k[i] * l;
  }
  // a dense copy of the skin weights, to keep the loops a joint bends on
  const W = Array.from({ length: n }, (_, v) => { const w = new Map(); for (let q = 0; q < 4; q++) if (m.sw[v * 4 + q]) w.set(m.si[v * 4 + q], m.sw[v * 4 + q]); return w; });
  const cost = (v, u) => {                                      // drop v, keep u
    if (Math.abs(col[v * 4] - col[u * 4]) > 0.05) return Infinity;
    const x = P(u, 0), y = P(u, 1), z = P(u, 2), q = i => Q[v * 10 + i] + Q[u * 10 + i];
    let e = q(0) * x * x + q(4) * y * y + q(7) * z * z + 2 * (q(1) * x * y + q(2) * x * z + q(5) * y * z + q(3) * x + q(6) * y + q(8) * z) + q(9);
    let dw = 0; for (const [b, w] of W[v]) dw += Math.abs(w - (W[u].get(b) ?? 0)); for (const [b, w] of W[u]) if (!W[v].has(b)) dw += w;
    const L = (x - P(v, 0)) ** 2 + (y - P(v, 1)) ** 2 + (z - P(v, 2)) ** 2, dn = 1 - (nor[v * 3] * nor[u * 3] + nor[v * 3 + 1] * nor[u * 3 + 1] + nor[v * 3 + 2] * nor[u * 3 + 2]);
    return Math.max(0, e) + L * L * (0.02 + dw * dw * 1.2 + dn * 0.3 + Math.abs(col[v * 4 + 3] - col[u * 4 + 3]) * 0.1);
  };
  const heap = [], ver = new Uint32Array(n);
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const ring = v => { const r = new Set(); for (const t of tris[v]) for (let k = 0; k < 3; k++) if (idx[t * 3 + k] !== v) r.add(idx[t * 3 + k]); return r; };
  const queue = v => { let best = Infinity, to = -1; for (const u of ring(v)) { const c = cost(v, u); if (c < best) { best = c; to = u; } } if (to >= 0) push([best, v, to, ver[v]]); };
  for (let v = 0; v < n; v++) queue(v);
  const can = (v, u) => {
    const a = ring(v), b = ring(u); let common = 0; for (const x of a) if (b.has(x)) common++;
    if (common !== 2 || b.size + a.size > 26) return false;
    for (const t of tris[v]) {
      const o = [0, 1, 2].map(k => idx[t * 3 + k]); if (o.includes(u)) continue;
      const c0 = cr(...o), c1 = cr(...o.map(x => (x === v ? u : x))), l0 = Math.hypot(...c0), l1 = Math.hypot(...c1);
      if (l1 < 1e-12 || (c0[0] * c1[0] + c0[1] * c1[1] + c0[2] * c1[2]) < 0.35 * l0 * l1) return false;
    }
    return true;
  };
  while (left > target && heap.length) {
    const [c, v, u, s] = pop();
    if (c === Infinity) break;
    if (s !== ver[v]) continue;
    if (!tris[u].size || !can(v, u)) { ver[v]++; let best = Infinity, to = -1; for (const w of ring(v)) if (w !== u) { const k = cost(v, w); if (k > c && k < best && can(v, w)) { best = k; to = w; } } if (to >= 0) push([best, v, to, ver[v]]); continue; }
    const around = ring(v);
    for (const t of tris[v]) {
      if (idx[t * 3] === u || idx[t * 3 + 1] === u || idx[t * 3 + 2] === u) { dead[t] = 1; left--; for (let k = 0; k < 3; k++) if (idx[t * 3 + k] !== v) tris[idx[t * 3 + k]].delete(t); }
      else { for (let k = 0; k < 3; k++) if (idx[t * 3 + k] === v) idx[t * 3 + k] = u; tris[u].add(t); }
    }
    for (let i = 0; i < 10; i++) Q[u * 10 + i] += Q[v * 10 + i];
    tris[v].clear(); ver[v]++;
    for (const w of around) { ver[w]++; queue(w); }
  }
  const map = new Int32Array(n).fill(-1), out = { pos: [], nor: [], col: [], si: [], sw: [], idx: [] };
  for (let t = 0; t < dead.length; t++) if (!dead[t]) for (let k = 0; k < 3; k++) {
    const v = idx[t * 3 + k];
    if (map[v] < 0) { map[v] = out.pos.length / 3; for (const [key, w] of [['pos', 3], ['nor', 3], ['col', 4], ['si', 4], ['sw', 4]]) for (let a = 0; a < w; a++) out[key].push(m[key][v * w + a]); }
    out.idx.push(map[v]);
  }
  return out;
}
