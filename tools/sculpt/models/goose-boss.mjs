// The Boss: the embden that ate the others. A chest like a wardrobe, a neck
// like a bouncer's, one good eye, a chipped bill and feathers lost in fights.
// The scars are painted by the coat pattern in web/js/geese.js.
import { goose, lin, ell, mirror } from './_goose.mjs';
const W = lin(0xf6f0e6), G = lin(0xd9cebe), D = lin(0xa39887);
export default goose({
  seed: 5, bodyY: 0.5, bodyPivot: 0.5, body: [0.265, 0.225, 0.36], chest: [0.1, 0.22, 0.265, 0.25, 0.215], keel: [-0.13, -0.1, 0.17, 0.11, 0.24],
  neck: [[0, 0.62, 0.17], [0, 0.76, 0.32], [0, 0.88, 0.35], [0, 0.99, 0.3], [0, 1.09, 0.315], [0, 1.165, 0.4]], neckR: [0.19, 0.105, 0.078],
  head: [0, 1.17, 0.44], headSize: 1.15, stance: 0.135, legR: 1.3, foot: 0.215, cell: 0.045,
  extra: ({ K, by }) => [
    mirror(s => ell([s * 0.15, by + 0.12, 0.14], [0.14, 0.13, 0.16], 0.08)),                       // shoulders
    mirror(s => ell(K(s * 0.045, -0.035, 0.03), [0.048, 0.05, 0.055], 0.03)),                        // jaw
    ell(K(0.0, -0.055, 0.0), [0.06, 0.05, 0.06], 0.05),
  ],
  wing: { at: [0.69, 0.13], egg: [0.305, 0.32, 0.62], drop: 0.24, reach: 0.37, missing: { L: ['p2', 'c4'], R: ['p1', 's5'] }, colors: { quill: D, quillEdge: G, tip: lin(0x6f665a), fly: G, flyEdge: W, covert: lin(0xe9e0d2), covertEdge: W, small: W, smallEdge: W } },
  tail: { y: 0.12, len: 0.22, lift: 0.62, spread: 0.85, color: G, edge: W, cover: W },
  beak: { w: 1.1, h: 1.15, knob: 1.1, extra: ({ K }) => [ell(K(-0.036, -0.044, 0.165), [0.012, 0.011, 0.014], 0.003).cut(), ell(K(0.012, 0.043, 0.115), [0.02, 0.006, 0.006], 0.003, [0, 0.5, 0]).cut()] },
  hornColor: lin(0xe5741a), hornDark: lin(0x6e2d0c),
  brow: 1.35, browLen: 1.18, browColor: lin(0x1d1815), eye: { at: [0.063, 0.008, 0.06], r: 0.0205 },
  tufts: ({ K, by, jig }) => [
    ...[-2, -1, 0, 1, 2].map(i => [K(i * 0.014, 0.06 - Math.abs(i) * 0.006, -0.075), [i * 0.45 + jig(0.4), 0.7, -1], 0.085, 0.017, 'head', () => W]),
    ...[1, -1].flatMap(s => [-1, 0, 1].map(i => [[s * 0.2, 0.27, -0.02 + i * 0.06], [s * 0.15, -1, -0.25], 0.09, 0.036, 'body', () => W])),
  ],
});
