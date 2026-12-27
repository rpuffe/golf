// What the five golfers share: hands, arms, eyes, lids and sculpting shorthand.
import { SPECS, LID_GAP, bindArm, bindJoints } from '../../../web/js/golfer-rig.mjs';
import { cap, ell, tube, mirror } from '../sdf.mjs';
export * from '../sdf.mjs';

const { hypot, max, min, sqrt } = Math;
export const side = s => (s > 0 ? 'L' : 'R');
/** Tag shapes (nested arrays are fine) with a bone. */
export const on = (bone, ...shapes) => shapes.flat(9).filter(Boolean).map(p => p.on(bone));
/** Tag shapes with a paint id 0..7, for idPart. */
export const id = (n, ...shapes) => shapes.flat(9).filter(Boolean).map(p => { const q = p.copy(); q.id = n; return q; });
/** A part whose shapes carry paint ids: one layer per id, so colours never bleed. The material reads it back with PART. */
export function idPart({ shapes, ...p }) {
  const by = new Map(); for (const q of shapes.flat(9).filter(Boolean)) by.set(q.id ?? 0, [...(by.get(q.id ?? 0) ?? []), q]);
  return { ...p, layers: [...by].map(([n, shapes]) => ({ shapes, color: () => [n / 7, 1, 1] })) };
}

// any distance function as a shape, bounded by a ball
const shape = (f, c, R, k) => { const p = ell(c, [R, R, R], k); p.f = f; return p; };
/** A ring around axis n (tube r, radius R): curls, buttonholes, bangles. */
export function torus(c, n, R, r, k = 0.01) {
  const l = hypot(...n); n = n.map(v => v / l);
  return shape((x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const a = x * n[0] + y * n[1] + z * n[2]; return hypot(sqrt(max(0, x * x + y * y + z * z - a * a)) - R, a) - r; }, c, R + r, k);
}
/** The top (up = +1) or bottom (-1) of a ball just bigger than the eyeball inside it: an eyelid. LID_GAP of a radius keeps the two apart in the bind pose. */
export function lidShell(c, r, up) {
  return shape((x, y, z) => { const a = hypot(x - c[0], y - c[1], z - c[2]) - r, b = (c[1] - y) * up + r * LID_GAP, e = 0.004, h = max(e - Math.abs(a - b), 0) / e; return max(a, b) + h * h * e * 0.25; }, c, r, 0);
}
/** A drum from a to b, its rim rounded by q. */
export function drum(a, b, r, q, k = 0.01) {
  const d = b.map((v, i) => v - a[i]), L = hypot(...d), n = d.map(v => v / L), c = a.map((v, i) => (v + b[i]) / 2);
  return shape((x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const h = x * n[0] + y * n[1] + z * n[2], u = sqrt(max(0, x * x + y * y + z * z - h * h)) - r + q, v = Math.abs(h) - L / 2 + q; return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - q; }, c, hypot(r, L / 2), k);
}
/** Take a bite out of shapes: hole(x, y, z) is negative inside the bite. */
export const carve = (shapes, hole) => shapes.flat(9).filter(Boolean).map(p => { const q = p.copy(), f = p.f; q.f = (x, y, z) => max(f(x, y, z), -hole(x, y, z)); return q; });
/** A shape limited to one side of a plane n.p < d. */
export function clip(p, n, d) { const q = p.copy(), f = p.f; q.f = (x, y, z) => max(f(x, y, z), x * n[0] + y * n[1] + z * n[2] - d); return q; }

/**
 * Hands. Local axes: x back of the hand, y thumb side, z away from the wrist;
 * the origin is the middle of the fist, where a club's grip runs along y.
 * kind 'fist' wraps a grip, 'open' is relaxed with the fingers a little apart.
 */
