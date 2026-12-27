#!/usr/bin/env node
// Bake sculpted models to web/models/<name>.bin.
//   node tools/sculpt/bake.mjs [name ...]      (default: every file in models/)
// A model file default-exports { bones: {name: [x,y,z] bind position}, parts: [...] }.
// A part: { name, mat, shapes, cell?, soft?, color?, ao? (false = unoccluded, 'self' = only by itself), lod? (false = near only),
// layers? (instead of shapes: [{ shapes, color? }], each meshed on its own, then joined into the one draw call),
// tris? ([near, far] triangle targets: both are cut down from the fine grid) }.
// Optional geo({ lod, mul, bones, body }) returns the mesh itself (fur, feathers, leaves);
// shapes then only cast occlusion.
// lean: true on a model makes a much smaller file: it drops low bits nobody can see (half-
// millimetre positions, 32 normal steps, 15 weight steps) and stores every attribute as
// differences from the vertex before, split into byte planes, which deflates well.
// Deterministic: the same source always writes the same bytes.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mesh, field } from './sdf.mjs';
import { simplify } from './simplify.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '../../web/models');
const LODS = [1, 2.1];                       // near, far (cell size multiplier)
const all = fs.readdirSync(path.join(here, 'models')).filter(f => f.endsWith('.mjs') && !f.startsWith('_')).map(f => f.slice(0, -4));
const names = process.argv.length > 2 ? process.argv.slice(2) : all;
const join = ms => ms.reduce((a, b) => { const n = a.pos.length / 3; for (const k in a) for (const v of b[k]) a[k].push(k === 'idx' ? v + n : v); return a; });
const copy = m => ({ ...m, idx: m.idx.slice() });
fs.mkdirSync(out, { recursive: true });

// columns of a[i * stride + c], each a zigzag delta, low bytes then high bytes; unpack() in models.js undoes it
function packed(a, stride) {
  const wide = a.BYTES_PER_ELEMENT === 2, bits = wide ? 16 : 8, n = a.length / stride, out = new Uint8Array(a.byteLength);
  for (let c = 0; c < stride; c++) for (let i = 0, was = 0; i < n; i++) {
    const d = (a[i * stride + c] - was) << (32 - bits) >> (32 - bits), z = (d << 1) ^ (d >> 31), at = c * n * (wide ? 2 : 1) + i;
    was = a[i * stride + c]; out[at] = z; if (wide) out[at + n] = z >> 8;
  }
  return out;
}

for (const name of names) {
  const t0 = Date.now(), M = (await import(pathToFileURL(path.join(here, 'models', name + '.mjs')))).default;
  for (const p of M.parts) if (p.layers) p.shapes = p.layers.map(l => l.shapes);
  const bones = Object.keys(M.bones), body = field(M.parts.filter(p => p.shapes && p.ao !== false && p.ao !== 'self').map(p => p.shapes.flat(9).filter(s => s && s.op === 'add')));
  const head = { bones: bones.map(b => [b, M.bones[b]]), parts: [], ...(M.lean && { lean: true }) }, chunks = []; let size = 0, tris = [0, 0];
  const put = (a, stride = 4) => { if (M.lean) a = packed(a, stride); const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = size; chunks.push(b); size += b.length; const pad = (4 - size % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } return at; };
  const grid = (p, mul) => join((p.layers ?? [p]).map(l => mesh(l.shapes, { cell: (p.cell ?? 0.012) * mul, bones, occluders: p.ao === false ? null : p.ao === 'self' ? field(p.shapes) : body, soft: p.soft, color: l.color })));
  for (const p of M.parts) {
    const lods = []; let fine = null;
    for (const [l, mul] of LODS.entries()) {
      if (l && p.lod === false) continue;
      const q = M.lean ? [8, 8, 17] : [1, 1, 1];
      const m = p.geo ? p.geo({ lod: l, mul, bones, body }) : p.tris ? simplify(fine ? copy(fine) : copy(fine = grid(p, 1)), p.tris[l]) : grid(p, mul);
      const n = m.pos.length / 3; if (!n) { if (l) continue; throw new Error(`${name}/${p.name}: empty mesh (cell too big for the shape?)`); }
      if (n > 65535) throw new Error(`${name}/${p.name}: ${n} vertices, over 65535: raise its cell size`);
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
      const ext = hi.map((v, i) => Math.max(1e-6, v - lo[i])), P = new Uint16Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let a = 0; a < 3; a++) { P[i * 4 + a] = Math.min(65535, Math.round((m.pos[i * 3 + a] - lo[a]) / ext[a] * 65535 / q[0]) * q[0]); N[i * 4 + a] = Math.max(-127, Math.min(127, Math.round(m.nor[i * 3 + a] * 127 / q[1]) * q[1])); }
        let rest = 255; for (let a = 3; a >= 0; a--) { C[i * 4 + a] = Math.round(Math.min(1, Math.max(0, m.col[i * 4 + a])) * 255); J[i * 4 + a] = m.si[i * 4 + a]; W[i * 4 + a] = a ? Math.round(m.sw[i * 4 + a] * 255 / q[2]) * q[2] : rest; rest -= W[i * 4 + a]; }
      }
      const I = new Uint16Array(m.idx); tris[l] += I.length / 3;
      lods.push({ n, i: I.length, lo, ext, P: put(P), N: put(N), C: put(C), J: put(J), W: put(W), I: put(I, 1) });
    }
    head.parts.push({ name: p.name, mat: p.mat, lods });
  }
  let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]);
  const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
  const bin = zlib.deflateSync(Buffer.concat([len, h, ...chunks]), { level: 9 });
  fs.writeFileSync(path.join(out, name + '.bin'), bin);
  console.log(`${name}: ${M.parts.length} parts, ${tris[0]} / ${tris[1]} tris, ${(bin.length / 1024).toFixed(0)} KB, ${Date.now() - t0} ms`);
}
