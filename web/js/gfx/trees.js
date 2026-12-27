// Trees: leaf cards round a hidden skeleton of blobs, lit as if the canopy were
// solid, in three levels of detail. Which tree uses which level is worked out
// again as the camera moves, so a thousand trees cost about what fifty do.

import * as THREE from 'three';
import { mulberry32 } from '../trees.js';
import { uni } from './shared.js';

function leafTexture(pine) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), r = mulberry32(pine ? 9 : 5);
  // a pine card is a spray of three needled twigs growing up from the bottom edge
  if (pine) for (const [lean, len] of [[-0.55, 0.72], [0.55, 0.72], [0, 0.95]]) for (let i = 0; i < 46; i++) {
    const t = i / 46, y = t * len * S, side = i % 2 ? 1 : -1, l = S * 0.17 * (1 - t * 0.6) * (0.8 + r() * 0.4), L = 120 + t * 90 + r() * 45 | 0;
    x.save(); x.translate(S / 2, S * 0.99); x.rotate(lean); x.translate(0, -y); x.rotate(side * (0.95 - t * 0.35 + (r() - 0.5) * 0.25));
    x.fillStyle = `rgb(${L},${L},${L})`; x.beginPath(); x.ellipse(0, -l * 0.5, 4.6, l * 0.62, 0, 0, 6.3); x.fill(); x.restore();
  }
  else for (let i = 0; i < 38; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * S * 0.37, L = 150 + r() * 105 | 0;
    x.save(); x.translate(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d); x.rotate(a + (r() - 0.5) * 1.8);
    x.fillStyle = `rgb(${L},${L},${L})`; x.beginPath(); x.ellipse(0, 0, 30, 17, 0, 0, 6.3); x.fill(); x.restore();
  }
  // bleed leaf grey into the clear pixels, or the edges of every leaf mip to black
  const img = x.getImageData(0, 0, S, S); for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] < 8) { img.data[i] = img.data[i + 1] = img.data[i + 2] = 190; img.data[i + 3] = 1; }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

// Canopies in units of canopyR. thin = share of the cards kept, big = how much
// larger each one is to make up for it.
const LODS = [{ thin: 1, big: 1 }, { thin: 0.34, big: 1.65 }, { thin: 0.1, big: 2.7 }];
function canopy(pine, seed, { thin, big }) {
  const r = mulberry32(seed * 7919 + 13), up = new THREE.Vector3(0, 1, 0), P = [], N = [], U = [], C = [], I = [];
  const jitter = k => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(k);
  // grow: the way the card's top edge points; left out, it lies at random
  const card = (p, n, size, ao, grow) => {
    const f = n.clone().add(jitter(grow ? 0.5 : 1.1)).normalize(), t = grow ? grow.clone().cross(f).normalize() : f.clone().cross(jitter(1).cross(n)).normalize(), b = f.clone().cross(t), k = P.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      P.push(p.x + (t.x * u + b.x * v) * size, p.y + (t.y * u + b.y * v) * size, p.z + (t.z * u + b.z * v) * size);
      N.push(n.x, n.y, n.z); U.push(u * 0.5 + 0.5, v * 0.5 + 0.5); C.push(ao, ao, ao);
    }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  if (pine) { // base at 0, tip at about 2.2, radius 0.95: skirts of drooping branches
    const tiers = thin > 0.5 ? 9 : thin > 0.2 ? 6 : 4;
    for (let t = 0; t < tiers; t++) {
      const k = t / (tiers - 1), y = 0.08 + k * 1.92, rad = 0.94 * (1 - k) + 0.05, m = Math.max(3, Math.round(13 * (1 - k * 0.74) * Math.sqrt(thin)));
      for (let i = 0; i < m; i++) for (const q of thin > 0.2 ? [0.4, 0.88] : [0.7]) {
        const a = (i + r() * 0.7) / m * 6.283, rr = rad * q;
        card(new THREE.Vector3(Math.cos(a) * rr, y - rr * 0.28 + r() * 0.06, Math.sin(a) * rr), new THREE.Vector3(Math.cos(a) * 0.8, 0.75, Math.sin(a) * 0.8).normalize(), 0.27 * (1 - k * 0.6) * Math.sqrt(big), 0.4 + 0.6 * q, new THREE.Vector3(Math.cos(a), -0.38, Math.sin(a)).normalize());
      }
    }
    for (let i = 0; i < 3; i++) card(new THREE.Vector3(0, 1.98 + i * 0.06, 0), new THREE.Vector3(Math.cos(i * 2.1), 0.6, Math.sin(i * 2.1)).normalize(), 0.13, 1, up);   // the tip
  } else {
    const blobs = [[0, 0.02, 0, 0.72]];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + r(), y = (r() - 0.35) * 0.75, q = Math.sqrt(Math.max(0.1, 1 - y * y)) * 0.56; blobs.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.44 + r() * 0.12]); }
    for (const [bx, by, bz, br] of blobs) for (let i = 0, m = Math.max(6, Math.round(124 * br * thin)); i < m; i++) {
      const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y), n = new THREE.Vector3(q * Math.cos(a), y, q * Math.sin(a));
      const p = new THREE.Vector3(bx, by, bz).addScaledVector(n, br * (0.8 + r() * 0.25)), o = p.clone().normalize();
      card(p, n.lerp(o, 0.45).normalize(), 0.2 * big, Math.min(1, 0.35 + 0.45 * p.length() + 0.28 * p.y));
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.setIndex(I); return g;
}
function trunk(lod) {
  const g = new THREE.CylinderGeometry(0.13, 0.36, 1, [10, 6, 4][lod], [6, 3, 1][lod]), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), flare = 1 + 0.7 * (1 - y) ** 5 * (1 + 0.35 * Math.sin(a * 5)); p.setXYZ(i, p.getX(i) * flare + Math.sin(y * 3) * 0.06, y, p.getZ(i) * flare); }
  g.computeVertexNormals(); return g;
}

