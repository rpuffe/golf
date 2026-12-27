// Golfers: the five selectable player characters. Each is one sculpted, skinned
// model (tools/sculpt/models/<id>.mjs, baked to web/models/<id>.bin) wrapped
// round the joints below.
//
// Space: origin at the feet, facing +Z. In 'swing' mode the rig turns side-on
// (like Old Tom) so the shot flies toward group +Z and the ball sits at
// g.userData.swingBall: stand them at a ball with golferAddress(). Every
// character shares one rig (two-bone IK arms, hinged legs) and one animator;
// proportions and personality numbers live in golfer-rig.mjs.
//
// Meshes carry shape and folds; everything finer (stripes, tweed, knitting,
// stubble, the mouth) is drawn by the material from the bind-pose position, so
// it stays crisp at any distance and costs no triangles. g.userData.setLod(1)
// swaps in the far meshes.

import * as THREE from 'three';
import { loadModels, attachModel, model, surface } from './models.js';
import { SPECS, FOOT_H, LID_GAP, bindArm, bindJoints } from './golfer-rig.mjs';

export const GOLFERS = [
  { id: 'pro', name: 'The Pro', blurb: 'Never misses. Allegedly.' },
  { id: 'birdie', name: 'Grandma Birdie', blurb: 'Eighty-four. Plays off four.' },
  { id: 'kid', name: 'Caddie Kid', blurb: 'Small kid. Enormous bag.' },
  { id: 'bogey', name: 'Sir Bogey', blurb: 'Par is for peasants.' },
  { id: 'mascot', name: 'The Mascot', blurb: 'Big ball. Bigger dreams.' },
];
// What you see of yourself in first person: [sleeve, skin].
export const ARMS = { pro: [0x1f6fd0, 0x9a5f3c], birdie: [0xf08fa8, 0xf3c2a2], kid: [0xf2c23c, 0xe9a878], bogey: [0x8d6a38, 0xf4c4a6], mascot: [0xf2641f, 0xd9956a] };
export const ROOM_SLEEVES = new Set(['pro', 'birdie', 'mascot']);   // whose sleeves take the room colour
await loadModels(GOLFERS.map(g => g.id));

const BALL_R = 0.07;                       // matches physics.js R
export const GOLFER_IMPACT = 0.55;         // swing k at which the club meets the ball

// ---------------------------------------------------------------- materials
// surface() plus what a drawn costume needs. A pattern may also set
//   gH  surface height in metres (folds, knitting, seams: lit as real relief)
//   gR  roughness            gE  light of its own
// and has these to draw with (all distances in metres):
const DRAW = `
float gH = 0.0, gR = -1.0, px = 0.001; vec3 gE = vec3(0.0);
float inside(float d) { return clamp(0.5 - d / px, 0.0, 1.0); }                       // 1 where d < 0, one pixel soft
float band(float x, float at, float w) { return inside(abs(x - at) - w); }
float close(float waves) { return 1.0 - smoothstep(0.05, 0.2, px * waves); }           // fades detail of that many waves a metre
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float ridge(float d, float w) { float k = max(w, 2.0 * px); d /= k; return exp(-d * d) * w / k; }                  // a stitch or seam, w wide, for gH
float stick(vec3 p, vec3 a, vec3 b) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
float blob(vec3 p, vec3 c, float r) { vec3 d = (p - c) / r; return exp(-dot(d, d)); }
float folds(vec3 p, vec3 waves) { return noise(p * waves) + 0.5 * noise(p * waves * 2.1 + 7.0) - 0.75; }
`;
function drawn(color, { uniforms = {}, declare = '', pattern = '', ...opt }) {
  const m = surface(color, { ...opt, pattern: `px = max(1e-5, 0.7 * length(fwidth(p))); ${pattern}` });
  const base = m.onBeforeCompile, key = m.customProgramCacheKey() + declare;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    base(s); Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `${DRAW}${declare}\nvoid main() {`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gR >= 0.0) roughnessFactor = gR;')
      .replace('#include <clearcoat_normal_fragment_begin>', `{ vec3 vp = -vViewPosition, sx = dFdx(vp), sy = dFdy(vp), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
        gH *= 1.0 - smoothstep(0.008, 0.016, px); vec3 gr = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2); normal = normalize(abs(det) * normal - gr); }\n#include <clearcoat_normal_fragment_begin>`)
      .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance += gE;\n#include <lights_physical_fragment>');
  };
  // three's clone() drops shader hooks, and main.js clones materials to ghost a friend
  m.clone = () => Object.assign(new THREE.MeshStandardMaterial().copy(m), { onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey });
  return m;
}
const n3 = v => v.toFixed(5);                                   // a GLSL float
const v3 = (...p) => `vec3(${p.flat().map(n3).join(', ')})`;
const hex = c => `HEX(${new THREE.Color(c).getHex()})`;
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const PART = 'int part = int(vTint.r * 7.0 + 0.5); col = diffuseColor.rgb;\n';       // which idPart shape this is

// The mouth is drawn on the face, and the jaw bone moves the skin it sits on.
// uMouth: half width factor, opening, smile (+) or frown (-), lopsidedness.
function mouth(S, { lip, gap = 0, teeth = 0.02, deep = 0.055, curl = 0.03, lipW = 0.0065 }) {
  const [x, y, w] = S.face.mouth, hy = S.hipY + S.sY + S.neck;
  return `vec3 vp = -vViewPosition, X = dFdx(vp), Y = dFdy(vp), N = normalize(cross(X, Y)), V = normalize(vp), t = V - N * dot(V, N);
    float xx = dot(X, X), yy = dot(Y, Y), xy = dot(X, Y), dt = max(1e-12, xx * yy - xy * xy), tx = dot(t, X), ty = dot(t, Y);
    vec3 slip = (dFdx(vRest) * (tx * yy - ty * xy) + dFdy(vRest) * (ty * xx - tx * xy)) / dt / max(0.35, abs(dot(V, N)));
    if (p.z > 0.05 && abs(p.y - ${n3(hy + y)}) < 0.1) {
    float hw = ${n3(w)} * uMouth.x, mx = p.x - ${n3(x)}, my = p.y - ${n3(hy + y)}, u = clamp(mx / hw, -1.0, 1.0), a = 1.0 - u * u;
    float top = uMouth.z * ${n3(curl)} * (u * u - 0.35) + uMouth.w * mx, H = 0.0022 + uMouth.y * ${n3(deep)};
    float bot = top - H * pow(a, 0.62), over = max(0.0, abs(mx) - hw);
    float d = max(max(my - top, bot - my), over) ;
    float lipB = ${n3(lipW)} * (0.35 + 0.65 * sqrt(a)), under = my < (top + bot) * 0.5 ? 1.35 : 1.0, ld = length(vec2(max(0.0, d), over)) / (lipB * under);
    float lipM = (1.0 - smoothstep(0.75, 1.1, ld)) * (1.0 - smoothstep(0.0, 0.3, over / hw * 6.0));
    col = mix(col, ${hex(lip)}, lipM * 0.75); gH += 0.0028 * sqrt(max(0.0, 1.0 - (ld - 0.5) * (ld - 0.5) * 4.0)) * lipM * close(35.0); gR = mix(0.55, 0.36, lipM);
    // creases where the cheeks bunch up at the corners
    float cr = length(vec2((abs(mx) - hw * 1.1) * 1.6, my - top + 0.002)); gH -= 0.003 * exp(-cr * cr * 9000.0) * max(0.0, uMouth.z);
    float im = inside(d);
    if (im > 0.0) {
      vec2 q = vec2(mx, my) + slip.xy * 0.007, q2 = vec2(mx, my) + slip.xy * 0.02;             // teeth and throat sit behind the lips
      float tq = top - q.y, T = min(${n3(teeth)}, H * 0.62), th = T * (0.72 + 0.28 * sqrt(a));
      vec3 throat = mix(${hex(0x7a1f24)}, ${hex(0x24070a)}, smoothstep(0.0, 0.03, top - q2.y));
      float tongue = smoothstep(0.003, -0.003, length(vec2(q2.x * 0.55, q2.y - bot - H * 0.06)) - H * 0.42) * step(0.25, uMouth.y);
      vec3 inn = mix(throat, ${hex(0xd9606a)} * (0.75 + 0.25 * smoothstep(0.0, 0.01, abs(q2.x))), tongue);
      float cell = q.x / 0.0148, e = abs(fract(cell) - 0.5), seam = smoothstep(0.5 - 0.06 - px * 30.0, 0.5, e);
      float tm = max(inside(tq - th), (1.0 - inside(tq - T - 0.0014)) * step(H, ${n3(teeth * 2.1)}));          // upper row, and a lower one while they're clenched
      vec3 tooth = ${hex(0xfffbf2)} * (1.0 - 0.16 * seam) * (1.0 - 0.38 * smoothstep(0.55, 1.0, abs(u))) * (0.72 + 0.28 * smoothstep(0.0, 0.006, tq));
      ${gap ? `tm *= 1.0 - inside(abs(q.x) - ${n3(gap)});` : ''}
      vec3 mc = mix(inn, tooth, tm);
      gE += tooth * tm * 0.22 * im; gR = mix(gR, mix(0.5, 0.18, tm), im); gH *= 1.0 - im;
      col = mix(col, mc, im);
    }
  }`;
}
// Skin: a rosy face, darker lips and ears, faint pores. marks = extra GLSL.
function skin(S, color, { blush = 0xd9604a, rosy = 0.35, lip, marks = '', mouthOpt = {} }, uniforms) {
  const hy = S.hipY + S.sY + S.neck, [ex, ey, ez] = S.face.eye;
  return drawn(color, { rough: 0.55, fuzz: 0.35, uniforms, declare: 'uniform vec4 uMouth;', pattern: `
    vec3 f = vec3(abs(p.x), p.y - ${n3(hy)}, p.z);
    col *= 0.94 + 0.12 * noise(p * 22.0);
    float ros = blob(f, ${v3(ex * 1.25, ey - 0.075, ez)}, 0.036) + 0.9 * blob(f, ${v3(0, ey - 0.066, ez + 0.09)}, 0.024) + 0.8 * step(0.0, f.y) * smoothstep(0.03, 0.06, f.x - ${n3(ex + 0.05)}) * step(f.z, 0.05);
    col = mix(col, ${hex(blush)}, clamp(ros, 0.0, 1.0) * ${n3(rosy)});
    col *= 1.0 - 0.28 * blob(f, ${v3(ex, ey - 0.002, ez + 0.03)}, 0.05);
    gH += 0.00035 * noise(p * 420.0) * close(200.0); gE += col * 0.07;   // light through skin, so a face against the sun still reads
    ${marks}
    ${S.face.mouth ? mouth(S, { lip, ...mouthOpt }) : ''}` });
}
// An eyeball: the bone turns it, so the iris follows the gaze.
function eyeball(S, iris, { r = 0.62, pupil = 0.3, white = 0xfffaf2 } = {}) {
  const [ex, ey, ez] = S.face.eye, hy = S.hipY + S.sY + S.neck;
  return drawn(white, { rough: 0.1, fuzz: 0, pattern: `
    vec3 d = normalize(p - vec3(sign(p.x) * ${n3(ex)}, ${n3(hy + ey)}, ${n3(ez + 0.01)})); float a = acos(clamp(d.z, -1.0, 1.0)), w = px / ${n3(S.face.eyeR)}, th = atan(d.y, d.x);
    #define disc(R) smoothstep(R + w, R - w, a)
    col *= mix(1.0, 0.72, smoothstep(0.1, 0.75, d.y)) * mix(${v3(1, 0.93, 0.9)}, vec3(1.0), smoothstep(1.25, 0.8, a));
    vec3 ir = ${hex(iris)} * (0.75 + 0.5 * noise(vec3(cos(th) * 7.0, sin(th) * 7.0, a * 2.5))) * (1.15 - 0.9 * d.y) * mix(1.25, 0.8, smoothstep(${n3(pupil)}, ${n3(r)}, a));
    col = mix(col, ${hex(iris)} * 0.12, disc(${n3(r)})); col = mix(col, ir, disc(${n3(r - 0.075)})); col = mix(col, vec3(0.004), disc(${n3(pupil)}));
    float g1 = smoothstep(0.17, 0.12, length(d - normalize(vec3(-0.26, 0.34, 0.9)))), g2 = smoothstep(0.09, 0.05, length(d - normalize(vec3(0.24, -0.2, 0.95))));
    gE += vec3(1.0) * g1 * 1.6 + vec3(0.8, 0.9, 1.0) * g2 * 0.5; gR = 0.08;` });
}
// Lids and brows (and whatever hair shares their part): paint ids.
const bits = (S, skinHex, hairHex, more = '') => drawn(0xffffff, { rough: 0.6, fuzz: 0.3, pattern: `${PART}
    if (part == 0) { col = ${hex(skinHex)} * 0.92; }
    else if (part == 1) { col = ${hex(hairHex)} * (0.8 + 0.4 * noise(p * vec3(60.0, 260.0, 60.0))); gH += 0.0012 * noise(p * vec3(90.0, 420.0, 90.0)) * close(420.0); }
    ${more}
    float lash = p.y - ${n3(S.hipY + S.sY + S.neck + S.face.eye[1] + S.face.eyeR * 1.14 * LID_GAP)}; if (part == 0) col = mix(col, ${hex(shade(hairHex, 0.35))}, inside(lash - 0.0042) * step(-0.01, lash) * 0.85);` });
const hair = (color, scale = 1, amp = 0.0022, more = '') => drawn(color, { rough: 0.62, fuzz: 0.45, pattern: `
    float strand = noise(p * vec3(170.0, 60.0, 170.0) * ${n3(scale)}); col *= 0.72 + 0.5 * strand; gH += ${n3(amp)} * strand * close(${n3(170 * scale)}); ${more}` });

