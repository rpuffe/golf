// The club you hold in first person: two hands on the grip, forearms running
// back to you, and five heads. Origin = the hands; the shaft runs down -y, the
// target is -z, and the toe points +x. Metres.
import { cap, ell, slab, tube, keep, field } from '../sdf.mjs';
const lin = h => [16, 8, 0].map(s => (((h >> s) & 255) / 255) ** 2.2);
const { PI, sin, cos } = Math;

// ------------------------------------------------------------------- hands
// You stand on the ball's left, so both arms come in from -x. A fist round the
// shaft (the y axis); s = 1 the top hand, -1 the lower one.
const turn = ([x, y, z]) => [-z, y, x];
const fist = (y, s) => [
  ell(turn([s * 0.012, y, 0.026]), [0.024, 0.044, 0.03], 0.012), ell(turn([s * 0.018, y + 0.01, 0.034]), [0.022, 0.03, 0.026], 0.02),
  [0, 1, 2, 3].map(i => {                                        // fingers: from the palm, round the front, back to the palm
    const h = y + 0.031 - i * 0.0205, r = 0.0265, pts = [];
    for (let q = 0; q <= 6; q++) { const a = (0.15 + q / 6 * 1.35) * PI * s; pts.push(turn([sin(a) * r, h - q * 0.0008, cos(a) * r])); }
    return tube(pts, 0.0115, 0.0098, 0.006);
  }),
  cap(turn([s * 0.004, y + 0.035, 0.03]), turn([-s * 0.02, y - 0.004, -0.012]), 0.0125, 0.0105, 0.012),   // thumb laid down the grip
];
// Forearm, then a sleeve long enough to leave the picture.
const arm = (y, s) => {
  const wrist = [-0.055, y + 0.022, s * 0.012], mid = [-0.24, y + 0.15, 0.06 - s * 0.03], elbow = [-0.46, y + 0.29, 0.15 - s * 0.05], end = [-1.0, y + 0.5, 0.42 - s * 0.08];
  const on = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return { skin: [cap([-0.032, y + 0.01, s * 0.008], wrist, 0.023, 0.021, 0.02), cap(wrist, mid, 0.0215, 0.033, 0.02)], sleeve: [cap(mid, elbow, 0.042, 0.05, 0.02), cap(elbow, end, 0.05, 0.062, 0.03), cap(mid, on(mid, elbow, 0.07), 0.046, 0.046, 0.008)], cuff: cap(wrist, on(wrist, mid, 0.16), 0.0265, 0.0275, 0.008) };
};
const L = arm(-0.045, 1), Rr = arm(-0.135, -1), glove = [fist(-0.045, 1), L.cuff], bare = [L.skin, Rr.skin, fist(-0.135, -1)], sleeves = [L.sleeve, Rr.sleeve];
const zones = [[glove, lin(0xf7f1e2)], [bare, lin(0xd19a72)], [sleeves, lin(0xf08a2c)]].map(([s, c]) => [field(s), c]);
const handColor = (x, y, z) => { let best = 9, c = zones[0][1]; for (const [f, col] of zones) { const d = f(x, y, z); if (d < best) { best = d; c = col; } } return c; };

// ------------------------------------------------------------------- heads
const Y = -1.06, hosel = (r = 0.0125) => cap([0, Y + 0.12, 0], [0, Y + 0.012, 0.002], r, r * 1.25, 0.018);
const PLUM = lin(0x3b1f3f), GOLD = lin(0xd9a441), STEEL = lin(0xcfd4da), CHERRY = lin(0x8a2f16), WHITE = lin(0xfff6e4), DARK = lin(0x1c1a22), RED = lin(0xd8322a);
const crowned = (body, line, face) => (x, y, z) => (y > Y + 0.035 && x < 0.016 ? STEEL : z < -face ? STEEL : y < Y - 0.012 ? GOLD : Math.abs(x - 0.04) < 0.0035 && z > -0.02 && z < 0.045 && y > Y ? line : body);
// grooves across a flat face
const scored = body => (x, y, z, n) => { const g = n[2] < -0.55 && x > 0.018 ? Math.abs(((y - Y) / 0.0095) % 1) : 0.5; return g < 0.16 || g > 0.84 ? body.map(v => v * 0.35) : y > Y + 0.075 && y < Y + 0.095 ? DARK : body; };
const blade = (w, h, loft) => [hosel(0.0115), slab([0.045, Y + h * 0.35, 0.002], [w, h * 0.5, 0.0085], 0.007, 0.014, [loft, 0, 0.1]), ell([0.05, Y + 0.002, 0.008], [w, 0.012, 0.016], 0.01)];

export default {
  bones: { club: [0, 0, 0] },
  parts: [
    { name: 'hands', mat: 'skin', shapes: [glove, bare, sleeves], color: handColor, cell: 0.0085, lod: false },
    { name: 'driver', mat: 'metal', cell: 0.0072, lod: false, color: crowned(PLUM, WHITE, 0.036), shapes: [ell([0.04, Y - 0.002, 0.014], [0.086, 0.04, 0.066], 0.02), ell([0.045, Y + 0.004, 0.036], [0.07, 0.036, 0.052], 0.03), hosel(), keep([0, 0, -1], 0.04), keep([0, -1, 0], -Y + 0.032)] },
    { name: 'wood', mat: 'metal', cell: 0.006, lod: false, color: crowned(CHERRY, GOLD, 0.03), shapes: [ell([0.036, Y - 0.004, 0.01], [0.07, 0.03, 0.05], 0.02), ell([0.04, Y, 0.026], [0.056, 0.028, 0.04], 0.03), hosel(), keep([0, 0, -1], 0.034), keep([0, -1, 0], -Y + 0.026)] },
    { name: 'iron', mat: 'metal', cell: 0.0052, lod: false, color: scored(STEEL), shapes: blade(0.045, 0.062, 0.35) },
    { name: 'wedge', mat: 'metal', cell: 0.0052, lod: false, color: scored(lin(0xc99b5c)), shapes: blade(0.043, 0.074, 0.62) },
    { name: 'putter', mat: 'metal', cell: 0.006, lod: false, color: (x, y, z) => (Math.abs(x - 0.035) < 0.004 && z > -0.012 && y > Y ? WHITE : z < -0.017 ? STEEL : y > Y + 0.022 ? STEEL : RED), shapes: [hosel(0.0105), slab([0.035, Y - 0.002, -0.008], [0.066, 0.0175, 0.013], 0.006, 0.008), ell([0.035, Y - 0.004, 0.018], [0.05, 0.0145, 0.04], 0.012)] },
  ],
};
