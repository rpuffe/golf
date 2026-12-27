// The jumpscare: Old Tom's face as it really is. A gaunt skull with sunken
// sockets, a hooked nose and a jaw that drops much too far. About 0.75 m tall,
// origin at the face, looking down +Z.
import { cap, ell, ring, tube, mirror, mesh, field } from '../sdf.mjs';
import { lin, join, spline, rng } from './_plumage.mjs';
const S = 'skull', J = 'jaw', n = s => (s > 0 ? 'L' : 'R'), side = (p, s) => [p[0] * s, p[1], p[2]];
const skin = lin(0x8ed8e2), tam = lin(0x2a86a0), tooth = lin(0xe4fff2), hole = lin(0x02141d);

const skull = [
  ell([0, 0.13, -0.03], [0.195, 0.215, 0.205]).on(S), ell([0, -0.06, 0.03], [0.142, 0.15, 0.145], 0.09).on(S),
  mirror(s => cap([s * 0.158, 0.0, 0.055], [s * 0.088, -0.035, 0.155], 0.036, 0.033, 0.04).on(S)),                           // cheekbones
  mirror(s => cap([s * 0.022, 0.108, 0.176], [s * 0.15, 0.168, 0.102], 0.031, 0.026, 0.035).on(S)),                         // brow ridge, knotted in the middle
  tube([[0, 0.1, 0.17], [0, 0.03, 0.235], [0, -0.03, 0.258]], 0.021, 0.03, 0.03).map(p => p.on(S)), cap([0, -0.03, 0.255], [0, -0.066, 0.243], 0.026, 0.013, 0.014).on(S), mirror(s => ell([s * 0.029, -0.045, 0.216], [0.021, 0.018, 0.03], 0.016).on(S)),
  mirror(s => [ell([s * 0.19, 0.02, -0.02], [0.018, 0.075, 0.045], 0.015, [0, s * 0.5, s * -0.15]).on(S), cap([s * 0.19, 0.075, -0.02], [s * 0.218, 0.115, -0.045], 0.018, 0.006, 0.015).on(S)]),   // ears gone to points
  tube([[-0.142, -0.08, 0.0], [-0.13, -0.27, 0.035], [-0.075, -0.385, 0.1], [0, -0.42, 0.135], [0.075, -0.385, 0.1], [0.13, -0.27, 0.035], [0.142, -0.08, 0.0]], 0.046, 0.046, 0.035).map(p => p.on(J)), ell([0, -0.43, 0.14], [0.05, 0.045, 0.04], 0.04).on(J),
  tube([[-0.105, -0.135, 0.095], [-0.05, -0.128, 0.155], [0, -0.126, 0.17], [0.05, -0.128, 0.155], [0.105, -0.135, 0.095]], 0.026, 0.026, 0.03).map(p => p.on(S)),    // upper lip
  mirror(s => ell([s * 0.088, 0.055, 0.17], [0.054 + (s < 0 ? 0.006 : 0), 0.05, 0.075], 0.02, [0, 0, s * -0.3]).cut()),                                          // sockets
  mirror(s => ell([s * 0.15, -0.15, 0.1], [0.04, 0.09, 0.07], 0.05, [0, 0, s * 0.12]).cut()),                                                                // sunken cheeks
  ell([0, -0.262, 0.16], [0.098, 0.128, 0.16], 0.02).cut(), mirror(s => ell([s * 0.02, -0.063, 0.238], [0.009, 0.012, 0.016], 0.006, [0.4, 0, 0]).cut()),
  mirror(s => [0, 1, 2].map(i => cap([s * 0.012, 0.2 + i * 0.034, 0.2 - i * 0.02], [s * 0.115, 0.222 + i * 0.034 - (i === 1 ? 0.01 : 0), 0.145 - i * 0.016], 0.0055, 0.003, 0.012).cut())),               // furrows
  mirror(s => [cap([s * 0.05, -0.05, 0.21], [s * 0.108, -0.15, 0.135], 0.008, 0.005, 0.016).cut(), [0, 1].map(i => cap([s * 0.142, 0.05 - i * 0.02, 0.13], [s * 0.178, 0.062 - i * 0.04, 0.06], 0.005, 0.003, 0.01).cut())]),
  mirror(s => cap([s * 0.017, 0.1, 0.2], [s * 0.02, 0.15, 0.192], 0.006, 0.003, 0.012).cut()),
];
const gape = [ell([0, -0.265, 0.01], [0.125, 0.2, 0.095]).on(J), ell([0, -0.1, 0.02], [0.1, 0.05, 0.08], 0.03).on(S), mirror(s => ell([s * 0.088, 0.055, 0.085], [0.05, 0.046, 0.022], 0).on(S))];
const R = rng(9), crooked = (x, y, z, up, l, b) => cap([x, y, z], [x + (R() - 0.5) * 0.016, y + (up ? 1 : -1) * l, z + 0.006], 0.0165, 0.004, 0).on(b);
const teeth = [[-0.082, 0.05], [-0.053, 0.036], [-0.021, 0.082], [0.014, 0.046], [0.046, 0.074], [0.078, 0.042]].map(([x, l]) => crooked(x, -0.138, 0.158 - x * x * 6, false, l, S))
  .concat([[-0.066, 0.046], [-0.034, 0.066], [0.008, 0.038], [0.05, 0.062]].map(([x, l]) => crooked(x, -0.375, 0.128 - x * x * 6, true, l, J)));

