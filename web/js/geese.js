// Geese: the sculpted breeds, the goslings, the Boss and its crown, and the
// tree monster goose.
//
// Breeds (buildGooseBreed): sculpted in tools/sculpt/models/_goose.mjs. The
// caller poses these userData parts and never sees the bones:
//   body       rotation.z wobbles the barrel; hang clothes on it
//   neckPivot  rotation aims the head; the crown and the stolen ball ride on it
//   wingL/R    |rotation.z| 0..0.9 opens and beats the wing
//   legL/R     rotation.x, and footL/R position.z around 0.06, take the steps
// A rig turns those into joints every time the goose's matrices update, so no
// caller has to: the neck is a chain of five joints that shares out
// neckPivot's rotation, and the pivot itself is carried to the end of the chain.
// The same goose is a gosling when it is scaled small, and the Boss once it
// wears the crown (see formOf). The far mesh takes over by size on screen.
//
// Monster (buildMonsterGoose / animateMonsterGoose): a 3 m yeti-goose. Origin
// at the feet, facing +Z. animateMonsterGoose never touches g.position,
// g.rotation or g.scale; it poses an inner rig and keeps the lowest foot on
// y = 0 by itself.

import * as THREE from 'three';
import { loadModels, model, attachModel, surface } from './models.js';

await loadModels(['goose-embden', 'goose-toulouse', 'goose-canada', 'goose-boss', 'gosling', 'crown']);

// ---------------------------------------------------------------- helpers
function mat(color, { rough = 0.85, metal = 0, glow = 0.12, flat = false, map = null, vc = false, side } = {}) {
  const c = new THREE.Color(color);
  const m = new THREE.MeshStandardMaterial({
    color: c, roughness: rough, metalness: metal, flatShading: flat, vertexColors: vc,
    emissive: map ? new THREE.Color(glow, glow, glow) : c.clone().multiplyScalar(glow), emissiveMap: map, map,
  });
  if (side) m.side = side;
  return m;
}
const sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
function mesh(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}
function group(parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Group(); o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
// a matrix from position, euler and scale
function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}