// ---------------------------------------------------------------- costumes
// One per golfer: (S, tint, U) => materials by name (U = the mouth's uniforms),
// plus an optional per-frame flourish. y levels: hy head joint, sh shoulders, hip.
const levels = S => ({ hip: S.hipY, sh: S.hipY + S.sY, hy: S.hipY + S.sY + S.neck });
const COSTUMES = {
  pro(S, tint, U) {
    const { hip, sh, hy } = levels(S), A = bindArm(S, 1), polo = tint ?? 0x1f6fd0, cream = 0xfff6e2, sk = 0x9a5f3c;
    return {
      mats: {
        skin: skin(S, sk, { lip: 0x8a4234, blush: 0xb0432f, rosy: 0.3, mouthOpt: { deep: 0.062, teeth: 0.024 }, marks: `
          float jawline = smoothstep(0.16, 0.06, f.y) * step(0.0, f.y) * smoothstep(-0.02, 0.05, f.z); col = mix(col, col * ${v3(0.72, 0.74, 0.82)}, jawline * 0.55 * (0.75 + 0.25 * noise(p * 300.0)));
          gH -= 0.002 * exp(-pow(length(f - ${v3(0, 0.05, 0.16)}) / 0.02, 2.0));` }, U),
        shirt: drawn(polo, { rough: 0.72, fuzz: 0.35, pattern: `${PART}
          float ax = abs(p.x), y = p.y - ${n3(hip)} + ax * 0.16 * step(ax, ${n3(S.sX)});
          vec3 a = vec3(ax, p.yz) - ${v3(A.shoulder)}; float t = dot(a, ${v3(A.up)}) / ${n3(S.UA)}, onArm = step(${n3(S.sX + 0.01)}, ax) * step(0.18, t);
          col *= 0.93 + 0.14 * noise(p * 9.0);
          float chest = (1.0 - onArm);
          col = mix(col, ${hex(cream)}, chest * band(y, 0.415, 0.03)); col = mix(col, ${hex(0xffb12e)}, chest * band(y, 0.362, 0.0095));
          col = mix(col, ${hex(shade(polo, 0.42))}, chest * inside(y - 0.352) * 0.55);
          col = mix(col, ${hex(cream)}, onArm * inside((0.565 - t) * 0.3)); col = mix(col, ${hex(0xffb12e)}, onArm * band(t * 0.3, 0.156, 0.0045));
                    gH -= 0.0012 * (ridge(ax - 0.017, 0.0025) + ridge(ax, 0.001)) * step(0.0, p.z) * inside(${n3(sh - 0.15)} - p.y);
          for (int i = 0; i < 2; i++) { float b = length(p.xy - vec2(0.0, ${n3(sh - 0.055)} - 0.05 * float(i))) - 0.0085; float bm = inside(b) * step(0.0, p.z); col = mix(col, ${hex(cream)}, bm);  }
          // a little flag embroidered on the heart
          vec2 e = p.xy - ${`vec2(0.125, ${n3(hip + 0.5)})`}; float em = max(band(e.x, 0.0, 0.0022) * band(e.y, 0.0, 0.021), inside(max(abs(e.y - 0.0115) - 0.0095 * (1.0 - e.x / 0.022), -e.x))) * step(0.0, p.z);
          col = mix(col, ${hex(0xffb12e)}, em);
          if (part == 1) { col = ${hex(cream)}; }
          gH += 0.0005 * sin(p.x * 900.0) * sin(p.y * 900.0) * sin(p.z * 900.0 + 1.0) * close(145.0);
          gH += 0.012 * folds(p, vec3(17.0, 7.0, 17.0)) * smoothstep(0.5, 0.1, p.y - ${n3(hip)}) + 0.008 * folds(p + 3.0, vec3(14.0));` }),
        trousers: drawn(0xf1e6cd, { rough: 0.82, fuzz: 0.3, pattern: `
          float ax = abs(p.x), belt = band(p.y, ${n3(hip + 0.075)}, 0.0235), below = ${n3(hip)} - p.y;
          col *= 0.95 + 0.1 * noise(p * 12.0);
          float crease = exp(-pow((ax - ${n3(S.legGap)}) / 0.008, 2.0)) * smoothstep(0.06, 0.2, below); gH += 0.004 * crease * step(0.0, p.z);
          gH += (0.012 * smoothstep(0.02, 0.12, below) * (1.0 - smoothstep(0.12, 0.3, below)) + 0.014 * smoothstep(0.38, 0.6, below) + 0.004) * folds(p, vec3(13.0, 21.0, 13.0));
          gH += 0.0004 * sin(p.x * 700.0 + p.y * 700.0) * close(110.0);
          float buckle = max(abs(p.x) - 0.033, abs(p.y - ${n3(hip + 0.075)}) - 0.025), hole = max(abs(p.x) - 0.021, abs(p.y - ${n3(hip + 0.075)}) - 0.014), gold = inside(buckle) * (1.0 - inside(hole) * (1.0 - band(p.y, ${n3(hip + 0.075)}, 0.003))) * step(0.0, p.z);
          col = mix(col, ${hex(0x3a2016)} * (0.8 + 0.4 * noise(p * 60.0)), belt); gR = mix(0.82, 0.42, belt);
          float stitch = band(abs(p.y - ${n3(hip + 0.075)}), 0.017, 0.0012) * step(0.35, fract(atan(p.x, p.z) * 14.0)); col = mix(col, ${hex(0xd9a860)}, belt * stitch * 0.8);
          col = mix(col, ${hex(0xf2b83c)} * (0.8 + 0.5 * smoothstep(-0.02, 0.02, p.x + p.y - ${n3(hip + 0.075)})), gold); gR = mix(gR, 0.25, gold); gE += ${hex(0xf2b83c)} * gold * 0.12;` }),
        shoes: drawn(0xfdf8ec, { rough: 0.36, fuzz: 0.12, pattern: `
          float ax = abs(p.x) - ${n3(S.legGap)}, sole = inside(p.y - 0.0245), saddle = inside(abs(p.z - 0.05 + (p.y - 0.05) * 0.5) - 0.03);
          col = mix(col, ${hex(0x7c3a20)} * (0.85 + 0.3 * noise(p * 50.0)), saddle * (1.0 - sole)); gH -= 0.0016 * (exp(-pow((abs(p.z - 0.05 + (p.y - 0.05) * 0.5) - 0.03) / 0.0022, 2.0)));
          float lace = band(fract(p.z * 48.0), 0.5, 0.2) * band(ax, 0.0, 0.023) * step(0.03, p.z) * inside(p.z - 0.098) * step(0.07, p.y); col = mix(col, ${hex(0xfff8ea)}, lace); gH += 0.0022 * lace;
          float perf = smoothstep(0.35, 0.2, length(vec2(fract(p.z * 95.0) - 0.5, (length(p - vec3(sign(p.x) * ${n3(S.legGap)}, 0.05, 0.135)) - 0.05) * 95.0))); col *= 1.0 - 0.5 * perf * step(0.1, p.z) * (1.0 - sole) * close(95.0);
          col = mix(col, mix(${hex(0x8a5a34)}, ${hex(0x3a241a)}, inside(p.y - 0.014)), sole); gH -= 0.002 * exp(-pow((p.y - 0.0245) / 0.002, 2.0)); gR = mix(0.34, 0.8, sole);` }),
        hair: hair(0x1c120e, 1.3, 0.004, `float edge = smoothstep(0.0, 0.05, p.y - ${n3(hy + 0.17)}); col = mix(${hex(shade(sk, 0.5))}, col, 0.45 + 0.55 * edge);`),
        visor: drawn(0xfffaf0, { rough: 0.7, fuzz: 0.3, pattern: `
          
           gH -= 0.001 * ridge(p.y - ${n3(hy + 0.366)}, 0.0012); col = mix(col, ${hex(polo)}, band(p.y - p.z * 0.06, ${n3(hy + 0.366)}, 0.007));
          gH -= 0.0008 * ridge((fract(p.z * 45.0) - 0.5) / 45.0, 0.0015) * step(0.16, p.z);` }),
        eye: eyeball(S, 0x7a4a1e), bits: bits(S, sk, 0x1c120e),
        glove: drawn(0xfdfaf3, { rough: 0.62, fuzz: 0.3, pattern: `
          vec3 q = p - ${v3(A.wrist)}; float cuff = dot(q, ${v3(A.z)}); col *= 0.95 + 0.08 * noise(p * 90.0); gH += 0.0003 * noise(p * 300.0) * close(150.0);
          col = mix(col, ${hex(polo)}, band(cuff, 0.012, 0.007));` }),
      },
    };
  },

  birdie(S, tint, U) {
    const { hip, sh, hy } = levels(S), A = bindArm(S, 1), wool = tint ?? 0xf08fa8, sk = 0xf3c2a2, cream = 0xfff3df, hem = hip - 0.265, [ex, ey] = S.face.eye;
    const flesh = skin(S, sk, { lip: 0xc2384a, blush: 0xf0605a, rosy: 0.5, mouthOpt: { deep: 0.05, teeth: 0.013, curl: 0.026, lipW: 0.0075 }, marks: `
      // crow's feet, laughter lines and a powdering of rouge
      float feet = 0.0; for (int i = 0; i < 3; i++) { float k = float(i) - 1.0; feet += ridge(f.y - ${n3(ey - 0.012)} - k * 0.35 * (f.x - ${n3(ex + 0.035)}) - k * 0.008, 0.002) * smoothstep(${n3(ex + 0.045)}, ${n3(ex + 0.055)}, f.x) * smoothstep(${n3(ex + 0.085)}, ${n3(ex + 0.06)}, f.x) * step(0.03, f.z); }
      float laugh = ridge(length(f.xy - vec2(0.028, 0.075)) - 0.052, 0.0035) * step(0.055, f.x) * smoothstep(0.03, 0.05, f.y) * smoothstep(0.125, 0.1, f.y) * step(0.05, f.z);
      gH -= 0.002 * feet + 0.0024 * laugh; col *= 1.0 - 0.1 * feet - 0.14 * laugh;
      float shadow = blob(f, ${v3(ex, ey + 0.035, 0.15)}, 0.035); col = mix(col, ${hex(0x9fb6e0)}, shadow * 0.35);` }, U);
    return {
      wood: 0x7a3b6a,
      mats: {
        skin: flesh, hand: flesh,
        cardigan: drawn(wool, { rough: 0.92, fuzz: 0.75, pattern: `
          vec3 m = vec3(abs(p.x), p.yz), a = m - ${v3(A.shoulder)}, b = m - ${v3(A.elbow)}; float t = dot(a, ${v3(A.up)}), t2 = dot(b, ${v3(A.fo)}), y = p.y - ${n3(hip)};
          float arm = step(${n3(S.sX + 0.045)}, m.x + max(0.0, y - 0.28) * 0.25), low = step(0.0, t2) * arm, run = mix(y, mix(t, t2 + ${n3(S.UA)}, low), arm);
          vec3 ax = mix(${v3(A.up)}, ${v3(A.fo)}, low); float ang = mix(atan(p.x, p.z), atan(dot(mix(a, b, low), cross(ax, vec3(0, 0, 1))), p.z), arm), around = ang * mix(0.2, 0.066, arm);
          float cuff = max(arm * inside(${n3(S.FA * 0.745)} - t2), (1.0 - arm) * inside(y - 0.068));
          // cables twist between ribs of moss stitch
          float lane = abs(fract(around / 0.075 + 0.5) - 0.5) * 0.075, tw = sin(run * 95.0) * 0.0085;
          float cable = max(exp(-pow((fract(around / 0.075) * 0.075 - 0.0375 - tw) / 0.0075, 2.0)), exp(-pow((fract(around / 0.075) * 0.075 - 0.0375 + tw) / 0.0075, 2.0)) * (0.75 + 0.25 * sin(run * 190.0)));
          float stitch = abs(sin(around * 520.0 + sin(run * 520.0) * 0.6)) * abs(sin(run * 420.0)), rib = pow(abs(sin(around * 210.0)), 0.7);
          float front = step(0.0, p.z) * (1.0 - arm), plk = inside(abs(p.x) - 0.024) * front * inside(${n3(hip + 0.03)} - p.y);
          float relief = mix(mix(0.0042 * cable * (1.0 - plk) * close(45.0) + 0.0011 * stitch * close(85.0), 0.0032 * rib, cuff), 0.002 * abs(sin(p.y * 330.0)), plk);
          gH += relief + 0.006 * folds(p, vec3(15.0, 9.0, 15.0));
          col *= mix(0.8 + 0.24 * cable + 0.08 * stitch, 0.8 + 0.25 * rib, cuff);
          col = mix(col, ${hex(shade(wool, 0.72))} * (0.85 + 0.2 * rib), cuff); col = mix(col, ${hex(cream)} * (0.88 + 0.12 * abs(sin(p.y * 330.0))), plk);
          float neck = inside(${n3(sh + 0.012)} - p.y - max(0.0, p.z) * 0.33) * inside(length(p.xz) - 0.115); col = mix(col, ${hex(cream)}, neck);
          // roses on the pockets
          vec2 r = vec2(m.x - 0.125, y - 0.15) * 0.62; float q = length(r), pet = inside(q - 0.0165 - 0.0035 * cos(atan(r.y, r.x) * 5.0)) * front; float leaf = inside(length(vec2(abs(r.x) - 0.021, r.y + 0.012) * vec2(0.8, 1.4)) - 0.0115) * front;
          col = mix(col, ${hex(0x5f9a5a)}, leaf); col = mix(col, ${hex(0xd8405a)} * (0.75 + 0.4 * abs(sin(q * 420.0 + atan(r.y, r.x)))), pet); gH += 0.0025 * smoothstep(0.018, 0.008, q) * front;` }),
        skirt: drawn(0x6b4a86, { rough: 0.88, fuzz: 0.45, pattern: `
          float an = atan(p.x, p.z), pl = an / 6.28318 * 22.0, fp = fract(pl), y = p.y - ${n3(hem)};
          vec2 q = vec2(an / 6.28318 * 11.0, y / 0.115); vec2 g = abs(fract(q) - 0.5), wq = fwidth(vec2(p.y / 0.115)) + 0.01;
          float weave = 0.5 + 0.5 * sin((p.y + an * 0.24) * 900.0); weave = mix(0.5, weave, close(145.0));
          float bx = smoothstep(0.26, 0.27, g.x), by = smoothstep(0.26, 0.27, g.y);
          col = mix(col, ${hex(0xb78fd0)}, bx * 0.5 * (0.7 + 0.6 * weave)); col = mix(col, ${hex(0x3c2a58)}, by * 0.5 * (1.3 - 0.6 * weave));
          float lx = smoothstep(0.035, 0.022, abs(g.x - 0.13)), ly = smoothstep(0.035, 0.022, abs(g.y - 0.13));
          col = mix(col, ${hex(0xf4c85a)}, max(lx, ly) * 0.85); col = mix(col, ${hex(0xe04a5a)}, max(smoothstep(0.03, 0.015, g.x), smoothstep(0.03, 0.015, g.y)) * 0.7);
          float deep = smoothstep(0.0, 0.1, ${n3(hip - 0.02)} - p.y); gH += 0.011 * deep * (smoothstep(0.0, 0.85, fp) - smoothstep(0.88, 1.0, fp)); col *= 1.0 - 0.35 * deep * smoothstep(0.86, 0.97, fp);
          gH += 0.002 * ridge(y - 0.012, 0.002);` }),
        legs: drawn(0xffffff, { rough: 0.8, fuzz: 0.35, pattern: `
          ${PART} float ax = abs(p.x) - ${n3(S.legGap)}, sock = inside(p.y - 0.152);
          col = ${hex(0xdba98a)} * (0.92 + 0.1 * noise(p * 40.0)); gH += 0.002 * noise(p * vec3(30.0, 60.0, 30.0));
          float rib = abs(sin(atan(ax, p.z) * 13.0)); col = mix(col, ${hex(0xfff6e8)} * (0.8 + 0.2 * rib), sock); gH += 0.002 * rib * sock;
          if (part == 1) { col = ${hex(0xd23a48)}; gR = 0.26; gH -= 0.0014 * ridge(p.z - 0.075 + ax * ax * 9.0, 0.002); } else if (part == 2) { col = ${hex(0x6a3a26)}; gR = 0.8; } else if (part == 3) { col = ${hex(cream)}; gR = 0.5; gH += 0.001 * sin(ax * 900.0) * close(140.0); }` }),
        hair: hair(0xd8d2ec, 0.8, 0.0035, `col = mix(${hex(0x9d92c4)}, col, 0.35 + 0.65 * vTint.a);`),
        trim: drawn(0xffffff, { rough: 0.2, fuzz: 0.12, pattern: `${PART}
          if (part == 1) { col = ${hex(0xe02a30)}; gE += ${hex(0xff5040)} * 0.04; gR = 0.16; } else if (part == 2) { float fr = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0); col = mix(${hex(0xf0c8d8)}, ${hex(0xfffaf0)}, fr); gE += vec3(0.05); gR = 0.22; }
          else { col = ${hex(0xc83a56)}; gR = 0.3; vec2 h = abs(vec2(p.x, fract((p.y - ${n3(hip + 0.225)}) / 0.075 + 0.5) * 0.075 - 0.0375)) - 0.0042; col *= 1.0 - 0.7 * inside(length(h) - 0.0018); }` }),
        eye: eyeball(S, 0x3f8f78, { r: 0.6, pupil: 0.28 }), bits: bits(S, sk, 0xb9b0d6, `if (part == 0) { col = mix(${hex(sk)} * 0.9, ${hex(0x8fa8dc)}, 0.45 * step(${n3(hy + ey)}, p.y)); }`),
      },
    };
  },

  kid(S, tint, U) {
    const { hip, sh, hy } = levels(S), A = bindArm(S, 1), team = tint ?? 0xe2402f, sk = 0xe9a878, knee = hip - S.TL, [ex, ey] = S.face.eye, ginger = 0xc85a22;
    const flesh = skin(S, sk, { lip: 0xb5543f, blush: 0xe2553a, rosy: 0.5, mouthOpt: { deep: 0.055, teeth: 0.0165, gap: 0.0045, curl: 0.03, lipW: 0.0055 }, marks: `
      // freckles over the nose and cheeks
      vec2 fq = f.xy * 95.0; vec2 fi = floor(fq); float fh = hash3(vec3(fi, sign(p.x))), fz = blob(f, ${v3(ex * 0.9, 0.105, 0.14)}, 0.052) * step(0.05, f.z);
      float fd = length(fract(fq) - 0.5 - 0.25 * vec2(sin(fh * 40.0), cos(fh * 57.0))); col = mix(col, ${hex(0xa8552c)}, smoothstep(0.27, 0.14, fd) * step(0.4, fh) * smoothstep(0.25, 0.6, fz) * 0.75 * close(60.0));
      // scabby knees: a graze on one, crossed plasters on the other
      vec3 k = p - vec3(sign(p.x) * ${n3(S.legGap)}, ${n3(knee)}, 0.05); float leg = step(p.y, ${n3(hip - 0.05)}) * step(abs(k.y), 0.06) * step(0.0, p.z);
      col = mix(col, ${hex(0xd8604a)}, leg * 0.45 * exp(-dot(k.xy, k.xy) * 1400.0));
      float gz = leg * step(p.x, 0.0) * inside(length(k.xy * vec2(1.0, 1.35)) - 0.0145 - 0.005 * noise(p * 130.0)); col = mix(col, ${hex(0x7c2018)} * (0.7 + 0.6 * noise(p * 260.0)), gz * 0.9); gH += gz * 0.002 * noise(p * 200.0);
      vec2 r = mat2(0.8, 0.6, -0.6, 0.8) * k.xy, r2 = vec2(-r.y, r.x); float pd = min(max(abs(r.x) - 0.027, abs(r.y) - 0.0085), max(abs(r2.x) - 0.027, abs(r2.y) - 0.0085)), pl = leg * step(0.0, p.x) * inside(pd);
      col = mix(col, ${hex(0xf6d2a0)} * (1.0 - 0.18 * smoothstep(0.35, 0.2, length(fract(k.xy * 160.0) - 0.5)) * close(160.0)), pl); gH += 0.0016 * pl * smoothstep(0.0, -0.003, pd);` }, U);
    return {
      wood: 0x2d5f9e,
      mats: {
        skin: flesh, hand: flesh,
        tee: drawn(0xffc53a, { rough: 0.85, fuzz: 0.4, pattern: `
          vec3 a = vec3(abs(p.x), p.yz) - ${v3(A.shoulder)}; float t = dot(a, ${v3(A.up)}) / ${n3(S.UA)}, arm = step(${n3(S.sX + 0.012)}, abs(p.x)) * step(0.2, t), y = p.y - ${n3(hip)};
          float str = band(fract(y / 0.062 + 0.18), 0.5, 0.2) * (1.0 - arm) * step(y, 0.225) * step(0.022, y) + arm * band(t, 0.55, 0.11); col = mix(col, ${hex(team)}, clamp(str, 0.0, 1.0));
          col = mix(col, ${hex(team)}, inside(${n3(sh + 0.0105)} - p.y + p.z * -0.18) * inside(length(p.xz) - 0.074)); gH -= 0.001 * (ridge(y - 0.026, 0.002) + arm * ridge((t - 0.58) * 0.18, 0.002));
          gH += 0.013 * folds(p, vec3(16.0, 9.0, 16.0)); col *= 0.94 + 0.1 * noise(p * 14.0);
          float mud = smoothstep(0.62, 0.72, noise(p * 26.0 + 3.0)) * blob(p, ${v3(-0.06, hip + 0.075, 0.11)}, 0.045); col = mix(col, ${hex(0x7a5a34)}, mud * 0.7);` }),
        shorts: drawn(0x4877b8, { rough: 0.9, fuzz: 0.3, pattern: `
          float ax = abs(p.x), side = abs(ax - ${n3(S.legGap + 0.004)}), y = p.y - ${n3(knee)}; col *= 0.85 + 0.25 * noise(p * vec3(90.0, 30.0, 90.0)) ;
          float tw = sin((p.x + p.y + p.z) * 1100.0); gH += 0.0004 * tw * close(180.0); gH += 0.012 * folds(p, vec3(15.0, 12.0, 15.0));
          col = mix(col, ${hex(0x86acd8)}, inside(y - 0.05)); float st = ridge(y - 0.056, 0.0014) + ridge(ax - 0.004, 0.0014) * step(0.0, p.z) * step(${n3(hip - 0.07 - knee)}, y); gH -= 0.0014 * st; col = mix(col, ${hex(0xf0b050)}, clamp(st, 0.0, 1.0) * step(0.4, fract(atan(p.x, p.z) * 30.0 + p.y * 90.0)) * close(90.0) * 0.8);
` }),
        shoes: drawn(0xffffff, { rough: 0.6, fuzz: 0.25, pattern: `${PART} float ax = p.x - sign(p.x) * ${n3(S.legGap)};
          if (part == 1) { float rib = abs(sin(atan(ax, p.z) * 14.0)); col = ${hex(0xfbf8f0)} * (0.82 + 0.18 * rib); gH += 0.002 * rib; col = mix(col, ${hex(team)}, step(0.0, p.x) * (band(p.y, 0.142, 0.005) + band(p.y, 0.126, 0.005))); }
          else if (part == 0) { col = ${hex(team)} * (0.9 + 0.2 * noise(p * 60.0)); float toe = inside(0.118 - p.z); col = mix(col, ${hex(0xfaf6ea)}, toe); gH -= 0.0014 * ridge(p.z - 0.118, 0.002);
            float lace = step(0.02, p.z) * inside(p.z - 0.088) * step(0.062, p.y) * inside(abs(ax) - 0.024) * band(fract(p.z * 58.0), 0.5, 0.22); col = mix(col, ${hex(0xfaf6ea)}, lace);
            float star = length(p.yz - vec2(0.062, 0.0)) - 0.0165; col = mix(col, ${hex(0xfaf6ea)}, inside(star)); col = mix(col, ${hex(team)}, inside(abs(star + 0.005) - 0.0014)); gR = 0.75; }
          else { col = ${hex(0xf6f0e0)}; col = mix(col, ${hex(team)}, band(p.y, 0.0215, 0.003)); gH -= 0.0012 * abs(sin(p.z * 420.0)) * step(0.115, p.z); gR = 0.6; }
          col *= 1.0 - 0.3 * smoothstep(0.5, 0.75, noise(p * 34.0)) * smoothstep(0.07, 0.0, p.y);` }),
        cap: drawn(team, { rough: 0.8, fuzz: 0.35, pattern: `
          vec3 c = p - ${v3(0, hy + 0.262, -0.002)}; float an = atan(c.x, c.z) - 0.3, brim = inside(0.176 - length(c.xz)) * inside(c.y - 0.03), pan = abs(fract(an / 6.28318 * 6.0) - 0.5) * 6.28318 / 6.0 * max(0.02, length(c.xz));
          float seam = ridge(0.5236 * max(0.02, length(c.xz)) - pan, 0.0022) * (1.0 - brim); gH -= 0.0026 * seam; col *= 1.0 - 0.25 * seam;
          float fr = step(abs(an), 0.5236) * (1.0 - brim); col = mix(col, ${hex(0xfff6e4)}, fr);
          vec2 e = vec2(an * 0.17, c.y - 0.066); float bd = length(e) - 0.034; col = mix(col, ${hex(team)}, fr * inside(bd)); col = mix(col, ${hex(0xfff6e4)}, fr * inside(max(bd + 0.005, 0.24 - length(fract(e * 95.0) - 0.5) - 0.0)) );
          for (int i = 1; i < 4; i++) gH -= 0.0009 * brim * ridge(length(c.xz) - 0.19 - float(i) * 0.024, 0.0014);
          col = mix(col, ${hex(0xfff6e4)}, inside(length(p.xz - vec2(0.0, -0.002)) - 0.021) * step(0.13, c.y)); gH += 0.004 * folds(p, vec3(13.0)); col *= 0.93 + 0.12 * noise(p * 12.0);` }),
        bag: drawn(0xffffff, { rough: 0.5, fuzz: 0.2, pattern: `${PART} vec3 b = p - ${v3(S.extra.bag[1])}; float h = dot(b, ${v3([0.479, 0.869, -0.14].map(v => v / 1.0022))});
          if (part == 0) { col = ${hex(team)} * (0.86 + 0.2 * noise(p * 18.0)); gH += 0.006 * folds(p, vec3(11.0)) + 0.0006 * noise(p * 190.0); float zip = ridge(abs(h + 0.13) - 0.1, 0.002) * step(b.z, -0.05); gH -= 0.002 * zip; col = mix(col, ${hex(0xe8c060)}, zip * 0.8 * step(0.3, fract(b.x * 160.0)));
            col = mix(col, ${hex(0xfdf4e2)}, band(h, 0.31, 0.012) + band(h, 0.335, 0.004)); gR = 0.42; }
          else if (part == 1) { col = ${hex(0xfaf0dc)} * (0.92 + 0.1 * noise(p * 40.0)); gH -= 0.001 * ridge(h - 0.375, 0.002); gR = 0.55; }
          else if (part == 2) { col = ${hex(0x4a2c1c)} * (0.8 + 0.4 * noise(p * 50.0)); gH += 0.0008 * noise(p * 160.0); gR = 0.5; }
          else if (part == 3) { col = ${hex(0xd4dae2)}; gR = 0.2; gE += vec3(0.02); }
          else { vec3 w = part == 4 ? ${hex(0x2f8fe8)} : part == 5 ? ${hex(0xffd23c)} : ${hex(0x3fb868)}; float pom = step(${n3(0.555)}, h); float yarn = noise(p * 85.0) * 0.6 + noise(p * 190.0) * 0.4, rib = band(fract(h * 21.0), 0.5, 0.25);
            col = mix(mix(w, ${hex(0xfff6e4)}, rib), w * (0.6 + 0.7 * yarn), pom); gH += pom * 0.005 * yarn + (1.0 - pom) * 0.0012 * abs(sin(h * 500.0)); gR = 0.95; }` }),
        eye: eyeball(S, 0x4a9a4a, { r: 0.6, pupil: 0.32 }),
        bits: bits(S, sk, ginger, `if (part == 1) { float st = noise(p * vec3(120.0, 34.0, 120.0)); col = ${hex(ginger)} * (0.62 + 0.75 * st); gH += 0.004 * st * close(120.0); }`),
      },
      // the bag lags and bounces behind the kid, and the headcovers bounce on the bag
      extra(U, t, mode, ph) {
        const { bag, pomA, pomB, pomC } = U.nodes, run = mode === 'run', cheer = mode === 'cheer';
        bag.rotation.set(run ? -0.06 - 0.08 * Math.abs(Math.cos(ph)) : cheer ? -0.06 * U._air : 0, 0, run ? 0.12 * Math.sin(ph) : cheer ? 0.1 * Math.sin(t * 9) : 0.01 * Math.sin(t * 1.3));
        [pomA, pomB, pomC].forEach((n, i) => { const y = run ? 0.16 * Math.sin(ph * 2 + i) : cheer ? 0.25 * U._air * (1 + i * 0.3) * Math.sin(t * 8 + i) : 0.03 * Math.sin(t * 1.7 + i); n.rotation.set(y, 0, y * (i - 1)); });
      },
    };
  },

  bogey(S, tint, U) {
    const { hip, sh, hy } = levels(S), silk = tint ?? 0xa52a38, sk = 0xf4c4a6, ginger = 0xc0601f, leg = S.legGap, knee = hip - S.TL, but = hip + 0.185, [ex, ey] = S.face.eye;
    const flesh = skin(S, sk, { lip: 0xb0584c, blush: 0xdc4a3a, rosy: 0.62, mouthOpt: { deep: 0.03, teeth: 0.011, curl: 0.008, lipW: 0.005 }, marks: `
      col = mix(col, ${hex(0xdc4a3a)}, 0.45 * blob(f, ${v3(0, 0.165, 0.19)}, 0.034));
      float bag = ridge(length((f.xy - ${`vec2(${n3(ex)}, ${n3(ey + 0.012)})`}) * vec2(0.85, 1.0)) - 0.052, 0.003) * step(f.y, ${n3(ey - 0.012)}) * step(0.03, f.z); gH -= 0.002 * bag; col *= 1.0 - 0.14 * bag;
      gH -= 0.0016 * (ridge(f.y - 0.325 - 0.12 * f.x * f.x * 8.0, 0.0022) + ridge(f.y - 0.342 - 0.1 * f.x * f.x * 8.0, 0.0022)) * step(0.05, f.z) * step(f.x, 0.06);` }, U);
    const lace = `float lc = step(0.012, p.z) * inside(p.z - 0.094) * step(0.07, p.y) * inside(abs(ax) - 0.019) * band(fract(p.z * 60.0), 0.5, 0.17);`;
    return {
      wood: 0x5a2c16,
      mats: {
        skin: flesh, hand: flesh,
        tweed: drawn(0xa58a52, { rough: 0.92, fuzz: 0.5, pattern: `
          vec3 m = vec3(abs(p.x), p.yz); float head = step(${n3(hy + 0.3)}, p.y), below = step(p.y, ${n3(hip - 0.05)});
          vec2 q = mix(vec2(atan(p.x, p.z) * 0.15, p.y), vec2(atan(m.x - ${n3(leg)}, p.z) * 0.1, p.y), below); 
          vec3 a = m - ${v3(bindArm(S, 1).shoulder)}; float t = dot(a, ${v3(bindArm(S, 1).up)}), arm = step(${n3(S.sX + 0.02)}, m.x) * step(0.03, t) * (1.0 - head) * step(${n3(hip + 0.02)}, p.y); q = mix(q, vec2(atan(dot(a, cross(${v3(bindArm(S, 1).up)}, vec3(0, 0, 1))), p.z) * 0.06, t), arm); q = mix(q, p.xz + vec2(0.0, 0.02), head);
          // herringbone, flecks and a windowpane check
          float hb = abs(fract(q.x * 38.0) - 0.5) * 2.0, wv = 0.5 + 0.5 * sin((q.y * 62.0 + hb * 1.6) * 6.28318); wv = mix(0.5, wv, close(62.0));
          col *= 0.72 + 0.5 * wv; col = mix(col, ${hex(0x59683a)}, 0.35 * noise(vec3(q * 30.0, 1.0))); float fl = hash3(floor(p * 260.0)); col = mix(col, ${hex(0xe8d8a8)}, step(0.965, fl) * 0.5 * close(130.0)); col = mix(col, ${hex(0x4a2f1a)}, step(fl, 0.03) * 0.5 * close(130.0));
          vec2 g = (abs(fract(q / vec2(0.0785, 0.082)) - 0.5) - 0.5) * 0.08; float win = max(inside(abs(g.x) - 0.0021), inside(abs(g.y) - 0.0021)), win2 = max(inside(abs(abs(g.x) - 0.0075) - 0.001), inside(abs(abs(g.y) - 0.0075) - 0.001));
          col = mix(col, ${hex(silk)}, win * 0.8); col = mix(col, ${hex(0xf0d890)}, win2 * 0.35);
          gH += 0.0006 * wv * close(62.0) + 0.0005 * noise(p * 330.0);
          float body = (1.0 - head) * (1.0 - below); gH += 0.011 * folds(p, vec3(13.0, 9.0, 13.0)) * (1.0 - head) + 0.012 * below * folds(p, vec3(18.0, 5.0, 18.0)) * smoothstep(${n3(knee + 0.12)}, ${n3(knee - 0.06)}, p.y);
          // suede elbow patches and the back seam
          vec3 el = m - ${v3(bindArm(S, 1).elbow)}; float patchd = length(el * vec3(1.0, 0.8, 1.0) - vec3(0.02, 0.0, -0.03)) - 0.052; float pm = inside(patchd) * step(p.z, 0.02) * body; col = mix(col, ${hex(0x6b4226)} * (0.85 + 0.3 * noise(p * 120.0)), pm); gH -= 0.0014 * body * ridge(patchd + 0.005, 0.0016) * step(p.z, 0.02);
          gH -= 0.002 * body * ridge(p.x, 0.002) * step(p.z, -0.02); col *= 1.0 - 0.3 * below * inside(p.y - ${n3(knee - 0.094)});` }),
        vest: drawn(0xffffff, { rough: 0.5, fuzz: 0.3, pattern: `${PART} float y = p.y - ${n3(but)};
          if (part == 0) { vec2 q = vec2(p.x, p.y); vec2 g = fract(vec2(q.x + q.y, q.x - q.y) * 30.0) - 0.5; float dm = smoothstep(0.5, 0.42, max(abs(g.x), abs(g.y))), pip = inside((length(g) - 0.16) / 30.0); col = ${hex(silk)} * (0.78 + 0.26 * dm); col = mix(col, ${hex(0xf0c860)}, pip * 0.75); gH += 0.0012 * dm;
            gH -= 0.002 * ridge(p.x - 0.012, 0.0016); gR = 0.42; }
          else if (part == 1) { col = ${hex(0xfffaf0)}; gH -= 0.0012 * ridge(p.x, 0.0014); gR = 0.7; }
          else { col = ${hex(silk)}; float dot1 = length(fract(p.xy * 62.0) - 0.5) - 0.2; col = mix(col, ${hex(0xfff4dc)}, inside(dot1 / 62.0)); gH += 0.004 * noise(vec3(p.x * 30.0, p.y * 130.0, 1.0)); gR = 0.35; }` }),
        shoes: drawn(0xffffff, { rough: 0.7, fuzz: 0.25, pattern: `${PART} float ax = p.x - sign(p.x) * ${n3(leg)};
          if (part == 0) { vec2 q = vec2(atan(ax, p.z) / 6.28318 * 5.0, (p.y - ${n3(knee)}) / 0.092), g = abs(fract(q) - 0.5); float d = g.x + g.y - 0.44, ln = abs(fract(q.x + q.y + 0.5) - 0.5), l2 = abs(fract(q.x - q.y + 0.5) - 0.5);
            col = ${hex(0xf0e2c0)}; col = mix(col, mix(${hex(silk)}, ${hex(0x3f6b48)}, step(0.5, fract(floor(q.x) * 0.5))), inside(d * 0.06)); float wire = smoothstep(0.035, 0.018, min(ln, l2)); col = mix(col, ${hex(0x2a2a3a)}, wire * 0.75 * close(30.0)); float kn = abs(sin(q.x * 62.0)) * abs(sin(p.y * 520.0)); gH += 0.0009 * kn * close(90.0); col *= 0.9 + 0.12 * kn; gR = 0.9; }
          else if (part == 1) { float rib = abs(sin(atan(ax, p.z) * 18.0)); col = ${hex(silk)} * (0.72 + 0.35 * rib); gH += 0.0024 * rib; gR = 0.92; }
          else if (part == 2) { float w = 0.012 * abs(sin(ax * 70.0)), toe = inside(0.118 + w - p.z), heel = inside(p.z + 0.012 - (p.y - 0.05) * 0.4); col = ${hex(0x6e3a1e)}; col = mix(${hex(0xf4ead4)}, ${hex(0x5a2c16)} * (0.85 + 0.4 * noise(p * 30.0)), max(toe, heel));
            float pf = length(vec2(fract(ax * 150.0) - 0.5, (p.z - 0.124 - w) * 150.0)); col *= 1.0 - 0.75 * smoothstep(0.38, 0.22, pf) * close(110.0); gH -= 0.0014 * (ridge(p.z - 0.118 - w, 0.0016) + ridge(p.z + 0.012 - (p.y - 0.05) * 0.4, 0.0016)); ${lace} col = mix(col, ${hex(0x3a1c10)}, lc); gR = 0.26; }
          else { col = ${hex(0x2a1810)}; gR = 0.7; }` }),
        gold: drawn(0xf2bc48, { rough: 0.22, metal: 0.35, fuzz: 0.2, pattern: `col = diffuseColor.rgb; gE += ${hex(0xf2a830)} * 0.1; gH += 0.0014 * abs(sin(p.x * 520.0)) * step(p.y, ${n3(but + 0.118)}) * step(${n3(but + 0.06)}, p.y) * step(0.002, p.x) * close(80.0);` }),
        eye: eyeball(S, 0x4a86c0, { r: 0.58, pupil: 0.24 }),
        bits: bits(S, sk, ginger, `if (part == 1) { float st = noise(vec3(p.x * 46.0, p.y * 210.0, p.z * 90.0)); col = ${hex(ginger)} * (0.6 + 0.8 * st); gH += 0.0045 * st * close(130.0); }`),
      },
      // a twitch of disdain now and then, and the moustache bristles with it
      extra(U, t, mode) {
        const tw = (t % 4.3) < 0.3 ? Math.sin((t % 4.3) / 0.3 * Math.PI) : 0, { tash, browR } = U.nodes, h = 0.12 * tw + 0.14 * U._huff;
        browR.position.y += 0.012 * tw + 0.007; browR.rotation.z += 0.12;
        tash.scale.set(1 + 0.6 * h, 1 + h, 1); tash.rotation.z = mode === 'sulk' ? 0.08 * Math.sin(t * 13) * U._huff : 0.05 * tw;
        tash.rotation.x = mode === 'run' ? 0.1 * Math.sin(U._phase * 2) : 0;
      },
    };
  },

  mascot(S, tint, U) {
    const { hip, sh, hy } = levels(S), A = bindArm(S, 1), jersey = tint ?? 0xf2641f, sk = 0xd9956a, knee = hip - S.TL, [ex, ey, ez] = S.face.eye, white = 0xfffaf0;
    return {
      wood: 0x2a7a4a,
      mats: {
        ball: drawn(0xfbf9f2, { rough: 0.32, fuzz: 0.25, declare: `
          // nearest point of an evenly wound sphere (Keinert et al. 2015): the dimples
          float dimple(vec3 n, float N) { const float PHI = 1.6180339887, TAU = 6.2831853; float ph = min(atan(n.y, n.x), 3.14159), c = n.z, k = max(2.0, floor(log(N * 3.14159 * 2.2360679 * (1.0 - c * c)) / log(PHI + 1.0)));
            float Fk = pow(PHI, k) / 2.2360679; vec2 F = vec2(floor(Fk + 0.5), floor(Fk * PHI + 0.5)), ka = 2.0 * F / N, kb = TAU * (fract((F + 1.0) * PHI) - (PHI - 1.0)); mat2 iB = mat2(ka.y, -ka.x, kb.y, -kb.x) / (ka.y * kb.x - ka.x * kb.y);
            vec2 cc = floor(iB * vec2(ph, c - (1.0 - 1.0 / N))); float d = 8.0;
            for (int s = 0; s < 4; s++) { vec2 uv = vec2(float(s - 2 * (s / 2)), float(s / 2)); float i = clamp(dot(F, uv + cc), 0.0, N - 1.0), f = TAU * fract(i * PHI), ct = 1.0 - (2.0 * i + 1.0) / N, st = sqrt(1.0 - ct * ct); d = min(d, length(n - vec3(cos(f) * st, sin(f) * st, ct))); } return d; }`, pattern: `
          vec3 c = p - ${v3(0, hy + 0.39, 0.01)}; float R = length(c); vec3 n = normalize(c).xzy; float d = dimple(n, 190.0), onBall = smoothstep(0.392, 0.396, R) * step(R, 0.4035);
          float dent = max(0.0, 1.0 - d * d * 95.0); dent *= dent * 0.5 + 0.5; gH -= 0.013 * dent * onBall * close(12.0); col *= 1.0 - 0.1 * dent * onBall;
          float in1 = step(R, 0.391) * step(0.0, c.z); col = mix(col, ${hex(0x3a1016)}, in1);
          vec2 mq = vec2(c.x / 0.205, p.y - ${n3(hy + 0.315)}); float md = max(mq.y - 0.05 * mq.x * mq.x, -0.17 * sqrt(max(0.0, 1.0 - mq.x * mq.x)) - mq.y); float lip = max(inside(0.4035 - R), inside(md - 0.012) * step(0.365, R) * step(abs(mq.x), 1.08)); col = mix(col, ${hex(0xd8323a)}, lip * step(0.2, c.z)); gR = mix(0.3, 0.45, lip);
          col = mix(col, ${hex(0xff8a7a)}, 0.6 * onBall * smoothstep(0.075, 0.05, length(vec3(abs(c.x), c.yz) - ${v3(0.262, -0.045, 0.296)})));
          float seam = ridge(c.z + 0.02, 0.002) * onBall; gH -= 0.002 * seam; col *= 1.0 - 0.2 * seam; col *= 0.95 + 0.07 * noise(p * 7.0);` }),
        skin: skin(S, sk, { blush: 0xe0482e, rosy: 0.75, marks: `
          // it is very hot in there
          vec2 dq = vec2(f.x, f.y - 0.262) * vec2(42.0, 30.0) + 0.5; float dh = hash3(vec3(floor(dq), sign(p.x))), dr = length((fract(dq) - 0.5) * vec2(1.0, 0.75 + 0.3 * step(0.0, 0.5 - fract(dq.y)))) - 0.2 * dh - 0.06; float wet = inside(dr / 36.0) * step(0.35, dh) * step(0.262, f.y) * step(0.1, f.z);
          col = mix(col, col * 1.25 + 0.05, wet); gH += 0.003 * wet * smoothstep(0.0, -0.18, dr); gR = mix(0.36, 0.06, wet);
          float hairs = step(p.y, ${n3(sh - 0.06)}) * smoothstep(0.62, 0.8, noise(p * vec3(210.0, 70.0, 210.0))); col *= 1.0 - 0.3 * hairs * close(120.0); if (p.y > ${n3(sh)}) { gE += col * 0.1; }` }, U),
        kit: drawn(jersey, { rough: 0.7, fuzz: 0.35, pattern: `
          vec3 m = vec3(abs(p.x), p.yz), a = m - ${v3(A.shoulder)}; float t = dot(a, ${v3(A.up)}) / ${n3(S.UA)}, arm = step(${n3(S.sX + 0.035)}, m.x) * step(0.15, t) * step(${n3(hip + 0.05)}, p.y), y = p.y - ${n3(hip)};
          float shorts = inside(y - 0.055) * (1.0 - arm), tights = inside(p.y - ${n3(knee + 0.082)}); float ax = m.x - ${n3(S.legGap)};
          col = mix(col, ${hex(white)}, (1.0 - arm) * inside(${n3(sh - 0.085)} - p.y + m.x * 0.12) + arm * (band(t, 0.45, 0.035) + band(t, 0.58, 0.035)));
          col = mix(col, ${hex(shade(jersey, 0.45))}, band(y, 0.064, 0.0075) * (1.0 - arm));
          // number 18, front and back
          vec2 q = vec2(p.x * sign(p.z), y - 0.165) / 0.062; float one = min(max(abs(q.x + 0.62) - 0.17, abs(q.y) - 0.82), length(max(abs(q - vec2(-0.86, 0.52)) - vec2(0.12, 0.1), 0.0)) - 0.06), top8 = abs(length((q - vec2(0.42, 0.4)) * vec2(1.0, 1.05)) - 0.29) - 0.15, bot8 = abs(length((q - vec2(0.42, -0.36)) * vec2(0.92, 1.0)) - 0.33) - 0.16, num = min(one, min(top8, bot8)) * 0.055;
          col = mix(col, ${hex(shade(jersey, 0.35))}, inside(num - 0.0075) * (1.0 - arm)); col = mix(col, ${hex(white)}, inside(num) * (1.0 - arm));
          col = mix(col, ${hex(0x27407a)} * (0.95 + 0.1 * noise(p * 20.0)), shorts); col = mix(col, ${hex(white)}, shorts * max(inside(abs(p.z) - 0.014) * step(0.045, ax), inside(p.y - ${n3(knee + 0.112)})));
          float sock = inside(p.y - ${n3(knee - 0.045)}); vec3 tight = ${hex(sk)} * (1.0 - 0.3 * smoothstep(0.62, 0.8, noise(p * vec3(190.0, 60.0, 190.0))) * close(120.0)); tight = mix(tight, mix(${hex(white)}, ${hex(jersey)}, band(fract(p.y / 0.052 + 0.1), 0.5, 0.25)), sock); col = mix(col, tight, tights);
          gH += 0.013 * folds(p, vec3(13.0, 9.0, 13.0)) * (1.0 - tights) ; gH -= 0.0014 * ridge(y - 0.055, 0.002);
          gH += 0.0007 * smoothstep(0.3, 0.15, length(fract(p.xy * 130.0) - 0.5)) * -1.0 * close(130.0) * (1.0 - tights);
          // damp patches under the arms and down the front
          float damp = (1.0 - arm) * (1.0 - shorts) * smoothstep(0.35, 0.75, blob(m, ${v3(0.2, sh - 0.1, 0.0)}, 0.085) * 1.4 + 0.55 * blob(p, ${v3(0, sh - 0.06, 0.13)}, 0.07) + 0.25 * noise(p * 40.0)); col *= 1.0 - 0.32 * damp * (1.0 - tights);` }),
        shoes: drawn(0xffffff, { rough: 0.5, fuzz: 0.2, pattern: `${PART} if (part == 0) { col = ${hex(0xe23838)}; float toe = inside(0.158 - p.z + (p.y - 0.07) * 0.3); col = mix(col, ${hex(white)}, toe); gH -= 0.0024 * ridge(p.z - 0.158 - (p.y - 0.07) * 0.3, 0.003); col = mix(col, ${hex(0xffcf40)}, inside(abs(p.z - 0.035 - (p.y - 0.06) * 0.5) - 0.012) * step(p.y, 0.1)); gR = 0.34; gH += 0.004 * folds(p, vec3(20.0)); }
          else if (part == 1) { col = ${hex(0xfdf6e6)}; col = mix(col, ${hex(0x27407a)}, band(p.y, 0.026, 0.0045)); gR = 0.6; } else { col = ${hex(white)}; gH += 0.001 * sin((p.x + p.z) * 900.0) * close(140.0); }` }),
        extras: drawn(0xffffff, { rough: 0.16, fuzz: 0.15, pattern: `${PART}
          if (part == 0) { col = ${hex(0xffffff)}; gE += vec3(0.05); if (p.y < ${n3(hy)} + 0.1) { col = ${hex(jersey)}; gR = 0.8; gH += 0.001 * noise(p * 200.0); } }
          else if (part == 1) { vec2 e = vec2(p.x - sign(p.x) * 0.128, p.y - ${n3(hy + 0.516)}); col = vec3(0.006); float gl = inside(length(e - vec2(-0.016, 0.021)) - 0.0125) + inside(length(e - vec2(0.017, -0.02)) - 0.006); gE += vec3(1.2) * gl; gR = 0.1; }
          else if (part == 2) { col = ${hex(0xfaf6ea)}; col = mix(col, ${hex(0xffcf40)}, step(${n3(hy + 0.97)}, p.y)); gR = 0.4; }
          else if (part == 4) { col = ${hex(0x1c1a22)}; gR = 0.5; }
          else { col = ${hex(jersey)}; col = mix(col, ${hex(white)}, inside(length(vec2(p.x - 0.036, p.y - ${n3(hy + 0.931)})) - 0.017)); gR = 0.75; gH += 0.002 * noise(p * 60.0); }` }),
        eye: eyeball(S, 0x5a3a1c, { r: 0.56, pupil: 0.2 }), bits: bits(S, shade(sk, 0.85), 0x2a1a12),
        glove: drawn(0xfffdf6, { rough: 0.7, fuzz: 0.4, pattern: `
          vec3 m = vec3(abs(p.x), p.yz), h = m - ${v3(A.palm)}; float bx = dot(h, ${v3(A.x)}), by = dot(h, ${v3(A.y)}), bz = dot(h, ${v3(A.z)}); float dart = (ridge(by, 0.0032) + ridge(by - 0.03, 0.0032) + ridge(by + 0.03, 0.0032)) * step(0.018, bx) * step(-0.055, bz) * step(bz, 0.012); gH -= 0.003 * dart; col *= 1.0 - 0.45 * dart;
          gH += 0.003 * noise(p * 45.0) + 0.0005 * noise(p * 260.0); col = mix(col, ${hex(jersey)}, inside(bz + ${n3(S.HW * 1.06)}));` }),
      },
      // googly pupils: rattle when moving, drift when idle, droop when sulking
      extra(U, t, mode) {
        const n = U.nodes, home = U.pupHome ??= [n.pupL.position.clone(), n.pupR.position.clone()], moving = mode === 'run' || mode === 'cheer' || (mode === 'swing' && U._swingK > 0.5 && U._swingK < 0.8);
        for (const [i, p] of [n.pupL, n.pupR].entries()) {
          const s = i ? -1 : 1, k = moving ? t * 23 + s * 2.1 : t * 0.7 + s * 0.4, a = moving ? 0.026 : 0.01;
          let x = Math.sin(k) * a, y = Math.cos(k * 1.3) * a;
          if (mode === 'sulk') y -= 0.032;
          if (mode === 'swing') { x -= 0.015; y -= 0.026; }       // eye on the ball
          if (mode === 'idle') x += 0.026 * U._look;
          p.position.set(home[i].x + x, home[i].y + y, home[i].z - 1.2 * (x * x + y * y) - Math.max(0, y) * 0.15);
        }
      },
    };
  },
};

