// The golfers' proportions, personality numbers and bind pose. Pure data, no
// imports: golfers.js poses the joints with it and tools/sculpt/models/*.mjs
// sculpts the skin around the very same joints, so the two can't drift apart.
// (.mjs so Node can load it too.) Change a proportion here, then re-bake.
//
// hipY: hip joint height; sY/sX: shoulder joint above the hip / out from the
// spine; hipW: half the waist, where a hand rests; UA/FA: upper arm / forearm; hand: hand scale; tilt: spine tilt at
// address; club: grip top -> clubhead; hunch: resting spine lean.
// idle / cheer / sulk pick each character's own little performance.
// face (all relative to the head joint): eye [x, y, z], eyeR, lid = resting lid
// angle (more negative = wider open), lidTilt, brow [x, y, z], mouth [x, y, half
// width], open / curve = the mouth at rest, palm / tip: where a hand lands for a facepalm / a tip of the visor.
export const SPECS = {
  pro: {
    hipY: 0.74, hipW: 0.165, sY: 0.6, sX: 0.29, legGap: 0.1, UA: 0.3, FA: 0.28, hand: 1.25, neck: 0.1,
    tilt: 0.45, club: 0.95, hunch: -0.05, stance: 0.075, jump: 0.2, idle: 'lean',
    cheer: { style: 'pump', P: 0.82, tuck: 0.5 }, sulk: 'palm',
    run: { lean: 0.3, stride: 1, cad: 1, bounce: 0.08, arm: 1.1, sway: 0, knee: 1, out: 0.08 },
    face: { eye: [0.06, 0.245, 0.112], eyeR: 0.048, lid: -0.36, lidTilt: 0.12, brow: [0.07, 0.312, 0.156], mouth: [0.004, 0.106, 0.084], open: 0.42, curve: 1, smirk: 1, palm: [0.02, 0.24, 0.21], tip: [0.12, 0.31, 0.24] },
  },
  birdie: {
    hipY: 0.5, hipW: 0.25, sY: 0.4, sX: 0.165, legGap: 0.085, UA: 0.225, FA: 0.2, hand: 0.98, neck: 0.05,
    tilt: 0.42, club: 0.72, hunch: 0.26, stance: 0.03, jump: 0.1, idle: 'cane',
    cheer: { style: 'hop', P: 0.62, tuck: 0.3 }, sulk: 'tut',
    run: { lean: 0.12, stride: 0.62, cad: 1.5, bounce: 0.03, arm: 0.65, sway: 0.05, knee: 0.8, tuck: 0.12, wiggle: 0.2, out: 0.09 },
    face: { eye: [0.07, 0.19, 0.137], eyeR: 0.046, lid: -0.4, lidTilt: -0.16, brow: [0.072, 0.262, 0.168], mouth: [0, 0.066, 0.05], open: 0.06, curve: 0.8, palm: [0.02, 0.18, 0.24], tip: [0.1, 0.24, 0.2] },
  },
  kid: {
    hipY: 0.45, hipW: 0.135, sY: 0.27, sX: 0.13, legGap: 0.084, UA: 0.185, FA: 0.165, hand: 0.98, neck: 0.035,
    tilt: 0.36, club: 0.62, hunch: 0, stance: 0.05, jump: 0.3, idle: 'shoulder', strap: [0.055, 0.215, 0.142],
    extra: { bag: ['torso', [-0.02, 0.71, -0.25]], pomA: ['bag', [0.2485, 1.072, -0.263]], pomB: ['bag', [0.185, 1.107, -0.293]], pomC: ['bag', [0.24, 1.077, -0.378]] },
    cheer: { style: 'star', P: 0.7, tuck: 0.3 }, sulk: 'stomp',
    run: { lean: 0.24, stride: 1.12, cad: 1.28, bounce: 0.12, arm: 1.3, sway: 0, knee: 1.15, flail: 0.1, out: 0.05 },
    face: { eye: [0.072, 0.165, 0.128], eyeR: 0.054, lid: -0.74, lidTilt: 0.06, brow: [0.08, 0.24, 0.182], mouth: [0, 0.052, 0.062], open: 0.55, curve: 1, palm: [0.02, 0.17, 0.24], tip: [0.1, 0.24, 0.2] },
  },
  bogey: {
    hipY: 0.98, hipW: 0.15, sY: 0.52, sX: 0.17, legGap: 0.118, UA: 0.33, FA: 0.31, hand: 1.14, neck: 0.17,
    tilt: 0.55, club: 1.02, hunch: -0.06, stance: 0.04, jump: 0.16, idle: 'posh',
    extra: { tash: ['head', [0, 1.79, 0.14]] },
    cheer: { style: 'click', P: 0.95, tuck: 0.2 }, sulk: 'huff',
    run: { lean: -0.12, stride: 1.2, cad: 0.82, bounce: 0.08, arm: 0.75, sway: 0, knee: 1.6, chin: -0.18, out: 0.06 },
    face: { eye: [0.05, 0.238, 0.088], eyeR: 0.038, lid: -0.12, lidTilt: -0.1, brow: [0.054, 0.3, 0.12], mouth: [0, 0.092, 0.036], open: 0, curve: 0.2, palm: [0.02, 0.2, 0.2], tip: [0.1, 0.3, 0.2] },
  },
  mascot: {
    hipY: 0.6, hipW: 0.2, sY: 0.37, sX: 0.2, legGap: 0.105, UA: 0.26, FA: 0.24, hand: 1.5, neck: 0.03,
    tilt: 0.4, club: 0.86, hunch: 0, stance: 0.09, jump: 0.32, idle: 'wave',
    extra: { pupL: ['head', [0.14, 1.53, 0.335]], pupR: ['head', [-0.14, 1.53, 0.335]] },
    cheer: { style: 'spin', P: 0.78, tuck: 0.4 }, sulk: 'droop',
    run: { lean: 0.16, stride: 0.85, cad: 1.12, bounce: 0.1, arm: 1.4, sway: 0.16, knee: 1, out: 0.16 },
    face: { eye: [0.052, 0.235, 0.265], eyeR: 0.034, lid: -0.4, lidTilt: -0.2, brow: [0.054, 0.286, 0.295], mouth: null, open: 0, curve: 0, palm: [0.02, 0.3, 0.5], tip: [0.1, 0.4, 0.4] },
  },
};
export const FOOT_H = 0.06, LID_GAP = 0.26;     // LID_GAP: see lidShell in tools/sculpt/models/_golfer.mjs
for (const S of Object.values(SPECS)) { S.TL = S.SL = (S.hipY - FOOT_H) / 2; S.HW = 0.07 * S.hand; }   // HW: wrist -> middle of the fist

