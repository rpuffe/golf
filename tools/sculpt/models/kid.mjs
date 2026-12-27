// Caddie Kid: a small body under an enormous bag. Oversized cap, gap tooth, scabby knees.
import { golfer, hand, forearm, along, on, id, idPart, side, torus, drum, clip, cap, ell, ring, slab, tube, mirror, range } from './_golfer.mjs';
const G = golfer('kid'), { S, H } = G, hip = S.hipY, sh = hip + S.sY, leg = S.legGap, knee = hip - S.TL, ex = S.face.eye[0], ey = S.face.eye[1];
const arm = { 1: along(S, 1), [-1]: along(S, -1) };

const head = [
  on('head', ell(H(0, 0.185, -0.012), [0.158, 0.145, 0.148]), ell(H(0, 0.1, 0.02), [0.142, 0.082, 0.115], 0.05)),
  mirror(s => on('cheek' + side(s), ell(H(s * 0.086, 0.083, 0.084), [0.058, 0.05, 0.052], 0.04))),
  on('jaw', ell(H(0, 0.012, 0.078), [0.058, 0.036, 0.048], 0.045)), on('head', ell(H(0, 0.054, 0.1), [0.066, 0.038, 0.042], 0.04)),
  on('head', tube([H(0, 0.16, 0.13), H(0, 0.118, 0.158)], 0.012, 0.018, 0.03), ell(H(0, 0.114, 0.166), [0.027, 0.023, 0.025], 0.014)),
  mirror(s => on('head', ell(H(s * ex, ey - 0.002, 0.108), [0.06, 0.056, 0.034], 0.02),
    ell(H(s * 0.168, 0.135, -0.012), [0.016, 0.052, 0.042], 0.02, [0, s * -0.55, s * -0.15]), torus(H(s * 0.178, 0.137, -0.012), [s, 0, 0.55], 0.034, 0.0095, 0.006))),
  on('torso', cap([0, sh - 0.02, -0.005], [0, sh + 0.035, 0], 0.046, 0.044, 0.03)), on('head', cap([0, sh + 0.035, 0], H(0, 0.05, 0), 0.044, 0.05, 0.03)),
];
const limbs = [
  forearm(S, 1, 0.034, 0.027, { bare: 0.4, wrist: 0.026 }), forearm(S, -1, 0.034, 0.027, { bare: 0.4, wrist: 0.026 }), hand(S, -1, 'fist'),
  mirror(s => { const x = s * leg, k = side(s); return [
    on('thigh' + k, cap([x, hip - 0.06, 0], [x, knee + 0.02, 0.002], 0.048, 0.04, 0.02)),
    on('shin' + k, ell([x, knee, 0.014], [0.043, 0.042, 0.041], 0.018), cap([x, knee - 0.02, 0], [x, 0.07, -0.002], 0.035, 0.028, 0.02), ell([x, knee - 0.06, -0.016], [0.034, 0.045, 0.03], 0.02)),
  ]; }),
];
const tee = [
  on('hips', ell([0, hip + 0.055, 0], [0.138, 0.06, 0.115])),
  on('spine', ell([0, hip + 0.11, 0.004], [0.132, 0.1, 0.112], 0.04)),
  on('torso', ell([0, hip + 0.2, 0], [0.125, 0.09, 0.1], 0.05), cap([-0.075, sh - 0.012, -0.004], [0.075, sh - 0.012, -0.004], 0.047, 0.047, 0.05)),
  mirror(s => { const k = side(s), a = arm[s], d = a(1).map((v, i) => v - a(0)[i]); return [on('delt' + k, ell(a(0.04), [0.062, 0.058, 0.06], 0.05)), on('up' + k, cap(a(0.1), a(0.6), 0.058, 0.068, 0.03), torus(a(0.66), d, 0.059, 0.0095, 0.008))]; }),
  on('torso', ring([0, sh + 0.022, 0.002], 0.056, 0.0125, 0.008, [0.18, 0, 0])),
  on('hips', ring([0, hip + 0.012, 0], 0.132, 0.0115, 0.008, null, [1, 0.84])),
];
const shorts = [
  on('hips', ell([0, hip - 0.005, 0], [0.13, 0.07, 0.108])),
  mirror(s => { const x = s * (leg + 0.004), k = side(s); return on('thigh' + k, cap([x, hip - 0.03, 0], [x, knee + 0.095, 0.004], 0.076, 0.081, 0.03), torus([x, knee + 0.078, 0.004], [0, 1, 0], 0.069, 0.0135, 0.008), ell([s * (leg + 0.066), knee + 0.125, 0.004], [0.022, 0.034, 0.042], 0.01)); }),
];
const shoes = mirror(s => { const x = s * leg, k = side(s), hi = s > 0; return [
  // one sock up, one sock down
  id(1, on('shin' + k, hi ? [cap([x, 0.155, -0.004], [x, 0.07, 0], 0.041, 0.034, 0.02), torus([x, 0.162, -0.004], [0, 1, 0], 0.037, 0.0085, 0.006)]
    : [cap([x, 0.095, -0.002], [x, 0.07, 0], 0.036, 0.035, 0.02), torus([x, 0.112, -0.002], [0.15, 1, 0.1], 0.036, 0.0125, 0.008), torus([x, 0.093, 0], [-0.12, 1, -0.15], 0.037, 0.0125, 0.008)])),
  id(0, on('foot' + k, [ell([x, 0.05, 0.028], [0.054, 0.046, 0.09], 0.006), ell([x, 0.048, 0.092], [0.066, 0.047, 0.06], 0.03), ell([x, 0.078, -0.022], [0.047, 0.044, 0.045], 0.025), tube([[x, 0.106, 0.014], [x, 0.096, 0.042], [x, 0.082, 0.068]], 0.022, 0.017, 0.01)].flat(3))),
  id(2, on('foot' + k, [ell([x, 0.016, 0.02], [0.059, 0.0175, 0.095], 0.001), ell([x, 0.016, 0.09], [0.0715, 0.0175, 0.068], 0.012)].flat(3).map(p => clip(p, [0, -1, 0], 0)))),
]; });
// the cap: two sizes too big, slipping round to one side
const yaw = 0.3, sy = Math.sin(yaw), cy = Math.cos(yaw), low = H(0, 0.24, 0)[1];
const capG = on('head', [
  clip(ell(H(0, 0.262, -0.012), [0.187, 0.152, 0.185], 0.02), [0, -1, 0], -low), ring(H(0, 0.247, -0.012), 0.178, 0.0125, 0.008, null, [1, 0.99]),
  clip(ell(H(sy * 0.185, 0.252, cy * 0.185 - 0.012), [0.128, 0.0135, 0.125], 0.012, [0.16, yaw, 0]), [-sy, 0, -cy], -0.13), ell(H(0, 0.414, -0.012), [0.02, 0.012, 0.02], 0.004),
].flat(2));
const C = G.bones.browL, brow = s => id(1, on('brow' + side(s), tube([[-0.032, -0.002], [0, 0.007], [0.034, -0.004]].map(([x, y]) => [s * (C[0] + x), C[1] + y, C[2] - (x + 0.02) ** 2 * 7]), 0.0095, 0.006, 0.01)));
const tuft = (pts, r1, r2) => id(1, on('head', tube(pts.map(p => H(...p)), r1, r2, 0.012)));
const mop = [
  id(1, on('head', clip(ell(H(0, 0.18, -0.035), [0.162, 0.13, 0.142]), [0, -0.35, 1], -0.35 * H(0, 0.18, 0)[1] - 0.012))),
  mirror(s => [tuft([[s * 0.142, 0.24, 0.05], [s * 0.152, 0.2, 0.055], [s * 0.15, 0.165, 0.066]], 0.02, 0.004), tuft([[s * 0.15, 0.22, 0.02], [s * 0.164, 0.175, 0.028], [s * 0.172, 0.14, 0.045]], 0.021, 0.004)]),
  range(7).map(i => { const a = Math.PI + (i / 6 - 0.5) * 2.5, x = Math.sin(a), z = Math.cos(a); return tuft([[x * 0.14, 0.12, z * 0.13 - 0.03], [x * 0.15, 0.075, z * 0.138 - 0.032], [x * 0.17, 0.045 + 0.012 * (i % 2), z * 0.16 - 0.03]], 0.032, 0.005); }),
  tuft([[-0.004, 0.262, 0.136], [-0.012, 0.236, 0.156], [-0.028, 0.217, 0.162]], 0.018, 0.004), tuft([[0.022, 0.262, 0.134], [0.018, 0.238, 0.154], [0.006, 0.224, 0.16]], 0.015, 0.004),
];
// THE BAG, taller than its owner, leaning over the left shoulder
const B = [-0.02, 0.71, -0.25], ax = [Math.sin(0.5), Math.cos(0.5) * 0.99, -0.14], at = (h, x = 0, z = 0) => [B[0] + ax[0] * h + x * 0.88, B[1] + ax[1] * h - x * 0.48, B[2] + ax[2] * h + z];
const cover = (n, bone, x, z, h, r) => id(n, on(bone, cap(at(0.4, x * 0.8, z * 0.8), at(h - 0.06, x, z), 0.036, 0.047, 0.004), ell(at(h, x, z), [r, r, r], 0.012)));
const bag = [
  id(0, on('bag', drum(at(-0.46), at(0.42), 0.135, 0.03), drum(at(-0.3, 0.0, -0.075), at(0.02, 0.0, -0.075), 0.105, 0.04, 0.012), drum(at(-0.24, 0.085, -0.02), at(-0.02, 0.085, -0.02), 0.085, 0.04, 0.012))),
  id(1, on('bag', drum(at(0.36), at(0.45), 0.15, 0.03, 0.004), torus(at(0.1), ax, 0.134, 0.0125, 0.004), drum(at(0.08, 0.03, -0.12), at(0.27, 0.03, -0.12), 0.05, 0.03, 0.004))),
  id(2, on('bag', drum(at(-0.5), at(-0.4), 0.148, 0.03, 0.004), tube([at(0.34, -0.1, -0.1), at(0.2, -0.13, -0.17), at(0.02, -0.12, -0.17), at(-0.1, -0.09, -0.1)], 0.015, 0.015, 0.01)),
    on('torso', tube([[0.128, sh + 0.0, -0.07], [0.105, sh + 0.052, -0.012], [0.08, sh + 0.025, 0.065], [0.052, sh - 0.055, 0.106], [0.01, sh - 0.12, 0.122], [-0.05, sh - 0.185, 0.115], [-0.105, sh - 0.225, 0.068], [-0.137, sh - 0.24, 0.0], [-0.13, sh - 0.235, -0.09]], 0.0155, 0.0155, 0.008))),
  id(3, on('bag', [[-0.085, 0.045, 0.6], [-0.03, 0.085, 0.63], [-0.075, -0.05, 0.57]].map(([x, z, h]) => [cap(at(0.38, x * 0.8, z * 0.8), at(h, x, z), 0.0075, 0.0075, 0.002), ell(at(h + 0.01, x - 0.02, z), [0.036, 0.024, 0.0125], 0.008, [0.2, 0.6, 0.5])]))),
  cover(4, 'pomA', 0.06, 0.05, 0.62, 0.062), cover(5, 'pomB', -0.012, 0.02, 0.68, 0.066), cover(6, 'pomC', 0.05, -0.065, 0.6, 0.06),
];
export default {
  bones: G.bones,
  parts: [
    { name: 'skin', mat: 'skin', cell: 0.0078, tris: [7600, 1400], soft: 0.045, shapes: [head, limbs] },
    { name: 'tee', mat: 'tee', cell: 0.0095, tris: [2800, 1000], soft: 0.07, shapes: tee },
    { name: 'shorts', mat: 'shorts', cell: 0.0095, tris: [1500, 350], soft: 0.05, shapes: shorts },
    idPart({ name: 'shoes', mat: 'shoes', cell: 0.0072, tris: [2100, 400], soft: 0.02, shapes: shoes }),
    { name: 'cap', mat: 'cap', cell: 0.0085, tris: [2000, 400], shapes: capG },
    idPart({ name: 'bag', mat: 'bag', cell: 0.0088, tris: [5600, 1000], soft: 0.03, shapes: bag }),
    G.eyes,
    idPart({ name: 'bits', mat: 'bits', cell: 0.0062, tris: [3400, 600], ao: false, soft: 0.01, shapes: [G.lids(), brow(1), brow(-1), mop] }),
    { name: 'fistL', mat: 'hand', cell: 0.0066, tris: [1800, 250], ao: 'self', shapes: hand(S, 1, 'fist') },
    { name: 'openL', mat: 'hand', cell: 0.0066, tris: [1800, 250], ao: 'self', shapes: hand(S, 1, 'open') },
  ],
};
