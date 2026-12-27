// Old Tom, the dead club pro: narrow shoulders over a proud little pot belly,
// plus-fours like balloons, big brogues, and a moustache that arrives first.
// Real size, feet on y = 0, facing +Z, arms hanging out and forward to bind.
// Four draw calls: cloth (skin, shirt, trousers, cap, club), argyle, hair, dark.
import { cap, ell, ring, slab, tube, mirror, mesh, field } from '../sdf.mjs';
import { lin, join, spline, add, unit, pipe } from './_plumage.mjs';

const UA = 0.3, FA = 0.29, S = [0.19, 1.32, 0], CLUB = [-0.7, 1.2, 0.3], CLUB_LEN = 0.905;   // must match characters.js
const E = add(S, unit([0.5, -0.86, -0.05]), UA), W = add(E, unit([0.28, -0.86, 0.42]), FA), side = (p, s) => [p[0] * s, p[1], p[2]], n = s => (s > 0 ? 'L' : 'R');
const skin = lin(0xbdf3f8), shirt = lin(0x8fdce9), knick = lin(0x55bcd0), shoe = lin(0x237a95), tam = lin(0x2b98b4), dark = lin(0x135a76), steel = lin(0xc8fbff);
const H = 'head';

const face = [
  ell([0, 1.605, 0], [0.12, 0.142, 0.128]).on(H), ell([0, 1.53, 0.045], [0.093, 0.075, 0.078], 0.06).on(H),
  mirror(s => ell([s * 0.062, 1.558, 0.085], [0.036, 0.03, 0.036], 0.03).on(H)),                                            // apple cheeks
  mirror(s => cap([s * 0.018, 1.645, 0.118], [s * 0.085, 1.65, 0.082], 0.02, 0.016, 0.03).on(H)),                         // brow ridge
  mirror(s => ell([s * 0.047, 1.617, 0.13], [0.026, 0.021, 0.022], 0.018).cut()),
  tube([[0, 1.635, 0.118], [0, 1.6, 0.152], [0, 1.575, 0.17]], 0.015, 0.03, 0.022).map(p => p.on(H)), mirror(s => ell([s * 0.025, 1.568, 0.15], [0.019, 0.016, 0.022], 0.014).on(H)),
  mirror(s => [ell([s * 0.126, 1.59, -0.012], [0.014, 0.043, 0.03], 0.012, [0, s * 0.45, s * -0.12]).on(H), ell([s * 0.137, 1.592, -0.002], [0.007, 0.026, 0.016], 0.008, [0, s * 0.45, 0]).cut()]),
  ell([0, 1.478, 0.072], [0.05, 0.04, 0.044], 0.03).on('jaw'), ell([0, 1.505, 0.03], [0.075, 0.04, 0.06], 0.04).on('jaw'),
  cap([0, 1.36, -0.005], [0, 1.5, 0.0], 0.05, 0.055, 0.03).on('torso'),
];
const hand = s => { const w = side(W, s), at = (x, y, z) => [w[0] + s * x, w[1] + y, w[2] + z], b = 'hand' + n(s); return [
  ell(at(0, -0.018, 0.012), [0.036, 0.042, 0.038], 0.01).on(b), cap(side(add(W, [-0.02, 0.05, -0.022]), s), at(0, 0, 0), 0.028, 0.032, 0.02).on(b),
  [0, 1, 2, 3].map(i => [cap(at(0.03, -0.012 - i * 0.017, 0.034), at(-0.006, -0.016 - i * 0.017, 0.054), 0.0125, 0.0115, 0.004).on(b), cap(at(-0.006, -0.016 - i * 0.017, 0.054), at(-0.028, -0.014 - i * 0.016, 0.03), 0.0115, 0.0105, 0.004).on(b)]),
  cap(at(-0.03, 0.005, 0.01), at(-0.012, -0.004, 0.062), 0.014, 0.012, 0.006).on(b)]; };
const sleeve = s => { const a = side(S, s), e = side(E, s), w = side(W, s), wrist = add(w, unit(add(e, w, -1)), 0.055), back = unit(add(e, w, -1)); return [
  cap(a, e, 0.062, 0.055, 0.02).on('up' + n(s)), cap(e, wrist, 0.056, 0.05, 0.03).on('fo' + n(s)), ell(add(wrist, back, 0.05), [0.053, 0.05, 0.053], 0.03).on('fo' + n(s)),   // blousing over the cuff
  cap(wrist, add(wrist, back, -0.018), 0.04, 0.041, 0.004).on('fo' + n(s))]; };
