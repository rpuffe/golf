// The embden: a tall white barrel-chested bouncer. The breed you meet first.
import { goose, lin } from './_goose.mjs';
const W = lin(0xfcf7ee), G = lin(0xe8dfcf), D = lin(0xd0c5b4);
export default goose({
  bodyY: 0.5, body: [0.235, 0.205, 0.36], chest: [0.075, 0.2, 0.2, 0.2, 0.19], keel: [-0.12, -0.1, 0.16, 0.11, 0.24],
  neck: [[0, 0.58, 0.19], [0, 0.71, 0.315], [0, 0.85, 0.335], [0, 0.98, 0.275], [0, 1.1, 0.28], [0, 1.175, 0.36]], neckR: [0.14, 0.07, 0.056],
  head: [0, 1.18, 0.4], headSize: 1.1, stance: 0.105, legR: 1, foot: 0.19,
  wing: { at: [0.63, 0.1], egg: [0.255, 0.285, 0.62], drop: 0.21, reach: 0.36, colors: { quill: D, quillEdge: G, tip: lin(0xb0a593), fly: G, flyEdge: W, covert: lin(0xf1eadd), covertEdge: W, small: W, smallEdge: W } },
  tail: { y: 0.1, len: 0.21, lift: 0.5, spread: 0.75, color: G, edge: W, cover: W },
  beak: { w: 1, h: 1, knob: 0.6 }, hornColor: lin(0xf0821a), hornDark: lin(0x9a4210),
  brow: 1, browLen: 1, browColor: lin(0x3a302a), eye: { at: [0.058, 0.01, 0.053], r: 0.021 },
  tufts: ({ K }) => [
    ...[-1, 0, 1].map(i => [K(i * 0.012, 0.075, -0.05 - Math.abs(i) * 0.01), [i * 0.4, 0.5, -1], 0.06, 0.016, 'head', () => W]),
    ...[1, -1].flatMap(s => [-1, 0, 1].map(i => [[s * 0.17, 0.27, -0.02 + i * 0.055], [s * 0.1, -1, -0.25], 0.085, 0.032, 'body', () => W])),
  ],
});
