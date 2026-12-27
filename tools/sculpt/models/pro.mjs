// The Pro: an inverted triangle. Barrel chest, tiny legs, lantern jaw.
import { golfer, hand, forearm, along, on, id, idPart, side, torus, lidShell, clip, cap, ell, ring, tube, slab, mirror } from './_golfer.mjs';
const G = golfer('pro'), { S, H } = G, hip = S.hipY, sh = hip + S.sY, leg = S.legGap;
const arm = { 1: along(S, 1), [-1]: along(S, -1) };

const head = [
  on('head', ell(H(0, 0.27, -0.005), [0.142, 0.135, 0.145]), ell(H(0, 0.2, 0.015), [0.13, 0.12, 0.128], 0.05)),
  on('head', ell(H(0, 0.125, 0.02), [0.146, 0.085, 0.115], 0.07)),                                                        // the hinge of the jaw
  on('jaw', ell(H(0, 0.05, 0.05), [0.126, 0.066, 0.098], 0.04), mirror(s => ell(H(s * 0.034, 0.018, 0.112), [0.044, 0.038, 0.04], 0.03))),   // a chin with a cleft
  on('head', ell(H(0, 0.118, 0.085), [0.09, 0.052, 0.062], 0.05)),                                                       // muzzle
  mirror(s => [on('cheek' + side(s), ell(H(s * 0.082, 0.172, 0.088), [0.044, 0.032, 0.04], 0.045)), on('head', ell(H(s * 0.146, 0.2, -0.005), [0.02, 0.046, 0.032], 0.02, [0, s * -0.35, 0]), torus(H(s * 0.157, 0.202, 0), [s, 0, 0.35], 0.027, 0.0085, 0.008)), ]),
  on('head', tube([H(-0.1, 0.292, 0.108), H(-0.052, 0.292, 0.142), H(0, 0.278, 0.142), H(0.052, 0.292, 0.142), H(0.1, 0.292, 0.108)], 0.018, 0.018, 0.035)),   // brow ridge
  on('head', tube([H(0, 0.268, 0.135), H(0, 0.215, 0.172), H(0, 0.185, 0.19)], 0.017, 0.027, 0.025), ell(H(0, 0.178, 0.188), [0.029, 0.024, 0.025], 0.012), mirror(s => ell(H(s * 0.029, 0.173, 0.165), [0.018, 0.0165, 0.021], 0.014))),
  mirror(s => on('head', ell(H(s * 0.06, 0.24, 0.098), [0.055, 0.052, 0.034], 0.02))),                                    // the lids' seat
  on('torso', cap([0, sh - 0.04, -0.01], [0, sh + 0.08, 0.005], 0.094, 0.08, 0.04), mirror(s => cap([s * 0.1, sh - 0.02, -0.03], [s * 0.05, sh + 0.1, -0.02], 0.05, 0.04, 0.05))),
  on('head', cap([0, sh + 0.08, 0.005], H(0, 0.09, -0.01), 0.08, 0.084, 0.03)),
];
const arms = [forearm(S, 1, 0.062, 0.028, { bare: 0.45, wrist: 0.02 }), forearm(S, -1, 0.062, 0.04, { bare: 0.45, wrist: 0.038 }), hand(S, -1, 'fist')];

const sleeve = s => { const k = side(s), a = arm[s]; return [
  on('delt' + k, ell(a(0.04), [0.108, 0.1, 0.106], 0.1)),
  on('up' + k, cap(a(0.12), a(0.62), 0.103, 0.094, 0.05)),
  on('up' + k, torus(a(0.63), a(1).map((v, i) => v - a(0)[i]), 0.086, 0.0125, 0.008)),
]; };
const shirt = [
  on('hips', ell([0, hip + 0.07, 0], [0.166, 0.1, 0.13])),
  on('spine', ell([0, hip + 0.2, 0.005], [0.172, 0.15, 0.135], 0.06)),
  on('torso', ell([0, hip + 0.44, 0.0], [0.27, 0.2, 0.165], 0.12), mirror(s => ell([s * 0.105, hip + 0.455, 0.105], [0.128, 0.098, 0.07], 0.05, [0, s * 0.25, s * -0.1])), mirror(s => ell([s * 0.13, hip + 0.42, -0.1], [0.12, 0.15, 0.06], 0.06)), cap([-0.17, sh + 0.0, -0.02], [0.17, sh + 0.0, -0.02], 0.085, 0.085, 0.07)),
  mirror(sleeve),
  on('torso', ell([0, sh + 0.025, 0.045], [0.105, 0.07, 0.085], 0.05)),
];
const collar = on('torso', ring([0, sh + 0.075, 0.0], 0.1, 0.018, 0.008, [0.2, 0, 0], [1, 1.02]), mirror(s => [
  tube([[s * 0.088, sh + 0.08, 0.01], [s * 0.07, sh + 0.064, 0.082], [s * 0.028, sh + 0.05, 0.12]], 0.02, 0.0145, 0.012),
  tube([[s * 0.092, sh + 0.062, 0.05], [s * 0.08, sh + 0.046, 0.112], [s * 0.074, sh + 0.008, 0.15]], 0.021, 0.0105, 0.03), tube([[s * 0.04, sh + 0.05, 0.118], [s * 0.066, sh + 0.02, 0.144]], 0.0165, 0.013, 0.03)]));