const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The bind pose of one arm (s = +1 left, -1 right): joints, bone directions and the hand's axes (x: back of a left hand, y: thumb side, z: forearm -> knuckles). */
export function bindArm(S, s) {
  const up = unit([s * 0.74, -0.67, 0]), fo = unit([s * 0.62, -0.75, 0.22]);
  const shoulder = [s * S.sX, S.hipY + S.sY, 0], elbow = add(shoulder, up, S.UA), wrist = add(elbow, fo, S.FA), palm = add(wrist, fo, S.HW);
  const x = unit(cross([0, 0, 1], fo)), y = cross(fo, x);
  return { up, fo, shoulder, elbow, wrist, palm, x, y, z: fo };
}
/** Every joint's bind position, by bone name. */
export function bindJoints(S) {
  const L = bindArm(S, 1), R = bindArm(S, -1), hy = S.hipY + S.sY + S.neck, F = S.face, at = p => [p[0], hy + p[1], p[2] + 0.01], neg = p => [-p[0], p[1], p[2]];
  const eye = at(F.eye), brow = at(F.brow), hip = [S.legGap, S.hipY, 0], knee = [S.legGap, S.hipY - S.TL, 0], foot = [S.legGap, FOOT_H, 0];
  return {
    hips: [0, S.hipY, 0], spine: [0, S.hipY, 0], torso: [0, S.hipY, 0], head: [0, hy, 0.01], jaw: at([0, F.eye[1] * 0.6, 0]),
    cheekL: eye, cheekR: neg(eye), eyeL: eye, eyeR: neg(eye), lidL: eye, lidR: neg(eye), lowL: eye, lowR: neg(eye), browL: brow, browR: neg(brow),
    deltL: L.shoulder, deltR: R.shoulder, upL: L.shoulder, upR: R.shoulder, foL: L.elbow, foR: R.elbow, handL: L.palm, handR: R.palm,
    ...Object.fromEntries(Object.entries(S.extra ?? {}).map(([b, [, p]]) => [b, p])),
    thighL: hip, thighR: neg(hip), shinL: knee, shinR: neg(knee), footL: foot, footR: neg(foot), skirtL: hip, skirtR: neg(hip),
  };
}