export function hand(S, s, kind, { r = 1, cuff = 0 } = {}) {
  const A = bindArm(S, s), h = S.hand, b = 'hand' + side(s);
  const P = (x, y, z) => A.palm.map((v, i) => v + h * (A.x[i] * x * s + A.y[i] * y + A.z[i] * z));
  const T = (pts, r1, r2, k) => tube(pts.map(p => P(...p)), r1 * h * r, r2 * h * r, k * h);
  const out = [];
  // the back of the hand: four metacarpals fanning out of the wrist
  for (const [y0, y1] of [[0.016, 0.034], [0.006, 0.012], [-0.006, -0.012], [-0.014, -0.033]]) out.push(T([[0.006, y0, -0.066], [kind === 'fist' ? 0.021 : 0.008, y1, kind === 'fist' ? 0.008 : 0.006]], 0.0215, 0.0165, 0.02));
  out.push(T([[-0.004, 0.02, -0.048], [-0.012, -0.004, -0.018]], 0.02, 0.018, 0.02));                    // the heel of the palm
  for (let i = 0; i < 4; i++) {
    const y = 0.036 - i * 0.0238, len = [0.94, 1.06, 1, 0.82][i], f = 0.0135 - (i === 3 ? 0.0016 : 0);
    if (kind === 'fist') out.push(T([[0.0235, y, 0.012], [0.017, y, 0.037], [-0.007, y - 0.001, 0.0425], [-0.0275, y - 0.002, 0.027], [-0.0265, y - 0.002, 0.004]], f + 0.0012, f - 0.001, 0.0035));
    else { const fan = (1.5 - i) * 0.0065; out.push(T([[0.008, y, 0.006], [0.009, y + fan * 0.6, 0.006 + 0.034 * len], [0.003, y + fan * 1.3, 0.006 + 0.062 * len], [-0.01, y + fan * 1.8, 0.006 + 0.085 * len]], f + 0.001, f - 0.0022, 0.003)); }
  }
  // the thumb: down the grip in a fist, out to the side when open
  out.push(kind === 'fist' ? T([[-0.004, 0.026, -0.046], [-0.024, 0.044, -0.018], [-0.031, 0.055, 0.008], [-0.024, 0.062, 0.03]], 0.0185, 0.0125, 0.01)
    : T([[-0.002, 0.022, -0.046], [-0.012, 0.05, -0.026], [-0.016, 0.068, -0.002], [-0.014, 0.076, 0.02]], 0.0185, 0.0118, 0.012));
  if (!cuff) return on(b, out);
  // a glove's cuff rides the forearm, so a cocked wrist stretches the glove instead of tearing it
  const to = t => A.wrist.map((v, i) => v + (A.elbow[i] - v) * t), dir = A.elbow.map((v, i) => v - A.wrist[i]);
  return [on(b, out), on('fo' + side(s), cap(to(0.0), to(0.1), cuff, cuff, 0.02), torus(to(0.1), dir, cuff - 0.003, 0.0075, 0.005))];
}
/** Forearm (and, with `bare`, the end of the upper arm) in skin. */
export function forearm(S, s, r1, r2, { bare = 0, wrist = 0.03 } = {}) {
  const A = bindArm(S, s), k = side(s), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return [
    bare && on('up' + k, cap(mix(A.elbow, A.shoulder, bare), A.elbow, r1 * 0.98, r1 * 0.94, 0.03)),
    on('fo' + k, cap(A.elbow, mix(A.elbow, A.wrist, 0.32), r1 * 0.92, r1, 0.03), cap(mix(A.elbow, A.wrist, 0.3), A.wrist, r1, r2, 0.03)),
    on('hand' + k, cap(A.wrist, mix(A.wrist, A.palm, 0.4), r2, wrist, 0.03)),
  ];
}
/** Points along an arm: at(0) shoulder, at(1) elbow, at(2) wrist. */
export function along(S, s) { const A = bindArm(S, s); return t => { const [a, b, u] = t < 1 ? [A.shoulder, A.elbow, t] : [A.elbow, A.wrist, t - 1]; return a.map((v, i) => v + (b[i] - v) * u); }; }

export function golfer(key) {
  const S = SPECS[key], bones = bindJoints(S), hy = S.hipY + S.sY + S.neck, F = S.face, c = bones.eyeL;
  const H = (x, y, z) => [x, hy + y, z + 0.01];
  return {
    S, bones, H,
    eyes: { name: 'eyes', mat: 'eye', cell: F.eyeR / 7, tris: [900, 200], ao: false, shapes: mirror(s => on('eye' + side(s), ell([s * c[0], c[1], c[2]], [F.eyeR, F.eyeR, F.eyeR], 0))) },
    /** upper and lower lids, paint id 0 */
    lids: () => id(0, mirror(s => [on('lid' + side(s), lidShell([s * c[0], c[1], c[2]], F.eyeR * 1.14, 1)), on('low' + side(s), lidShell([s * c[0], c[1], c[2]], F.eyeR * 1.09, -1))])),
  };
}
export const range = n => Array.from({ length: n }, (_, i) => i);
export { cap, ell, tube, mirror };
