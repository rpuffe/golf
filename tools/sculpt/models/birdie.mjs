// Grandma Birdie: a pear with a perm. Enormous red glasses, pearls, cardigan, tartan skirt.
import { golfer, hand, forearm, along, on, id, idPart, side, torus, clip, cap, ell, ring, tube, mirror, range } from './_golfer.mjs';
const G = golfer('birdie'), { S, H } = G, hip = S.hipY, sh = hip + S.sY, leg = S.legGap, ex = S.face.eye[0], ey = S.face.eye[1];
const arm = { 1: along(S, 1), [-1]: along(S, -1) };

const head = [
  on('head', ell(H(0, 0.185, -0.01), [0.152, 0.14, 0.142]), ell(H(0, 0.115, 0.02), [0.142, 0.088, 0.118], 0.05)),
  mirror(s => on('cheek' + side(s), ell(H(s * 0.082, 0.094, 0.082), [0.062, 0.054, 0.056], 0.04))),
  on('jaw', ell(H(0, 0.022, 0.082), [0.056, 0.037, 0.046], 0.04)), on('jaw', ell(H(0, 0.008, 0.035), [0.092, 0.04, 0.07], 0.04)),
  on('head', ell(H(0, 0.066, 0.108), [0.052, 0.034, 0.036], 0.035)),
  on('head', tube([H(0, 0.19, 0.125), H(0, 0.146, 0.158)], 0.014, 0.02, 0.03), ell(H(0, 0.132, 0.168), [0.034, 0.029, 0.031], 0.018), mirror(s => ell(H(s * 0.028, 0.125, 0.152), [0.0165, 0.015, 0.018], 0.012))),
  mirror(s => on('head', ell(H(s * ex, ey - 0.002, 0.118), [0.054, 0.05, 0.034], 0.02), ell(H(s * 0.152, 0.125, 0.005), [0.018, 0.04, 0.028], 0.02))),
  on('torso', cap([0, sh - 0.02, -0.01], [0, sh + 0.05, 0.005], 0.07, 0.066, 0.04)), on('head', cap([0, sh + 0.05, 0.005], H(0, 0.05, 0), 0.066, 0.07, 0.03)),
];
const fine = [forearm(S, -1, 0.04, 0.029, { wrist: 0.028 }), forearm(S, 1, 0.04, 0.029, { wrist: 0.028 }), hand(S, -1, 'fist')];