// Merge several (geometry, matrix, colour) parts into ONE vertex-coloured,
// non-indexed geometry: one draw call per rigid part, however many pieces.
class Builder {
  constructor() { this.parts = []; }
  add(geo, m, color) { this.parts.push([geo, m ?? new THREE.Matrix4(), new THREE.Color(color)]); return this; }
  build() {
    const gs = this.parts.map(([geo, m, c]) => [(geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), c]);
    const n = gs.reduce((s, [g]) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const [g, c] of gs) {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      for (let i = 0; i < k; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
      o += k; g.dispose();
    }
    for (const [geo] of this.parts) geo.dispose();
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
}

// A tube along a curve whose radius follows r(u), u in 0..1.
function taperTube(points, r, segs = 12, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  const rf = typeof r === 'function' ? r : (Array.isArray(r) ? u => r[0] + (r[1] - r[0]) * u : () => r);
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(rf(i / segs)).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Where a ray from an ellipsoid's centre leaves its surface.
function onEllipsoid(c, r, dir, push = 0) {
  const d = new THREE.Vector3(...dir).normalize();
  const t = 1 / Math.sqrt((d.x / r[0]) ** 2 + (d.y / r[1]) ** 2 + (d.z / r[2]) ** 2);
  return new THREE.Vector3(c[0] + d.x * (t + push), c[1] + d.y * (t + push), c[2] + d.z * (t + push));
}

// Canvas textures, cached. Spheres map canvas rows to latitude, so:
// - gradTex(stops) on an unrotated body: back (top row) -> belly (bottom row);
// - barTex on a wing whose geometry was turned pole-forward: rows run front -> back.
const _tex = new Map();
function canvasTex(key, w, h, draw) {
  if (_tex.has(key)) return _tex.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  _tex.set(key, t);
  return t;
}

// webbed goose foot, flat, origin at its middle, toes toward +z
function webFootGeo(w, len, thick) {
  const s = new THREE.Shape();
  const hw = w / 2, heel = -len * 0.45, tip = len * 0.55;
  s.moveTo(0, heel);
  s.lineTo(hw * 0.35, heel + len * 0.12);
  s.lineTo(hw, tip * 0.88);
  s.quadraticCurveTo(hw * 0.62, tip * 0.62, hw * 0.42, tip * 0.78);
  s.lineTo(0, tip);
  s.lineTo(-hw * 0.42, tip * 0.78);
  s.quadraticCurveTo(-hw * 0.62, tip * 0.62, -hw, tip * 0.88);
  s.lineTo(-hw * 0.35, heel + len * 0.12);
  s.lineTo(0, heel);
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 3 });
  geo.rotateX(Math.PI / 2); geo.translate(0, thick / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

// the "!" over a goose that has spotted your ball
let _bang = null;
function bangSprite() {
  _bang ??= canvasTex('bang', 128, 256, (x, w, h) => {
    x.fillStyle = '#ff3b30'; x.font = 'bold 200px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('!', w / 2, h * 0.5);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _bang, depthTest: false, transparent: true }));
  s.scale.set(0.5, 1, 1); s.position.y = 1.7; s.visible = false;
  return s;
}

// ================================================================ breeds
export const GOOSE_BREEDS = ['embden', 'toulouse', 'canada'];
const GOOSE_SCALE = 1.15;

// Feather rows for the coat: overlapping scallops that run from the breast to
// the tail and down the neck, as paint (shadow under each edge) and relief.
const PLUMES = `
vec2 scallop(vec2 q) {               // x = 0..1 along the feather, y = distance inside its tip
  float r = floor(q.y), y = q.y - r;
  float xa = fract(q.x + 0.5 * mod(r - 1.0, 2.0)) - 0.5, tip = 0.1 + 0.62 * sqrt(max(0.0, 1.0 - 4.0 * xa * xa));
  if (y < tip) return vec2((1.0 + y) / 1.72, tip - y);
  float xb = fract(q.x + 0.5 * mod(r, 2.0)) - 0.5, tipb = 1.1 + 0.62 * sqrt(max(0.0, 1.0 - 4.0 * xb * xb));
  return vec2(y / 1.72, min(tipb - y, 1.0) + (y - tip < 0.22 ? -10.0 * (0.22 - (y - tip)) : 0.0));
}
vec2 plumes(vec3 p, out float fade) {
  float neck = smoothstep(NECK_Y - 0.03, NECK_Y + 0.03, p.y);
  vec2 b = vec2(atan(p.x, p.y - BODY_Y) * 3.2, -p.z * 13.0 + abs(p.x) * 4.0), n = vec2(atan(p.x, NECK_Z - p.z) * 2.55, -p.y * 24.0);
  vec2 q = neck > 0.5 ? n : b; float breast = smoothstep(0.13, 0.17, p.z) * (1.0 - neck);
  if (breast > 0.5) q = vec2(atan(p.x, p.z + 0.02) * 3.6, -p.y * 15.0); vec2 w = fwidth(q);
  fade = (1.0 - smoothstep(0.25, 0.7, max(min(w.x, 0.7), w.y))) * abs(neck * 2.0 - 1.0) * abs(breast * 2.0 - 1.0) * (1.0 - smoothstep(HEAD_Y - 0.1, HEAD_Y - 0.03, p.y));
  return scallop(q);
}`;
function plumage({ depth = 1, edge = null, edgeAmount = 0.6, pattern = '', y, neckY, neckZ, headY }) {
  if (!depth) return surface(0xffffff, { rough: 0.95, fuzz: 0.5, bump: 0.22, grain: 330, pattern });   // down, not feathers
  const m = surface(0xffffff, { rough: 0.86, fuzz: 0.34, glow: 0.07, pattern: `
    float edging = 1.0;
    ${pattern}
    float fade; vec2 pl = plumes(p, fade);
    float under = clamp(-pl.y / 2.2, 0.0, 1.0);
    col *= 1.0 - fade * ${depth.toFixed(2)} * (0.34 * under * under + 0.1 * (1.0 - pl.x));
    ${edge == null ? '' : `col = mix(col, HEX(${edge}), fade * edging * ${edgeAmount.toFixed(2)} * smoothstep(0.2, 0.06, abs(pl.y - 0.07)) * (1.0 - under));`}` });
  const paint = m.onBeforeCompile, key = m.customProgramCacheKey() + `|plumes|${[depth, y, neckY, neckZ, headY]}`;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    paint(s);
    s.fragmentShader = `#define BODY_Y ${y.toFixed(3)}\n#define NECK_Y ${neckY.toFixed(3)}\n#define NECK_Z ${neckZ.toFixed(3)}\n#define HEAD_Y ${headY.toFixed(3)}\n` + s.fragmentShader
      .replace('void main() {', PLUMES + '\nvoid main() {')
      .replace('#include <normal_fragment_maps>', `{ float fade; vec2 pl = plumes(vRest, fade); float h = pl.x * 0.012 * ${depth.toFixed(2)};
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 g = sign(det) * (clamp(dFdx(h), -0.004, 0.004) * r1 + clamp(dFdy(h), -0.004, 0.004) * r2); normal = normalize(abs(det) * normal - g * fade * 0.7); }`);
  };
  return m;
}
// Eyes are painted by direction from the ball's centre, so the pupil is round at any mesh density.
const eyeball = ({ at: [x, y, z], iris, pupil = 0.9, ring = 0.3, look = [0.64, -0.03, 0.76], rim = 0x1a1210, glint = 0.975, milky = false, lid = null }) => surface(0xffffff, { rough: 0.16, fuzz: 0, glow: 0.22, pattern: `
  vec3 d = normalize(vec3(abs(p.x) - ${x.toFixed(4)}, p.y - ${y.toFixed(4)}, p.z - ${z.toFixed(4)})); float a = dot(d, normalize(vec3(${look.map(v => v.toFixed(3)).join(', ')})));
  vec3 ir = HEX(${iris}) * (0.65 + 0.6 * smoothstep(${ring.toFixed(2)}, ${pupil.toFixed(2)}, a));
  col = mix(HEX(${rim}), ir, smoothstep(${ring.toFixed(3)} - 0.03, ${ring.toFixed(3)} + 0.03, a));
  col = mix(col, vec3(0.006), smoothstep(${pupil.toFixed(3)} - 0.012, ${pupil.toFixed(3)} + 0.012, a));
  ${milky ? 'if (p.x < 0.0) col = mix(vec3(0.62, 0.7, 0.72), vec3(0.35, 0.42, 0.45), smoothstep(0.9, 0.97, a));' : ''}
  float shut = 0.0; ${lid == null ? '' : `float cut = d.y + 0.5 * d.z - 0.2 * abs(d.x) - 0.42; shut = smoothstep(-0.02, 0.02, cut); col *= 1.0 - 0.7 * smoothstep(-0.3, 0.0, cut); col = mix(col, HEX(${lid}) * (0.75 + 0.5 * cut), shut);`}
  col += vec3(7.0) * (1.0 - shut) * smoothstep(${glint.toFixed(3)}, ${(glint + 0.012).toFixed(3)}, dot(d, normalize(vec3(sign(p.x) * 0.12 + 0.62, 0.32, 0.72))));` });
// The bite line, the nostrils and the nail, painted on the beak.
const horny = ({ head: [, y, z], line = 0x5a2208, bite = 1, teeth = 1, len = 1, nail = null, size = 1, extra = '' }) => surface(0xffffff, { rough: 0.42, fuzz: 0.18, pattern: `
  vec3 b = (p - vec3(0.0, ${y.toFixed(3)}, ${z.toFixed(3)})) / ${size.toFixed(3)}; b.z = b.z < 0.075 ? b.z : 0.075 + (b.z - 0.075) / ${len.toFixed(2)};
  if (b.z > 0.04 && b.y > -0.2) {
    float lip = -0.037 - 0.012 * smoothstep(0.1, 0.24, b.z) + 0.02 * smoothstep(0.12, 0.07, b.z) + ${(0.0016 * teeth).toFixed(4)} * sin(b.z * 520.0) * smoothstep(0.21, 0.17, b.z);
    float w = max(fwidth(b.y), 0.0012);
    col = mix(col, HEX(${line}) * 0.5, ${bite.toFixed(2)} * (1.0 - smoothstep(0.0016, 0.0016 + w * 1.5, abs(b.y - lip))) * step(b.z, 0.232));
    col *= 1.0 - 0.25 * smoothstep(lip, lip - 0.01, b.y);
    vec2 n = (vec2(b.z - 0.128, b.y + 0.002) * mat2(0.96, -0.28, 0.28, 0.96)) / vec2(0.014, 0.0055);
    col = mix(col, HEX(${line}) * 0.35, 1.0 - smoothstep(0.7, 1.1, length(n)));
    ${nail == null ? '' : `col = mix(col, HEX(${nail}), smoothstep(0.218, 0.226, b.z) * step(lip, b.y));`}
    ${extra}
  }` });

const _forms = new Map();
/** Everything one kind of goose shares: baked model, materials, joint chain. */
function form(name) {
  if (_forms.has(name)) return _forms.get(name);
  const F = FORMS[name], M = model(F.model ?? 'goose-' + name), at = Object.fromEntries(M.bones), feathers = surface(0xffffff, { rough: 0.82, fuzz: 0.3, glow: 0.07, ...F.feathers });
  feathers.side = THREE.DoubleSide;
  const f = { M, at: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, new THREE.Vector3(...v)])), F,
    mats: { coat: plumage({ y: at.body[1], neckY: at.neck1[1] + 0.02, neckZ: at.neck3[2], headY: at.skull[1], ...F.coat }), feathers, horn: horny({ head: at.skull, size: F.size, ...F.beak }), eyes: eyeball({ at: at.eye, ...F.eye }) } };
  _forms.set(name, f); return f;
}
const FORMS = {
  embden: {
    size: 1.1, coat: { depth: 1.2, pattern: 'col = mix(HEX(0xfcf8f0), HEX(0xe9dfce), smoothstep(0.55, 0.2, p.y));' },
    eye: { iris: 0xf0a818, lid: 0xd9c9b4 }, beak: { nail: 0xffb468 }, carry: [0, 0.5, 0.362] },
  toulouse: {
    size: 1.2, coat: { depth: 1.1, edge: 0xc9c2b6, edgeAmount: 0.55, pattern: `
      vec3 back = HEX(0x5c5854), front = HEX(0x8f8a83), pale = HEX(0xf1ece2);
      col = mix(front, back, smoothstep(0.2, -0.12, p.z) * smoothstep(0.42, 0.56, p.y));
      col = mix(col, pale, smoothstep(0.02, -0.04, p.y - 0.36 + max(0.0, p.z) * 0.55 + sin(atan(p.x, p.z) * 14.0) * 0.012 - smoothstep(-0.2, -0.45, p.z) * 0.13));
      col *= mix(1.0, 0.78, smoothstep(1.0, 1.12, p.y));` },
    eye: { iris: 0x6b3a14, rim: 0xe07a22, ring: 0.4, lid: 0x6a645d }, beak: { nail: 0xe8c9a8 }, carry: [0, 0.49, 0.39] },
  canada: {
    size: 1.02, coat: { depth: 1.1, edge: 0xd8c6a8, edgeAmount: 0.5, pattern: `
      vec3 back = HEX(0x6b523c), side = HEX(0x9a7d60), pale = HEX(0xe9dfca), ink = HEX(0x2f2c33);
      col = mix(side, back, smoothstep(0.45, 0.6, p.y)); col = mix(col, HEX(0xd9caaf), smoothstep(0.16, 0.3, p.z)); col = mix(col, pale, smoothstep(0.42, 0.34, p.y + max(0.0, p.z) * 0.1));
      col = mix(col, HEX(0xfaf6ee), smoothstep(-0.33, -0.36, p.z));
      float w = max(fwidth(p.y), 0.003); float sock = smoothstep(-w, w, p.y - 0.735 + (p.z - 0.26) * 0.25 + 0.012 * sin(atan(p.x, p.z - 0.26) * 9.0)); col = mix(col, ink, sock); edging = 1.0 - sock;
      vec2 c = vec2((p.z - 0.385) / 0.047, (p.y - 1.235 - (0.385 - p.z) * 0.55) / 0.056); float cheek = length(c) + 0.05 * sin(atan(c.y, c.x) * 7.0), cw = max(fwidth(cheek), 0.03);
      col = mix(col, HEX(0xf7f2e8), 1.0 - smoothstep(1.0 - cw, 1.0 + cw, cheek));` },
    eye: { iris: 0xc8681c, rim: 0x3a2c22, ring: 0.42, lid: 0x57504b }, beak: { line: 0x000000 }, carry: [0, 0.5, 0.36] },
  boss: {
    size: 1.15, coat: { depth: 1.3, pattern: `
      col = mix(HEX(0xf6f0e6), HEX(0xcfc3b2), smoothstep(0.6, 0.2, p.y)); col = mix(col, HEX(0xb9ab9a), 0.5 * smoothstep(0.1, -0.35, p.z) * smoothstep(0.5, 0.7, p.y));
      { float up = p.y - 1.175, on = step(p.x, -0.035) * smoothstep(0.088, 0.075, abs(up + 0.012)), seam = abs(p.z - 0.505 - up * 0.45 - 0.003 * sin(up * 110.0));
        col = mix(col, HEX(0xd98a7c), on * smoothstep(0.0125, 0.007, seam)); col = mix(col, HEX(0x8c3b36), on * smoothstep(0.005, 0.0025, seam)); }
      { vec3 a = p - vec3(0.09, 0.62, 0.42); float along = a.y + a.x * 0.7, across = a.x - a.y * 0.7, on = step(0.3, p.z) * smoothstep(0.1, 0.09, abs(along));
        col = mix(col, HEX(0xd98a7c), on * smoothstep(0.013, 0.007, abs(across))); col = mix(col, HEX(0x8c3b36), on * smoothstep(0.005, 0.0025, abs(across)));
        col = mix(col, HEX(0x6e2c2a), on * smoothstep(0.03, 0.026, abs(across)) * smoothstep(0.005, 0.003, abs(fract(along * 28.0) - 0.5) / 28.0)); }` },
    eye: { iris: 0xff6a1a, milky: true, lid: 0xd2c1ad }, beak: { nail: 0x8a4a20 }, carry: [0, 0.49, 0.39], crown: [0, 0.636, 0.025] },
  gosling: {
    model: 'gosling', size: 1.75, coat: { depth: 0, pattern: `
      col = mix(HEX(0xffd95e), HEX(0xffeaa0), smoothstep(0.5, 0.25, p.y)); float cap = smoothstep(0.02, 0.1, p.y - 0.85 + p.z * 0.3) + smoothstep(0.06, -0.12, p.z) * smoothstep(0.38, 0.52, p.y);
      col = mix(col, HEX(0xa8903a), 0.75 * clamp(cap, 0.0, 1.0));`, }, feathers: { fuzz: 0.55 },
    eye: { iris: 0x2a1a10, rim: 0x120c08, ring: 0.2, pupil: 0.7, glint: 0.955 }, beak: { bite: 0.35, teeth: 0, len: 0.5 }, carry: [0, 0.5, 0.36] },
};

// How neckPivot's rotation is shared down the chain, as a running total (1 = all
// of it). Bending forward starts low, so the goose reaches down to the grass and
// the head levels out; leaning back starts high, like a recoil.
const DOWN = [1.35, 1.6, 1.5, 1.25, 1], BACK = [0.55, 0.95, 1.2, 1.15, 1], TURN = [0.2, 0.45, 0.7, 0.9, 1];
const CHAIN = ['neck1', 'neck2', 'neck3', 'neck4', 'head'];
const LEG_TOP = 0.33, FOOT_Z = 0.06, STEP = 0.08;     // FOOT_Z and STEP are the caller's: footL.position.z = 0.06 +- 0.08
const OPEN = { L: new THREE.Quaternion(), R: new THREE.Quaternion() };
{ // an open wing: its outer face turns up, its tip turns out, its top edge trails
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0));
  OPEN.L.setFromRotationMatrix(m); OPEN.R.set(OPEN.L.x, -OPEN.L.y, -OPEN.L.z, OPEN.L.w);
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _eu = new THREE.Euler(), _down = new THREE.Vector3(0, -1, 0), _Z = new THREE.Vector3(0, 0, 1), _X = new THREE.Vector3(1, 0, 0);
const clamp01 = x => Math.min(1, Math.max(0, x));

