// The Mascot: a sweaty human in a giant golf-ball suit, looking out through its mouth.
import { golfer, hand, forearm, along, on, id, idPart, side, torus, carve, clip, cap, ell, ring, slab, tube, mirror } from './_golfer.mjs';
const G = golfer('mascot'), { S, H } = G, hip = S.hipY, sh = hip + S.sY, leg = S.legGap, knee = hip - S.TL, [ex, ey] = S.face.eye;
const arm = { 1: along(S, 1), [-1]: along(S, -1) };
const BR = 0.4, C = H(0, 0.39, 0);

// the ball, with a big laughing D of a mouth cut into it
const mouth = (x, y) => { const u = x / 0.205, v = y - H(0, 0.315, 0)[1]; return Math.max(v - 0.05 * u * u, -0.17 * Math.sqrt(Math.max(0, 1 - u * u)) - v, Math.abs(x) - 0.205); };
const ball = [
  on('head', carve([ell(C, [BR, BR, BR])], (x, y, z) => (z < 0.12 ? 0.12 - z : mouth(x, y)))),
  on('head', tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * Math.PI * 2, u = Math.cos(a), top = Math.sin(a) > 0, x = u * 0.208, y = top ? 0.05 * u * u : -0.172 * Math.sqrt(1 - u * u), Y = H(0, 0.315, 0)[1] + y + (top ? 0.004 : 0); return [x, Y, C[2] + Math.sqrt(Math.max(0.01, BR * BR - x * x - (Y - C[1]) ** 2)) - 0.006]; }), 0.0205, 0.0205, 0.006)),
];
const human = [
  on('head', ell(H(0, 0.235, 0.16), [0.135, 0.12, 0.105]), mirror(s => ell(H(s * ex, ey, 0.24), [0.042, 0.038, 0.028], 0.02)), tube([H(0, 0.245, 0.27), H(0, 0.208, 0.3)], 0.013, 0.02, 0.02), ell(H(0, 0.2, 0.306), [0.028, 0.024, 0.026], 0.012), mirror(s => ell(H(s * 0.024, 0.194, 0.292), [0.014, 0.013, 0.016], 0.008))),
  mirror(s => on('cheek' + side(s), ell(H(s * 0.068, 0.178, 0.23), [0.046, 0.036, 0.04], 0.03))),
  forearm(S, 1, 0.048, 0.03, { bare: 0.4, wrist: 0.026 }), forearm(S, -1, 0.048, 0.034, { bare: 0.4, wrist: 0.034 }),
];
const kit = [
  on('hips', ell([0, hip + 0.01, 0], [0.19, 0.1, 0.158])),
  on('spine', ell([0, hip + 0.12, 0.012], [0.205, 0.15, 0.178], 0.06)),
  on('torso', ell([0, hip + 0.26, 0], [0.185, 0.12, 0.15], 0.08), cap([-0.12, sh - 0.03, 0], [0.12, sh - 0.03, 0], 0.07, 0.07, 0.06)),
  mirror(s => { const k = side(s), a = arm[s], d = a(1).map((v, i) => v - a(0)[i]); return [on('delt' + k, ell(a(0.05), [0.09, 0.084, 0.088], 0.06)), on('up' + k, cap(a(0.1), a(0.6), 0.082, 0.086, 0.04), torus(a(0.63), d, 0.076, 0.012, 0.008))]; }),
  // shorts, then white tights
  mirror(s => { const x = s * leg, k = side(s); return [
    on('thigh' + k, cap([x, hip - 0.02, 0], [x, knee + 0.1, 0.004], 0.1, 0.106, 0.04), torus([x, knee + 0.09, 0.004], [0, 1, 0], 0.095, 0.0135, 0.008)),
    on('thigh' + k, cap([x, knee + 0.1, 0], [x, knee, 0.004], 0.066, 0.062, 0.006)), on('shin' + k, cap([x, knee, 0.004], [x, 0.1, 0], 0.062, 0.05, 0.03), ell([x, knee, 0.03], [0.045, 0.045, 0.04], 0.03), torus([x, 0.142, 0], [0.1 * s, 1, 0.08], 0.051, 0.0155, 0.01), torus([x, 0.116, 0], [-0.1, 1, -0.1], 0.052, 0.0155, 0.01)),
  ]; }),
];
const shoes = mirror(s => { const x = s * leg, k = side(s); return [
  id(0, on('foot' + k, [ell([x + s * 0.004, 0.066, 0.045], [0.076, 0.058, 0.125], 0.006), ell([x + s * 0.01, 0.074, 0.145], [0.096, 0.068, 0.088], 0.04), ell([x, 0.095, -0.02], [0.066, 0.05, 0.06], 0.03), tube([[x, 0.132, 0.026], [x, 0.126, 0.066], [x, 0.118, 0.1]], 0.03, 0.024, 0.012)].flat(3))),
  id(1, on('foot' + k, [ell([x + s * 0.004, 0.02, 0.035], [0.084, 0.0225, 0.128], 0.001), ell([x + s * 0.01, 0.02, 0.143], [0.104, 0.0225, 0.096], 0.015)].flat(3).map(p => clip(p, [0, -1, 0], 0)))),
  id(2, on('foot' + k, [0, 1, 2].map(i => cap([x - 0.03, 0.137 - i * 0.008, 0.045 + i * 0.03], [x + 0.032, 0.137 - i * 0.008, 0.05 + i * 0.03], 0.0085, 0.0085, 0.001)))),
]; });
const E = G.bones.pupL, top = H(0, 0.785, 0);
const extras = [
  id(0, on('head', mirror(s => ell([s * E[0], E[1], E[2] - 0.015], [0.106, 0.114, 0.085], 0)))),
  id(4, on('head', mirror(s => torus([s * 0.158, C[1] + 0.158, 0.322], [s * 0.41, 0.41, 0.81], 0.1, 0.0145, 0)))),
  id(1, on('pupL', ell([E[0] - 0.012, E[1] - 0.014, E[2] + 0.047], [0.054, 0.062, 0.03], 0))), id(1, on('pupR', ell([-E[0] + 0.012, E[1] - 0.014, E[2] + 0.047], [0.054, 0.062, 0.03], 0))),
  // a flag planted on top, and the foam collar the head rests on
  id(2, on('head', cap([0, top[1] - 0.02, 0], [0, top[1] + 0.19, 0], 0.0075, 0.0065, 0), ell([0, top[1] + 0.195, 0], [0.013, 0.013, 0.013], 0.002))),
  id(3, on('head', clip(clip(slab([0.066, top[1] + 0.143, 0], [0.066, 0.05, 0.0095], 0.009, 0), [0.36, 1, 0], top[1] + 0.194), [0.36, -1, 0], -(top[1] + 0.092)))),
  id(0, on('torso', Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return ell([Math.sin(a) * 0.112, sh + 0.012, Math.cos(a) * 0.105], [0.034, 0.026, 0.034], 0.012); }))),
];
const B = G.bones.browL, brow = s => id(1, on('brow' + side(s), tube([[-0.03, 0.002], [0, 0.007], [0.032, -0.006]].map(([x, y]) => [s * (B[0] + x), B[1] + y, B[2] - 0.022 - (x + 0.02) ** 2 * 5]), 0.0095, 0.006, 0.01)));
export default {
  bones: G.bones,
  parts: [
    { name: 'ball', mat: 'ball', cell: 0.0135, tris: [4600, 900], shapes: ball },
    { name: 'skin', mat: 'skin', cell: 0.0085, tris: [3200, 600], soft: 0.045, ao: 'self', shapes: human },
    { name: 'kit', mat: 'kit', cell: 0.0125, tris: [6200, 1100], soft: 0.09, shapes: kit },
    idPart({ name: 'shoes', mat: 'shoes', cell: 0.0105, tris: [2800, 450], soft: 0.02, shapes: shoes }),
    idPart({ name: 'extras', mat: 'extras', cell: 0.0075, tris: [3600, 700], soft: 0.01, ao: 'self', shapes: extras }),
    G.eyes,
    idPart({ name: 'bits', mat: 'bits', cell: 0.0045, tris: [1500, 350], ao: false, soft: 0.01, shapes: [G.lids(), brow(1), brow(-1)] }),
    { name: 'fistR', mat: 'glove', cell: 0.0095, tris: [2000, 300], ao: 'self', soft: 0.05, shapes: hand(S, -1, 'fist', { r: 1.14, cuff: 0.054 }) },
    { name: 'fistL', mat: 'glove', cell: 0.0095, tris: [2000, 300], ao: 'self', soft: 0.05, shapes: hand(S, 1, 'fist', { r: 1.14, cuff: 0.054 }) },
    { name: 'openL', mat: 'glove', cell: 0.0095, tris: [2000, 300], ao: 'self', soft: 0.05, shapes: hand(S, 1, 'open', { r: 1.14, cuff: 0.054 }) },
  ],
};
