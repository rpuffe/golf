// The Sasquack: a 3 m yeti-goose with the forest growing on it. Sculpted in
// tools/sculpt/models/sasquack.mjs, baked to web/models/sasquack.bin.
//
// Origin at the feet, facing +Z. animateMonsterGoose never touches g.position,
// g.rotation or g.scale; it poses an inner rig and keeps the lowest foot on
// y = 0 by itself. Whatever is added to userData.handL (a pine) is held by the
// trunk in the left fist; a ball added to userData.carry sits in the right.
import * as THREE from 'three';
import { loadModels, model, attachModel, surface } from './models.js';

await loadModels(['sasquack']);

const HOLD = 1.25;                      // how far down the trunk the fist holds a pine

function group(parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Group(); o.position.set(x, y, z);
  parent.add(o);
  return o;
}

// ---------------------------------------------------------------- materials
// Fur and moss are one shader. The baked tint holds each lock's own
// coordinates: r = root..tip, g = across, b = clump id * 16 + mossiness.
const COAT_HEAD = `
float ch(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float cn(float x) { float i = floor(x), f = fract(x); return mix(ch(i), ch(i + 1.0), f * f * (3.0 - 2.0 * f)); }
vec3 coatOf(vec4 t) { float b = floor(t.b * 255.0 + 0.5), id = floor(b / 16.0); return vec3(id, clamp((t.b * 255.0 - id * 16.0) / 15.0, 0.0, 1.0), 0.0); }
float strandAt(vec4 t, float id) { float w = t.g + sin(t.r * 5.0 + id) * 0.05; return cn(w * 9.0 + id * 17.0) * 0.6 + cn(w * 23.0 + id * 7.0 + t.r * 1.5) * 0.4; }
`;
function coat() {
  const m = surface(0xffffff, { rough: 0.92, fuzz: 0.42, pattern: `
    vec3 ct = coatOf(vTint); float id = ct.x, v = vTint.r, st = strandAt(vTint, id);
    float end = 0.12 + st * 1.5 - (v - 0.5) * 2.0;                                // hair ends fray
    diffuseColor.a = v > 0.5 ? clamp(0.5 + end / max(fwidth(end), 0.001), 0.0, 1.0) : 1.0; if (diffuseColor.a < 0.1) discard;
    float seen = 1.0 - smoothstep(0.9, 2.6, fwidth(vTint.g) * 9.0);
    st = mix(0.5, st, seen);
    float low = smoothstep(1.45, 0.45, p.y + sin(p.x * 9.0 + p.z * 7.0) * 0.08), mud = smoothstep(0.62, 0.2, p.y + sin(p.x * 21.0 + id) * 0.07);
    vec3 root = mix(HEX(0xa39584), HEX(0x727a86), low), tip = mix(HEX(0xfaf2e2), HEX(0xb4bcc6), low * 0.8);
    tip = mix(tip, HEX(0x8f7a5e), mud * 0.75);
    vec3 fur = mix(root, tip, smoothstep(0.0, 0.62, v)) * (0.9 + 0.14 * ch(id + 3.0)) * (0.68 + 0.52 * st);
    float hue = ch(id + 9.0); vec3 g3 = p * 260.0; float plush = sin(g3.x + sin(g3.z * 0.7) * 1.3) * sin(g3.y * 1.1 + sin(g3.x * 0.8)) * sin(g3.z * 0.9 + 1.0) * (1.0 - smoothstep(0.8, 2.2, length(fwidth(g3))));
    if (id < 0.5) st = 0.5 + 0.5 * plush;
    vec3 mo = mix(HEX(0x1e2a0e), mix(HEX(0x54741f), HEX(0x76862a), hue), smoothstep(0.05, 0.75, v));
    mo = mix(mo, HEX(0xaeb848), smoothstep(0.6, 1.0, v) * 0.5) * (0.5 + 0.9 * st);
    mo = mix(mo, HEX(0x5c4a22), smoothstep(0.55, 0.95, sin(p.x * 11.0 + p.y * 7.0) * sin(p.z * 13.0 + p.y * 5.0 + 1.0)) * 0.5);
    float moss = smoothstep(0.28, 0.62, ct.y + (st - 0.5) * 0.3);
    fur = mix(fur, fur * HEX(0xb8b878), smoothstep(0.0, 0.35, ct.y));                // damp stain before the moss proper
    col = mix(fur, mo, moss);` });
  const tint = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'sasquack-coat'; m.side = THREE.DoubleSide; m.alphaToCoverage = true;
  // coverage alpha is for the samples only: keep it out of the canvas, or the page shows through the hair
  Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = s => {
    // the strands also catch the light: tilt the normal across each lock
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, coatOf(vTint).y);')
      .replace('#include <normal_fragment_maps>', `{ float id = coatOf(vTint).x, far = 1.0 - smoothstep(0.9, 2.6, fwidth(vTint.g) * 9.0);
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
        vec4 e = vec4(0.0, 0.025, 0.0, 0.0); float dh = (strandAt(vTint + e, id) - strandAt(vTint - e, id)) / 0.05;   // slope from the lock's own coordinates: screen derivatives of h would speckle
        vec3 gr = sign(det) * (dFdx(vTint.g) * r1 + dFdy(vTint.g) * r2) * dh * 0.007;
        normal = normalize(mix(normal, normalize(abs(det) * normal - gr), far));
        if (id < 0.5) {   // bare cushion or undercoat: a deep pile
          vec3 q = vRest * 230.0, n3 = vec3(sin(q.x + sin(q.y * 1.3) * 1.5), sin(q.y * 1.1 + sin(q.z * 1.2) * 1.5), sin(q.z + sin(q.x * 0.9) * 1.5));
          normal = normalize(normal + (viewMatrix * vec4(n3, 0.0)).xyz * mix(0.25, 0.45, coatOf(vTint).y) * (1.0 - smoothstep(0.7, 2.2, length(fwidth(q)))));
        } }`);
    tint(s);
    s.fragmentShader = COAT_HEAD + s.fragmentShader;
  };
  return m;
}
function bite() {   // wet teeth and tongue, but no shine down the dark throat
  const m = surface(0xffffff, { rough: 0.32, fuzz: 0.08 }), base = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'sasquack-bite';
  m.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(1.0, roughnessFactor, smoothstep(0.02, 0.1, vTint.r));'); };
  return m;
}
function materials() {
  const eye = [1, -1].map(s => { const [x, y, z] = bindOf(s > 0 ? 'eyeL' : 'eyeR'); return `vec3(${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)})`; });
  return {
    coat: coat(),
    // goose leather: scutes over the feet and knuckles, fine wrinkles on the bill
    skin: surface(0xffffff, { rough: 0.5, fuzz: 0.16, bump: 0.07, grain: 95, pattern: `
      float scute = smoothstep(2.35, 2.75, 1.5 + sin(p.x * 150.0 + sin(p.z * 60.0)) * 0.75 + sin(p.z * 130.0 + p.y * 90.0) * 0.75);
      float px = 1.0 - smoothstep(0.4, 1.6, fwidth(p.x) * 150.0 + fwidth(p.z) * 130.0), limb = step(p.y, 2.3);
      col *= 1.0 + px * limb * (scute * 0.28 - 0.1);
      float hole = length(vec3(abs(p.x) - 0.066 - (p.z - 0.675) * 0.25, (p.y - 2.705) * 0.7, (p.z - 0.675) * 0.42)); if (p.y > 2.66) col = mix(col, HEX(0x2a0d05), smoothstep(0.0165, 0.0135, hole)) * mix(1.0, 0.72, smoothstep(0.034, 0.015, hole));` }),
    bite: bite(),
    eye: surface(0xffffff, { rough: 0.12, fuzz: 0, glow: 0.1, pattern: `
      vec3 e = p.x > 0.0 ? ${eye[0]} : ${eye[1]}; vec3 d = normalize(p - e), L = normalize(vec3(p.x > 0.0 ? -0.2 : 0.14, -0.1, 1.0));
      float a = acos(clamp(dot(d, L), -1.0, 1.0)), th = atan(d.y - L.y, d.x - L.x);
      col = mix(HEX(0xf3e3bd), HEX(0xb5442a), smoothstep(0.75, 1.0, sin(th * 11.0 + sin(a * 17.0)) * 0.5 + 0.5) * smoothstep(0.72, 1.3, a) * 0.8);
      vec3 iris = mix(HEX(0xffc81e), HEX(0xe06a08), smoothstep(0.3, 0.68, a)) * (0.8 + 0.3 * sin(th * 23.0) * sin(th * 9.0));
      col = mix(col, iris, smoothstep(0.74, 0.7, a)); col = mix(col, HEX(0x3a1604), smoothstep(0.62, 0.72, a) * smoothstep(0.8, 0.72, a));
      col = mix(col, vec3(0.004), smoothstep(0.31, 0.27, a));
      col = mix(col, vec3(3.0), smoothstep(0.2, 0.15, length(d - normalize(vec3(L.x - 0.3, L.y + 0.2, L.z)))));` }),
    bark: surface(0x7a5638, { rough: 0.95, fuzz: 0.2, bump: 0.3, grain: 120, pattern: `
      float r = sin(p.x * 95.0 + sin(p.y * 22.0) * 2.0) * sin(p.z * 90.0 + sin(p.y * 17.0) * 2.0);
      col *= 0.78 + 0.34 * smoothstep(-0.5, 0.6, r); col = mix(col, HEX(0xc9b48e), smoothstep(3.3, 3.62, p.y) * 0.35);
      col = mix(col, HEX(0x6f8a2a), smoothstep(3.22, 2.9, p.y + sin(p.x * 40.0) * 0.05) * (0.45 + 0.4 * sin(p.x * 33.0 + p.y * 25.0)));` }),
    leaf: Object.assign(surface(0xffffff, { rough: 0.7, fuzz: 0.35, glow: 0.1 }), { side: THREE.DoubleSide }),
    mushroom: surface(0xffffff, { rough: 0.34, fuzz: 0.12, pattern: `
      vec3 cap = mix(HEX(0x8a1410), HEX(0xd0280f), smoothstep(0.0, 0.45, vTint.g)), cream = HEX(0xf7e9cc); float w = max(fwidth(vTint.r), 0.01);
      cap = mix(cap, cap * 0.6, smoothstep(0.4, 0.48, vTint.r)); cap = mix(cap, cream, smoothstep(0.5 - w, 0.5 + w, vTint.r));
      vec3 under = mix(HEX(0xb9905f), cream * 0.85, smoothstep(0.15, 0.3, vTint.b)); col = mix(under, cap, smoothstep(0.6, 0.72, vTint.b));` }),
  };
}