class GooseRig {
  constructor(g, breed) {
    this.g = g; this.breed = breed; this.form = null; this.skin = null; this.open = 0; this.last = 0; this.wob = 0; this.lift = 0; this.lod = 0; this.crown = null;
    this.sphere = new THREE.Sphere();
    this.j = Object.fromEntries(['neck1', 'neck2', 'neck3', 'neck4', 'head', 'wingL', 'midL', 'tipL', 'wingR', 'midR', 'tipR', 'shinL', 'shinR', 'footL', 'footR', 'skull', 'eye'].map(n => [n, new THREE.Object3D()]));
    const { j } = this, u = g.userData; j.body = u.body; j.pivot = u.neckPivot; u.neckPivot.add(j.head);
    for (const s of ['L', 'R']) { u.body.add(j['wing' + s]); j['wing' + s].add(j['mid' + s], j['tip' + s]); g.add(j['shin' + s], j['foot' + s]); }
    g.add(j.neck1, j.neck2, j.neck3, j.neck4);
  }
  formOf() {
    const { g, breed } = this;
    if (g.scale.x < GOOSE_SCALE * 0.7) return 'gosling';
    this.crown = g.userData.neckPivot.children.find(o => o.name === 'BossCrown') ?? null;
    return this.crown ? 'boss' : breed;
  }
  /** Put on a form's meshes. Joints go to its bind pose first; the caller's pose follows straight after. */
  wear(name) {
    this.form = name; const { g, j } = this, u = g.userData, f = form(name), { at } = f; this.f = f;
    if (this.skin) { for (const m of Object.values(this.skin.parts)) g.remove(m); this.skin.skeleton.dispose(); }
    const posed = [j.body.rotation.z, j.pivot.rotation.clone()];
    for (const o of Object.values(j)) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); }
    j.body.position.copy(at.body); j.pivot.position.copy(at.pivot); j.head.position.copy(at.head).sub(at.pivot);
    for (const n of ['neck1', 'neck2', 'neck3', 'neck4', 'shinL', 'shinR', 'footL', 'footR']) j[n].position.copy(at[n]);
    for (const s of ['L', 'R']) { j['wing' + s].position.copy(at['wing' + s]).sub(at.body); for (const k of ['mid', 'tip']) j[k + s].position.copy(at[k + s]).sub(at['wing' + s]); }
    this.skin = attachModel(f.M.name, g, j, f.mats);
    j.body.rotation.z = posed[0]; j.pivot.rotation.copy(posed[1]);
    for (const m of Object.values(this.skin.parts)) { m.frustumCulled = true; m.boundingSphere = this.sphere; }
    this.skin.parts.eyes.castShadow = false;
    this.skin.parts.coat.onBeforeRender = (r, s, cam) => this.pickLod(cam);
    this.lod = 0;
    u.carry.position.set(...f.F.carry);
    if (this.crown && f.F.crown) this.crown.position.set(...f.F.crown);
  }
  /** Swap meshes by how tall the goose stands on screen, with some slack so it never flickers. */
  pickLod(cam) {
    const tall = 1.5 * this.g.scale.x * cam.projectionMatrix.elements[5] / Math.max(0.1, _v.setFromMatrixPosition(cam.matrixWorld).distanceTo(this.sphere.center));
    const lod = tall < (this.lod ? 0.24 : 0.2) ? 1 : 0;
    if (lod !== this.lod) { this.lod = lod; this.skin.setLod(lod); }
  }
  pose() {
    const u = this.g.userData, { j, f: { at, F } } = this, now = performance.now() / 1000, dt = Math.min(0.1, now - this.last); this.last = now;
    const aim = u.neckPivot.rotation, dip = clamp01(aim.x / 1.4);
    // the body tips forward to help a long reach
    u.body.rotation.x = dip * dip * 0.3; u.body.updateMatrix();
    // ---- neck
    const p = _w.copy(at.neck1).sub(at.body).applyMatrix4(u.body.matrix), share = aim.x > 0 ? DOWN : BACK;
    for (let i = 0; i < 5; i++) {
      const k = i / 4, q = i < 4 ? j[CHAIN[i]].quaternion : _qa;
      q.setFromEuler(_eu.set(i < 4 ? aim.x * share[i] : aim.x, aim.y * TURN[i], aim.z * TURN[i])).premultiply(_qb.copy(u.body.quaternion).slerp(_qi, i < 4 ? 0.25 + k * 0.75 : 1));
      if (i < 4) { j[CHAIN[i]].position.copy(p); p.add(_v.copy(at[CHAIN[i + 1]]).sub(at[CHAIN[i]]).applyQuaternion(q)); }
      else u.neckPivot.position.copy(p).sub(_v.copy(at.head).sub(at.pivot).applyQuaternion(q));
    }
    // ---- wings: the caller's flap is an angle that beats against zero; holding its
    // recent peak keeps the wing spread while it beats
    const flap = clamp01(Math.max(Math.abs(u.wingL.rotation.z), Math.abs(u.wingR.rotation.z)) / 0.9);
    this.open = Math.max(flap, this.open * Math.exp(-dt / 0.22)); if (this.open < 0.004) this.open = 0;
    const open = Math.min(1, this.open * 1.25), spread = open * open * (3 - 2 * open), beat = this.open ? (flap / this.open) * 1.25 - 0.4 : 0;
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const w = j['wing' + s];
      w.quaternion.copy(_qi).slerp(OPEN[s], spread * 0.92).premultiply(_qa.setFromAxisAngle(_Z, k * beat * spread));
      w.position.copy(at['wing' + s]).sub(at.body); w.position.y += spread * 0.05; w.scale.set(1, 1 + spread * 0.6, 1 + spread * 0.35);
      j['mid' + s].rotation.set(-spread * 0.1, 0, 0); j['tip' + s].rotation.set(spread * 0.22, 0, k * spread * beat * -0.2);
      j['mid' + s].position.copy(at['mid' + s]).sub(at['wing' + s]).z -= 0; j['tip' + s].position.copy(at['tip' + s]).sub(at['wing' + s]).z -= spread * 0.03;
    }
    // ---- legs: the foot that is moving forward lifts
    const step = (u.footL.position.z - FOOT_Z) / STEP, wob = step || Math.sin(u.legL.rotation.x) * 1.6, rate = dt > 0 ? (wob - this.wob) / dt : 0; this.wob = wob;
    this.lift += (clamp01(Math.abs(rate) / 4) * Math.sign(rate) - this.lift) * Math.min(1, dt * 30);
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const foot = j['foot' + s], shin = j['shin' + s], z = k * wob, up = clamp01(k * this.lift) * Math.max(0, 1 - z * z) * 0.075;
      foot.position.copy(at['foot' + s]); foot.position.z += z * STEP * 1.2; foot.position.y += up; foot.rotation.x = up * 7;
      shin.position.copy(at['shin' + s]);
      _v.copy(foot.position).sub(shin.position); const len = _v.length(); shin.quaternion.setFromUnitVectors(_down, _v.divideScalar(len)); shin.scale.y = len / (at['shin' + s].y - at['foot' + s].y);
    }
  }
  update() {
    const want = this.formOf(); if (want !== this.form) this.wear(want);
    this.pose();
    const { g } = this; g.updateWorldMatrix(true, false);
    this.sphere.center.set(0, 0.6, 0.05).applyMatrix4(g.matrixWorld); this.sphere.radius = 1.15 * g.matrixWorld.getMaxScaleOnAxis();
  }
}