// ---------------------------------------------------------------- the rig
const PARENT = { jaw: 'head', cheekL: 'head', cheekR: 'head', eyeL: 'head', eyeR: 'head', lidL: 'head', lidR: 'head', lowL: 'head', lowR: 'head', browL: 'head', browR: 'head',
  head: 'torso', deltL: 'torso', deltR: 'torso', upL: 'torso', upR: 'torso', foL: 'torso', foR: 'torso', handL: 'torso', handR: 'torso',
  shinL: 'thighL', shinR: 'thighR', footL: 'shinL', footR: 'shinR' };
const _UP = new THREE.Vector3(0, 1, 0);
const vec = a => new THREE.Vector3(...a);
function buildRig(S) {
  const g = new THREE.Group(), rig = new THREE.Group(), at = bindJoints(S), n = {}; g.add(rig);
  for (const b in at) { n[b] = new THREE.Group(); n[b].name = b; }
  for (const b in at) {
    const up = S.extra?.[b]?.[0] ?? PARENT[b], o = up ? at[up] : [0, 0, 0];
    n[b].position.set(at[b][0] - o[0], at[b][1] - o[1], at[b][2] - o[2]); (up ? n[up] : rig).add(n[b]);
  }
  // arms: joints in torso space, solved to the hands every frame. Each bone's
  // y axis runs along it, so it can stretch a little to stay on the club.
  const arm = (s, k) => {
    const B = bindArm(S, s), a = { s, up: n['up' + k], fo: n['fo' + k], hand: n['hand' + k], delt: n['delt' + k], shoulder: n['up' + k].position.clone(), upDir: vec(B.up), foDir: vec(B.fo) };
    a.upQ = new THREE.Quaternion().setFromUnitVectors(_UP, a.upDir); a.foQ = new THREE.Quaternion().setFromUnitVectors(_UP, a.foDir);
    a.handQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(vec(B.x), vec(B.y), vec(B.z))); a.handQi = a.handQ.clone().invert();
    a.up.quaternion.copy(a.upQ); a.fo.quaternion.copy(a.foQ); a.hand.quaternion.copy(a.handQ);
    return a;
  };
  const leg = k => ({ hip: n['thigh' + k], knee: n['shin' + k], ankle: n['foot' + k] });
  const club = new THREE.Group(); rig.add(club);
  return { g, rig, nodes: n, torso: n.torso, hips: n.hips, spine: n.spine, head: n.head, armL: arm(1, 'L'), armR: arm(-1, 'R'), legL: leg('L'), legR: leg('R'), club };
}