const collar = [ell([0, 1.34, 0.036], [0.075, 0.1, 0.055], 0.02).on('torso'), ring([0, 1.392, 0], 0.056, 0.018, 0.012, [0.18, 0, 0]).on('torso'), mirror(s => cap([s * 0.026, 1.396, 0.062], [s * 0.05, 1.36, 0.086], 0.017, 0.009, 0.008).on('torso'))];
const tie = [ell([0, 1.372, 0.103], [0.0145, 0.0155, 0.0135]), mirror(s => [ell([s * 0.03, 1.374, 0.099], [0.026, 0.021, 0.011], 0.008, [0, s * 0.25, s * 0.18]), ell([s * 0.046, 1.376, 0.093], [0.014, 0.026, 0.011], 0.012, [0, s * 0.35, s * 0.1])])].flat(9).map(p => p.on('torso'));   // a bow tie
const legs = mirror(s => [cap([s * 0.085, 0.85, 0], [s * 0.104, 0.6, 0.0], 0.098, 0.098, 0.05), ell([s * 0.118, 0.475, 0.004], [0.112, 0.1, 0.115], 0.07), ell([s * 0.115, 0.425, 0.0], [0.095, 0.06, 0.098], 0.03),
  cap([s * 0.108, 0.385, 0], [s * 0.108, 0.368, 0], 0.057, 0.055, 0.012)].map(p => p.on('hips')));
const shoes = mirror(s => { const q = s * 0.12; return [ell([s * 0.108, 0.055, 0.0], [0.047, 0.05, 0.062], 0.02), ell([s * 0.118, 0.046, 0.085], [0.052, 0.038, 0.09], 0.04, [0.1, q, 0]), ell([s * 0.124, 0.047, 0.14], [0.047, 0.036, 0.046], 0.03),
  slab([s * 0.115, 0.012, 0.055], [0.052, 0.012, 0.13], 0.011, 0.004, [0, q, 0]), slab([s * 0.108, 0.018, -0.03], [0.044, 0.018, 0.034], 0.01, 0.004), ell([s * 0.113, 0.092, 0.05], [0.032, 0.012, 0.042], 0.006, [0.55, q, 0])].map(p => p.on('hips')); });
const bonnet = [                                                                                 // the tam: a soft pancake that slumps over one ear
  ell([0.012, 1.728, -0.008], [0.182, 0.046, 0.18], 0, [0.04, 0, -0.1]), ell([0.03, 1.748, -0.012], [0.12, 0.045, 0.12], 0.05, [0, 0, -0.1]), ring([0, 1.69, 0.0], 0.118, 0.019, 0.016, [0.06, 0, 0], [1, 1.06]),
  ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return cap([0.03 + Math.cos(a) * 0.05, 1.788 - Math.cos(a) * 0.005, Math.sin(a) * 0.05], [0.012 + Math.cos(a) * 0.17, 1.752 - Math.cos(a) * 0.02, Math.sin(a) * 0.165], 0.005, 0.004, 0.02).cut(); }),
].map(p => p.on('cap'));
const pompom = Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + 0.5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.4; return ell([0.034 + Math.cos(a) * r * 0.022, 1.812 + y * 0.022, -0.012 + Math.sin(a) * r * 0.022], [0.016, 0.016, 0.016], 0.004).on('cap'); });
const club = [cap(add(CLUB, [0, -CLUB_LEN + 0.05, 0]), add(CLUB, [0, -CLUB_LEN, 0]), 0.0125, 0.0135, 0.005), slab(add(CLUB, [-0.045, -CLUB_LEN - 0.002, 0]), [0.046, 0.028, 0.0085], 0.008, 0.012, [0.3, 0, 0.08])].map(p => p.on('club'));

const vest = [
  ell([0, 1.0, 0.038], [0.19, 0.165, 0.165]), ell([0, 1.2, -0.004], [0.16, 0.17, 0.118], 0.12), mirror(s => cap([s * 0.05, 1.345, -0.012], [s * 0.15, 1.322, -0.004], 0.052, 0.058, 0.05)),
  ring([0, 0.872, 0.022], 0.158, 0.017, 0.016, null, [1, 0.88]), ell([0, 1.385, 0.085], [0.047, 0.09, 0.075], 0.014).cut(),
].flat().map(p => p.on('torso'));
const socks = mirror(s => [cap([s * 0.108, 0.38, 0], [s * 0.108, 0.07, 0], 0.046, 0.034), ell([s * 0.11, 0.26, -0.018], [0.046, 0.085, 0.045], 0.03), ring([s * 0.108, 0.345, 0], 0.047, 0.012, 0.006)].map(p => p.on('hips')));