/** A goose of the given breed: feet at the origin, facing +Z, root scale 1.15. */
export function buildGooseBreed(breed = 'embden') {
  const kind = GOOSE_BREEDS.includes(breed) ? breed : 'embden';
  const g = new THREE.Group(); g.name = 'Goose:' + kind; g.scale.setScalar(GOOSE_SCALE);
  const body = group(g, 0, 0.5, 0), neckPivot = group(g, 0, 0.62, 0.35), wingL = group(g), wingR = group(g), legL = group(g), legR = group(g);
  const footL = group(g, 0, 0, FOOT_Z), footR = group(g, 0, 0, FOOT_Z), carry = group(neckPivot, 0, 0.5, 0.36), alert = bangSprite(); g.add(alert);
  g.userData = { body, neckPivot, wingL, wingR, legL, legR, footL, footR, carry, alert };
  const rig = new GooseRig(g, kind), plain = g.updateMatrixWorld; let busy = false;
  g.updateMatrixWorld = function (force) {
    if (!busy) { busy = true; try { rig.update(); } finally { busy = false; } }   // attachModel updates matrices itself while a form goes on
    plain.call(this, force);
  };
  g.addEventListener('removed', () => rig.skin?.skeleton.dispose());              // only the bone texture is this goose's own
  return g;
}

// ================================================================ the tree monster goose
// Dimensions in metres. Hips at y = 1.0, shoulders ~2.0, head top ~3.0.
const MON = { hipY: 1.0, hipX: 0.34, T: 0.48, S: 0.42, ankle: 0.1, UA: 0.62, FA: 0.58 };
const FUR = [0xffffff, 0xf6f8fb, 0xedf1f7, 0xe2e8f1];
const FUR_CORE = 0xd6dde8;

