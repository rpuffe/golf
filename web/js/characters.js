// Characters: Old Tom, the dead club pro whose ghost races you round the
// course ("Par was his religion"), and the close-up of his face for the scare.
// Both are sculpted (tools/sculpt/models/oldtom.mjs and scare.mjs) and skinned
// to the joints this file poses.
//
// Space: origin at his feet, he faces +Z, ~1.75 m tall. In 'swing' mode the
// rig turns side-on so the shot flies toward local +Z and the ball sits at
// SWING_BALL (use oldTomAddress() to stand him at a ball). The ghost look is
// one small rim-lit ShaderMaterial (fog-aware, no scene lights, no shadows).
// Every part first writes depth only, then draws once in colour, so you see the
// landscape through him but never his far arm through his chest.

import * as THREE from 'three';
import { loadModels, model, attachModel } from './models.js';

await loadModels(['oldtom', 'scare']);

export const GHOST_CYAN = 0x7ff6ff;
// Ball centre (group-local) his club meets at k = SWING_IMPACT in 'swing' mode.
export const SWING_BALL = new THREE.Vector3(-0.815, 0.07, 0);
export const SWING_IMPACT = 0.55;

// ---------------------------------------------------------------- material
const VS = `
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 tint;
varying vec3 vN; varying vec3 vV; varying vec3 vRest; varying vec4 vTint;
void main(){
  vRest = position; vTint = tint;
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN = transformedNormal; vV = -mvPosition.xyz;
  #include <fog_vertex>
}`;
const FS = `
#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor; uniform vec3 uRim; uniform vec3 uDeep; uniform float uAlpha; uniform float uFade; uniform float uGlow; uniform float uTime; uniform float uCrease; uniform vec3 uLight;
varying vec3 vN; varying vec3 vV; varying vec3 vRest; varying vec4 vTint;
float wisp(vec3 p) { return 0.5 + 0.25 * sin(p.x * 11.0 + sin(p.y * 7.0 - uTime * 0.9) * 2.0) + 0.25 * sin(p.y * 9.0 - uTime * 1.4 + p.z * 13.0 + sin(p.x * 6.0) * 1.5); }
void main(){
  vec3 p = vRest, n = normalize(vN), v = normalize(vV), c = uColor * vTint.rgb;
  float rim = pow(1.0 - abs(dot(n, v)), 2.7), ao = pow(vTint.a, uCrease), w = wisp(p), a = uAlpha;
  PATTERN
  float lit = dot(n, uLight); c *= 0.5 + 0.34 * lit + 0.24 * max(0.0, lit) * max(0.0, lit);
  c = mix(uDeep, c, 0.25 + 0.75 * ao) * (0.92 + 0.16 * w);
  c += uRim * 0.2 * pow(max(0.0, lit), 20.0) * ao;
  c = mix(c, uRim * 1.2, rim * (0.35 + 0.65 * ao)) + uColor * uGlow;
  gl_FragColor = vec4(c, clamp(a * (0.9 + 0.2 * w) + rim * 0.4 + (1.0 - ao) * 0.12 + uGlow * 0.3, 0.0, 1.0) * uFade);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
// Paint, in bind-pose metres. Diamonds with dashed lines across them; hair in strands.
const ARGYLE = `{
    bool leg = p.y < 0.7; float ax = leg ? atan(abs(p.x) - 0.108, p.z) * 0.64 : atan(p.x, p.z) * 1.6, ay = leg ? p.y * 15.0 : p.y * 9.5;
    vec2 q = vec2(ax * 2.0 + ay, ax * 2.0 - ay) * 0.5, f = abs(fract(q) - 0.5), e = fwidth(q) + 0.012;
    vec2 s = smoothstep(vec2(0.25) - e, vec2(0.25) + e, f); float chk = s.x * s.y + (1.0 - s.x) * (1.0 - s.y);
    vec2 on = (1.0 - smoothstep(vec2(0.012), vec2(0.012) + e, f)) * step(0.35, fract(q.yx * 5.0)); float dash = max(on.x, on.y);
    float hem = leg ? step(0.327, p.y) : step(p.y, 0.89);
    c = mix(c, vec3(0.07, 0.34, 0.5), chk * 0.62 * (1.0 - hem)); c = mix(c, vec3(1.0), dash * 0.5 * (1.0 - hem)); c *= 1.0 - hem * 0.3 * step(0.5, fract(atan(p.x - (leg ? sign(p.x) * 0.108 : 0.0), p.z) * (leg ? 5.0 : 11.0)));
  }`;
const STRANDS = `{ float x = abs(p.x), h = FLOW + 0.0035 * sin(x * 60.0 + p.z * 45.0); float s = sin(h * DENSE) * 0.6 + sin(h * DENSE * 2.3 + x * 30.0) * 0.4; c *= 0.86 + 0.17 * s; }`;
const strands = (flow, dense) => STRANDS.replace('FLOW', `(${flow})`).replaceAll('DENSE', dense.toFixed(1));
const FEET = 'a *= mix(0.3, 1.0, smoothstep(0.0, 0.5, p.y + (w - 0.5) * 0.25));';   // he thins out toward the grass

function ghostMat(color, { alpha = 0.6, rim = 0xb4fbff, deep = 0x0b3f58, crease = 1.2, glow = 0, light = [-0.45, 0.6, 0.66], fade, time, pattern = '' } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uColor: { value: new THREE.Color(color) }, uRim: { value: new THREE.Color(rim) }, uDeep: { value: new THREE.Color(deep) },
      uAlpha: { value: alpha }, uGlow: { value: glow }, uCrease: { value: crease }, uLight: { value: new THREE.Vector3(...light).normalize() },
      uFade: fade, uTime: time,           // shared {value}s, so one write fades or stirs the whole ghost
    },
    vertexShader: VS, fragmentShader: FS.replace('PATTERN', pattern),
    transparent: true, depthWrite: false, fog: true,
  });
}
// the depth-only pass runs the same vertex shader, so both passes land on the same pixels
const depthMat = () => new THREE.ShaderMaterial({ vertexShader: VS.replace(/#include <fog\w*>/g, ''), fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', transparent: true, colorWrite: false });
/** Skin a ghost: colour meshes at renderOrder 1 over a depth pass at 0, glows either side. No shadows. */
function ghostSkin(name, root, nodes, mats) {
  const { parts } = attachModel(name, root, nodes, mats, { shadow: false }), depth = depthMat();
  for (const m of Object.values(parts)) {
    m.renderOrder = 1;
    const d = new THREE.SkinnedMesh(m.geometry, depth); d.bindMode = m.bindMode; d.skeleton = m.skeleton; d.updateMatrixWorld = m.updateMatrixWorld; d.frustumCulled = false; d.renderOrder = 0; root.add(d);
  }
  return parts;
}
/** One Object3D per bone at its bind position; parents[bone] names its parent (default: root). */
function joints(name, root, parents, scales = {}) {
  const at = Object.fromEntries(model(name).bones.map(([b, p]) => [b, new THREE.Vector3(...p)])), J = {};
  const make = b => {
    if (J[b]) return J[b];
    const up = parents[b], o = J[b] = new THREE.Object3D(), parent = up ? make(up) : root; o.name = b;
    o.position.copy(at[b]); if (up) o.position.sub(at[up]).divideScalar(scales[up] ?? 1); o.scale.setScalar(scales[b] ?? 1);
    o.userData.rest = o.position.clone(); parent.add(o); return o;
  };
  Object.keys(at).forEach(make);
  return J;
}

let _glow = null;
function glow() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return (_glow = new THREE.CanvasTexture(c));
}
function glowSprite(color, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  return s;
}

// ---------------------------------------------------------------- Old Tom
const UA = 0.3, FA = 0.29;                 // upper arm / forearm (joint to joint)
const HIP_Y = 0.88, SHOULDER = new THREE.Vector3(0.19, 0.44, 0), HEAD_S = 1.15;
const TILT = 0.45;                         // spine tilt at address
const CLUB_LEN = 0.905;                    // grip top -> clubhead centre
const _S = new THREE.Vector3(0, HIP_Y + SHOULDER.y * Math.cos(TILT), SHOULDER.y * Math.sin(TILT)); // shoulder centre at address
const _D = new THREE.Vector3().subVectors(SWING_BALL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), _S);
const HAND_R = _D.length() - CLUB_LEN;    // radius of the hands' arc
_D.normalize();                            // shoulders -> ball, in the swing plane
const _B = new THREE.Vector3(-1, 0, 0);    // away from target (rig space)

export function buildOldTom() {
  const fade = { value: 1 }, time = { value: 0 }, o = { fade, time };
  const M = {
    cloth: ghostMat(0xffffff, { alpha: 0.66, pattern: FEET, ...o }), argyle: ghostMat(0x58c8dc, { alpha: 0.68, pattern: ARGYLE + FEET, ...o }),
    hair: ghostMat(0xffffff, { alpha: 0.94, rim: 0xffffff, deep: 0x3b93ae, pattern: strands('p.z > 0.05 && p.y < 1.62 ? p.y + 0.07 * smoothstep(0.04, 0.15, x) - 0.05 * smoothstep(0.15, 0.19, x) : p.y > 1.64 && p.z > 0.06 ? x * 0.8 - p.y * 0.7 : p.y * 0.5 + atan(p.x, p.z) * 0.06', 950), ...o }), dark: ghostMat(0x052433, { alpha: 0.94, rim: 0x0d4a60, deep: 0x021018, ...o }),
  };
  const g = new THREE.Group(); g.name = 'OldTom';
  const rig = new THREE.Group(); g.add(rig);
  const J = joints('oldtom', rig, { torso: '', head: 'torso', jaw: 'head', mouth: 'head', cap: 'head', tashL: 'head', tashR: 'head', browL: 'head', browR: 'head', eyeL: 'head', eyeR: 'head', upL: 'torso', upR: 'torso', foL: 'torso', foR: 'torso', handL: 'torso', handR: 'torso' }, { head: HEAD_S });
  const { torso, head, club } = J;
  // arms hang from the bind elbow the sculpt was made with, then are solved to the hands every frame
  const mkArm = s => { const a = { up: J['up' + s], fo: J['fo' + s], hand: J['hand' + s], shoulder: J['up' + s].userData.rest.clone(), reach: 0 }; poseArm(a, a.fo.userData.rest, a.hand.userData.rest); return a; };
  const armL = mkArm('L'), armR = mkArm('R');
  ghostSkin('oldtom', rig, J, M);

  // glints keep his eyes alive; lamps replace them when he's angry
  const eyeGlow = new THREE.SpriteMaterial({ map: glow(), color: GHOST_CYAN, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glintMat = new THREE.SpriteMaterial({ map: glow(), color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  const eyeGlows = ['L', 'R'].map(s => { const e = J['eye' + s], l = new THREE.Sprite(eyeGlow), k = new THREE.Sprite(glintMat); l.position.set(0, 0, 0.034); l.scale.setScalar(0.06); k.position.set(-0.004, 0.006, 0.0125); k.scale.setScalar(0.0125); l.renderOrder = k.renderOrder = 2; e.add(l, k); return l; });
  // a soft halo so he reads at distance and at dusk
  const halo = glowSprite(GHOST_CYAN, 0.24); halo.scale.set(1.6, 2.4, 1); halo.position.y = 0.95; halo.renderOrder = -1; rig.add(halo);

  g.userData = { rig, J, torso, head, jaw: J.jaw, mouth: J.mouth, cap: J.cap, armL, armR, club, eyeGlow, eyeGlows, halo, materials: M, fade, time };
  animateOldTom(g, 0, { mode: 'idle' });
  return g;
}

// Stand Tom at a ball (ground-level y) so his swing sends it toward target.
export function oldTomAddress(g, ball, target) {
  const yaw = Math.atan2(target.x - ball.x, target.z - ball.z);
  g.rotation.set(0, yaw, 0);
  const off = SWING_BALL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  g.position.set(ball.x - off.x, ball.y, ball.z - off.z);
  return g;
}

// Fade the whole ghost (0..1); cheap, one shared uniform.
export function setOldTomOpacity(g, o) { g.userData.fade.value = o; }

// ---------------------------------------------------------------- animation
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3();
const _tL = new THREE.Vector3(), _tR = new THREE.Vector3(), _pL = new THREE.Vector3(), _pR = new THREE.Vector3();
const _co = new THREE.Vector3(), _cd = new THREE.Vector3(), _cf = new THREE.Vector3();
const _h = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const EYE_DARK = new THREE.Color(0x052433), EYE_HOT = new THREE.Color(0x06303f);   // sockets stay hollow; the sprites burn
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;

// Aim an upper arm, forearm and hand down S -> E -> T, all hinged on the elbow's axis so the sleeve never twists.
function limb(o, at, dir, hinge) {
  o.position.copy(at); _y.copy(dir).negate(); _x.copy(hinge).addScaledVector(_y, -hinge.dot(_y)).normalize(); _z.crossVectors(_x, _y);
  o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
function poseArm(arm, E, T) {
  const up = _w.subVectors(E, arm.shoulder).normalize(), fo = _p.subVectors(T, E).normalize(), hinge = _h.crossVectors(up, fo);
  if (hinge.lengthSq() < 1e-6) hinge.set(1, 0, 0).cross(up).cross(up).negate();   // a straight arm: any steady axis will do
  hinge.normalize(); limb(arm.up, arm.shoulder, up, hinge); limb(arm.fo, E, fo, hinge); limb(arm.hand, T, fo, hinge);
}
// Two-bone arm: shoulder -> T (torso space), elbow bends toward pole.
function solveArm(arm, T, pole) {
  const S = arm.shoulder;
  _w.subVectors(T, S); const d = _w.length(); _w.divideScalar(d || 1);
  if (d >= UA + FA - 1e-4) _e.copy(S).addScaledVector(_w, d * UA / (UA + FA));
  else {
    const along = (UA * UA - FA * FA + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UA * UA - along * along));
    _p.copy(pole).addScaledVector(_w, -pole.dot(_w)).normalize();
    _e.copy(S).addScaledVector(_w, along).addScaledVector(_p, h);
  }
  poseArm(arm, _e, T);
}
// Club pivot at origin (rig space), shaft pointing along dir, face roughly toward face.
function orientClub(club, origin, dir, face) {
  club.position.copy(origin);
  _y.copy(dir).negate().normalize();
  _z.copy(face).addScaledVector(_y, -face.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  club.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
// rig-space points/directions -> torso space (call after the torso is posed)
function rigToTorso(torso, v) { torso.updateMatrix(); return v.applyMatrix4(_m.copy(torso.matrix).invert()); }
function dirToTorso(torso, v) { return v.applyQuaternion(_q.copy(torso.quaternion).invert()); }

// Swing timeline: α = hands' angle round the arc (+ back, − through), hinge = wrist cock.
const A_TOP = 2.3, A_FIN = -2.55, HINGE = 1.65;
function swingPose(k) {
  let a, h, f = 0;                          // f: follow-through progress
  if (k < 0.1) { a = 0.05 * Math.sin(k / 0.1 * Math.PI * 2); h = 0; }
  else if (k < 0.42) { const u = (k - 0.1) / 0.32; a = A_TOP * (0.5 - 0.5 * Math.cos(u * Math.PI)); h = HINGE * smooth(0.05, 0.75, u); }
  else if (k < 0.46) { a = A_TOP; h = HINGE; }
  else if (k < SWING_IMPACT) { const u = (k - 0.46) / (SWING_IMPACT - 0.46); a = A_TOP * (1 - u * u); h = HINGE * (1 - u * u * u); }
  else if (k < 0.74) { const u = (k - SWING_IMPACT) / (0.74 - SWING_IMPACT); f = 1 - (1 - u) * (1 - u); a = A_FIN * f; h = -HINGE * Math.pow(f, 0.7); }
  else { f = 1; a = A_FIN; h = -HINGE; }
  return { a, h, f };
}

export function animateOldTom(g, t, state = { mode: 'idle' }) {
  const U = g.userData, { rig, J, torso, head, jaw, mouth, armL, armR, club } = U, set = (o, dx = 0, dy = 0, dz = 0) => o.position.copy(o.userData.rest).add(_v.set(dx, dy, dz));
  const mode = state?.mode ?? 'idle', k = clamp01(state?.k ?? 0);
  // defaults; each mode overrides what it needs
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  torso.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); head.scale.setScalar(HEAD_S); set(head);
  jaw.rotation.set(0, 0, 0); mouth.scale.set(1, 0.3, 1); set(mouth);
  for (const [s, k] of [['L', 1], ['R', -1]]) { J['tash' + s].rotation.z = 0; J['tash' + s].scale.setScalar(1); J['brow' + s].rotation.z = 0; set(J['brow' + s]); J['eye' + s].scale.setScalar(1); }
  J.cap.rotation.x = -0.08; set(J.cap);
  const tash = (l, r = -l) => { J.tashL.rotation.z = l; J.tashR.rotation.z = r; }, brows = (dy, tilt = 0) => { set(J.browL, 0, dy); set(J.browR, 0, dy); J.browL.rotation.z = tilt; J.browR.rotation.z = -tilt; };
  armL.reach = armR.reach = 0;
  let eyeHot = 0;
  _pL.set(1, -0.6, -0.6); _pR.set(-1, -0.6, -0.6);   // elbows out and back
  let handsInTorso = false;

  if (mode === 'swing') {
    const { a, h, f } = swingPose(k), wind = Math.max(0, a / A_TOP), through = Math.max(0, a / A_FIN);
    armL.reach = wind; armR.reach = through;
    rig.rotation.y = -Math.PI / 2;                     // side-on: rig +X (his left) becomes group +Z
    const shift = 0.06 * smooth(0.42, 0.6, k) - 0.02 * smooth(0.1, 0.4, k);
    rig.position.z = shift;                            // weight shift toward the target (group +Z)
    rig.position.y = 0.01 * Math.sin(t * 1.6);
    const turn = a > 0 ? -1.25 * (a / A_TOP) : 1.5 * (a / A_FIN);
    torso.rotation.x = lerp(TILT, 0.1, smooth(SWING_IMPACT, 0.85, k));
    torso.rotation.y = turn;
    torso.rotation.z = a > 0 ? 0.1 * (a / A_TOP) : -0.18 * (a / A_FIN);
    head.rotation.y = -turn * 0.8 * (1 - f) + 0.25 * f;
    head.rotation.x = lerp(0.22, -0.15, f);
    const b = a + h;
    _co.copy(_S).addScaledVector(_D, HAND_R * Math.cos(a)).addScaledVector(_B, HAND_R * Math.sin(a));
    _cd.copy(_D).multiplyScalar(Math.cos(b)).addScaledVector(_B, Math.sin(b));
    _cf.copy(_D).multiplyScalar(Math.sin(b)).addScaledVector(_B, -Math.cos(b));
    _co.x -= shift;                                     // hands stay on the arc to the ball, not the weight shift
    orientClub(club, _co, _cd, _cf);
    _tL.copy(_co).addScaledVector(_cd, 0.045); _tR.copy(_co).addScaledVector(_cd, 0.125);
    _pL.set(0.3, -1, 0); _pR.set(-0.3, -1, 0);
    // a twitch of satisfaction once it's struck
    const tw = smooth(0.62, 0.7, k) * (1 - smooth(0.8, 0.95, k));
    tash(0.25 * tw);
  } else if (mode === 'gloat') {
    rig.position.y = 0.22 + 0.06 * Math.sin(t * 3);
    rig.rotation.y = t * 1.6;
    rig.rotation.z = 0.06 * Math.sin(t * 3 + 1);
    const pump = 0.05 * Math.sin(t * 6);
    torso.rotation.x = -0.12;
    head.rotation.x = -0.32 + 0.05 * Math.sin(t * 14);
    jaw.rotation.x = 0.28 + 0.18 * Math.sin(t * 14);   // "ho ho ho"
    mouth.scale.set(0.95, 0.75 + 0.35 * Math.sin(t * 14), 1); set(mouth, 0, -0.01);
    J.tashL.scale.setScalar(1.05 + 0.04 * Math.sin(t * 14)); J.tashR.scale.copy(J.tashL.scale);
    tash(0.3); brows(0.012);
    _tL.set(0.36, HIP_Y + 0.9 + pump, 0.1); _tR.set(-0.36, HIP_Y + 0.9 - pump, 0.1);
    _cd.set(-0.35, 1, 0.15).normalize(); _cf.set(0, 0, 1);
    _co.copy(_tR).addScaledVector(_cd, -0.05);
    orientClub(club, _co, _cd, _cf);
    _pL.set(1, -0.4, -0.3); _pR.set(-1, -0.4, -0.3);
  } else if (mode === 'scare') {
    const e = 1 - Math.pow(1 - smooth(0, 0.35, k), 3), shake = 0.012 * smooth(0.2, 0.4, k);
    rig.position.set(Math.sin(t * 53) * shake, 0.06 * (1 - e), 0.55 * e);
    torso.rotation.x = 0.72 * e;
    head.rotation.x = -0.6 * e + Math.sin(t * 41) * shake * 3;
    J.cap.rotation.x = -0.08 - 0.45 * e; set(J.cap, 0, 0.07 * e);   // cap pops up in fright
    head.rotation.z = Math.sin(t * 37) * shake * 4;
    head.scale.setScalar(HEAD_S * (1 + 1.3 * e));
    set(head, 0, -0.03 * e);
    jaw.rotation.x = 0.75 * e;
    mouth.scale.set(1 + 0.25 * e, 0.3 + 1.1 * e, 1); set(mouth, 0, -0.03 * e, -0.008 * e);
    tash(0.35 * e); brows(-0.01 * e, 0.6 * e);   // kindly -> furious
    J.eyeL.scale.set(1 + 0.5 * e, 1 + 0.7 * e, 1); J.eyeR.scale.copy(J.eyeL.scale);
    eyeHot = e;
    // claws forward at face height (torso space), fingers trembling
    _tL.set(0.24, 0.52 + Math.sin(t * 47) * shake, 0.5); _tR.set(-0.24, 0.52 + Math.sin(t * 43) * shake, 0.5);
    _tL.lerpVectors(_v.set(0.24, 0.0, 0.08), _tL, e); _tR.lerpVectors(_w.set(-0.24, 0.0, 0.08), _tR, e);
    handsInTorso = true;
    _pL.set(1, -0.3, 0); _pR.set(-1, -0.3, 0);
    // the club drops from his hand and hangs at his side
    _cd.set(-0.15, -1, 0.35).normalize(); _cf.set(1, 0, 0);
    torso.updateMatrix(); _co.copy(_tR).applyMatrix4(torso.matrix);
    orientClub(club, _co, _cd, _cf);
  } else {
    // idle: hovering, leaning on his club, hand on hip, the odd moustache twitch
    rig.position.y = 0.06 + 0.025 * Math.sin(t * 1.6);
    rig.rotation.z = 0.03 * Math.sin(t * 0.9);
    rig.rotation.y = 0.08 * Math.sin(t * 0.4);
    torso.rotation.x = 0.05 + 0.02 * Math.sin(t * 1.6 + 0.6);
    head.rotation.y = 0.3 * Math.sin(t * 0.5) * Math.sin(t * 0.23);
    head.rotation.x = 0.04 * Math.sin(t * 0.7);
    _cd.set(-0.1, -1, 0.12).normalize(); _cf.set(0, 0, 1);
    _co.set(-0.36, 0.01, 0.3).addScaledVector(_cd, -CLUB_LEN);
    orientClub(club, _co, _cd, _cf);
    _tR.copy(_co).y += 0.035;
    _tL.set(0.21, HIP_Y + 0.06, 0.07);                  // hand on hip
    _pL.set(1, 0.1, -0.4); _pR.set(-1, -0.3, -0.6);
    const ph = (t + 1.3) % 3.7;
    if (ph < 0.45) {
      const tw = Math.sin(ph / 0.45 * Math.PI * 4) * (1 - ph / 0.45);
      tash(0.28 * tw, -0.14 * tw); set(J.browL, 0, 0.006 * Math.abs(tw));
    }
  }

  if (!handsInTorso) { rigToTorso(torso, _tL); rigToTorso(torso, _tR); }
  dirToTorso(torso, _pL); dirToTorso(torso, _pR);
  for (const [a, s] of [[armL, 1], [armR, -1]]) a.shoulder.copy(a.up.userData.rest).add(_v.set(s * -0.07, -0.03, 0.13).multiplyScalar(a.reach));   // the far shoulder rolls round in front of the chest
  solveArm(armL, _tL, _pL); solveArm(armR, _tR, _pR);

  // eyes: dark beads -> burning lamps
  U.time.value = t;
  const em = U.materials.dark.uniforms;
  em.uColor.value.copy(EYE_DARK).lerp(EYE_HOT, eyeHot); em.uGlow.value = eyeHot * 0.25;
  for (const l of U.eyeGlows) l.visible = eyeHot > 0.01;
  U.eyeGlow.opacity = eyeHot * (0.85 + 0.15 * Math.sin(t * 50));
  U.halo.material.opacity = 0.24 + 0.16 * eyeHot;
}

// ---------------------------------------------------------------- jumpscare face
// Dead skin: blotches, bruised sockets and cheeks, forehead furrows, and cracks that follow the bone.
const ROT = `if (p.y < 0.24) {
    float x = abs(p.x), m = wisp(p * 3.1) * wisp(p.zxy * 5.3); c *= 0.62 + 0.7 * m;
    float hollow = smoothstep(0.088, 0.052, length((vec2(x, p.y) - vec2(0.088, 0.052)) * vec2(1.0, 1.1))) * smoothstep(0.21, 0.17, p.z);
    float run = smoothstep(0.02, 0.006, abs(x - 0.09 - 0.012 * sin(p.y * 45.0 + p.x * 8.0))) * smoothstep(-0.17, -0.02, p.y) * step(p.y, 0.05);   // it has wept black
    hollow = max(hollow, max(0.75 * run * step(0.0, p.z), 0.7 * smoothstep(0.1, 0.02, length((vec2(x, p.y) - vec2(0.15, -0.15)) * vec2(1.6, 0.8)))));
    c = mix(c, uDeep, hollow); ao *= 1.0 - hollow;
    float fy = (p.y - 0.2) + x * 0.12 * sin(x * 30.0), fur = abs(fract(fy * 27.0 + 0.5) - 0.5) / 27.0;
    c = mix(c, uDeep, 0.65 * smoothstep(0.0042, 0.0012, fur) * smoothstep(0.17, 0.19, p.y) * smoothstep(0.15, 0.09, x));
    float k = abs(sin(p.x * 23.0 + sin(p.y * 31.0) * 1.7 + sin(p.z * 27.0)) + 0.6 * sin(p.y * 37.0 + sin(p.x * 41.0) * 1.3)); c = mix(c, uDeep, 0.4 * smoothstep(0.1, 0.0, k) * wisp(p * 5.0));
    c = mix(c, uDeep, 0.7 * smoothstep(0.013, 0.004, abs(p.x) - 0.0) * smoothstep(0.09, 0.12, p.y) * smoothstep(0.17, 0.14, p.y));
  }`;
// A separate, more grotesque close-up head. Origin at the face centre, it looks
// down +Z and is ~0.7 m tall: parent it to the camera at (0, 0, -0.6) (the camera
// must itself be in the scene) and toggle .visible. Drive it with animateScareFace.
export function buildScareFace() {
  const fade = { value: 1 }, time = { value: 0 }, o = { fade, time };
  const M = {
    skin: ghostMat(0xffffff, { alpha: 0.82, rim: 0xc8ffff, deep: 0x010d15, crease: 2.6, light: [0.1, -0.6, 0.75], pattern: ROT, ...o }),
    dark: ghostMat(0xffffff, { alpha: 0.97, rim: 0x063346, deep: 0x010a10, ...o }),
    teeth: ghostMat(0xffffff, { alpha: 0.97, rim: 0xffffff, deep: 0x2a7086, pattern: 'c *= 0.55 + 0.45 * smoothstep(0.0, 0.05, abs(p.y + 0.257) - 0.06);', ...o }),
    hair: ghostMat(0xcdeef2, { alpha: 0.95, rim: 0xd8ffff, deep: 0x123f52, crease: 1.5, light: [0.1, -0.55, 0.8], pattern: strands('p.z > 0.08 && p.y < 0.05 ? p.y + 0.05 * smoothstep(0.03, 0.12, x) + 0.17 * smoothstep(0.1, 0.21, x) : p.y > 0.1 && p.z > 0.06 ? x * 0.75 - p.y * 0.7 : p.y - 0.4 * x', 620), ...o }),
  };
  const g = new THREE.Group(); g.name = 'OldTomScare';
  const inner = new THREE.Group(); inner.position.y = 0.06; g.add(inner);
  const J = joints('scare', inner, { jaw: 'skull', tashL: 'skull', tashR: 'skull', browL: 'skull', browR: 'skull' });
  ghostSkin('scare', inner, J, M);
  const eyes = [1, -1].map(s => { const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf2ffff, transparent: true })), l = glowSprite(GHOST_CYAN, 0.9); pupil.position.set(s * 0.084, 0.052, 0.135); l.position.set(0, 0, 0.03); pupil.renderOrder = 1; l.renderOrder = 2; pupil.add(l); J.skull.add(pupil); return { pupil, glow: l }; });
  const throat = glowSprite(GHOST_CYAN, 0.35); throat.position.set(0, -0.27, 0.1); throat.scale.set(0.12, 0.2, 1); throat.renderOrder = 2; J.skull.add(throat);
  g.userData = { J, eyes, throat, materials: M, fade, time };
  animateScareFace(g, 0, 1);
  return g;
}

// k: 0 -> 1 over the scare (pops in fast, then screams and shudders).
export function animateScareFace(f, t, k = 1) {
  const U = f.userData;
  const pop = smooth(0, 0.18, k), s = 0.6 + 0.4 * pop + 0.08 * Math.sin(Math.min(1, k / 0.25) * Math.PI);
  f.scale.setScalar(s * 0.86);
  f.rotation.set(Math.sin(t * 31) * 0.03, Math.sin(t * 23) * 0.04, Math.sin(t * 37) * 0.05);
  const scream = 1 + 0.1 * Math.sin(t * 34), J = U.J;
  J.jaw.position.copy(J.jaw.userData.rest); J.jaw.position.y += 0.055 - 0.105 * pop * scream; J.jaw.rotation.x = 0.16 * pop * scream;   // it opens further than a jaw should
  J.jaw.position.x += 0.006 * Math.sin(t * 29);
  J.tashL.rotation.z = 0.16 + 0.08 * Math.sin(t * 40); J.tashR.rotation.z = -0.16 - 0.08 * Math.sin(t * 43);
  J.browL.rotation.z = 0.12 * pop + 0.03 * Math.sin(t * 38); J.browR.rotation.z = -0.12 * pop + 0.03 * Math.sin(t * 33);
  const flick = 0.75 + 0.25 * Math.sin(t * 57) * Math.sin(t * 13);
  for (const e of U.eyes) { e.glow.material.opacity = flick; e.glow.scale.setScalar(0.17 * (0.9 + 0.2 * flick)); e.pupil.material.opacity = smooth(0, 0.06, k); }
  U.throat.material.opacity = 0.22 + 0.15 * flick; U.throat.position.y = -0.27 - 0.05 * pop; U.throat.scale.y = 0.2 + 0.08 * pop * scream;
  U.time.value = t * 3;
  U.fade.value = smooth(0, 0.06, k);
}
