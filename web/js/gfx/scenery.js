// What lies past the hole: undergrowth in the woods, a belt of forest beyond
// the bounds, and ridges fading into the haze.

import * as THREE from 'three';
import { mulberry32 } from '../trees.js';
import { uni } from './shared.js';

const RIM = 430;   // where the first ridge begins (m from the middle of the hole)

// Extra trees and bushes for buildTrees. Bushes only grow against a trunk (which
// already stops a ball) or out of bounds, so nothing soft looks solid in play.
export function placeScenery(course, trees, survey) {
  const rnd = mulberry32((course.hole.seed ?? 1) * 51 + 9), [x0, z0, x1, z1] = course.bounds, out = [];
  const outside = t => t.x < x0 - 3 || t.x > x1 + 3 || t.z < z0 - 3 || t.z > z1 + 3;
  for (const t of trees) {
    if (outside(t)) t.y = survey.height(t.x, t.z);         // the woods beyond the bounds stand on the bowl
    if (rnd() > (outside(t) ? 0.5 : 0.22)) continue;
    const a = rnd() * 6.28, d = 0.35 + rnd() * (outside(t) ? 2.5 : 0.25), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, R = 0.45 + rnd() * (outside(t) ? 0.9 : 0.25);
    out.push({ bush: true, x, z, y: survey.height(x, z) - R * 0.35, s: 1, trunkH: -R * 0.2, canopyR: R, hue: rnd(), pine: false });
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
  for (let i = 0; i < 520; i++) {
    const a = rnd() * 6.28, k = 42 + rnd() * rnd() * 75, dx = Math.cos(a), dz = Math.sin(a), e = Math.min((hw + k) / Math.abs(dx || 1e-6), (hd + k) / Math.abs(dz || 1e-6));
    const x = cx + dx * e, z = cz + dz * e, pine = rnd() < 0.55, s = 1 + rnd() * 0.9;
    out.push({ x, z, y: groundPast(survey, x, z), s, pine, trunkH: (pine ? 2.2 : 3) * s, canopyR: (pine ? 2.4 : 3) * s, hue: rnd() });
  }
  return out;
}

// Height beyond the surveyed square: its edge, easing out to the foot of the ridges.
function groundPast(s, x, z) {
  const X1 = s.X + (s.nx - 1) * 0.5, Z1 = s.Z + (s.nz - 1) * 0.5, px = Math.max(s.X, Math.min(X1, x)), pz = Math.max(s.Z, Math.min(Z1, z));
  return s.height(px, pz) * Math.max(0, 1 - Math.hypot(x - px, z - pz) / 160);
}

export function buildScenery(survey) {
  const g = new THREE.Group(), s = survey, X1 = s.X + (s.nx - 1) * 0.5, Z1 = s.Z + (s.nz - 1) * 0.5, cx = (s.X + X1) / 2, cz = (s.Z + Z1) / 2;
  const P = [], C = [], I = [], n = 260, near = new THREE.Color(0x4f8a2d), far = new THREE.Color(0x6b9a3f);
  // the meadow between the hole's ground and the first ridge
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), e = Math.min((X1 - cx) / Math.abs(dx || 1e-6), (Z1 - cz) / Math.abs(dz || 1e-6));
    for (let k = 0; k <= 6; k++) {
      const d = e - 0.6 + (RIM * 1.08 - e) * (k / 6), x = cx + dx * d, z = cz + dz * d, c = near.clone().lerp(far, k / 6);
      P.push(x, k ? groundPast(s, x, z) : s.height(x, z) - 0.4, z); C.push(c.r, c.g, c.b);
      if (i < n && k < 6) { const q = i * 7 + k; I.push(q, q + 7, q + 1, q + 1, q + 7, q + 8); }
    }
  }
  const meadow = new THREE.BufferGeometry();
  meadow.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); meadow.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); meadow.setIndex(I); meadow.computeVertexNormals();
  g.add(new THREE.Mesh(meadow, landMaterial()));
  for (const [R, A, k, col] of [[RIM, 30, 0, 0x5f9438], [760, 90, 1, 0x4f8f5a], [1250, 215, 2, 0x5f86b0]]) g.add(ridge(cx, cz, R, A, k, col));
  return g;
}
function landMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uN = uni.uN;
    sh.vertexShader = 'varying vec3 vLand;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand=position;');
    // woods and clearings, so a hillside is never one flat colour
    sh.fragmentShader = 'varying vec3 vLand; uniform sampler2D uN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q=vLand.xz*.004+vLand.y*.003; float w=smoothstep(.46,.56,texture2D(uN,q).g*.7+texture2D(uN,q*7.).b*.3); diffuseColor.rgb*=mix(1.12,.52,w)*(.85+.3*texture2D(uN,q*19.).a); }`);
  };
  return m;
}
function ridge(cx, cz, R, A, k, colour) {
  const n = 720, P = [], C = [], I = [], c = new THREE.Color(colour), rnd = mulberry32(k + 3), rows = [[0, -30], [0.06, 0.32], [0.13, 0.68], [0.2, 0.93], [0.26, 1]];
  const wave = a => 0.5 + 0.5 * (Math.sin(a * 3 + k * 2) * 0.45 + Math.sin(a * 7 + k) * 0.3 + Math.sin(a * 17 + k * 5) * (k === 2 ? 0.22 : 0.1) + Math.sin(a * 41) * (k === 2 ? 0.1 : 0.03));
  const crest = Float32Array.from({ length: n }, () => rnd() * [5, 7, 5][k]);          // treetops along the skyline
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, h = A * (0.25 + 0.75 * wave(a));
    rows.forEach(([out, up], j) => { P.push(cx + Math.cos(a) * R * (1 + out), j ? h * up + (j === 4 ? crest[i % n] : 0) : up, cz + Math.sin(a) * R * (1 + out)); C.push(c.r, c.g, c.b); });
    if (i < n) for (let j = 0; j < 4; j++) { const q = i * 5 + j; I.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
  return new THREE.Mesh(geo, landMaterial());
}