// shaggy clumped fur: a core ellipsoid plus low-poly tufts drooping off its surface
function fur(B, c, rad, { n = 40, tuft = 0.12, len = 0.22, droop = 0.8, seed = 1, below = -2 } = {}) {
  const ico = new THREE.IcosahedronGeometry(1, 1);
  B.add(ico, M(c[0], c[1], c[2], 0, 0, 0, rad[0], rad[1], rad[2]), FUR_CORE);
  const R = rng(seed), d = new THREE.Vector3(), nrm = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    d.set(s * Math.cos(a), u, s * Math.sin(a));
    if (d.y < below) continue;
    const p = new THREE.Vector3(c[0] + d.x * rad[0], c[1] + d.y * rad[1], c[2] + d.z * rad[2]);
    nrm.set(d.x / rad[0], d.y / rad[1], d.z / rad[2]).normalize();
    // a lock of fur lying flat on the body, its tip hanging down
    dir.copy(nrm).multiplyScalar(0.55); dir.y -= droop * (1 - Math.max(0, nrm.y) * 0.9);
    dir.x += (R() - 0.5) * 0.35; dir.z += (R() - 0.5) * 0.35; dir.normalize();
    const h = len * (0.75 + R() * 0.6), w = tuft * (0.9 + R() * 0.5);
    const zx = nrm.clone().addScaledVector(dir, -nrm.dot(dir));
    if (zx.lengthSq() < 1e-4) zx.set(0, 0, 1);
    zx.normalize();
    const xx = new THREE.Vector3().crossVectors(dir, zx);
    const m = new THREE.Matrix4().makeBasis(xx, dir, zx).multiply(new THREE.Matrix4().makeScale(1, 1, 0.55));
    m.setPosition(p.clone().addScaledVector(nrm, w * 0.12).addScaledVector(dir, h * 0.32));
    B.add(new THREE.ConeGeometry(w, h, 5, 1), m, FUR[Math.floor(R() * FUR.length)]);
  }
}

// a big orange goose-hand, built for side s (+1 = left, at +x); palm faces the body
function buildHand(parent, s, skin) {
  const hand = group(parent, 0, 0, 0);
  const palmB = new Builder();
  palmB.add(sph(1, 12, 10), M(0, -0.13, 0, 0, 0, 0, 0.085, 0.16, 0.15), 0xff9a2e);
  palmB.add(sph(1, 10, 8), M(0, -0.25, 0, 0, 0, 0, 0.05, 0.06, 0.15), 0xff9228);   // webbing between the fingers
  // furry cuff over the wrist
  fur(palmB, [0, 0.0, 0], [0.12, 0.08, 0.15], { n: 14, tuft: 0.07, len: 0.12, droop: 0.8, seed: 40 + s });
  mesh(palmB.build(), skin, hand);
  const fingers = [];
  for (const [z, len] of [[-0.095, 0.17], [0, 0.2], [0.095, 0.17]]) {
    const f = group(hand, 0, -0.25, z);
    const fb = new Builder();
    fb.add(new THREE.CapsuleGeometry(0.048, len, 3, 8), M(0, -len / 2 - 0.02, 0), 0xff9a2e);
    fb.add(sph(0.03, 8, 6), M(0, -len - 0.06, 0.0, 0, 0, 0, 1, 0.7, 1), 0x3b2a22);   // a stubby claw
    mesh(fb.build(), skin, f);
    fingers.push(f);
  }
  const thumb = group(hand, -s * 0.03, -0.1, 0.13);
  const tb = new Builder();
  tb.add(new THREE.CapsuleGeometry(0.045, 0.12, 3, 8), M(0, -0.08, 0.02), 0xff9a2e);
  tb.add(sph(0.028, 8, 6), M(0, -0.17, 0.035, 0, 0, 0, 1, 0.7, 1), 0x3b2a22);
  mesh(tb.build(), skin, thumb);
  thumb.rotation.x = 0.6;
  hand.userData = { fingers, thumb, s };
  return hand;
}