// The club: pivot = top of the grip, shaft along -Y, face toward +Z, a persimmon
// head at -club whose face sits just behind the ball's middle. Shared per length.
const clubs = new Map();
function clubGeo(len) {
  if (clubs.has(len)) return clubs.get(len);
  const shaft = new THREE.LatheGeometry([[0.0001, 0.004], [0.013, 0.003], [0.0175, -0.004], [0.0165, -0.03], [0.0135, -0.262], [0.0125, -0.27], [0.0088, -0.272], [0.0078, -len + 0.06], [0.0105, -len + 0.058], [0.0125, -len + 0.02], [0.0125, -len]].map(p => new THREE.Vector2(...p)).reverse(), 12);
  const head = new THREE.SphereGeometry(1, 26, 18), P = head.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    z = z > 0 ? 0.35 * z ** 0.35 * Math.sign(z) : z;                                   // a flat face, a round back
    y = y < 0 ? -0.62 * Math.abs(y) ** 0.55 : y;                                       // a flat sole, a domed crown
    const toe = x < 0 ? 1.12 : 0.8 + 0.2 * (1 - x);
    P.setXYZ(i, x * 0.062 - 0.03, y * 0.036 * toe - 0.006, z * 0.075 * toe - 0.062);
  }
  P.needsUpdate = true; head.translate(0, -len, 0); head.computeVertexNormals();
  const parts = [shaft.toNonIndexed(), head.toNonIndexed()], total = parts.reduce((a, p) => a + p.attributes.position.count, 0), geo = new THREE.BufferGeometry();
  for (const [k, w] of [['position', 3], ['normal', 3]]) { const a = new Float32Array(total * w); let o = 0; for (const p of parts) { a.set(p.attributes[k].array, o); o += p.attributes[k].array.length; } geo.setAttribute(k, new THREE.BufferAttribute(a, w)); }
  geo.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(total * 4).fill(255), 4, true));
  geo.userData.shared = true; clubs.set(len, geo);
  return geo;
}
const clubMat = (len, wood) => drawn(0xd9dee4, { rough: 0.22, metal: 0.55, fuzz: 0.1, pattern: `
  float y = p.y + ${n3(len)}, grip = inside(-p.y - 0.271), r = length(p.xz), hd = max(inside(y - 0.034) * step(0.0135, r), inside(y - 0.012)), whip = inside(y - 0.058) * (1.0 - hd);
  float wrap = fract(p.y * 42.0 + atan(p.x, p.z) / 6.2832); col = mix(col, ${hex(0x2b211d)} * (0.8 + 0.5 * smoothstep(0.0, 0.15, wrap)), grip); gH -= 0.0018 * smoothstep(0.14, 0.0, wrap) * grip; gR = mix(0.22, 0.85, grip);
  col = mix(col, ${hex(0x1a1412)}, whip); gR = mix(gR, 0.6, whip); gH += 0.0008 * sin(p.y * 1600.0) * whip * close(260.0);
  float face = step(-0.05, p.z), insert = face * inside(length(vec2((p.x + 0.036) * 0.8, y + 0.003)) - 0.021);
  vec3 wood = ${hex(wood)} * (0.65 + 0.6 * noise(vec3(p.x * 40.0, p.y * 160.0, p.z * 40.0)));
  col = mix(col, wood, hd); col = mix(col, ${hex(0xf4ead2)}, hd * insert); gH -= 0.0012 * band(fract(y * 160.0), 0.5, 0.14) * insert * close(160.0);
  col = mix(col, ${hex(0xe0b050)}, hd * inside(y + 0.0235)); gR = mix(gR, 0.18, hd);` });