function leafMaterial(pine) {
  const m = new THREE.MeshStandardMaterial({ map: leafTexture(pine), alphaTest: 0.45, vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: uni.uT, uSun: uni.uSun, uSunC: uni.uSunC, uNight: uni.uNight });
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip=instanceMatrix[3].xyz; float ph=ip.x*.37+ip.z*.23; transformed.xz+=vec2(1.,.6)*(sin(uT*1.1+ph)*.02+sin(uT*2.9+ph+position.y*4.+position.x*3.)*.012)*(position.y+1.); }`);
    sh.fragmentShader = 'uniform vec3 uSun,uSunC; uniform float uNight;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal), nonPerturbedNormal=normal; float faceDirection=1.;')
      // sun through the leaves
      .replace('#include <emissivemap_fragment>', '{ float b=pow(max(dot(normalize(vViewPosition),-(viewMatrix*vec4(uSun,0.)).xyz),0.),2.); totalEmissiveRadiance+=diffuseColor.rgb*uSunC*b*.75*(1.-uNight*.75); }');
  };
  return m;
}
function barkMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x6f5645, roughness: 1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uN = uni.uN;
    sh.vertexShader = 'varying vec2 vBark;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark=vec2(uv.x*2.,position.y*.35+instanceMatrix[3].x*.1);');
    sh.fragmentShader = 'varying vec2 vBark; uniform sampler2D uN;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'float gr=texture2D(uN,vBark).b; diffuseColor.rgb*=.55+.8*gr;');
  };
  m.defines = { USE_UV: '' };
  return m;
}

// trees carry their colliders' numbers, so the canopy always fills what the
// ball bounces off. scenery = extra trees and bushes out of reach of any ball.
export function buildTrees(trees, scenery, tier) {
  const G = new THREE.Group(), VARS = 3, bucket = [];
  const mats = [leafMaterial(false), leafMaterial(true)], bark = barkMaterial();
  const all = [...trees, ...scenery], m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const kinds = [];                                          // [geometry per lod, material]; 0 = trunks
  kinds.push([tier.lod.map(trunk), bark]);
  for (const pine of [false, true]) for (let v = 0; v < VARS; v++) kinds.push([tier.lod.map(l => canopy(pine, v + 1, LODS[l])), mats[+pine]]);
  const items = all.map(t => {
    const R = t.canopyR, parts = [];
    if (!t.bush) parts.push({ kind: 0, m: m.compose(p.set(t.x, t.y - 0.15, t.z), q.setFromAxisAngle(up, t.hue * 6), s.set(t.s, t.trunkH + R * (t.pine ? 1.6 : 0.5), t.s)).toArray(), c: [1, 1, 1] });
    q.setFromAxisAngle(up, t.hue * 40);
    if (t.pine) m.compose(p.set(t.x, t.y + t.trunkH * 0.45, t.z), q, s.set(R, R * 1.05, R));
    else m.compose(p.set(t.x, t.y + t.trunkH + R * 0.75, t.z), q, s.set(R * 1.05, R * 0.95, R * 1.05));
    const k = (t.hue * 7.13) % 1;                            // mostly greens, a few gold and autumn trees
    if (t.pine) c.setHSL(0.31 + t.hue * 0.05, 0.5, 0.25 + t.hue * 0.07);
    else if (k < 0.08 && !t.bush) c.setHSL(0.03, 0.75, 0.5);
    else if (k < 0.2 && !t.bush) c.setHSL(0.115, 0.8, 0.5);
    else c.setHSL(0.25 + t.hue * 0.07, 0.55, 0.36 + t.hue * 0.09);
    parts.push({ kind: 1 + (t.pine ? VARS : 0) + Math.floor(t.hue * 97) % VARS, m: m.toArray(), c: c.toArray() });
    return { t, parts, lod: 2, y: t.y + t.trunkH + R };
  });
  const room = kinds.map((_, k) => items.reduce((n, it) => n + it.parts.filter(o => o.kind === k).length, 0));
  kinds.forEach(([geos, mat], k) => {
    bucket[k] = geos.map((geo, l) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, room[k])); im.count = 0;
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, room[k]) * 3), 3);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = l < 2 || tier.lod[1] === 2; im.receiveShadow = true; im.frustumCulled = false; G.add(im); return im;
    });
  });
  const cam = new THREE.Vector3(Infinity, 0, 0), look = new THREE.Vector3(), now = new THREE.Vector3();
  let hidden = null, fov = 0, aspect = 0;
  const refill = camera => {
    camera.getWorldDirection(look); cam.copy(camera.position); ({ fov, aspect } = camera);
    const cos = Math.cos(Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)) + 0.2));
    for (const b of bucket) for (const im of b) im.count = 0;
    for (const it of items) {
      if (hidden?.(it.t)) continue;
      const dx = it.t.x - cam.x, dy = it.y - cam.y, dz = it.t.z - cam.z, d = Math.hypot(dx, dy, dz);
      // a little stickiness, so a tree on the border doesn't flicker between levels
      const [a, b] = tier.lodAt; it.lod = d < a * (it.lod === 0 ? 1.1 : 1) ? 0 : d < b * (it.lod === 1 ? 1.1 : 1) ? 1 : 2;
      if (d > 85 && dx * look.x + dy * look.y + dz * look.z < d * cos - 8) continue;   // behind the camera, and too far to throw a shadow into view
      for (const o of it.parts) { const im = bucket[o.kind][it.lod], n = im.count++; im.instanceMatrix.array.set(o.m, n * 16); im.instanceColor.array.set(o.c, n * 3); }
    }
    for (const b of bucket) for (const im of b) { im.visible = im.count > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
  };
  G.userData = {
    trees,
    // hide(fn): take away the trees fn(t) picks (a camera move that must see
    // past them). hide(null) brings everything back.
    hide(fn) { hidden = fn; cam.x = Infinity; },
    update(camera) { camera.getWorldDirection(now); if (cam.distanceToSquared(camera.position) > 2.25 || now.dot(look) < 0.996 || camera.fov > fov + 1 || camera.aspect > aspect + 0.01) refill(camera); },
  };
  return G;
}

// One uprooted pine, 3 m of trunk below its branches, for the Sasquack to swing.
export function buildPine() {
  const g = new THREE.Group(), leaf = new THREE.InstancedMesh(canopy(true, 1, LODS[0]), leafMaterial(true), 1), stem = new THREE.InstancedMesh(trunk(0), barkMaterial(), 1);
  leaf.setMatrixAt(0, new THREE.Matrix4().makeScale(1.2, 1.15, 1.2)); leaf.setColorAt(0, new THREE.Color().setHSL(0.33, 0.5, 0.28));
  stem.setMatrixAt(0, new THREE.Matrix4().makeScale(0.5, 4.6, 0.5).setPosition(0, -2.7, 0));
  for (const m of [leaf, stem]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  return g;
}