export function buildMonsterGoose() {
  const g = new THREE.Group(); g.name = 'MonsterGoose';
  const furMat = mat(0xffffff, { vc: true, flat: true, rough: 1, glow: 0 }); furMat.emissive.setHex(0x464b58);
  const skin = mat(0xffffff, { vc: true, rough: 0.55, glow: 0 }); skin.emissive.setHex(0x3a1c06);
  const feather = mat(0xffffff, { vc: true, rough: 0.8, glow: 0 }); feather.emissive.setHex(0x3a3c40);
  const rig = group(g);   // posed by animateMonsterGoose (hop, shake); g itself is main.js's

  // ---- body: the torso pivots at the hips
  const body = group(rig, 0, MON.hipY, 0);
  const tb = new Builder();
  fur(tb, [0, 0.42, 0.06], [0.6, 0.6, 0.52], { n: 70, seed: 1, tuft: 0.15, len: 0.28 });        // pot belly
  fur(tb, [0, 0.92, 0.0], [0.7, 0.42, 0.5], { n: 60, seed: 2, tuft: 0.15, len: 0.26 });         // chest + shoulders
  fur(tb, [0, 1.04, -0.14], [0.52, 0.34, 0.38], { n: 30, seed: 3, tuft: 0.14, len: 0.24 });     // the hulking back hump
  fur(tb, [0, 0.08, -0.02], [0.5, 0.26, 0.42], { n: 30, seed: 4, tuft: 0.14, len: 0.3, droop: 0.9 }); // hips: a shaggy skirt
  // a perky goose tail on the bum
  for (const [a, y] of [[-0.45, 0.32], [0, 0.36], [0.45, 0.32]]) {
    const f = new THREE.ConeGeometry(0.09, 0.42, 5); f.translate(0, 0.21, 0);
    tb.add(f, M(a * 0.18, y, -0.52, -0.9, 0, -a, 1, 1, 0.4), 0xf6f7f9);
  }
  mesh(tb.build(), furMat, body);

  // ---- neck and head
  const neck = group(body, 0, 1.2, 0.14); neck.rotation.x = 0.12;
  const nb = new Builder();
  fur(nb, [0, 0.2, 0.02], [0.27, 0.34, 0.27], { n: 36, seed: 5, tuft: 0.11, len: 0.2, droop: 0.4 });
  mesh(nb.build(), furMat, neck);
  const gulp = mesh(sph(0.11, 10, 8), feather, neck, 0, 0.3, 0.25);   // the lump of a swallowed ball
  gulp.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gulp.geometry.attributes.position.count * 3).fill(0.95), 3));
  gulp.visible = false;

  const head = group(neck, 0, 0.44, 0.06);
  const HC = [0, 0.08, 0.04], HR = [0.23, 0.22, 0.29];
  const hb = new Builder();
  hb.add(sph(1, 18, 14), M(...HC, 0, 0, 0, ...HR), 0xffffff);
  hb.add(sph(1, 12, 10), M(0, 0.0, 0.15, 0, 0, 0, 0.19, 0.15, 0.2), 0xf7f8fa);                  // jowls
  for (const [a, h] of [[-0.35, 0.16], [0, 0.22], [0.4, 0.15]]) {                                // the cowlick
    const f = new THREE.ConeGeometry(0.035, h, 4); f.translate(0, h / 2, 0);
    hb.add(f, M(a * 0.06, 0.27, -0.02 + a * 0.02, -0.35, 0, -a), 0xffffff);
  }
  mesh(hb.build(), feather, head);

  // beady angry eyes
  const eyeB = () => { const b = new Builder(); b.add(sph(0.058, 12, 10), null, 0x0b0b0e); b.add(sph(0.018, 6, 5), M(0.014, 0.024, 0.045), 0xffffff); return b.build(); };
  const eyeMat = mat(0xffffff, { vc: true, rough: 0.2, glow: 0 });
  const eyeL = mesh(eyeB(), eyeMat, head); eyeL.position.copy(onEllipsoid(HC, HR, [0.55, 0.12, 0.8], -0.022));
  const eyeR = mesh(eyeB(), eyeMat, head); eyeR.position.copy(onEllipsoid(HC, HR, [-0.55, 0.12, 0.8], -0.022));
  eyeR.scale.x = -1;
  // the unibrow: one thick V, low in the middle
  const browPts = [[0.85, 0.62, 0.55], [0.5, 0.42, 0.85], [0.18, 0.3, 1], [0, 0.26, 1], [-0.18, 0.3, 1], [-0.5, 0.42, 0.85], [-0.85, 0.62, 0.55]]
    .map(d => onEllipsoid(HC, HR, d, 0.012).toArray());
  const brow = group(head, 0, 0, 0);
  mesh(taperTube(browPts, u => 0.022 + 0.016 * Math.sin(u * Math.PI), 18, 7), mat(0x3a3d48, { rough: 1, glow: 0.05 }), brow);

  // the beak: two mandibles hinged at the mouth corner, with goose "teeth"
  const ORANGE = 0xff8a1e, TOOTH = 0xfff4d6;
  const beakTop = group(head, 0, 0.0, 0.25);
  const bt = new Builder();
  const upper = new THREE.ConeGeometry(0.17, 0.52, 12); upper.rotateX(Math.PI / 2);
  bt.add(upper, M(0, 0.035, 0.22, 0, 0, 0, 1, 0.46, 1), ORANGE);
  bt.add(sph(0.035, 8, 6), M(0, 0.03, 0.43, 0, 0, 0, 1, 0.45, 1.3), 0xe0701a);                     // the nail at the tip
  for (const s of [1, -1]) bt.add(sph(0.018, 6, 4), M(s * 0.05, 0.085, 0.1, 0, 0, 0, 1, 0.5, 1.6), 0x5a2a08);   // nostrils
  for (let i = 0; i < 6; i++) {
    const z = 0.04 + i * 0.06, r = 0.17 * (0.48 - z) / 0.52 * 0.88;
    for (const s of [1, -1]) { const t = new THREE.ConeGeometry(0.019, 0.05, 4); t.rotateX(Math.PI); bt.add(t, M(s * r, -0.02, z), TOOTH); }
  }
  mesh(bt.build(), skin, beakTop);
  const beakBottom = group(head, 0, -0.03, 0.25);
  const bb = new Builder();
  const lower = new THREE.ConeGeometry(0.14, 0.44, 12); lower.rotateX(Math.PI / 2);
  bb.add(lower, M(0, -0.045, 0.18, 0, 0, 0, 1, 0.36, 1), 0xf47f18);
  bb.add(sph(1, 10, 8), M(0, -0.01, 0.12, 0, 0, 0, 0.1, 0.035, 0.2), 0x8a1f2a);                   // mouth
  bb.add(sph(1, 10, 8), M(0, 0.0, 0.14, 0, 0, 0, 0.07, 0.03, 0.14), 0xff8aa0);                    // tongue
  for (let i = 0; i < 5; i++) {
    const z = 0.04 + i * 0.065, r = 0.14 * (0.4 - z) / 0.44 * 0.85;
    for (const s of [1, -1]) bb.add(new THREE.ConeGeometry(0.016, 0.04, 4), M(s * r, -0.01, z), TOOTH);
  }
  mesh(bb.build(), skin, beakBottom);
  const mouth = group(beakBottom, 0, 0.02, 0.14);   // where an eaten ball sits

  // ---- arms
  const mkArm = s => {
    const arm = group(body, s * 0.66, 0.98, -0.02);
    const ub = new Builder();
    fur(ub, [0, -0.04, 0], [0.24, 0.2, 0.24], { n: 18, seed: 10 + s, tuft: 0.12, len: 0.22 });    // shoulder
    fur(ub, [0, -0.32, 0], [0.19, 0.34, 0.19], { n: 34, seed: 12 + s, tuft: 0.11, len: 0.22 });
    mesh(ub.build(), furMat, arm);
    const elbow = group(arm, 0, -MON.UA, 0);
    const fb = new Builder();
    fur(fb, [0, -0.27, 0], [0.18, 0.33, 0.18], { n: 34, seed: 14 + s, tuft: 0.11, len: 0.24 });
    fur(fb, [0, -0.5, 0], [0.16, 0.1, 0.16], { n: 16, seed: 16 + s, tuft: 0.08, len: 0.2, droop: 1.2 });   // shaggy cuff
    mesh(fb.build(), furMat, elbow);
    const hand = buildHand(group(elbow, 0, -MON.FA, 0), s, skin);
    arm.userData = { elbow, hand };
    return arm;
  };
  const armL = mkArm(1), armR = mkArm(-1);
  const handL = armL.userData.hand, handR = armR.userData.hand;
  const carry = group(handR, 0.09, -0.2, 0.05);    // between the palm and the curled fingers

  // ---- legs: hip -> knee -> ankle -> a huge flat webbed foot
  const mkLeg = s => {
    const leg = group(rig, s * MON.hipX, MON.hipY, 0);
    const lb = new Builder();
    fur(lb, [0, -0.22, 0], [0.27, 0.33, 0.27], { n: 36, seed: 20 + s, tuft: 0.13, len: 0.24 });
    mesh(lb.build(), furMat, leg);
    const knee = group(leg, 0, -MON.T, 0);
    const kb = new Builder();
    fur(kb, [0, -0.2, 0], [0.22, 0.25, 0.22], { n: 34, seed: 22 + s, tuft: 0.12, len: 0.22, droop: 0.9, below: -0.4 });
    fur(kb, [0, -0.3, 0.02], [0.23, 0.08, 0.25], { n: 18, seed: 24 + s, tuft: 0.1, len: 0.16, droop: 0.6 });   // bell-bottoms
    mesh(kb.build(), furMat, knee);
    const foot = group(knee, 0, -MON.S, 0);
    const ftb = new Builder();
    ftb.add(webFootGeo(0.56, 0.86, 0.07), M(0, -MON.ankle + 0.035, 0.22), 0xff8a1e);
    for (const [x, z] of [[0.27, 0.58], [0, 0.69], [-0.27, 0.58]]) ftb.add(sph(0.045, 8, 6), M(x, -MON.ankle + 0.05, z, 0, 0, 0, 1, 0.6, 1.3), 0x3b2a22);
    ftb.add(sph(1, 10, 8), M(0, -0.04, 0.02, 0, 0, 0, 0.14, 0.07, 0.17), 0xf47f18);   // ankle knob under the fur
    mesh(ftb.build(), skin, foot);
    leg.userData = { knee, foot };
    return leg;
  };
  const legL = mkLeg(1), legR = mkLeg(-1);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = {
    rig, body, neck, head, beakTop, beakBottom, mouth, brow, gulp,
    armL, armR, handL, handR, carry, legL, legR, eyeL, eyeR,
  };
  animateMonsterGoose(g, 0, { mode: 'idle' });
  return g;
}

// k at which the grab's hand is on the ground, the eat's ball drops into the
// beak, and the throw lets go
export const MONSTER_GRAB_PICK = 0.5;
export const MONSTER_EAT_SWALLOW = 0.42;
export const MONSTER_THROW_RELEASE = 0.56;