const lock = (pts, r, bone, k = 0.01) => { const p = spline(pts, 3); return p.slice(1).map((q, i) => { const w = t => r * (0.7 + 0.5 * Math.sin(Math.min(1, t * 2) * Math.PI / 2)) * (1 - t) ** 0.6 + 0.0035; return cap(p[i], q, w(i / (p.length - 1)), w((i + 1) / (p.length - 1)), k).on(bone); }); };
const tash = s => [[0.0, 0.026, 0], [0.012, 0.024, 0.03], [-0.02, 0.022, -0.035], [-0.034, 0.014, 0.02]].map(([d, r, e]) => lock([[0.004, -0.088 + d * 0.5, 0.222], [0.06, -0.082 + d, 0.23], [0.122, -0.125 + d, 0.182], [0.168 + e * 0.4, -0.2 + d + e, 0.135], [0.196 + e, -0.265 + d + e, 0.11]].map(p => side(p, s)), r, 'tash' + n(s)));
const brows = s => [0, 1, 2, 3, 4, 5].map(i => { const t = i / 5, x = 0.022 + t * 0.125, y = 0.13 + t * 0.055, z = 0.21 - t * t * 0.085; return lock([[x, y, z], [x + 0.02, y + 0.03, z + 0.022], [x + 0.055 + t * 0.02, y + 0.056 + (i % 2) * 0.014, z + 0.01 - t * 0.02]].map(p => side(p, s)), 0.0175, 'brow' + n(s)); });
const wild = mirror(s => Array.from({ length: 9 }, (_, i) => { const y = 0.23 - i * 0.052, x = 0.165 + Math.sin(i * 0.5) * 0.014; return lock([[x, y, -0.03], [x + 0.045, y - 0.012 + R() * 0.03, -0.045], [x + 0.08 + R() * 0.045, y - 0.04 + R() * 0.075, -0.04]].map(p => side(p, s)), 0.027, S, 0.014); }));
const bonnet = [ell([0.03, 0.345, -0.055], [0.262, 0.062, 0.245], 0, [0.12, 0, -0.16]), ell([0.055, 0.375, -0.065], [0.17, 0.055, 0.165], 0.06, [0.05, 0, -0.16]), ring([0, 0.288, -0.035], 0.186, 0.025, 0.02, [0.1, 0, -0.05], [1, 1.04]),
  ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2; return cap([0.05 + Math.cos(a) * 0.07, 0.43 - Math.cos(a) * 0.012, -0.065 + Math.sin(a) * 0.07], [0.03 + Math.cos(a) * 0.24, 0.378 - Math.cos(a) * 0.04, -0.055 + Math.sin(a) * 0.225 + 0.0], 0.004, 0.003, 0.034).cut(); }), ell([0.063, 0.445, -0.07], [0.036, 0.034, 0.036], 0.004)].map(p => p.on(S));

const solids = field(skull);
const cut = list => (lod, bones) => join(list.map(q => mesh(q.shapes, { cell: q.cell * (lod ? 2 : 1), bones, occluders: q.ao === false ? null : solids, soft: q.soft ?? 0.05, color: () => q.color ?? [1, 1, 1] })));
export default {
  bones: { skull: [0, 0, 0], jaw: [0, -0.06, 0], ...Object.fromEntries([1, -1].flatMap(s => [['tash' + n(s), [s * 0.005, -0.085, 0.22]], ['brow' + n(s), [s * 0.02, 0.13, 0.2]]])) },
  parts: [
    { name: 'skin', mat: 'skin', build: cut([{ shapes: skull, cell: 0.0155, color: skin, soft: 0.13 }, { shapes: bonnet, cell: 0.028, color: tam }]) },
    { name: 'dark', mat: 'dark', build: cut([{ shapes: gape, cell: 0.018, color: hole, soft: 0.1 }]) },
    { name: 'teeth', mat: 'teeth', build: cut([{ shapes: teeth, cell: 0.0092, color: tooth }]) },
    { name: 'hair', mat: 'hair', build: cut([{ shapes: tash(1), cell: 0.0165 }, { shapes: tash(-1), cell: 0.0165 }, { shapes: brows(1), cell: 0.0155 }, { shapes: brows(-1), cell: 0.0155 }, { shapes: wild, cell: 0.021 }]) },
  ],
};