// Swing geometry: shoulders at address, the ball in rig space, the hands' arc.
function swingGeom(S) {
  const Sc = new THREE.Vector3(0, S.hipY + S.sY * Math.cos(S.tilt), S.sY * Math.sin(S.tilt));
  const HR = 0.77 * (S.UA + S.FA);
  const L = S.club + HR, dy = Sc.y - BALL_R;
  const z = Sc.z + Math.sqrt(Math.max(0.04, L * L - dy * dy));
  const ballRig = new THREE.Vector3(0, BALL_R, z);
  const D = new THREE.Vector3().subVectors(ballRig, Sc);
  const hr = D.length() - S.club;
  D.normalize();
  return { Sc, D, HR: hr, B: new THREE.Vector3(-1, 0, 0), ball: new THREE.Vector3(-z, BALL_R, 0) };
}

// ---------------------------------------------------------------- build
export function buildGolfer(id, tint) {
  const key = SPECS[id] ? id : 'pro', S = SPECS[key], R = buildRig(S), g = R.g; g.name = 'Golfer:' + key;
  const uniforms = { uMouth: { value: new THREE.Vector4(1, S.face.open, S.face.curve, 0) } };
  const { mats, wood = 0x8a3324, extra } = COSTUMES[key](S, tint, uniforms);
  mats.club = clubMat(S.club, wood);
  const skinned = attachModel(key, g, R.nodes, mats), parts = skinned.parts;
  const club = new THREE.Mesh(clubGeo(S.club), mats.club); club.castShadow = true; R.club.add(club);
  const sw = swingGeom(S);
  g.userData = {
    id: key, spec: S, ...R, body: R.torso, handL: R.armL.hand, handR: R.armR.hand, face: { mouth: uniforms.uMouth.value }, parts, setLod: skinned.setLod, skeleton: skinned.skeleton,
    materials: mats, extra, sw, swingBall: sw.ball.clone(), impactK: GOLFER_IMPACT,
    _phase: 0, _lastT: null, _swingK: 0, _air: 0, _huff: 0, _look: 0,
  };
  animateGolfer(g, 0, { mode: 'idle' });
  return g;
}

