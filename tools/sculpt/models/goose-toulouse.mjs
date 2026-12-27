// The Toulouse: a grey heavyweight. Keel nearly on the grass, a thick neck
// carried low and forward, and a dewlap that swings under the bill.
import { goose, lin, ell, mirror } from './_goose.mjs';
const back = lin(0x5f5b56), edge = lin(0xcfc8bb), dark = lin(0x35322f), pale = lin(0xf1ece2);
export default goose({
  seed: 21, bodyY: 0.46, body: [0.285, 0.235, 0.37], chest: [0.02, 0.22, 0.25, 0.23, 0.2], keel: [-0.2, -0.02, 0.21, 0.12, 0.33],
  neck: [[0, 0.52, 0.2], [0, 0.64, 0.33], [0, 0.76, 0.37], [0, 0.87, 0.325], [0, 0.97, 0.325], [0, 1.05, 0.41]], neckR: [0.17, 0.095, 0.075],
  head: [0, 1.06, 0.45], headSize: 1.2, stance: 0.13, legR: 1.25, foot: 0.2, cell: 0.047,
  extra: ({ K }) => [
    ell(K(0, -0.08, 0.075), [0.032, 0.07, 0.06], 0.055, [0.15, 0, 0]), ell(K(0, -0.12, 0.02), [0.05, 0.09, 0.06], 0.05), ell(K(0, -0.075, -0.02), [0.078, 0.08, 0.085], 0.06), ell(K(0, -0.17, 0.045), [0.036, 0.075, 0.06], 0.045, [0.35, 0, 0]),      // dewlap: two heavy folds
    mirror(s => ell(K(s * 0.045, -0.035, 0.03), [0.05, 0.055, 0.06], 0.03)),                                                                   // jowls
    mirror(s => ell([s * 0.1, 0.24, 0.0], [0.09, 0.09, 0.25], 0.07)),                                                                           // the lobes of the paunch
  ],
  wing: { at: [0.62, 0.12], egg: [0.31, 0.31, 0.66], drop: 0.24, reach: 0.35, colors: { quill: dark, quillEdge: lin(0x77716a), tip: lin(0x24211f), fly: lin(0x4a4642), flyEdge: edge, covert: back, covertEdge: edge, small: lin(0x716c66), smallEdge: edge } },
  tail: { y: 0.12, len: 0.18, lift: 0.4, spread: 0.8, color: lin(0x4a4642), edge: pale, under: pale },
  beak: { w: 1.12, h: 1.12, knob: 0 }, hornColor: lin(0xea7420), hornDark: lin(0x8a3a10),
  brow: 1.25, browLen: 1.05, browColor: lin(0x211d1b), eye: { at: [0.06, 0.01, 0.056], r: 0.02 },
  tufts: () => [
    ...[-3, -2, -1, 0, 1, 2, 3].map(i => [[i * 0.05, 0.16, 0.2 - Math.abs(i) * 0.03], [i * 0.1, -0.6, 0.35], 0.09, 0.036, 'body', () => pale]),
    ...[1, -1].flatMap(s => [-1, 0, 1].map(i => [[s * 0.2, 0.24, -0.02 + i * 0.07], [s * 0.15, -1, -0.25], 0.08, 0.036, 'body', () => pale])),
  ],
});
