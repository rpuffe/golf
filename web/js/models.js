// Sculpted models, baked by tools/sculpt into web/models/<name>.bin, and the
// one material every sculpted surface uses.
//
//   await loadModels(['pro', 'goose'])          once, before the first build
//   const m = attachModel('pro', nodes, mats)   nodes: { boneName: Object3D }
//
// The meshes are skinned to plain Object3Ds: an animator keeps posing its own
// joint hierarchy and the skin follows. `nodes` must hold every bone the model
// names, standing in the bind pose when attachModel runs.
import * as THREE from 'three';

const cache = new Map();
export function loadModels(names) {
  return Promise.all(names.map(n => {
    if (!cache.has(n)) cache.set(n, fetchModel(n).then(m => { cache.set(n, m); return m; }));
    return cache.get(n);
  }));
}
async function download(name) {
  const r = await fetch(`/models/${name}.bin`, { signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`model ${name}: HTTP ${r.status}`);
  return new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}
// The game can't start without its models, so a dropped download is tried again,
// and if that fails the player gets a button instead of a dead title card.
async function fetchModel(name) {
  let buf;
  for (let wait = 400; !buf; wait *= 3) {
    try { buf = await download(name); } catch (e) {
      if (wait > 4000) { sorry(); throw e; }
      await new Promise(ok => setTimeout(ok, wait));
    }
  }
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n;
  const get = (T, off, len, stride = 4) => (head.lean ? unpack(new Uint8Array(buf, at + off, len * T.BYTES_PER_ELEMENT), new T(len), stride) : new T(buf, at + off, len));
  const geo = l => {
    const g = new THREE.BufferGeometry(), P = get(Uint16Array, l.P, l.n * 4), pos = new Float32Array(l.n * 3);
    for (let i = 0; i < l.n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = l.lo[a] + P[i * 4 + a] / 65535 * l.ext[a];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const N = get(Int8Array, l.N, l.n * 4), nor = new Int8Array(l.n * 3); for (let i = 0; i < l.n; i++) for (let a = 0; a < 3; a++) nor[i * 3 + a] = N[i * 4 + a];
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    g.setAttribute('tint', new THREE.BufferAttribute(get(Uint8Array, l.C, l.n * 4), 4, true));   // rgb paint, a = baked occlusion
    g.setAttribute('skinIndex', new THREE.BufferAttribute(get(Uint8Array, l.J, l.n * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(get(Uint8Array, l.W, l.n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(get(Uint16Array, l.I, l.i, 1), 1));
    g.userData.shared = true;               // disposeGroup and friends must leave it alone
    return g;
  };
  return { name, bones: head.bones, parts: head.parts.map(p => ({ name: p.name, mat: p.mat, geos: p.lods.map(geo) })) };
}
// a `lean` model's arrays are zigzag deltas in byte planes: see packed() in tools/sculpt/bake.mjs
function unpack(b, a, stride) {
  const wide = a.BYTES_PER_ELEMENT === 2, n = a.length / stride;
  for (let c = 0; c < stride; c++) for (let i = 0, v = 0, at = c * n * (wide ? 2 : 1); i < n; i++, at++) {
    const z = wide ? b[at] | b[at + n] << 8 : b[at];
    v += (z >>> 1) ^ -(z & 1); a[i * stride + c] = v;
    v = a[i * stride + c];
  }
  return a;
}
export function model(name) {
  const m = cache.get(name);
  if (!m || m instanceof Promise) throw new Error(`model ${name} isn't loaded: loadModels first`);
  return m;
}
function sorry() {
  if (document.getElementById('loadFailed')) return;
  const b = document.createElement('button'); b.id = 'loadFailed'; b.textContent = "The course didn't load. Tap to try again."; b.onclick = () => location.reload();
  b.style.cssText = 'position:fixed;inset:0;margin:auto;z-index:999;width:min(320px,90vw);height:96px;font:600 18px Georgia,serif;color:#1f4a34;background:#fbf3df;border:3px solid #1f4a34;border-radius:14px;cursor:pointer';
  document.body.append(b);
}
/** Skin a model onto joints. Returns { parts: {name: SkinnedMesh}, setLod(0|1) }. */
export function attachModel(name, root, nodes, mats, { lod = 0, shadow = true } = {}) {
  const M = model(name), bones = M.bones.map(([b]) => { if (!nodes[b]) throw new Error(`${name}: no joint for bone ${b}`); return nodes[b]; });
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const inverses = bones.map(b => new THREE.Matrix4().multiplyMatrices(toRoot, b.matrixWorld).invert());
  const skeleton = new THREE.Skeleton(bones, inverses), parts = {};
  for (const p of M.parts) {
    const mat = mats[p.mat]; if (!mat) throw new Error(`${name}/${p.name}: no material ${p.mat}`);
    const s = new THREE.SkinnedMesh(p.geos[Math.min(lod, p.geos.length - 1)], mat);
    s.name = p.name; s.castShadow = shadow; s.receiveShadow = shadow; s.frustumCulled = false;
    root.add(s); s.bind(skeleton, new THREE.Matrix4()); s.bindMode = THREE.DetachedBindMode;
    // vertices are in root space at bind time, and bones move in the world: no extra bind transform
    s.bindMatrix.identity(); s.bindMatrixInverse.identity(); s.updateMatrixWorld = noBindInverse;
    parts[p.name] = s;
  }
  return { parts, skeleton, setLod(l) { for (const p of M.parts) parts[p.name].geometry = p.geos[Math.min(l, p.geos.length - 1)]; } };
}
// The bones already carry the root's transform, so the mesh itself draws at the world origin.
function noBindInverse(force) { this.matrixWorld.identity(); for (const c of this.children) c.updateMatrixWorld(force); }

/**
 * The sculpted-surface material. pattern is GLSL that may change `col` from
 * `p` (bind-pose position in metres), e.g. stripes or tartan, so clothes stay
 * crisp at any mesh density. HEX(0xRRGGBB) gives a linear colour.
 * fuzz: soft cloth/skin/feather rim. bump: woven or feathery grain.
 */
export function surface(color, { rough = 0.8, metal = 0, fuzz = 0.3, bump = 0, grain = 180, glow = 0, pattern = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const key = `sculpt|${fuzz}|${bump}|${grain}|${glow}|${pattern}`;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 tint;\nvarying vec4 vTint;\nvarying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vTint = tint;');
    s.fragmentShader = 'varying vec4 vTint;\nvarying vec3 vRest;\n#define HEX(h) pow(vec3(float((h >> 16) & 255), float((h >> 8) & 255), float(h & 255)) / 255.0, vec3(2.2))\n' + s.fragmentShader
      .replace('#include <color_fragment>', `{ vec3 p = vRest; vec3 col = diffuseColor.rgb * vTint.rgb; ${pattern}\n diffuseColor.rgb = col * mix(vec3(0.62, 0.5, 0.55), vec3(1.0), vTint.a); }`)
      .replace('#include <normal_fragment_maps>', bump ? `{ vec3 q = vRest * ${grain.toFixed(1)}; vec3 gr = vec3(cos(q.x) * sin(q.y * 1.1 + 1.0), cos(q.y * 1.1) * sin(q.z), cos(q.z) * sin(q.x + 2.0));
        float lodk = 1.0 - smoothstep(0.6, 2.0, length(fwidth(q))); normal = normalize(normal + (viewMatrix * vec4(gr, 0.0)).xyz * ${bump.toFixed(3)} * lodk); }` : '')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vTint.a; reflectedLight.indirectSpecular *= vTint.a;')
      .replace('#include <emissivemap_fragment>', `{ float fr = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); totalEmissiveRadiance += diffuseColor.rgb * (${fuzz.toFixed(3)} * fr * fr * vTint.a + ${glow.toFixed(3)}); }`);
  };
  return m;
}
