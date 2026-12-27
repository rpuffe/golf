// The Canada: a lean brown streetfighter. Black stocking neck, long and
// snaking, white chinstrap, black tail over a white rump.
import { goose, lin } from './_goose.mjs';
const brown = lin(0x6b523c), sand = lin(0xd8c6a8), ink = lin(0x1e1b1a), white = lin(0xf7f2e8), pale = lin(0xe9dfca);
export default goose({
  seed: 33, bodyY: 0.52, body: [0.2, 0.175, 0.39], chest: [0.05, 0.22, 0.165, 0.165, 0.17], keel: [-0.09, -0.08, 0.13, 0.09, 0.25],
  neck: [[0, 0.6, 0.21], [0, 0.72, 0.325], [0, 0.86, 0.36], [0, 1.02, 0.275], [0, 1.17, 0.255], [0, 1.262, 0.36]], neckR: [0.115, 0.052, 0.043],
  head: [0, 1.27, 0.4], headSize: 1.02, stance: 0.085, legR: 0.85, foot: 0.175, cell: 0.038,
  wing: { at: [0.63, 0.12], egg: [0.232, 0.25, 0.68], drop: 0.17, reach: 0.44, colors: { quill: ink, quillEdge: lin(0x4a3a2e), tip: ink, fly: lin(0x59432f), flyEdge: sand, covert: brown, covertEdge: sand, small: lin(0x86694e), smallEdge: sand } },
  tail: { y: 0.08, len: 0.2, lift: 0.22, spread: 0.55, color: ink, edge: lin(0x35302d), cover: white, coverEdge: white, under: white },
  beak: { w: 0.92, h: 0.95, knob: 0 }, hornColor: lin(0x35312f), hornDark: lin(0x141212),
  brow: 1.05, browLen: 0.95, browColor: lin(0x4b4643), eye: { at: [0.056, 0.012, 0.055], r: 0.0215 },
  tufts: ({ K }) => [
    ...[-1, 0, 1].map(i => [K(i * 0.014, 0.07, -0.06), [i * 0.3, 0.35, -1], 0.055, 0.013, 'head', () => ink]),
    ...[1, -1].flatMap(s => [-1, 0, 1].map(i => [[s * 0.13, 0.3, -0.02 + i * 0.05], [s * 0.1, -1, -0.25], 0.075, 0.028, 'body', () => pale])),
  ],
});
