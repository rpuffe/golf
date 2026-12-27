// The one goose sculpt every breed is cut from. Metres before the game's 1.15
// root scale: feet on y = 0, facing +Z, wingspan along X, +X is its left.
//
// Draw calls: coat (body, neck, head), feathers (wings, tail, brows, tufts),
// horn (beak, legs, webs), eyes. The bones are explained in web/js/geese.js.
import { cap, ell, tube, mirror, field } from '../sdf.mjs';
import { clamp, mix, ss, lin, mixc, add, sub, dot, unit, cross, rng, spline, join, occlusion, gradient, warpedMesh, sheet, blade, barbs, pipe, ball, webFoot } from './_plumage.mjs';
const { min, max, abs, sqrt, hypot, sin, cos, PI } = Math;

export function goose(S) {
  const [hx, hy, hz] = S.head, H = (x, y, z) => [hx + x, hy + y, hz + z], hs = S.headSize ?? 1, K = (x, y, z) => H(x * hs, y * hs, z * hs);
  const [bw, bh, bl] = S.body;                                   // half width, height, length of the barrel
  const by = S.bodyY, sides = f => [1, -1].map(f);

  // ---- the neck: a curve with radii, and where along it (0..1) each joint sits
  const curve = spline(S.neck, 8), len = [0]; for (let i = 1; i < curve.length; i++) len.push(len[i - 1] + hypot(...sub(curve[i], curve[i - 1])));
  const s01 = len.map(v => v / len.at(-1)), pointAt = s => { let i = 1; while (i < s01.length - 1 && s01[i] < s) i++; const t = (s - s01[i - 1]) / (s01[i] - s01[i - 1]); return mixc(curve[i - 1], curve[i], t); };
  const JOINTS = [0.14, 0.36, 0.58, 0.8, 0.97], CHAIN = ['body', 'neck1', 'neck2', 'neck3', 'neck4', 'head'];
  const centre = [0.02, 0.25, 0.47, 0.69, 0.89, 1.02];
  const radius = s => mix(mix(S.neckR[0], S.neckR[1], ss(0, 0.45, s)), S.neckR[2], ss(0.4, 0.95, s));
  const neckShapes = curve.slice(1).map((p, i) => cap(curve[i], p, radius(s01[i]), radius(s01[i + 1]), 0.035));
  const nearest = p => { let b = 9, at = 0; curve.forEach((c, i) => { const d = hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (d < b) { b = d; at = i; } }); const i0 = max(0, at - 1), i1 = min(curve.length - 1, at + 1), d = sub(curve[i1], curve[i0]); return clamp(s01[i0] + (s01[i1] - s01[i0]) * dot(sub(p, curve[i0]), d) / dot(d, d)); };
  const neckWeights = p => {
    if (hypot(p[0], p[1] - hy, p[2] - hz) < 0.1 * hs || (p[2] > hz + 0.05 && p[1] > hy - 0.1)) return [['head', 1]];
    const s = nearest(p); let i = 0; while (i < 4 && centre[i + 1] < s) i++;
    const t = ss(0, 1, (s - centre[i]) / (centre[i + 1] - centre[i])); return [[CHAIN[i], 1 - t], [CHAIN[i + 1], t]];
  };

  // ---- the coat
  const brow = S.brow ?? 1;
  const coat = [
    ell([0, by, -0.04], [bw, bh, bl]),
    ell([0, by + S.chest[0], S.chest[1]], S.chest.slice(2), 0.12),
    ell([0, by + S.keel[0], S.keel[1]], S.keel.slice(2), 0.1),
    ell([0, by + 0.07, -bl + 0.02], [bw * 0.55, 0.1, 0.17], 0.12, [0.45, 0, 0]),
    mirror(s => ell([s * S.stance * 1.15, 0.33 + (by - 0.5) * 0.5, -0.01], [0.075, 0.115, 0.1], 0.05, [0.15, 0, 0])),
    neckShapes,
    ell(H(0, 0, 0), [0.078 * hs, 0.076 * hs, 0.1 * hs], 0.035),
    mirror(s => ell(K(s * 0.036, -0.02, 0.02), [0.05 * hs, 0.05 * hs, 0.06 * hs], 0.03)),                                    // cheeks
    mirror(s => cap(K(s * 0.024, 0.024, 0.09), K(s * 0.079, 0.041, 0.034), 0.022 * hs * brow, 0.021 * hs * brow, 0.018)),       // the brow shelf, low in the middle
    mirror(s => ell(K(s * 0.071, 0.008, 0.056), [0.018 * hs, 0.02 * hs, 0.022 * hs], 0.012).cut()),                         // sockets under it
    ...(S.extra?.({ H, K, hs, by, pointAt }) ?? []),
  ];
  const solid = field(coat);
  const onCoat = (a, h = 0) => { for (let k = 0; k < 6; k++) a = add(a, gradient(solid, a), -solid(...a)); return add(a, gradient(solid, a), h); };
  // the grid shrinks toward the head: a body needs 3 cm cells, a brow needs 1.3
  const y0 = by + 0.2, y1 = S.neck.at(-1)[1] - 0.12, fine = S.fine ?? 0.45, scale = y => mix(mix(1, 0.72, ss(y0 - 0.1, y0 + 0.12, y)), fine, ss(y1 - 0.08, y1 + 0.1, y)), step = 0.004, T = [[0, 0]];
  while (T.at(-1)[1] < 1.6) { const [Y, y] = T.at(-1); T.push([Y + step / scale(y), y + step]); }
  const unwarpY = Y => { if (Y < 0) return Y; let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m][0] < Y) a = m; else b = m; } return mix(T[a][1], T[b][1], clamp((Y - T[a][0]) / (T[b][0] - T[a][0]))); };
  const topY = T.find(q => q[1] > hy + 0.16 * hs)[0];
  const warp = ([x, Y, z]) => { const y = unwarpY(Y), k = scale(y), zc = hz * ss(y0 - 0.1, y1, y); return [x * k, y, zc + (z - zc) * k, k]; };

  // ---- folded wings: every feather hugs an egg around the body, front rows over back rows
  const W = S.wing, egg = W.egg, C = [0, by + 0.02, -0.12];
  const onEgg = (y, z, h) => { const q = 1 - ((y - C[1]) / egg[1]) ** 2 - ((z - C[2]) / egg[2]) ** 2; return (egg[0] + h) * sqrt(max(0.02, q)); };
  // a wing feather lives in the side view: root (y, z), angle down from straight back
  const quill = (s, [y, z], ang, L, w, h, bone, col, { round = 0.75, nu = 4, nv = 5 } = {}, far, ctx) => sheet(far ? 2 : nu, far ? 3 : nv, (u, v) => {
    v = 1 - (1 - v) ** 1.5; const X = (u * 2 - 1) * w * vaneW(v, round), sag = -0.03 * v * v, yy = y - sin(ang) * L * v + cos(ang) * X * 1 + sag, zz = z - cos(ang) * L * v - sin(ang) * X;
    return [s * (onEgg(yy, zz, h - 0.04 * ss(0.06, 0.27, zz) - 0.03 * ss(C[1] + 0.12, C[1] + 0.22, yy) + 0.006 * sin(v * PI) - 0.012 * v + (u - 0.5) * 0.006 - (u * 2 - 1) ** 2 * 0.003)), yy, zz];
  }, { ...ctx, bone, color: col, flip: s > 0, ao: (u, v) => mix(0.62, 1, ss(0, 0.45, v)) });
  const vaneW = (v, r) => (v < 0.35 ? mix(0.6, 1, sin(v / 0.35 * PI / 2)) : max(0, 1 - ((v - 0.35) / 0.65) ** mix(1.8, 4.2, r)) ** 0.6);

  const bones = {
    body: [0, S.bodyPivot ?? by, 0], ...Object.fromEntries(JOINTS.map((s, i) => [CHAIN[i + 1], pointAt(s)])), pivot: [0, hy - 0.56, hz - 0.05], skull: S.head, eye: K(...S.eye.at),   // skull and eye carry no skin: the shaders read them
    ...Object.fromEntries(sides(s => { const n = s > 0 ? 'L' : 'R', z = W.at[1], y = W.at[0]; return [['wing' + n, [s * bw * 0.86, y, z]], ['mid' + n, [s * bw * 0.95, y - 0.02, z - 0.16]], ['tip' + n, [s * bw * 0.86, y - 0.06, z - 0.32]], ['shin' + n, [s * S.stance, 0.33, 0]], ['foot' + n, [s * S.stance, 0.02, 0]]]; }).flat()),
  };

  const feathers = ({ lod: l, bones: names }) => {
    const far = l > 0, ctx = { bones: names }, out = [], R = rng(S.seed ?? 7), jig = k => (R() - 0.5) * k;
    const row = (n, f) => { for (let i = 0; i < n; i++) f(n > 1 ? i / (n - 1) : 0, i); };
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', [wy, wz] = W.at, c = W.colors, q = (...a) => out.push(quill(s, ...a, far, ctx)), miss = W.missing?.[n] ?? [];
      // primaries: long, stiff, crossed over the tail
      row(far ? 3 : 5, (t, i) => miss.includes('p' + i) || q([wy - 0.02 - t * 0.09, wz - 0.3 + t * 0.02], -0.13 + t * 0.2 + jig(0.03), W.reach * (1 - t * 0.12), 0.036 * (far ? 1.5 : 1), 0.004 + (1 - t) * 0.006, 'tip' + n, barbs(c.quill, c.quillEdge, c.tip), { round: 0.55 }));
      // secondaries
      row(far ? 4 : 7, (t, i) => miss.includes('s' + i) || q([wy + 0.045 - t * W.drop, wz - 0.13 - sin(t * PI) * 0.02], 0.02 + t * 0.2 + jig(0.05), 0.27 - t * 0.05, 0.043 * (far ? 1.4 : 1), 0.012 + (1 - t) * 0.006, 'mid' + n, barbs(c.fly, c.flyEdge), {}));
      // coverts, two rows, then the small scales at the shoulder
      row(far ? 3 : 6, (t, i) => miss.includes('c' + i) || q([wy + 0.05 - t * W.drop * 1.02, wz - 0.005 - sin(t * PI) * -0.015], 0.08 + t * 0.22 + jig(0.06), 0.2, 0.046 * (far ? 1.5 : 1), 0.021, 'wing' + n, barbs(c.covert, c.covertEdge), { nv: 5 }));
      row(far ? 2 : 5, t => q([wy + 0.035 - t * W.drop * 0.9, wz + 0.09], 0.12 + t * 0.2 + jig(0.08), 0.15, 0.047 * (far ? 1.6 : 1), 0.027, 'wing' + n, barbs(c.small, c.smallEdge), { nv: 4 }));
      if (!far) row(3, t => q([wy + 0.01 - t * W.drop * 0.62, wz + 0.15], 0.2 + t * 0.15, 0.11, 0.045, 0.031, 'wing' + n, barbs(c.small, c.smallEdge), { nv: 4 }));
      // the arm under them, so an open wing has a shoulder
      out.push(ball([s * onEgg(wy - 0.05, wz + 0.02, -0.055), wy - 0.05, wz + 0.02], [0.035, 0.09, 0.13], far ? 5 : 8, far ? 3 : 5, { ...ctx, bone: 'wing' + n, color: () => c.small }));
    }
    // the tail: a fan, upper coverts on top
    const T = S.tail, root = [0, by + T.y, -bl - 0.03], fan = (count, L, w, lift, spread, z, y, col) => row(count, t => { const a = (t * 2 - 1) * spread; out.push(blade({ at: [sin(a) * 0.06, root[1] + y - abs(a) * 0.02, root[2] + z], dir: [sin(a), sin(lift) * cos(a), -cos(lift) * cos(a)], up: [sin(a) * -0.35, 1, 0.4], len: L * (1 - abs(a) * 0.12), w, bend: 0.22, cup: 0.2, round: 0.8, nu: far ? 2 : 4, nv: far ? 2 : 5, ...ctx, bone: 'body', color: col })); });
    fan(far ? 3 : 7, T.len, far ? 0.07 : 0.04, T.lift, T.spread, 0, 0, barbs(T.color, T.edge));
    if (!far) fan(5, T.len * 0.62, 0.045, T.lift + 0.12, T.spread * 0.75, 0.07, 0.035, barbs(T.cover ?? T.color, T.coverEdge ?? T.edge));
    fan(far ? 2 : 4, T.len * 0.6, far ? 0.07 : 0.05, T.lift - 0.5, T.spread * 0.7, 0.06, -0.06, barbs(T.under ?? T.color, T.under ?? T.edge));
    // brows: a dark ridge lying on the shelf, low in the middle, frayed at the outer end
    if (S.browColor) for (const s of [1, -1]) {
      const n = far ? 3 : 6, b = S.browLen, line = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return onCoat(K(s * mix(0.018, 0.09, t), mix(0.03, 0.056, t), mix(0.125, 0.014, t) + 0.01 * sin(t * PI)), 0.003 * hs); });
      out.push(pipe(line, line.map((_, i) => { const t = i / (n - 1); return hs * 0.011 * b * (0.35 + sin(min(1, t * 1.15) * PI) * 0.8); }), far ? 4 : 6, { ...ctx, bone: 'head', color: () => S.browColor }));
      if (!far) for (let i = 0; i < 2; i++) out.push(blade({ at: line[3 + i], dir: [s * 0.55, 0.42 - i * 0.16, -0.85], up: [s * 0.8, 0.6, 0.2], len: 0.04 * hs * b, w: 0.011 * hs * b, bend: 0.2, cup: 0.4, round: 0.3, nu: 2, nv: 3, ...ctx, bone: 'head', color: () => S.browColor }));
    }
    // tufts that break the outline: nape, breast, trousers
    if (!far) for (const [p, d, L, w, bone, col] of S.tufts?.({ H, K, hs, by, bl, bw, pointAt, jig }) ?? []) {
      const a = onCoat(p), g = gradient(solid, a);
      const flat = unit(sub(d, g.map(v => v * dot(d, g))));
      out.push(blade({ at: add(a, g, -0.004), dir: add(flat, g, 0.22), up: g, len: L, w, bend: -0.12, cup: 0.3, round: 0.5, nu: 2, nv: S.tuftRows ?? 3, ...ctx, bone, color: col }));
    }
    return join(out);
  };

  // ---- horn: a beak with a bite line (drawn by the shader), legs, webs
  const B = S.beak, bz = 0.075, bl1 = B.len ?? 1, beak = [
    ell(K(0, -0.004, bz + 0.012), [0.05 * B.w, 0.043 * B.h, 0.04].map(v => v * hs)),
    ell(K(0, -0.018, bz + 0.07 * bl1), [0.041 * B.w, 0.025 * B.h, 0.085 * bl1].map(v => v * hs), 0.03, [0.1, 0, 0]),
    ell(K(0, -0.026, bz + 0.142 * bl1), [0.026 * B.w, 0.018, 0.028].map(v => v * hs), 0.018, [0.35, 0, 0]),
    ell(K(0, B.jaw ?? -0.05, bz + 0.055 * bl1), [0.031 * B.w, 0.014, 0.08 * bl1].map(v => v * hs), 0.004, [-0.06, 0, 0]),
    ...(B.knob ? [ell(K(0, 0.03, bz + 0.03), [0.026, 0.024 * B.knob, 0.03].map(v => v * hs), 0.025)] : []),
    ...(B.extra?.({ K, bz, hs }) ?? []),
  ];
  const horn = ({ lod: l, bones: names }) => {
    const far = l > 0, ctx = { bones: names }, c = S.hornColor, dark = S.hornDark, out = [];
    const cell = (S.beakCell ?? 0.0112) * hs * (l ? 2 : 1), lo = K(-0.09, -0.1, 0), hi = K(0.09, 0.09, bz + 0.2);
    out.push(warpedMesh(beak, { cell, warp: p => [...p, 1], lo, hi, bones: names, weights: () => [['head', 1]], color: p => B.color?.(sub(p, S.head).map(v => v / hs)) ?? c, occluders: solid }));
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', x = s * S.stance, ys = far ? [0.36, 0.17, 0.02] : [0.37, 0.27, 0.19, 0.165, 0.14, 0.07, 0.02], rs = far ? [0.034, 0.024, 0.024] : [0.036, 0.027, 0.023, 0.03, 0.023, 0.019, 0.027];
      out.push(pipe(ys.map(y => [x, y, -0.012 * sin((y / 0.37) * PI)]), rs.map(r => r * S.legR), far ? 5 : 8, { ...ctx, bone: 'shin' + n, color: () => c, ao: (u, v) => mix(0.5, 1, ss(0, 0.4, v)) }));
      out.push(webFoot([x, 0.004, 0], s, { len: S.foot, nu: far ? 6 : 12, nr: far ? 2 : 4, skin: c, web: mixc(c, dark, 0.35), claw: dark, bone: 'foot' + n, ...ctx }));
    }
    return join(out);
  };
  const eyes = ({ lod: l, bones: names }) => join(sides(s => ball(K(s * S.eye.at[0], S.eye.at[1], S.eye.at[2]), [1, 1, 1].map(v => v * S.eye.r * hs), l ? 6 : S.eye.n ?? 12, l ? 4 : (S.eye.n ?? 12) / 2 + 1, { bones: names, bone: 'head' })));

  return {
    bones,
    parts: [
      { name: 'coat', mat: 'coat', geo: ({ lod: l, bones: names }) => warpedMesh(coat, { cell: (S.cell ?? 0.04) * (l ? 2.3 : 1), warp, lo: [-0.48, 0.05, -0.75], hi: [0.48, topY, 0.95], bones: names, weights: neckWeights, color: S.tint, occluders: solid }) },
      { name: 'feathers', mat: 'feathers', geo: feathers },
      { name: 'horn', mat: 'horn', geo: horn },
      { name: 'eyes', mat: 'eyes', geo: eyes },
    ],
  };
}
export { lin, mixc, ell, cap, tube, mirror, ss, mix };
