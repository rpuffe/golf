// A gosling: a pom-pom with feet. Sculpted at goose size and scaled down by the game.
import { goose, lin, ell } from './_goose.mjs';
import { rng, mixc } from './_plumage.mjs';
const down = lin(0xffdc6a), pale = lin(0xfff0b4), olive = lin(0xb39a45);
export default goose({
  seed: 11, tuftRows: 2, bodyY: 0.37, body: [0.24, 0.215, 0.27], chest: [0.02, 0.1, 0.21, 0.19, 0.18], keel: [-0.08, -0.06, 0.18, 0.12, 0.2],
  neck: [[0, 0.44, 0.05], [0, 0.51, 0.09], [0, 0.57, 0.1], [0, 0.62, 0.1], [0, 0.67, 0.1], [0, 0.73, 0.12]], neckR: [0.16, 0.1, 0.095],
  head: [0, 0.78, 0.14], headSize: 1.75, stance: 0.115, legR: 1.25, foot: 0.2, cell: 0.05, fine: 0.62, beakCell: 0.0085,
  wing: { at: [0.46, 0.06], egg: [0.262, 0.25, 0.5], drop: 0.12, reach: 0.11, colors: { quill: olive, quillEdge: down, tip: olive, fly: olive, flyEdge: down, covert: mixc(down, olive, 0.5), covertEdge: pale, small: down, smallEdge: pale } },
  tail: { y: 0.03, len: 0.09, lift: 0.7, spread: 0.7, color: olive, edge: down },
  beak: { w: 0.68, h: 0.8, len: 0.5, jaw: -0.036, knob: 0 }, hornColor: lin(0xf09a4a), hornDark: lin(0xa8602a),
  extra: ({ K }) => [ell(K(0, 0.012, -0.004), [0.158, 0.15, 0.158], 0.05)],                     // a big round head
  brow: 0.45, browLen: 1, browColor: null, eye: { at: [0.062, -0.004, 0.054], r: 0.024, n: 20 },
  // down: loose blades all over, leaning back and away from the skin
  tufts: ({ hy, by, jig }) => {
    const R = rng(4), out = [], v = n => { const u = R() * 2 - 1, a = R() * Math.PI * 2, q = Math.sqrt(1 - u * u); return [q * Math.cos(a), u, q * Math.sin(a)]; };
    for (let i = 0; i < 300; i++) {
      const head = i < 110, d = v(), c = head ? [0, 0.8, 0.13] : [0, 0.37, -0.04], r = head ? 0.16 : 0.26, p = c.map((x, k) => x + d[k] * r * (k === 2 && !head ? 1.2 : 1));
      if (head && d[2] > 0.45 && d[1] < 0.75) continue;
      if (!head && (d[1] > 0.75 && d[2] > -0.1)) continue;
      const dark = head ? d[1] > 0.4 : d[1] > 0.35 && d[2] < 0.2, base = dark ? mixc(down, olive, 0.7) : mixc(down, pale, R() * 0.4);
      out.push([p, [d[0] * 0.3 + jig(0.6), (head ? 0.35 : -0.6) + jig(0.7), -0.6 + jig(0.5)], 0.06 + R() * 0.04, 0.0085, head ? 'head' : 'body', (u, t) => mixc(base, pale, t * 0.35)]);
    }
    for (let i = -1; i < 2; i++) out.push([[i * 0.012, 0.94, 0.11], [i * 0.6, 0.6, -0.5 + i * 0.3], 0.12, 0.012, 'head', () => olive]);   // the cowlick
    return out;
  },
});