const trousers = [
  on('hips', ell([0, hip + 0.01, 0], [0.163, 0.095, 0.13]), clip(cap([0, hip + 0.055, 0], [0, hip + 0.085, 0], 0.13, 0.13, 0.04), [0, 1, 0], hip + 0.098)),
  mirror(s => { const k = side(s); return [
    on('thigh' + k, ell([s * (leg - 0.01), hip - 0.02, -0.03], [0.088, 0.095, 0.1], 0.05), cap([s * leg, hip - 0.03, 0], [s * leg, hip - S.TL, 0.008], 0.088, 0.068, 0.04)),
    on('shin' + k, cap([s * leg, hip - S.TL, 0.008], [s * leg, 0.115, -0.006], 0.068, 0.058, 0.03), torus([s * leg, 0.108, -0.004], [0, 1, 0.14], 0.05, 0.0155, 0.014), torus([s * leg, 0.147, 0.002], [0.05 * s, 1, -0.16], 0.049, 0.0135, 0.02)),
  ]; }),
  on('hips', ring([0, hip + 0.075, 0], 0.158, 0.021, 0.006, null, [1, 0.8]), slab([0, hip + 0.075, 0.139], [0.032, 0.024, 0.012], 0.008, 0.002)),
];
const shoes = mirror(s => { const x = s * leg; return on('foot' + side(s), [
  ell([x, 0.052, 0.045], [0.06, 0.048, 0.118]), ell([x, 0.05, 0.125], [0.067, 0.048, 0.068], 0.04), ell([x, 0.085, -0.012], [0.05, 0.052, 0.06], 0.035),
  tube([[x, 0.108, 0.034], [x, 0.092, 0.066], [x, 0.079, 0.095]], 0.024, 0.018, 0.012),
  ell([x, 0.012, 0.035], [0.064, 0.0135, 0.115], 0.002), ell([x, 0.012, 0.125], [0.0735, 0.0135, 0.077], 0.012),
].flat(3).map(p => clip(p, [0, -1, 0], 0))); });
const hair = [
  on('head', ell(H(0, 0.3, -0.012), [0.152, 0.146, 0.148]), ell(H(0, 0.385, -0.002), [0.136, 0.06, 0.13], 0.05), ell(H(0, 0.2, -0.075), [0.128, 0.09, 0.085], 0.05)).map(p => clip(p, [0, -0.62, 1], -0.62 * H(0, 0.27, 0)[1] + 0.055)),
  mirror(s => on('head', cap(H(s * 0.131, 0.27, 0.036), H(s * 0.137, 0.178, 0.05), 0.017, 0.008, 0.03))),
];
const visor = on('head',
  ring(H(0, 0.356, -0.008), 0.148, 0.017, 0.01, [-0.06, 0, 0], [1, 1]), ring(H(0, 0.374, -0.008), 0.146, 0.015, 0.012, [-0.06, 0, 0], [1, 1]),
  clip(ell(H(0, 0.352, 0.15), [0.15, 0.012, 0.128], 0.012, [0.12, 0, 0]), [0, 0, -1], -0.11));
const C = G.bones.browL, brow = s => id(1, on('brow' + side(s), tube([[-0.036, -0.004], [-0.014, 0.007], [0.016, 0.009], [0.045, -0.007]].map(([x, y]) => [s * (C[0] + x), C[1] + y, C[2] - (x + 0.02) ** 2 * 6 - 0.002]), 0.0125, 0.0065, 0.012)));
export default {
  bones: G.bones,
  parts: [
    { name: 'skin', mat: 'skin', cell: 0.0085, tris: [9800, 1500], soft: 0.05, shapes: [head, arms] },
    idPart({ name: 'shirt', mat: 'shirt', cell: 0.0115, tris: [5000, 950], soft: 0.1, shapes: [id(0, shirt), id(1, collar)] }),
    { name: 'trousers', mat: 'trousers', cell: 0.012, tris: [3000, 600], soft: 0.08, shapes: trousers },
    { name: 'shoes', mat: 'shoes', cell: 0.0085, tris: [1700, 300], soft: 0.02, shapes: shoes },
    { name: 'hair', mat: 'hair', cell: 0.0095, tris: [1500, 250], shapes: hair },
    { name: 'visor', mat: 'visor', cell: 0.0075, tris: [1300, 250], shapes: visor },
    G.eyes,
    idPart({ name: 'bits', mat: 'bits', cell: 0.0052, tris: [2200, 400], ao: false, soft: 0.01, shapes: [G.lids(), brow(1), brow(-1)] }),
    { name: 'fistL', mat: 'glove', cell: 0.0078, tris: [1900, 250], ao: 'self', soft: 0.05, shapes: hand(S, 1, 'fist', { r: 1.06, cuff: 0.0445 }) },
    { name: 'openL', mat: 'glove', cell: 0.0078, tris: [1900, 250], ao: 'self', soft: 0.05, shapes: hand(S, 1, 'open', { r: 1.06, cuff: 0.0445 }) },
  ],
};