const cardigan = [
  on('hips', ell([0, hip + 0.09, 0], [0.235, 0.08, 0.205])),
  on('spine', ell([0, hip + 0.17, 0.004], [0.236, 0.15, 0.206], 0.05)),
  on('torso', ell([0, hip + 0.32, -0.012], [0.182, 0.12, 0.155], 0.09), mirror(s => ell([s * 0.078, hip + 0.235, 0.115], [0.098, 0.082, 0.085], 0.05)), cap([-0.1, sh - 0.005, -0.015], [0.1, sh - 0.005, -0.015], 0.06, 0.06, 0.06)),
  mirror(s => { const k = side(s), a = arm[s], d = a(2).map((v, i) => v - a(1)[i]); return [
    on('delt' + k, ell(a(0.05), [0.08, 0.076, 0.08], 0.06)), on('up' + k, cap(a(0.1), a(1), 0.072, 0.07, 0.04)),
    on('fo' + k, cap(a(1), a(1.55), 0.07, 0.074, 0.04), cap(a(1.5), a(1.74), 0.074, 0.056, 0.03), cap(a(1.78), a(1.9), 0.048, 0.047, 0.012), torus(a(1.9), d, 0.04, 0.0115, 0.008)),
  ]; }),
  on('hips', ring([0, hip + 0.045, 0], 0.216, 0.021, 0.02, null, [1, 0.87])),
  on('torso', ring([0, sh + 0.035, 0.0], 0.076, 0.015, 0.02, [0.32, 0, 0], [1.05, 1.05])),
];
const hem = hip - 0.265;
const skirt = [
  on('hips', ell([0, hip + 0.03, 0], [0.225, 0.09, 0.195])),
  mirror(s => on('hips', ell([s * 0.05, hip - 0.04, -0.01], [0.215, 0.15, 0.215], 0.05))),
  mirror(s => on('skirt' + side(s), cap([s * 0.05, hip - 0.12, 0.0], [s * 0.066, hem - 0.03, 0.004], 0.21, 0.218, 0.05))),
  ell([0, hem - 0.03, 0], [0.235, 0.13, 0.2], 0.012).on('hips').cut(),
];
skirt[skirt.length - 2] = skirt[skirt.length - 2].flat(9).map(p => clip(p, [0, -1, 0], -hem));
const legs = mirror(s => { const x = s * leg, k = side(s); return [
  id(0, on('thigh' + k, cap([x, hip - 0.1, 0], [x, hip - S.TL, 0.004], 0.062, 0.05, 0.03))),
  id(0, on('shin' + k, cap([x, hip - S.TL, 0.004], [x, 0.16, -0.006], 0.05, 0.047, 0.03), cap([x, 0.16, -0.006], [x, 0.075, 0], 0.047, 0.036, 0.03), torus([x, 0.142, -0.003], [0, 1, 0.1 * s], 0.043, 0.0125, 0.008), torus([x, 0.122, -0.003], [0.12, 1, -0.1], 0.041, 0.0115, 0.01))),
  id(1, on('foot' + k, [ell([x, 0.044, 0.032], [0.048, 0.041, 0.09], 0.006), ell([x, 0.042, 0.082], [0.054, 0.041, 0.052], 0.03), ell([x, 0.064, -0.012], [0.042, 0.034, 0.046], 0.03)])),
  id(2, on('foot' + k, [ell([x, 0.011, 0.024], [0.053, 0.0125, 0.09], 0.002), ell([x, 0.011, 0.084], [0.06, 0.0125, 0.056], 0.012)].map(p => clip(p, [0, -1, 0], 0)))),
  id(3, on('foot' + k, mirror(q => ell([x + q * 0.021, 0.089, 0.066], [0.021, 0.0135, 0.0135], 0.003, [0.35, 0, q * 0.35])), ell([x, 0.088, 0.068], [0.0095, 0.0095, 0.0105], 0.002))),
]; });
// the perm: rolled curls, wound round the head like a sunflower
const N = 56, O = H(0, 0.192, -0.022), R = [0.156, 0.148, 0.148];
const curls = range(N).map(i => {
  const y = 1 - (i + 0.5) / N * 1.62, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + 0.6, n = [Math.cos(a) * r, y, Math.sin(a) * r];
  if (n[2] > 0.18 && y < 0.5 && Math.abs(n[0]) < 0.93 - Math.max(0, y) * 0.35) return null;
  const big = 0.92 + 0.22 * Math.sin(i * 7.1), c = O.map((v, k) => v + n[k] * R[k] * 1.045), tip = c.map((v, k) => v + n[k] * 0.012);
  return on('head', torus(c, [n[0] + 0.3 * Math.sin(i), n[1] + 0.25 * Math.cos(i * 3), n[2]], 0.0285 * big, 0.0178 * big, 0.003), ell(tip, [0.0125, 0.0125, 0.0125], 0.002));
});
const hair = [on('head', ell(O, R.map(v => v * 1.0))), curls];
hair[0] = hair[0].map(p => clip(p, [0, -0.5, 1], -0.5 * H(0, 0.2, 0)[1] + 0.075));
const rim = 0.063, gz = 0.196;
const trim = [
  id(1, on('head', mirror(s => [torus(H(s * (ex + 0.004), ey - 0.004, gz), [s * 0.1, 0.06, 1], rim, 0.0088, 0.004), tube([H(s * (ex + 0.045), ey + 0.043, gz - 0.006), H(s * (ex + 0.078), ey + 0.07, gz - 0.018)], 0.011, 0.0055, 0.012),
    tube([H(s * (ex + 0.062), ey + 0.026, gz - 0.01), H(s * 0.158, ey + 0.012, 0.08), H(s * 0.158, ey + 0.0, 0.0)], 0.0062, 0.0055, 0.006)]), tube([H(-0.015, ey + 0.004, gz + 0.006), H(0, ey + 0.012, gz + 0.008), H(0.015, ey + 0.004, gz + 0.006)], 0.0075, 0.0075, 0.008))),
  id(2, on('torso', range(17).map(i => { const a = (i / 16 - 0.5) * 3.7; return ell([Math.sin(a) * 0.102, sh + 0.032 - (1 + Math.cos(a)) * 0.022, 0.012 + Math.cos(a) * 0.118 + (Math.cos(a) > 0 ? 0.012 : 0)], [0.0168, 0.0168, 0.0168], 0); }))),
  id(2, on('head', mirror(s => ell(H(s * 0.166, 0.078, 0.012), [0.0165, 0.0165, 0.0165], 0)))),
  id(3, on('torso', [0, 1].map(i => ell([0, hip + 0.225 + i * 0.075, 0.199 - i * 0.034], [0.0165, 0.0165, 0.0085], 0))), on('spine', ell([0, hip + 0.145, 0.212], [0.0165, 0.0165, 0.0085], 0))),
];
const C = G.bones.browL, brow = s => id(1, on('brow' + side(s), tube([[-0.03, 0], [0, 0.009], [0.032, -0.004]].map(([x, y]) => [s * (C[0] + x), C[1] + y, C[2] - 0.012 - (x + 0.02) ** 2 * 7]), 0.0085, 0.006, 0.01)));
export default {
  bones: G.bones,
  parts: [
    { name: 'skin', mat: 'skin', cell: 0.0078, tris: [6800, 1300], soft: 0.045, shapes: [head, fine] },
    { name: 'cardigan', mat: 'cardigan', cell: 0.0105, tris: [4600, 850], soft: 0.09, shapes: cardigan },
    { name: 'skirt', mat: 'skirt', cell: 0.012, tris: [2000, 500], soft: 0.14, shapes: skirt },
    idPart({ name: 'legs', mat: 'legs', cell: 0.0075, tris: [2600, 450], soft: 0.03, shapes: legs }),
    { name: 'hair', mat: 'hair', cell: 0.0075, tris: [5400, 800], shapes: hair },
    idPart({ name: 'trim', mat: 'trim', cell: 0.0045, tris: [3400, 700], soft: 0.01, shapes: trim }),
    G.eyes,
    idPart({ name: 'bits', mat: 'bits', cell: 0.0052, tris: [1700, 350], ao: false, soft: 0.01, shapes: [G.lids(), brow(1), brow(-1)] }),
    { name: 'fistL', mat: 'hand', cell: 0.0066, tris: [1900, 250], ao: 'self', shapes: hand(S, 1, 'fist') },
    { name: 'openL', mat: 'hand', cell: 0.0066, tris: [1900, 250], ao: 'self', shapes: hand(S, 1, 'open') },
  ],
};
