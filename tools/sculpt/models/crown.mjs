// The Boss's crown, in goose units: worn low, dented, over a velvet cap.
import { ell, ring, cap } from '../sdf.mjs';
import { lin } from './_plumage.mjs';
const N = 5, R = 0.075, around = (i, r = R, y = 0) => { const a = i / N * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
const wall = Array.from({ length: 70 }, (_, i) => {                                                // the wall rises to a point over every fifth
  const a = i / 70 * Math.PI * 2, k = Math.abs(((i / 70 * N) % 1) - 0.5) * 2, h = 0.034 + 0.05 * k ** 1.7, out = 1 + 0.16 * (h - 0.034) / 0.05;
  return cap([Math.sin(a) * R * 0.97, 0.008, Math.cos(a) * R * 0.97], [Math.sin(a) * R * out, h, Math.cos(a) * R * out], 0.0062, 0.0055, 0.004);
});
export default {
  bones: { root: [0, 0, 0] },
  parts: [
    { name: 'gold', mat: 'gold', cell: 0.0068, soft: 1, shapes: [ring([0, 0.006, 0], R, 0.0095, 0.004), ring([0, 0.032, 0], R * 1.02, 0.0055, 0.004), wall, Array.from({ length: N }, (_, i) => ell(around(i, R * 1.19, 0.094), [0.0125, 0.0125, 0.0125], 0.004))] },
    { name: 'velvet', mat: 'velvet', cell: 0.011, shapes: [ell([0, 0.022, 0], [0.063, 0.036, 0.063]), Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2 + 0.3; return ell([Math.sin(a) * 0.034, 0.04, Math.cos(a) * 0.034], [0.026, 0.022, 0.026], 0.012); })] },
    { name: 'gems', mat: 'gems', cell: 0.0062, ao: false, color: (x, y, z) => { const i = Math.round(((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * N * 2) % (N * 2); return lin(i === 0 ? 0x22d07a : i % 2 ? 0xf4ead8 : i % 4 ? 0x3a7bff : 0xff2440); },
      shapes: Array.from({ length: N * 2 }, (_, i) => { const a = i / (N * 2) * Math.PI * 2, r = i === 0 ? 0.015 : i % 2 ? 0.0065 : 0.0105; return ell([Math.sin(a) * (R + 0.006), 0.0195, Math.cos(a) * (R + 0.006)], [r, r * 1.05, r], 0); }) },
  ],
};