const tash = s => {                                                                               // three heavy locks a side, tips curled up
  const b = 'tash' + n(s), lock = (dy, k, r) => { const p = spline([[0.004, 1.547 + dy * 0.4, 0.158], [0.045, 1.55 + dy, 0.168], [0.095, 1.522 + dy * k, 0.142], [0.142, 1.482 + dy * k, 0.105], [0.176, 1.492 + dy * k, 0.078], [0.186, 1.522 + dy, 0.066]], 3); return p.slice(1).map((q, i) => { const w = t => r * (0.62 + 0.75 * Math.sin(Math.min(1, t * 1.7) * Math.PI / 2)) * (1 - t) ** 0.55 + 0.004; return cap(side(p[i], s), side(q, s), w(i / (p.length - 1)), w((i + 1) / (p.length - 1)), 0.009).on(b); }); };
  return [lock(0.012, 0.9, 0.0185), lock(-0.008, 1, 0.021), lock(-0.026, 1.05, 0.0155)];
};
const brow = s => { const b = 'brow' + n(s); return [0, 1, 2, 3, 4].map(i => { const t = i / 4, x = 0.02 + t * 0.072; return cap([s * x, 1.654 + Math.sin(t * 2.6) * 0.012, 0.138 - t * t * 0.045], [s * (x + 0.022), 1.678 + Math.sin(t * 2.6) * 0.014 + t * 0.006, 0.15 - t * t * 0.05], 0.0145, 0.004, 0.008).on(b); }); };
const whiskers = mirror(s => [0, 1, 2, 3, 4, 5].map(i => ell([s * (0.114 - i * 0.003), 1.645 - i * 0.026, 0.022 - (i % 2) * 0.03 + i * 0.004], [0.02, 0.027, 0.032], 0.008).on(H)));
const nape = Array.from({ length: 9 }, (_, i) => { const a = -1.15 + i * 0.29; return ell([Math.sin(a) * 0.108, 1.575 - (i % 2) * 0.02, -Math.cos(a) * 0.112], [0.032, 0.05, 0.028], 0.008).on(H); });
const eyes = mirror(s => ell([s * 0.046, 1.617, 0.112], [0.0185, 0.0205, 0.013]).on('eye' + n(s)));
const mouth = [ell([0, 1.513, 0.112], [0.042, 0.036, 0.024]).on('mouth')];

const everything = field([face, sleeve(1), sleeve(-1), legs, vest, socks, shoes, bonnet, collar].flat(9).filter(p => p.op === 'add'));
const cut = list => (lod, bones) => join(list.map(q => q.stick ? pipe(q.stick.map(([y]) => add(CLUB, [0, y, 0])), q.stick.map(r => r[1]), lod ? 5 : 8, { bones, bone: 'club', color: () => q.color }) : mesh(q.shapes, { cell: q.cell * (lod ? 2 : 1), bones, occluders: q.ao === false ? null : everything, soft: q.soft ?? 0.045, color: () => q.color ?? [1, 1, 1] })));
export default {
  bones: {
    hips: [0, 0.88, 0], torso: [0, 0.88, 0], head: [0, 1.435, 0.01], jaw: [0, 1.525, 0.01], mouth: [0, 1.513, 0.112], cap: [0, 1.69, 0],
    ...Object.fromEntries([1, -1].flatMap(s => [['up' + n(s), side(S, s)], ['fo' + n(s), side(E, s)], ['hand' + n(s), side(W, s)], ['tash' + n(s), [s * 0.005, 1.547, 0.16]], ['brow' + n(s), [s * 0.05, 1.66, 0.13]], ['eye' + n(s), [s * 0.046, 1.617, 0.112]]])), club: CLUB,
  },
  parts: [
    { name: 'cloth', mat: 'cloth', build: cut([
      { shapes: face, cell: 0.0165, color: skin }, { shapes: hand(1), cell: 0.0155, color: skin }, { shapes: hand(-1), cell: 0.0155, color: skin }, { shapes: [sleeve(1), sleeve(-1)], cell: 0.027, color: shirt }, { shapes: collar, cell: 0.0145, color: shirt },
      { shapes: tie, cell: 0.0105, color: dark }, { shapes: [ell([0, 0.875, 0.01], [0.176, 0.11, 0.156]).on('hips'), legs], cell: 0.035, color: knick }, { shapes: shoes, cell: 0.022, color: shoe }, { shapes: bonnet, cell: 0.023, color: tam }, { shapes: pompom, cell: 0.0145, color: skin },
      { stick: [[-0.2, 0.0095], [-0.5, 0.0085], [-CLUB_LEN + 0.03, 0.0085]], color: steel }, { stick: Array.from({ length: 15 }, (_, i) => [-0.002 - i * 0.0148, i ? (i % 2 ? 0.0195 : 0.0165) * (1 - i * 0.012) : 0.003]), color: dark }, { shapes: club, cell: 0.012, color: steel, ao: false },
    ]) },
    { name: 'argyle', mat: 'argyle', build: cut([{ shapes: vest, cell: 0.027 }, { shapes: socks, cell: 0.0205 }]) },
    { name: 'hair', mat: 'hair', build: cut([{ shapes: tash(1), cell: 0.0125 }, { shapes: tash(-1), cell: 0.0125 }, { shapes: brow(1), cell: 0.0115 }, { shapes: brow(-1), cell: 0.0115 }, { shapes: [whiskers, nape], cell: 0.0185 }]) },
    { name: 'dark', mat: 'dark', build: cut([{ shapes: eyes, cell: 0.0085, ao: false }, { shapes: mouth, cell: 0.0125, ao: false }]) },
  ],
};