// ---------------------------------------------------------------- the rig
const bindOf = name => model('sasquack').bones.find(([b]) => b === name)[1];
const between = (a, b) => { const p = bindOf(a), q = bindOf(b); return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; };
const THIGH = -between('legL', 'kneeL')[1], SHIN = -between('kneeL', 'footL')[1];

// It first appears mid-drop, and compiling its shaders there froze the game for a
// second. So the first frame after it joins a scene draws one empty triangle of each part.
function warmUp(g, parts) {
  const joined = () => {
    g.removeEventListener('added', joined);
    const warm = new THREE.Group();
    for (const p of Object.values(parts)) {
      const geo = new THREE.BufferGeometry(); Object.assign(geo.attributes, p.geometry.attributes); geo.setIndex([0, 0, 0]);
      const m = new THREE.SkinnedMesh(geo, p.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(p.skeleton, p.bindMatrix);
      m.onAfterRender = () => warm.removeFromParent();
      warm.add(m);
    }
    g.parent.add(warm);
  };
  g.addEventListener('added', joined);
}

export function buildMonsterGoose() {
  const g = new THREE.Group(); g.name = 'MonsterGoose';
  const rig = group(g), nodes = {};      // rig is posed by animateMonsterGoose (hop, shake); g itself is main.js's
  // a joint standing at its baked position; its parent must not be turned yet
  const joint = (name, parent) => { const o = group(nodes[parent] ?? rig, ...(nodes[parent] ? between(parent, name) : bindOf(name))); o.name = name; nodes[name] = o; return o; };
  const body = joint('body'), neck = joint('neck', 'body'), head = joint('head', 'neck');
  const beakTop = joint('beakTop', 'head'), beakBottom = joint('beakBottom', 'head'), beard = joint('beard', 'beakBottom'), brow = joint('brow', 'head');
  const [eyeL, eyeR, lidL, lidR] = ['eyeL', 'eyeR', 'lidL', 'lidR'].map(n => joint(n, 'head'));
  brow.userData.y = brow.position.y;
  const mouth = group(beakBottom, 0, 0.03, 0.2);   // where an eaten ball sits
  const gulp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe9e0cd, roughness: 1 }));   // the lump of a swallowed ball
  neck.add(gulp); gulp.castShadow = true;

  // The model stands with its arms held out. An arm hangs straight down its own
  // -y at rest, so undo that turn while placing the joints, then put it back.
  const mkArm = (q, s) => {
    const arm = joint('arm' + q, 'body'), [dx, dy] = between('arm' + q, 'elbow' + q), out = Math.atan2(dx, -dy);
    const local = (name, from) => { const v = new THREE.Vector3(...between(from, name)).applyAxisAngle(Z, -out), o = group(nodes[from], v.x, v.y, v.z); o.name = name; nodes[name] = o; return o; };
    const elbow = local('elbow' + q, 'arm' + q), wrist = local('hand' + q, 'elbow' + q), hand = group(wrist); nodes['hand' + q] = hand;
    const fingers = [0, 1, 2].map(i => { const f = local(`f${i}${q}`, 'hand' + q); f.userData.tip = local(`g${i}${q}`, `f${i}${q}`); return f; });
    const thumb = local('thumb' + q, 'hand' + q);
    arm.rotation.z = out;
    arm.userData = { elbow, hand }; hand.userData = { fingers, thumb, s };
    return arm;
  };
  const armL = mkArm('L', 1), armR = mkArm('R', -1), handR = armR.userData.hand;
  const mkLeg = q => { const leg = joint('leg' + q), knee = joint('knee' + q, 'leg' + q), foot = joint('foot' + q, 'knee' + q); leg.userData = { knee, foot }; return leg; };
  const legL = mkLeg('L'), legR = mkLeg('R');

  const skin = attachModel('sasquack', g, nodes, materials());
  warmUp(g, skin.parts);

  // A held pine runs through the closed fist, crown up when the forearm is level.
  // main.js hangs it upside down (z = PI), so the animator turns the grip to stand it up.
  const grip = group(armL.userData.hand, -0.2, -0.21, 0);
  const carry = group(handR, 0.15, -0.3, 0.02);    // between the palm and the curled fingers
  g.userData = {
    rig, body, neck, head, beakTop, beakBottom, mouth, brow, gulp, beard, lidL, lidR,
    armL, armR, handL: grip, handR, carry, legL, legR, eyeL, eyeR,
    setLod: skin.setLod, clubAt: null,
  };
  animateMonsterGoose(g, 0, { mode: 'idle' });
  return g;
}
const Z = new THREE.Vector3(0, 0, 1), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _y = new THREE.Vector3(0, -1, 0), _q = new THREE.Quaternion(), _p = new THREE.Quaternion();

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
    P.aL = arm(0.12 + Math.sin(t * 0.7 + 0.6) * 0.06, 0.3 + b * 0.03, 0.4, 0.3, -0.25);
    P.aR = arm(0.12 + Math.sin(t * 0.7 + 0.9) * 0.06, 0.3 + b * 0.03, 0.4, 0.3, -0.25);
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
    P.neck = 0.35; P.headX = 0.1 + sh2 * 0.03; P.headY = sh * 0.09; P.headZ = sh2 * 0.06;
    P.gape = 1; P.upper = 0.2; P.brow = 1.35;   // face down the camera: a bill thrown right back hides the eyes
    P.browY = -0.015; P.blink = false;
    P.aL = arm(2.15 + sh * 0.06, 0.95, 0.75, 0.3, 0.3, 0.3); P.aR = arm(2.15 - sh * 0.06, 0.95, 0.75, 0.3, 0.3, 0.3);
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

  // Holding a pine: shoulder it, wind it back while the ball is
  // being teed, and sweep the roots through the ball on the way into 'throw'.
  let crown = null;                        // which way a held tree points
  if (u.handL.children.length) {
    if (u.clubAt === null || t < u.clubAt) u.clubAt = t;
    const held = t - u.clubAt, up = seg(held, 0, 0.25), hit = mode === 'throw' ? seg(k, 0, 0.24) : 0, wind = seg(held, 0.95, 1.5) * (1 - hit) * (1 - seg(k, 0.6, 0.8));
    const bob = Math.sin(t * 3) * 0.04, C = arm(0.3 + bob - wind * 0.55 + hit * 0.75, 0.55 - wind * 0.1, 1.2 + bob - wind * 0.5 + hit * 0.75, 0.72);
    for (const key in C) P.aL[key] = mix(P.aL[key], C[key], up);
    P.twist = mix(P.twist, wind * 0.4 - hit * 0.45, up); P.lean = mix(P.lean, 0.14 + wind * 0.1, up); P.sway = mix(P.sway, 0, up);
    if (mode === 'throw') { P.aR = arm(0.4 - hit * 0.9, 0.35 + hit * 0.35, 0.7, 0.4); P.gape = 0.15 + hit * 0.8; P.headY = 0.2 - hit * 0.4; }
    P.headX = mix(P.headX, 0.22 - hit * 0.3, up);
    crown = _v.set(0.75, 0.75, -0.7).lerp(_w.set(0.6, 1, 0.25), wind).lerp(_w.set(0.5, 0.25, -1), hit).normalize();
    // keep the trunk in the fist however main.js waggles it
    for (const pine of u.handL.children) pine.position.copy(_w.set(0, HOLD, 0).applyEuler(pine.rotation));
  } else u.clubAt = null;

  // ---- apply
  u.rig.rotation.set(0, P.shakeY, P.shakeZ);
  u.body.rotation.set(P.lean, P.twist, P.sway);
  u.body.scale.set(1 + P.breath * 0.015, 1 + P.breath * 0.02, 1 + P.breath * 0.025);
  u.neck.rotation.set(P.neck, 0, 0);
  u.head.rotation.set(P.headX, P.headY, P.headZ, 'YXZ');
  u.beakBottom.rotation.x = P.gape * 0.85;
  u.beakTop.rotation.x = -P.gape * 0.12 - P.upper * 0.22;
  u.brow.scale.set(1, P.brow, 1); u.brow.position.y = u.brow.userData.y + P.browY * 1.6 - (P.brow - 1) * 0.03;
  const bl = P.blink ? Math.sin(Math.min(1, ((t * 0.29) % 1) / 0.055) * Math.PI) : 0;
  u.lidL.rotation.x = u.lidR.rotation.x = bl * 1.15 + (1 - P.brow) * -0.25;
  // the beard hangs from the jaw, and swings back toward plumb as the head tips
  u.beard.rotation.set(-(P.lean + P.neck + P.headX + P.gape * 0.85) * 0.45 + Math.sin(t * 2.1) * 0.04, 0, -(P.sway + P.headZ) * 0.7 + Math.sin(t * 1.3) * 0.05 + P.shakeZ * 4);
  u.gulp.visible = P.gulp >= 0;
  if (P.gulp >= 0) { u.gulp.position.set(0, mix(0.5, 0.02, P.gulp), 0.27 - P.gulp * 0.03); u.gulp.scale.setScalar(1 - P.gulp * 0.4); }
  for (const [a, A, s] of [[u.armL, P.aL, 1], [u.armR, P.aR, -1]]) {
    a.rotation.set(-A.fwd, s * A.twist, s * A.out);
    a.userData.elbow.rotation.set(-A.bend, 0, 0);
    const h = a.userData.hand;
    h.parent.rotation.set(A.wrist * 0.5, 0, s * A.wrist * 0.3);
    h.userData.fingers.forEach((f, i) => { f.rotation.set((i - 1) * -0.18 * (1 - A.curl), 0, -s * A.curl * 1.35); f.userData.tip.rotation.set(0, 0, -s * A.curl * 1.5); });
    h.userData.thumb.rotation.set(A.curl * 0.75, 0, -s * A.curl * 0.9);
  }
  if (crown) {
    u.rig.updateWorldMatrix(true, true);
    _q.setFromUnitVectors(_y, crown);      // crown is -y in the grip, since main.js's pine is flipped
    u.handL.quaternion.copy(u.handL.parent.getWorldQuaternion(_p)).invert().multiply(u.rig.getWorldQuaternion(_p)).multiply(_q);
  }
  let reach = 0;
  for (const [l, L, s] of [[u.legL, P.lL, 1], [u.legR, P.lR, -1]]) {
    l.rotation.set(-L.fwd, 0, s * L.out);
    l.userData.knee.rotation.set(L.knee, 0, 0);
    l.userData.foot.rotation.set(L.fwd - L.knee + L.toe, 0, -s * L.out);   // keep the sole flat unless told otherwise
    reach = Math.max(reach, (THIGH * Math.cos(L.fwd) + SHIN * Math.cos(L.fwd - L.knee)) * Math.cos(L.out));
  }
  u.rig.position.y = reach - (THIGH + SHIN) + P.hop;    // the lowest foot stays on the ground
}