// Stand a golfer at a ball (ground-level y) so their swing sends it toward target.
export function golferAddress(g, ball, target) {
  const yaw = Math.atan2(target.x - ball.x, target.z - ball.z);
  g.rotation.set(0, yaw, 0);
  const off = g.userData.swingBall.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  g.position.set(ball.x - off.x, ball.y, ball.z - off.z);
  return g;
}

// ---------------------------------------------------------------- animation
const _up = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3();
const _tL = new THREE.Vector3(), _tR = new THREE.Vector3(), _pL = new THREE.Vector3(), _pR = new THREE.Vector3();
const _co = new THREE.Vector3(), _cd = new THREE.Vector3(), _cf = new THREE.Vector3();
const _tm = new THREE.Vector3(), _aim = new THREE.Vector3(), _ax = new THREE.Vector3(), _gl = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const pulse = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));   // up over a..b, down over c..d

// Two-bone arm: shoulder -> T (torso space, the wrist), elbow bends toward pole.
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3();
const _qu = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _qt = new THREE.Quaternion();
function reachFor(S, arm, T, pole) {
  _w.subVectors(T, arm.shoulder); const d = _w.length(), UA = S.UA, FA = S.FA; _w.divideScalar(d || 1);
  if (d >= UA + FA - 1e-4) _e.copy(arm.shoulder).addScaledVector(_w, d * UA / (UA + FA));
  else {
    const along = (UA * UA - FA * FA + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UA * UA - along * along));
    _p.copy(pole).addScaledVector(_w, -pole.dot(_w)).normalize();
    _e.copy(arm.shoulder).addScaledVector(_w, along).addScaledVector(_p, h);
  }
}
// Pose an arm so the middle of its fist lands on T. grip: the direction the
// thumb points along a held shaft (torso space), or null for a free hand, whose
// thumb leans toward `thumb` and whose fingers follow the forearm, or `aim`.
function solveArm(S, arm, T, pole, grip, thumb, aim) {
  arm.wrist ??= new THREE.Vector3(); arm.elbow ??= new THREE.Vector3();
  arm.wrist.copy(T);
  for (let i = 0; i < 2; i++) {                                 // the wrist depends on the elbow and the other way round: twice is plenty
    reachFor(S, arm, arm.wrist, pole);
    _hz.subVectors(T, _e).normalize();
    if (grip) { _hy.copy(grip).normalize(); _hz.addScaledVector(_hy, -_hz.dot(_hy)).normalize(); }
    else { if (aim) _hz.copy(aim).normalize(); _hy.copy(thumb).addScaledVector(_hz, -thumb.dot(_hz)).normalize(); }
    arm.wrist.copy(T).addScaledVector(_hz, -S.HW);
  }
  reachFor(S, arm, arm.wrist, pole); arm.elbow.copy(_e);
  _d1.subVectors(arm.elbow, arm.shoulder); const l1 = _d1.length(); _d1.divideScalar(l1);
  _d2.subVectors(arm.wrist, arm.elbow); const l2 = _d2.length(); _d2.divideScalar(l2);
  // each bone turns the shortest way from its bind direction, the forearm on top of the upper arm
  _qu.setFromUnitVectors(arm.upDir, _d1);
  _v.copy(arm.foDir).applyQuaternion(_qu); _qf.setFromUnitVectors(_v, _d2).multiply(_qu);
  _hx.crossVectors(_hy, _hz); _qh.setFromRotationMatrix(_m.makeBasis(_hx, _hy, _hz)).multiply(arm.handQi);
  // the forearm carries half of the hand's twist, so the wrist never wrings
  _qt.copy(_qf).invert().multiply(_qh); if (_qt.w < 0) _qt.set(-_qt.x, -_qt.y, -_qt.z, -_qt.w);
  _v.set(_qt.x, _qt.y, _qt.z); const tw = _v.dot(arm.foDir); _v.copy(arm.foDir).multiplyScalar(tw); _qt.set(_v.x, _v.y, _v.z, Math.max(_qt.w, 0.02)).normalize();
  _q.identity().slerp(_qt, 0.5); _qf.multiply(_q);
  arm.up.position.copy(arm.shoulder); arm.up.quaternion.copy(_qu).multiply(arm.upQ); arm.up.scale.y = l1 / S.UA;
  arm.fo.position.copy(arm.elbow); arm.fo.quaternion.copy(_qf).multiply(arm.foQ); arm.fo.scale.y = l2 / S.FA;
  arm.hand.position.copy(T); arm.hand.quaternion.copy(_qh).multiply(arm.handQ);
  arm.delt.position.copy(arm.shoulder); arm.delt.quaternion.identity().slerp(_qu, 0.5);
}
const onHip = () => { _aim.set(-0.42, -0.5, 0.76); _tm.set(-0.5, 0.8, 0.2); };   // palm flat on the hip bone, fingers wrapping forward
// Club pivot at origin (rig space), shaft pointing along dir, face roughly toward face.
function orientClub(club, origin, dir, face) {
  club.position.copy(origin);
  _y.copy(dir).negate().normalize();
  _z.copy(face).addScaledVector(_y, -face.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  club.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
function rigToTorso(torso, v) { torso.updateMatrix(); return v.applyMatrix4(_m.copy(torso.matrix).invert()); }
function torsoToRig(torso, v) { torso.updateMatrix(); return v.applyMatrix4(torso.matrix); }
function dirToTorso(torso, v) { return v.applyQuaternion(_q.copy(torso.quaternion).invert()); }
function dirToRig(torso, v) { return v.applyQuaternion(torso.quaternion); }
// a point given in head space, in rig space (for a hand to touch the face / visor)
function headToRig(head, torso, v) { head.updateMatrix(); v.applyMatrix4(head.matrix); return torsoToRig(torso, v); }

// Swing timeline (as Old Tom): a = hands' angle round the arc (+ back, - through), h = wrist cock.
const A_TOP = 2.3, A_FIN = -2.55, HINGE = 1.65;
function swingPose(k) {
  let a, h, f = 0;
  if (k < 0.1) { a = 0.05 * Math.sin(k / 0.1 * Math.PI * 2); h = 0; }
  else if (k < 0.42) { const u = (k - 0.1) / 0.32; a = A_TOP * (0.5 - 0.5 * Math.cos(u * Math.PI)); h = HINGE * smooth(0.05, 0.75, u); }
  else if (k < 0.46) { a = A_TOP; h = HINGE; }
  else if (k < GOLFER_IMPACT) { const u = (k - 0.46) / (GOLFER_IMPACT - 0.46); a = A_TOP * (1 - u * u); h = HINGE * (1 - u * u * u); }
  else if (k < 0.74) { const u = (k - GOLFER_IMPACT) / (0.74 - GOLFER_IMPACT); f = 1 - (1 - u) * (1 - u); a = A_FIN * f; h = -HINGE * Math.pow(f, 0.7); }
  else { f = 1; a = A_FIN; h = -HINGE; }
  return { a, h, f };
}

// How far each foot sits above the ground given the current leg angles.
function legLift(S, L) {
  const a = L.hip.rotation.x, b = a + L.knee.rotation.x, c = Math.cos(L.hip.rotation.z);
  return (S.TL + S.SL) - (S.TL * Math.cos(a) + S.SL * Math.cos(b)) * c;
}
function feetFlat(L, amt = 0.85) { L.ankle.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x) * amt; }

// Glances left and right now and then; 0 most of the time.
function glance(t, seed) {
  const p = (t * 0.16 + seed) % 1;
  return smooth(0.12, 0.2, p) * (1 - smooth(0.32, 0.4, p)) - smooth(0.6, 0.68, p) * (1 - smooth(0.8, 0.88, p));
}

// The face's expression for this frame; each mode sets what it needs.
// up: brow raise; tilt: + cross / focused, - sad / pleading; open/wide: mouth
// (0.6 = as at rest); smile: how much of the resting smile shows; frown: mouth
// turned down; eye: lid opening (1 = normal); lx/ly: the gaze.
const _X = {};
function resetExpr() { Object.assign(_X, { up: 0, tilt: 0, open: 0.6, wide: 1, smile: 1, frown: false, eye: 1, lx: 0, ly: 0 }); }
const _F = [0, 0, 0, 0, 0, 0, 0, 0];
function animateFace(U, t, seed) {
  const n = U.nodes, F = U.spec.face, f = U.face, J = U.joints ??= Object.fromEntries(['jaw', 'cheekL', 'cheekR', 'browL', 'browR'].map(b => [b, n[b].position.clone()]));
  // blinks every few seconds; some characters double-blink
  const per = 3.3 + seed * 1.7, bp = (t + seed * 11) % per;
  let bl = bp < 0.15 ? Math.sin(bp / 0.15 * Math.PI) : 0;
  if (seed > 0.4 && bp > 0.2 && bp < 0.33) bl = Math.sin((bp - 0.2) / 0.13 * Math.PI);
  const joy = _X.frown ? 0 : clamp01((_X.open - 0.6) * 1.5) * _X.smile;
  _F[0] = _X.wide; _F[1] = Math.max(0, _X.frown ? _X.open * 0.3 : F.open * _X.smile + (_X.open - 0.6) * 0.9 + (1 - _X.smile) * 0.35 * smooth(0.3, 0.4, _X.open));
  _F[2] = _X.frown ? -0.75 : F.curve * lerp(0.1, 1, _X.smile) + 0.25 * joy; _F[3] = 0.05 * _X.smile * (1 - joy) * (F.smirk ?? 0);
  _F[4] = _X.up; _F[5] = _X.tilt; _F[6] = _X.eye; _F[7] = joy;
  // ease into a new expression instead of snapping to it
  const dt = U._lastT == null ? 9 : t - U._lastT, k = dt < 0 || dt > 0.25 ? 1 : 1 - Math.exp(-dt * 16), E = f.now ??= [..._F];
  for (let i = 0; i < 8; i++) E[i] += (_F[i] - E[i]) * k;
  const [wide, open, curve, lop, up, tilt, eye, glad] = E;
  f.mouth.set(wide, open, curve, lop);
  n.jaw.rotation.x = 0.2 * Math.min(1.1, open) * (F.mouth ? 1 : 0); n.jaw.position.y = J.jaw.y - 0.006 * open;
  const see = clamp01(eye) * (1 - bl), squint = 0.28 * glad + 0.12 * clamp01(tilt * 3);
  for (const [c, s] of [['L', 1], ['R', -1]]) {
    n['eye' + c].rotation.set(-0.3 * _X.ly, 0.36 * Math.max(-1.2, Math.min(1.2, _X.lx)), 0);
    n['lid' + c].rotation.set(LID_GAP + lerp(0.5, F.lid - 0.5 * Math.max(0, eye - 1) + 0.25 * clamp01(tilt * 2) - 0.1 * _X.ly, see), 0, s * (F.lidTilt + tilt * 0.55) * see);
    n['low' + c].rotation.set(-LID_GAP + lerp(0.36, 0.6 - squint, see), 0, 0);
    const b = n['brow' + c], bj = J['brow' + c], ck = n['cheek' + c], cj = J['cheek' + c];
    b.position.set(bj.x - s * 0.02 * Math.max(0, tilt), bj.y + up * 1.6 - 0.03 * Math.max(0, tilt), bj.z); b.rotation.z = s * tilt * 1.25;
    ck.position.set(cj.x, cj.y + 0.012 * glad + 0.004 * Math.max(0, curve), cj.z + 0.004 * glad);
  }
}

// state: { mode: 'idle' } | { mode: 'run', speed } | { mode: 'swing', k } | { mode: 'cheer' } | { mode: 'sulk' }
export function animateGolfer(g, t, state = { mode: 'idle' }) {
  const U = g.userData, S = U.spec;
  const { rig, torso, head, legL, legR, armL, armR, club } = U;
  const mode = state?.mode ?? 'idle';
  const reach = S.UA + S.FA;
  const seed = { pro: 0.1, birdie: 0.35, kid: 0.6, bogey: 0.8, mascot: 0.2 }[U.id] ?? 0;

  // defaults; each mode overrides what it needs
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.set(1, 1, 1);
  torso.rotation.set(S.hunch, 0, 0);
  head.rotation.set(-S.hunch * 0.85, 0, 0);
  for (const [L, s] of [[legL, 1], [legR, -1]]) { L.hip.rotation.set(0, 0, s * S.stance); L.knee.rotation.set(0, 0, 0); L.ankle.rotation.set(0, 0, 0); }
  resetExpr();
  U._air = 0; U._huff = 0; U._look = 0;
  _pL.set(1, -0.6, -0.6); _pR.set(-1, -0.6, -0.6);
  // hands: which way each thumb points along the club (0 = not on it), and a free left hand's shape
  let gripL = 0, gripR = 1, openL = true, aimL = false; _tm.set(0, 0.2, 1); _aim.set(0.1, -0.35, 0.9);
  let handsInTorso = false, polesInTorso = false, liftFix = true, ph = U._phase, speed = 0;

  if (mode === 'swing') {
    const k = clamp01(state?.k ?? 0); U._swingK = k;
    const { a, h, f } = swingPose(k), W = U.sw;
    rig.rotation.y = -Math.PI / 2;                       // side-on: rig +X (their left) becomes group +Z
    const shift = 0.06 * smooth(0.42, 0.6, k) - 0.02 * smooth(0.1, 0.4, k);
    rig.position.z = shift;
    // athletic knee flex; the trail knee kicks in toward the target on the follow-through
    for (const [L, s] of [[legL, 1], [legR, -1]]) { L.hip.rotation.set(-0.16, 0, s * (S.stance + 0.06)); L.knee.rotation.x = 0.32; }
    legR.knee.rotation.x += 0.6 * f; legR.hip.rotation.x -= 0.12 * f; legR.hip.rotation.y = -0.55 * f;
    const drop = legLift(S, legL);
    rig.position.y = -drop;
    feetFlat(legL); feetFlat(legR, 0.35);
    liftFix = false;
    // a bigger shoulder coil at the top and a full, held finish (chest to the target)
    const turn = a > 0 ? -1.4 * (a / A_TOP) : 1.6 * (a / A_FIN);
    torso.rotation.x = lerp(S.tilt, 0.06, smooth(GOLFER_IMPACT, 0.85, k));
    torso.rotation.y = turn;
    torso.rotation.z = a > 0 ? 0.1 * (a / A_TOP) : -0.2 * (a / A_FIN);
    head.rotation.y = -turn * 0.8 * (1 - f) + 0.3 * f;
    head.rotation.x = lerp(0.22, -0.18, f);
    const b = a + h;
    _co.copy(W.Sc).addScaledVector(W.D, W.HR * Math.cos(a)).addScaledVector(W.B, W.HR * Math.sin(a));
    _cd.copy(W.D).multiplyScalar(Math.cos(b)).addScaledVector(W.B, Math.sin(b));
    _cf.copy(W.D).multiplyScalar(Math.sin(b)).addScaledVector(W.B, -Math.cos(b));
    _co.addScaledVector(W.B, 0.13 - 0.055 * smooth(0.1, 0.5, k));   // the face waits behind the ball, and meets the back of it at impact
    _co.x -= shift; _co.y += drop;                       // hands stay on the arc to the ball, not the weight shift / knee flex
    orientClub(club, _co, _cd, _cf);
    _tL.copy(_co).addScaledVector(_cd, 0.045); _tR.copy(_co).addScaledVector(_cd, 0.05 + 0.078 * S.hand); gripL = 1; openL = false;
    _pL.set(0.3, -1, 0); _pR.set(-0.3, -1, 0);
    // focus over the ball, a grimace of effort through it, then pleased with themselves
    const eff = pulse(0.44, 0.5, 0.58, 0.66, k), proud = smooth(0.62, 0.78, k);
    _X.tilt = 0.22 * (1 - proud) + 0.15 * eff; _X.ly = -1 + proud; _X.eye = 1 - 0.55 * eff;
    _X.open = lerp(0.22, 0.38, eff) + 0.3 * proud; _X.wide = lerp(0.7, 1.05, Math.max(eff, proud)); _X.up = 0.006 * proud;
    _X.smile = lerp(0, 1, proud);
  } else if (mode === 'run') {
    const Rn = S.run;
    speed = Math.max(0, state?.speed ?? 6);
    const sp = Math.min(speed, 14);
    const freq = (1.2 + 0.13 * sp) * Rn.cad;            // strides per second
    if (Number.isFinite(state?.phase)) U._phase = state.phase;
    else if (U._lastT == null || t < U._lastT || t - U._lastT > 0.25) U._phase = t * freq * Math.PI * 2;
    else U._phase += (t - U._lastT) * freq * Math.PI * 2;
    ph = U._phase;
    const sL = Math.sin(ph), cL = Math.cos(ph);
    const amp = Math.min(1.05, (0.44 + 0.045 * sp) * Rn.stride);
    const kA = (0.85 + 0.05 * sp) * Rn.knee;
    legL.hip.rotation.x = -amp * sL; legR.hip.rotation.x = amp * sL;
    legL.knee.rotation.x = 0.15 + kA * Math.pow(Math.max(0, cL), 0.8) + 0.3 * Math.max(0, -sL);
    legR.knee.rotation.x = 0.15 + kA * Math.pow(Math.max(0, -cL), 0.8) + 0.3 * Math.max(0, sL);
    legL.hip.rotation.z = S.stance * 0.5; legR.hip.rotation.z = -S.stance * 0.5;
    feetFlat(legL, 0.6); feetFlat(legR, 0.6);
    const lean = S.hunch + Rn.lean + (Rn.lean > 0 ? 0.012 * sp : 0);
    const bounce = Math.abs(sL), sq = 1 - bounce;        // sq peaks as the legs pass: the body squashes down onto them
    torso.rotation.x = lean + 0.04 * sq;
    torso.rotation.y = 0.26 * sL * Rn.arm;
    rig.rotation.z = Rn.sway * sL;
    rig.rotation.y = (Rn.wiggle ?? 0) * sL;              // Birdie's speed-walk hip wiggle
    rig.position.y = Rn.bounce * bounce * Math.min(1, 0.4 + sp / 8);
    rig.scale.set(1 + 0.025 * sq, 1 - 0.04 * sq + 0.02 * bounce, 1 + 0.025 * sq);
    // big heads bob with a little lag
    head.rotation.x = -lean * 0.75 + 0.07 * Math.sin(ph * 2 - 0.9) + (Rn.chin ?? 0);
    head.rotation.y = -torso.rotation.y * 0.8;
    head.rotation.z = -rig.rotation.z * 0.6 + 0.04 * Math.sin(ph);
    // pumping arms, elbows bent; the club rides in the right hand, level, head first
    const fR = Math.max(-1.3, Math.min(1.3, sL * Rn.arm)), fL = -fR;
    const out = Rn.out ?? 0, tuck = Rn.tuck ?? 0, flail = Rn.flail ?? 0;
    for (const [T, f, s] of [[_tL, fL, 1], [_tR, fR, -1]]) {
      const hy = S.sY - reach * (0.74 - 0.36 * Math.max(0, f) + 0.04 * Math.max(0, -f) - tuck);
      T.set(s * (S.sX + 0.02 + out - tuck * 0.3 + flail * (1 + Math.sin(ph * 2 + s))), hy, 0.05 + f * reach * 0.56);
    }
    handsInTorso = true;
    _pL.set(0.25 + out * 3, -0.3, -1); _pR.set(-0.25 - out * 3, -0.3, -1); polesInTorso = true;
    _cd.set(-0.32 - 0.25 * Math.max(0, -fR), -0.08 + 0.3 * fR, 1).normalize();   // head flared out, clear of the hip
    dirToRig(torso, _cd);
    _v.copy(_tR); torsoToRig(torso, _v);
    _co.copy(_v).addScaledVector(_cd, -0.38 * S.club);
    _cf.set(0, 1, 0);
    orientClub(club, _co, _cd, _cf);
    openL = false; _tm.set(-0.4, 1, 0.2);
    _X.smile = 0.8; _X.tilt = 0.14; _X.open = 0.62 + 0.12 * sq; _X.wide = 0.95; _X.up = 0.002;
  } else if (mode === 'cheer') {
    // crouch, spring, airborne (each their own way), land with a squash, again
    const C = S.cheer, P = C.P, n = Math.floor((t + seed) / P), u = ((t + seed) / P) % 1;
    const crouch = pulse(0, 0.14, 0.16, 0.22, u) + pulse(0.72, 0.78, 0.82, 1, u) * 0.8;
    const au = clamp01((u - 0.2) / 0.52), air = u > 0.2 && u < 0.72 ? 4 * au * (1 - au) : 0;
    const inAir = u > 0.2 && u < 0.72 ? 1 : 0;
    U._air = air;
    for (const L of [legL, legR]) { L.hip.rotation.x = -0.5 * crouch - 0.4 * C.tuck * air; L.knee.rotation.x = 1.0 * crouch + 0.8 * C.tuck * air; }
    const style = C.style;
    if (style === 'star' || style === 'spin') { legL.hip.rotation.z += 0.42 * air; legR.hip.rotation.z -= 0.42 * air; }
    if (style === 'click') { legL.hip.rotation.z += 0.22 * air; legR.hip.rotation.z += 0.5 * air; legL.knee.rotation.x += 0.25 * air; legR.knee.rotation.x += 0.25 * air; }
    if (style === 'hop') { legR.hip.rotation.x += 0.35 * air; legR.knee.rotation.x += 1.3 * air; }   // a kick of the heel behind
    const ff = lerp(0.9, 0.5, Math.min(1, air * 5)); feetFlat(legL, ff); feetFlat(legR, ff);
    liftFix = false;
    const lift = Math.min(legLift(S, legL), legLift(S, legR));
    rig.position.y = S.jump * air - lift * Math.max(0, 1 - air * 4);
    // stretch on take-off, squash on landing
    const st = 0.09 * pulse(0.18, 0.26, 0.32, 0.45, u) - 0.1 * pulse(0.7, 0.75, 0.78, 0.9, u) - 0.05 * pulse(0.02, 0.12, 0.16, 0.2, u);
    rig.scale.set(1 - st * 0.5, 1 + st, 1 - st * 0.5);
    if (style === 'spin' && (n & 1)) rig.rotation.y = Math.PI * 2 * smooth(0.2, 0.7, u);
    torso.rotation.x = S.hunch * 0.4 - 0.12 + 0.3 * crouch;
    head.rotation.x = -0.32 + 0.25 * crouch;
    head.rotation.z = 0.12 * Math.sin(t * 5);
    const wave = 0.05 * Math.sin(t * 13);
    if (style === 'pump') {
      // the club punched to the sky, the other fist pumped down on every landing: yes!
      _tR.set(-S.sX - 0.06, S.sY + reach * 0.96, 0.04);
      const fist = 1 - pulse(0.66, 0.74, 0.86, 1, u);
      _tL.set(S.sX + 0.1, lerp(S.sY - reach * 0.45, S.sY + reach * 0.55, fist), lerp(0.22, 0.12, fist));
      _pL.set(1, -0.6, 0.3); _pR.set(-1, -0.2, -0.3);
      _cd.set(-0.12, 1, 0.08); openL = false; _tm.set(-1, 0.3, 0);
    } else if (style === 'click') {
      // the club held aloft, other hand on hip, heels clicked at the top
      _tR.set(-S.sX - 0.08, S.sY + reach * 0.95, 0.04);
      _tL.set(S.hipW + 0.04, 0.09, 0.03); onHip(); _pL.set(1, 0.2, -0.6); aimL = true; _pR.set(-1, -0.2, -0.3);
      _cd.set(-0.1, 1, 0.1);
    } else if (style === 'hop') {
      // both hands up and waving, a happy little hop
      _tL.set(S.sX + 0.24 + wave, S.sY + reach * 0.72, 0.1); _tR.set(-S.sX - 0.24 - wave, S.sY + reach * 0.72, 0.1);
      _pL.set(1, -0.6, -0.2); _pR.set(-1, -0.6, -0.2);
      _cd.set(-0.5, 1, 0.3); _tm.set(-1, 0, 0.1);
      _X.eye = 0.04;   // eyes screwed up with delight
    } else {
      // star jump: arms flung wide
      const w = 0.4 + 0.6 * smooth(0.15, 0.35, u) * (1 - smooth(0.7, 0.85, u));
      _tL.set(S.sX + reach * 0.62 * w, S.sY + reach * (0.35 + 0.45 * w), 0.06); _tR.set(-S.sX - reach * 0.62 * w, S.sY + reach * (0.35 + 0.45 * w), 0.06);
      _pL.set(0, -1, -0.4); _pR.set(0, -1, -0.4);
      _cd.set(-0.6, 1, 0.1); _tm.set(0, 1, 0.3);
    }
    handsInTorso = true; polesInTorso = true;
    _cd.z += 0.15 * Math.sin(t * 11); _cd.normalize(); dirToRig(torso, _cd);
    _v.copy(_tR); torsoToRig(torso, _v);
    _co.copy(_v).addScaledVector(_cd, -0.05);
    _cf.set(0, 0, 1);
    orientClub(club, _co, _cd, _cf);
    _X.up = 0.012; _X.tilt = -0.08; _X.open = 1.25 * (0.85 + 0.15 * air); _X.wide = 1.15;
    if (_X.eye === 1) _X.eye = 1.12;
  } else if (mode === 'sulk') {
    // a sharp breath in, then a long heavy slump; a shake of the head; and each their own grump
    const style = S.sulk, P = 3.2, u = ((t + seed * 5) / P) % 1;
    const inhale = pulse(0, 0.1, 0.12, 0.4, u);
    const shake = pulse(0.45, 0.5, 0.8, 0.88, u) * Math.sin((u - 0.45) * Math.PI * 2 * 7);
    const deep = style === 'droop' ? 1.35 : style === 'huff' ? 0.25 : style === 'tut' ? 0.45 : style === 'stomp' ? 0.6 : 1;
    torso.rotation.x = S.hunch + (0.44 - 0.2 * inhale) * deep;
    torso.rotation.z = 0.05;
    head.rotation.x = (0.45 - S.hunch * 0.5) * deep - 0.22 * inhale;
    head.rotation.y = 0.3 * shake;
    rig.position.x = 0.015 * Math.sin(t * 0.6);
    for (const L of [legL, legR]) { L.hip.rotation.x = -0.1; L.knee.rotation.x = 0.2; }
    // arms dangle under gravity from the slumped shoulders (shrugging up on the breath)
    for (const [T, arm, s] of [[_tL, armL, 1], [_tR, armR, -1]]) {
      T.copy(arm.shoulder); torsoToRig(torso, T);
      T.x += s * 0.03; T.y -= reach * 0.93 - 0.05 * inhale; T.z += 0.05;
    }
    _pL.set(0.4, 0, -1); _pR.set(-0.4, 0, -1);
    _X.tilt = -0.32; _X.frown = true; _X.open = 0.32; _X.wide = 0.75; _X.eye = 0.62; _X.ly = -0.8; _X.up = 0.003;
    if (style === 'palm') {
      // the facepalm
      const palm = pulse(0.42, 0.52, 0.88, 0.98, u);
      if (palm > 0) {
        _v.set(0.02, 0.18, 0.15); headToRig(head, torso, _v);
        _tL.lerp(_v, palm); _pL.set(1, -0.5, 0.3); if (palm > 0.4) { aimL = true; _aim.set(-0.85, 0.55, 0.1); _tm.set(0.4, 0.9, 0); }
        head.rotation.x += 0.12 * palm; _X.eye = lerp(0.62, 0.1, palm);
      }
    } else if (style === 'tut') {
      // hand on hip, tut-tut-tut
      _tL.set(S.hipW + 0.04, S.hipY + 0.09, 0.05); onHip(); _pL.set(1, 0, -0.5); aimL = true;
      head.rotation.y = 0.22 * Math.sin(t * 9) * pulse(0.4, 0.45, 0.85, 0.9, u);
      _X.tilt = 0.12; _X.frown = true; _X.ly = 0; _X.eye = 0.8;
    } else if (style === 'stomp') {
      // a foot stomped three times, sharp
      const sp = pulse(0.45, 0.47, 0.8, 0.82, u) * Math.max(0, Math.sin((u - 0.45) * Math.PI * 2 * 4.3));
      legL.hip.rotation.x -= 0.55 * sp; legL.knee.rotation.x += 0.9 * sp;
      rig.position.y -= 0.01 * (1 - sp) * pulse(0.45, 0.47, 0.8, 0.82, u);
      _tL.y -= 0.03; _tR.y -= 0.03;
      _X.tilt = 0.22; _X.eye = 0.85;
    } else if (style === 'huff') {
      // chin up, turned away: harrumph
      U._huff = pulse(0.0, 0.08, 0.3, 0.5, u);
      head.rotation.x = -0.25 - 0.1 * U._huff; head.rotation.y = 0.5 + 0.08 * shake;
      _v.set(0.05, 0.1, -0.2); torsoToRig(torso, _v); _tL.copy(_v); _pL.set(1, 0, 0.2); aimL = true; _aim.set(-1, -0.15, 0.1); _tm.set(0, 1, 0);
      _X.tilt = 0.3; _X.frown = true; _X.ly = 0; _X.lx = -1; _X.eye = 0.8;
    } else if (style === 'droop') {
      // the head is very heavy today
      head.rotation.x += 0.1; head.rotation.z = 0.15 * Math.sin(t * 0.9);
      _tL.z += 0.02 * Math.sin(t * 1.6); _tR.z -= 0.02 * Math.sin(t * 1.6);
    }
    // scuffing a toe in the turf
    const sc = (t % 3.6) / 0.7;
    if (sc < 1 && style !== 'stomp') { legL.hip.rotation.x -= 0.3 * Math.sin(sc * Math.PI); legL.knee.rotation.x += 0.25 * Math.sin(sc * Math.PI); }
    feetFlat(legR); legL.ankle.rotation.x = -(legL.hip.rotation.x + legL.knee.rotation.x) * 0.6;
    gripR = -1;
    // the club drags behind on the ground
    const gy = BALL_R * 0.4, dy = _tR.y - gy;
    const back = Math.sqrt(Math.max(0, S.club * S.club - dy * dy));
    _cd.set(-0.05, -dy, -back).normalize();
    _co.copy(_tR).addScaledVector(_cd, -0.04);
    _cf.set(-1, 0, 0);
    orientClub(club, _co, _cd, _cf);
  } else {
    // idle: breathing, a slow weight shift, the odd look around, and a habit
    const w = Math.sin(t * 0.45 + seed * 6);
    const br = Math.sin(t * 1.7 + seed * 3);
    rig.position.x = 0.02 * w;
    rig.rotation.z = -0.02 * w;
    legL.hip.rotation.z += 0.02 * w; legR.hip.rotation.z += 0.02 * w;
    torso.rotation.x = S.hunch + 0.015 * br;
    torso.rotation.z = 0.02 * w;
    const gl = glance(t, seed);
    head.rotation.y = 0.55 * gl;
    head.rotation.x = -S.hunch * 0.85 + 0.03 * Math.sin(t * 0.7);
    _X.lx = gl * 1.1; U._look = gl;
    const style = S.idle;
    if (style === 'lean' || style === 'wave') {
      // leaning on the club, planted out front-right; left hand on the hip
      _cd.set(-0.1, -1, 0.12).normalize(); _cf.set(0, 0, 1);
      gripR = -1; aimL = true;
      _co.set(-(S.sX + 0.13), 0.015, 0.3).addScaledVector(_cd, -S.club);
      orientClub(club, _co, _cd, _cf);
      _tR.copy(_co).addScaledVector(_cd, 0.035);
      _tL.set(S.hipW + 0.04, S.hipY + 0.09, 0.04); onHip();
      _pL.set(1, 0.1, -0.7); _pR.set(-1, -0.3, -0.6);
      if (style === 'lean') {
        torso.rotation.x = S.hunch - 0.03 + 0.015 * br;   // chest out
        // now and then: a cool tip of the visor and a grin
        const tip = pulse(0, 0.25, 0.9, 1.25, (t + seed * 13) % 7.5);
        if (tip > 0) {
          head.rotation.x += 0.1 * tip * (1 + Math.sin(t * 6) * 0.3); head.rotation.y *= 1 - tip;
          _v.set(0.06, 0.2, 0.17); headToRig(head, torso, _v);
          _tL.lerp(_v, tip); _pL.set(1, -0.1, -0.2); if (tip > 0.4) { _aim.set(-0.75, 0.65, 0.1); _tm.set(-0.5, 0.2, -0.8); }
          _X.open = 0.6 + 0.25 * tip; _X.up = 0.005 * tip;
        }
      }
      if (style === 'wave') {
        const p = (t + seed * 9) % 5.5, up = smooth(0, 0.35, p) * (1 - smooth(2.2, 2.6, p));
        if (up > 0) {
          _v.set(S.sX + 0.28 + 0.1 * Math.sin(t * 9) * up, S.sY + reach * 0.75, 0.12);
          torsoToRig(torso, _v);
          _tL.lerp(_v, up);
          _pL.set(1, -0.4, 0); if (up > 0.4) { aimL = false; _tm.set(-1, 0.2, 0); }
          head.rotation.z = 0.12 * up * Math.sin(t * 4.5);
          _X.open = 0.6 + 0.4 * up; _X.up = 0.006 * up;
        } else head.rotation.z = 0.05 * Math.sin(t * 2.1);   // the big head wobbles a bit
      }
    } else if (style === 'cane') {
      // both hands stacked on the club like a walking stick, bent over it, humming
      _cd.set(0, -1, 0.12).normalize(); _cf.set(0, 0, 1);
      _co.set(0.0, 0.015, 0.36).addScaledVector(_cd, -S.club);
      orientClub(club, _co, _cd, _cf);
      _tR.copy(_co).addScaledVector(_cd, 0.06); gripR = -1;
      _tL.copy(_co); _tL.y += 0.035; _tL.z -= 0.012; aimL = true; _aim.set(-0.9, -0.25, 0.25); _tm.set(0, 0, -1);
      _pL.set(1, -0.2, 0); _pR.set(-1, -0.2, 0);
      torso.rotation.x = S.hunch + 0.08 + 0.02 * br;
      torso.rotation.z += 0.035 * Math.sin(t * 2.3);
      head.rotation.x = -(S.hunch + 0.08) * 0.9 + 0.04 * Math.sin(t * 0.7);
      head.rotation.z = 0.09 * Math.sin(t * 2.3 + 0.6);
      // a spry little toe-tap, eyes closed, enjoying the tune
      const tp = (t + 1) % 3.1;
      if (tp < 0.5) { legR.hip.rotation.x = -0.12 * Math.sin(tp / 0.5 * Math.PI * 2) ** 2; legR.knee.rotation.x = 0.2 * Math.sin(tp / 0.5 * Math.PI); }
      const hum = pulse(0, 0.2, 1.6, 1.9, (t + 2.4) % 6.2);
      _X.eye = 1 - 0.75 * hum; _X.open = 0.6 + 0.12 * hum; _X.up = 0.004 * hum;
    } else if (style === 'shoulder') {
      // club over the right shoulder, thumb hooked in the bag strap, can't stand still
      const bob = Math.abs(Math.sin(t * 3.2));
      rig.position.y = 0.015 * bob;
      for (const L of [legL, legR]) { L.ankle.rotation.x = 0.12 * bob; }
      // ...and every few seconds a little hop on the spot
      const hp = (t + seed * 7) % 4.2, hop = hp < 0.36 ? Math.sin(hp / 0.36 * Math.PI) : 0;
      rig.position.y += 0.07 * hop;
      for (const L of [legL, legR]) { L.knee.rotation.x += 0.4 * hop; L.hip.rotation.x -= 0.2 * hop; }
      head.rotation.y = 0.7 * glance(t * 1.7, seed);
      _X.lx = head.rotation.y * 2;
      _tR.set(-S.sX - 0.03, S.sY + 0.02, 0.13);
      handsInTorso = true;
      _tL.set(S.strap?.[0] ?? 0.04, S.strap?.[1] ?? S.sY - 0.08, S.strap?.[2] ?? 0.15); openL = false; _tm.set(-0.3, 1, 0);
      _pL.set(1, -0.5, 0.2); _pR.set(-1, -0.6, 0); polesInTorso = true;
      _cd.set(-0.18, 0.42, -1).normalize(); dirToRig(torso, _cd);
      _v.copy(_tR); torsoToRig(torso, _v);
      _co.copy(_v).addScaledVector(_cd, -0.06);
      _cf.set(0, 1, 0);
      orientClub(club, _co, _cd, _cf);
      head.rotation.z = 0.08 * Math.sin(t * 1.6);
      _X.open = 0.7 + 0.3 * hop; _X.up = 0.006 * hop;
    } else if (style === 'posh') {
      // chin up, club as a walking stick at arm's length, other hand behind the back
      _cd.set(-0.2, -1, 0.06).normalize(); _cf.set(0, 0, 1);
      _co.set(-(S.sX + 0.2), 0.015, 0.2).addScaledVector(_cd, -S.club);
      orientClub(club, _co, _cd, _cf);
      _tR.copy(_co).addScaledVector(_cd, 0.035);
      _pR.set(-1, -0.3, -0.3); gripR = -1; aimL = true; _aim.set(-1, -0.15, 0.1); _tm.set(0, 1, 0);
      // now and then a harrumph: chest puffed, chin snapped up
      const hp = pulse(0, 0.1, 0.5, 0.9, (t + 3) % 5.8);
      U._huff = hp;
      torso.rotation.x = S.hunch + 0.012 * br - 0.07 * hp;
      _v.set(0.05, 0.1, -0.2); torsoToRig(torso, _v); _tL.copy(_v);
      _pL.set(1, 0, 0.2);
      head.rotation.x = -0.18 + 0.03 * Math.sin(t * 0.7) - 0.12 * hp;
      _X.open = 0.45; _X.wide = 0.8; _X.tilt = 0.06 * hp; _X.up = -0.002;
    }
  }

  // keep the planted foot on the ground
  if (liftFix) rig.position.y -= Math.min(legLift(S, legL), legLift(S, legR));

  if (!handsInTorso) { rigToTorso(torso, _tL); rigToTorso(torso, _tR); }
  if (!polesInTorso) { dirToTorso(torso, _pL); dirToTorso(torso, _pR); }
  _ax.copy(_cd); dirToTorso(torso, _ax); _gl.copy(_ax).multiplyScalar(gripL); _ax.multiplyScalar(gripR);
  // shoulders ride up with a raised arm
  for (const [arm, T] of [[armL, _tL], [armR, _tR]]) { const up = clamp01((T.y - S.sY) / reach + 0.15); arm.shoulder.set(arm.s * (S.sX - 0.12 * S.sX * up), S.sY + 0.16 * S.UA * up, 0); }
  solveArm(S, armL, _tL, _pL, gripL ? _gl : null, _tm, aimL ? _aim : null); solveArm(S, armR, _tR, _pR, _ax, _tm, null);
  U.parts.openL.visible = openL; U.parts.fistL.visible = !openL;

  U.hips.rotation.set(torso.rotation.x * 0.3, torso.rotation.y * 0.45, torso.rotation.z * 0.5);
  U.spine.quaternion.slerpQuaternions(U.hips.quaternion, torso.quaternion, 0.5);
  // a skirt follows the legs, less than all the way
  U.nodes.skirtL.rotation.x = legL.hip.rotation.x * 0.55 + legR.hip.rotation.x * 0.15; U.nodes.skirtR.rotation.x = legR.hip.rotation.x * 0.55 + legL.hip.rotation.x * 0.15;
  animateFace(U, t, seed);
  if (U.extra) U.extra(U, t, mode, ph, speed);
  U._lastT = t;
}

// ---------------------------------------------------------------- portraits
// The character's head and shoulders on a clear background, for the
// character-select card. The stock five are photographed ahead of time by
// tools/sculpt/portraits.mjs (rerun it when a golfer's looks change), because
// compiling 45 shaders for them stalls the title screen for seconds. Asking for
// a size or a tint draws one on the spot, in a short-lived offscreen renderer.
let _pr = null, _prTimer = 0;
const PORTRAIT = { pro: [1.45, 0.17], birdie: [1.3, 0.14], kid: [1.3, 0.14], bogey: [1.35, 0.17], mascot: [2.1, 0.32] };   // camera distance, aim above the neck
export function buildGolferPortrait(id, { size, tint } = {}) {
  if (!size && tint === undefined) return `/models/${SPECS[id] ? id : 'pro'}-portrait.webp`;
  size ??= 192;
  if (!_pr) {
    const c = document.createElement('canvas');
    _pr = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
    _pr.toneMapping = THREE.ACESFilmicToneMapping; _pr.toneMappingExposure = 1.05;
  }
  clearTimeout(_prTimer);
  _prTimer = setTimeout(() => { _pr?.dispose(); _pr?.forceContextLoss(); _pr = null; }, 2000);
  _pr.setPixelRatio(1); _pr.setSize(size, size, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x6a5a70, 1.4));
  const key = new THREE.DirectionalLight(0xffd9a8, 2.4); key.position.set(1.5, 2, 3); scene.add(key);
  const g = buildGolfer(id, tint), U = g.userData; scene.add(g);
  animateGolfer(g, 1.2, { mode: 'idle' });
  U.head.rotation.y = 0.12;                                      // toward the camera, eyes on the viewer
  for (const e of ['eyeL', 'eyeR']) U.nodes[e].rotation.set(0, 0.16, 0);
  // the sculpted meshes are shared by every golfer: draw throwaway views of them, and dispose only those
  const mine = [];
  g.traverse(o => { if (o.isMesh) { const s = o.geometry; o.geometry = new THREE.BufferGeometry(); for (const k in s.attributes) o.geometry.setAttribute(k, s.attributes[k]); o.geometry.setIndex(s.index); mine.push(o.geometry); } });
  g.updateMatrixWorld(true);
  const [dist, up] = PORTRAIT[U.id], c = U.head.getWorldPosition(new THREE.Vector3()); c.y += up;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
  cam.position.set(c.x + dist * 0.28, c.y + dist * 0.1, c.z + dist * 0.95); cam.lookAt(c);
  _pr.setClearColor(0x000000, 0);
  _pr.compile(scene, cam);                                      // start every shader at once: they build side by side
  _pr.render(scene, cam);
  const url = _pr.domElement.toDataURL('image/webp', 0.92);
  for (const geo of mine) geo.dispose();
  for (const m of Object.values(U.materials)) m.dispose();
  U.skeleton.dispose();
  return url;
}