const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const seg = (k, a, b) => sm((k - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const arm = (fwd = 0.1, out = 0.16, bend = 0.3, curl = 0.35, twist = 0, wrist = 0) => ({ fwd, out, bend, curl, twist, wrist });
const leg = (fwd = 0, knee = 0.06, out = 0.04, toe = 0) => ({ fwd, knee, out, toe });

// state: { mode: 'idle'|'run'|'roar'|'grab'|'eat'|'dance'|'throw', speed (m/s, run), k (0..1: grab/eat/throw) }
export function animateMonsterGoose(g, t, state = { mode: 'idle' }) {
  const u = g.userData, mode = state.mode ?? 'idle', k = Math.min(1, Math.max(0, state.k ?? 0));
  const P = {
    hop: 0, lean: 0.1, sway: 0, twist: 0, breath: 0, shakeZ: 0, shakeY: 0,
    neck: 0.12, headX: 0, headY: 0, headZ: 0, gape: 0.04, upper: 0, brow: 1, browY: 0, blink: true, gulp: -1,
    aL: arm(), aR: arm(), lL: leg(), lR: leg(),
  };
  if (mode === 'idle') {
    const b = Math.sin(t * 1.5);
    P.breath = b; P.sway = Math.sin(t * 0.7) * 0.05; P.lean = 0.12 + b * 0.015;
    P.headY = Math.sin(t * 0.43) * 0.45; P.headX = Math.sin(t * 0.31) * 0.08; P.neck = 0.14 - b * 0.03;
    P.gape = 0.04 + Math.max(0, Math.sin(t * 0.9 - 1)) ** 8 * 0.25;   // the odd silent honk
    P.aL = arm(0.12 + Math.sin(t * 0.7 + 0.6) * 0.06, 0.2 + b * 0.03, 0.35, 0.35);
    P.aR = arm(0.12 + Math.sin(t * 0.7 + 0.9) * 0.06, 0.2 + b * 0.03, 0.35, 0.35);
    P.lL = leg(0.02, 0.12, 0.06); P.lR = leg(-0.02, 0.12, 0.06);
  } else if (mode === 'run') {
    const sp = Math.max(2, state.speed ?? 6), f = sp / 2.6, p = t * Math.PI * 2 * f, sw = Math.sin(p), cw = Math.cos(p);
    P.lean = 0.18 + Math.min(0.12, sp * 0.012); P.hop = Math.abs(cw) * 0.16; P.twist = sw * 0.16; P.sway = sw * 0.06;
    P.neck = 0.25; P.headX = -0.1 + Math.sin(p * 2) * 0.1; P.headY = -sw * 0.12;
    P.gape = 0.45 + Math.sin(p * 2) * 0.3; P.brow = 1.1;
    // SkiFree: both arms up over the head, flailing out of phase
    P.aL = arm(2.8 + sw * 0.3, 0.45 + Math.sin(p * 2 + 0.5) * 0.3, 0.55 + Math.sin(p + 1) * 0.4, 0.05, 0, Math.sin(p * 2) * 0.6);
    P.aR = arm(2.8 - sw * 0.3, 0.45 + Math.sin(p * 2 + 2.1) * 0.3, 0.55 - Math.sin(p + 1) * 0.4, 0.05, 0, -Math.sin(p * 2) * 0.6);
    const st = 0.75 + Math.min(0.25, sp * 0.02);
    P.lL = leg(sw * st, 0.2 + Math.max(0, cw) * 1.3, 0.05, -0.2);
    P.lR = leg(-sw * st, 0.2 + Math.max(0, -cw) * 1.3, 0.05, -0.2);
  } else if (mode === 'roar') {
    const sh = Math.sin(t * 47), sh2 = Math.sin(t * 39 + 1);
    P.lean = -0.14; P.shakeZ = sh * 0.025; P.shakeY = sh2 * 0.03; P.breath = 1;
    P.neck = 0.35; P.headX = -0.32 + sh2 * 0.03; P.headY = sh * 0.09; P.headZ = sh2 * 0.06;
    P.gape = 1; P.upper = 1; P.brow = 1.35; P.browY = -0.015; P.blink = false;
    P.aL = arm(2.15 + sh * 0.06, 0.95, 0.75, 0, 0.3, 0.3); P.aR = arm(2.15 - sh * 0.06, 0.95, 0.75, 0, 0.3, 0.3);
    P.lL = leg(0.05, 0.3, 0.22); P.lR = leg(-0.05, 0.3, 0.22);
  } else if (mode === 'grab') {
    const r = k < MONSTER_GRAB_PICK ? sm(k / MONSTER_GRAB_PICK) : 1 - seg(k, MONSTER_GRAB_PICK, 1);   // reach down, then scoop up
    const hold = seg(k, 0.44, 0.58), lift = seg(k, 0.55, 1);
    P.lean = mix(0.1, 1.2, r); P.neck = mix(0.12, 0.45, r); P.headX = mix(0, 0.55, r) - lift * 0.15;
    P.gape = 0.08 + r * 0.25 + lift * 0.3; P.brow = 1.2;
    P.aR = arm(mix(0.2, 1.45, r) + lift * 0.6, mix(0.15, -0.08, r), mix(0.3, 0.15, r) + lift * 1.45, 0.05 + hold * 0.8, 0, mix(0, -1.0, r) * (1 - lift));
    P.aL = arm(mix(0.1, 0.6, r), mix(0.2, 0.75, r), 0.6, 0.3);
    P.lL = leg(mix(0, 0.3, r), mix(0.1, 1.05, r), 0.12); P.lR = leg(mix(0, -0.1, r), mix(0.1, 0.8, r), 0.12);
  } else if (mode === 'eat') {
    const up = seg(k, 0, 0.32), drop = seg(k, 0.32, MONSTER_EAT_SWALLOW + 0.04), shut = seg(k, 0.46, 0.56), down = seg(k, 0.5, 0.75), pat = seg(k, 0.6, 0.75) * (1 - seg(k, 0.92, 1));
    P.lean = 0.1 - up * 0.2 + down * 0.15;
    P.neck = mix(0.12, -0.2, up) + down * 0.3; P.headX = mix(0, -1.0, up) * (1 - down) + Math.sin(k * 40) * 0.06 * shut * (1 - down);
    P.gape = mix(0.05, 1, up) * (1 - shut) + 0.05; P.upper = up * (1 - shut) * 0.6;
    P.gulp = shut > 0 ? seg(k, 0.5, 0.9) : -1; P.brow = mix(1, 0.4, down); P.browY = down * 0.02;
    P.blink = k < 0.6;
    P.aR = arm(mix(0.3, 2.45, up) - drop * 0.15 - down * 1.7, mix(0.1, -0.45, up) * (1 - down) + 0.15 * down, mix(1.2, 0.5, up) * (1 - down) + 0.4 * down, mix(0.8, 0.15, drop), 0, 0.3 * up);
    P.aL = arm(0.2 + pat * 0.7, 0.25 - pat * 0.25, 0.4 + pat * 1.1 + Math.sin(k * 60) * 0.25 * pat, 0.1);
    P.lL = leg(0.03, 0.1, 0.08); P.lR = leg(-0.03, 0.1, 0.08);
    if (k > 0.75) { const w = (k - 0.75) * 4; P.hop = Math.abs(Math.sin(w * Math.PI * 2)) * 0.05; P.headY = Math.sin(w * Math.PI * 2) * 0.12; }
  } else if (mode === 'dance') {
    const p = t * Math.PI * 2 * 1.1, s1 = Math.sin(p), beat = Math.abs(Math.sin(p));
    P.hop = beat * 0.22; P.lean = 0.02; P.sway = s1 * 0.16; P.twist = Math.sin(p * 0.5) * 0.35;
    P.neck = 0.1; P.headZ = s1 * 0.3; P.headX = -0.12 + Math.cos(p * 2) * 0.12; P.headY = Math.sin(p * 0.5) * 0.3;
    P.gape = 0.35 + 0.35 * Math.abs(Math.sin(p * 2)); P.brow = 0.25; P.browY = 0.035;
    const pump = Math.sin(p * 2);
    P.aL = arm(2.4 + pump * 0.35, 0.5 + s1 * 0.25, 1.2 - pump * 0.4, 0.8, 0, s1 * 0.5);
    P.aR = arm(2.4 - pump * 0.35, 0.5 - s1 * 0.25, 1.2 + pump * 0.4, 0.8, 0, -s1 * 0.5);
    P.lL = leg(Math.max(0, s1) * 0.8, 0.1 + Math.max(0, s1) * 1.5, 0.12, 0.2);
    P.lR = leg(Math.max(0, -s1) * 0.8, 0.1 + Math.max(0, -s1) * 1.5, 0.12, 0.2);
  } else if (mode === 'throw') {
    const wind = seg(k, 0, 0.42), whip = seg(k, 0.42, MONSTER_THROW_RELEASE + 0.06), fol = seg(k, MONSTER_THROW_RELEASE, 0.85), rec = seg(k, 0.85, 1);
    P.lean = 0.08 - wind * 0.28 + whip * 0.55 - rec * 0.2;
    P.twist = -wind * 0.45 + whip * 0.75 - rec * 0.2;
    P.neck = 0.12 + whip * 0.2; P.headX = -wind * 0.2 + whip * 0.25; P.headY = wind * 0.3 - whip * 0.4;
    P.gape = 0.1 + whip * (1 - fol) * 0.9 + fol * 0.3; P.brow = 1.3;
    P.aR = arm(mix(0.2, 3.45, wind) - whip * 1.9 - fol * 0.9 + rec * 0.3, mix(0.15, 0.35, wind) - whip * 0.3, mix(0.5, 1.5, wind) * (1 - whip) + 0.15, (1 - seg(k, MONSTER_THROW_RELEASE - 0.02, MONSTER_THROW_RELEASE + 0.02)) * 0.85, 0, wind * 0.5 - whip * 0.9);
    P.aL = arm(mix(0.1, 1.5, wind) - whip * 1.1, 0.3 + whip * 0.4, 0.3, 0.1);
    P.lL = leg(mix(0, 0.5, wind), 0.15 + wind * 0.25, 0.1); P.lR = leg(mix(0, -0.3, wind) - whip * 0.2, 0.2 + whip * 0.3, 0.08);
  }

  // ---- apply
  u.rig.rotation.set(0, P.shakeY, P.shakeZ);
  u.body.rotation.set(P.lean, P.twist, P.sway);
  u.body.scale.set(1 + P.breath * 0.015, 1 + P.breath * 0.02, 1 + P.breath * 0.025);
  u.neck.rotation.set(P.neck, 0, 0);
  u.head.rotation.set(P.headX, P.headY, P.headZ, 'YXZ');
  u.beakBottom.rotation.x = P.gape * 0.85;
  u.beakTop.rotation.x = -P.gape * 0.12 - P.upper * 0.22;
  u.brow.scale.set(1, P.brow, 1); u.brow.position.y = P.browY;
  const bl = P.blink && ((t * 0.29) % 1) < 0.04 ? 0.12 : 1;
  u.eyeL.scale.y = u.eyeR.scale.y = bl;
  u.gulp.visible = P.gulp >= 0;
  if (P.gulp >= 0) { u.gulp.position.set(0, mix(0.5, 0.02, P.gulp), 0.27 - P.gulp * 0.03); u.gulp.scale.setScalar(1 - P.gulp * 0.4); }
  for (const [a, A, s] of [[u.armL, P.aL, 1], [u.armR, P.aR, -1]]) {
    a.rotation.set(-A.fwd, s * A.twist, s * A.out);
    a.userData.elbow.rotation.set(-A.bend, 0, 0);
    const h = a.userData.hand;
    h.parent.rotation.set(A.wrist * 0.5, 0, s * A.wrist * 0.3);
    for (const f of h.userData.fingers) f.rotation.set(0, 0, -s * A.curl * 1.5);
    h.userData.thumb.rotation.set(0.6 + A.curl * 0.6, 0, s * A.curl * 0.5);
  }
  let reach = 0;
  for (const [l, L, s] of [[u.legL, P.lL, 1], [u.legR, P.lR, -1]]) {
    l.rotation.set(-L.fwd, 0, s * L.out);
    l.userData.knee.rotation.set(L.knee, 0, 0);
    l.userData.foot.rotation.set(L.fwd - L.knee + L.toe, 0, -s * L.out);   // keep the sole flat unless told otherwise
    reach = Math.max(reach, (MON.T * Math.cos(L.fwd) + MON.S * Math.cos(L.fwd - L.knee)) * Math.cos(L.out));
  }
  u.rig.position.y = reach - (MON.T + MON.S) + P.hop;    // the lowest foot stays on the ground
}

// ================================================================ boss crown
// crown: parent it to a goose's neckPivot (it sits on the head out of the box);
// aura: parent it to the goose root (a flat ring at its feet). Both are in
// goose units, so they inherit the boss's 1.15 * 1.8 root scale.
let _crownMats = null;
export function buildBossCrown() {
  const crown = new THREE.Group(); crown.name = 'BossCrown';
  _crownMats ??= {
    gold: surface(0xffbf30, { rough: 0.3, metal: 0.75, fuzz: 0.25, glow: 0.16 }),
    velvet: surface(0xa01230, { rough: 0.95, fuzz: 1.4, bump: 0.12, grain: 700 }),
    gems: surface(0xffffff, { rough: 0.08, fuzz: 0.9, glow: 0.35 }),
  };
  for (const p of model('crown').parts) { const m = new THREE.Mesh(p.geos[0], _crownMats[p.mat]); m.castShadow = p.name === 'gold'; crown.add(m); }
  crown.position.set(0, 0.655, 0.035); crown.rotation.set(-0.12, 0, 0.2);

  const tex = canvasTex('aura', 256, 256, (x, w) => {
    const h = w / 2, gr = x.createRadialGradient(h, h, 0, h, h, h);
    gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(0.56, 'rgba(255,220,120,0)');
    gr.addColorStop(0.68, 'rgba(255,236,160,1)'); gr.addColorStop(0.8, 'rgba(255,190,70,0.55)'); gr.addColorStop(1, 'rgba(255,150,40,0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, w);
    x.strokeStyle = 'rgba(255,255,220,0.9)'; x.lineWidth = 5; x.lineCap = 'round';
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; x.beginPath(); x.moveTo(h + Math.cos(a) * h * 0.74, h + Math.sin(a) * h * 0.74); x.lineTo(h + Math.cos(a) * h * 0.9, h + Math.sin(a) * h * 0.9); x.stroke(); }
  });
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.85, 64, 1),
    new THREE.MeshBasicMaterial({ map: tex, color: 0xffd060, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  // RingGeometry UVs are planar over the outer radius, so the gradient's 0.56 stop is the inner edge
  aura.rotation.x = -Math.PI / 2; aura.position.y = 0.025; aura.renderOrder = 2; aura.name = 'BossAura';
  return { crown, aura };
}

// optional: a slow spin and pulse on the aura, a bob on the crown
export function animateBossCrown({ crown, aura }, t) {
  if (aura) { aura.rotation.z = t * 0.6; aura.material.opacity = 0.6 + 0.25 * Math.sin(t * 3); aura.scale.setScalar(1 + 0.04 * Math.sin(t * 3)); }
  if (crown) crown.rotation.z = 0.2 + Math.sin(t * 2.2) * 0.05;
}
