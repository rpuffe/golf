// What you play with: flag, slope arrows, ball, club and rod. The things that
// stand on the course are in gfx/props.js, the land, sky and trees in gfx/. Everything is procedural
// geometry: no asset files.

import * as THREE from 'three';
import { mulberry32, placeTrees, treeColliders } from './trees.js';
export { mulberry32, placeTrees, treeColliders };
import { R, CUP_R } from './physics.js';
import { uni } from './gfx/shared.js';
import { Kit, box, turned, ball, tube } from './gfx/kit.js';
import { glowTexture } from './gfx/effects.js';
import { loadModels, model, surface } from './models.js';
export * from './gfx/props.js';
export * from './gfx/effects.js';

// ---------------------------------------------------------- flag + cup
export function buildFlag(course, pin) {
  const g = new THREE.Group();
  const y = course.h(pin[0], pin[1]);
  g.position.set(pin[0], y, pin[1]);
  // a real hole (gfx/ground.js cuts the turf away): a pale lip falling into the dark
  const hole = new THREE.Group(), liner = new THREE.CylinderGeometry(CUP_R, CUP_R, 0.3, 40, 6, true), tone = [];
  for (let i = 0; i < liner.attributes.position.count; i++) { const k = Math.max(0.015, ((liner.attributes.position.getY(i) + 0.15) / 0.3) ** 3 * 0.75); tone.push(k, k, k * 0.92); }
  liner.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); liner.translate(0, -0.135, 0);
  const cup = new THREE.Mesh(new THREE.CircleGeometry(CUP_R, 32).rotateX(-Math.PI / 2).translate(0, -0.28, 0), new THREE.MeshBasicMaterial({ color: 0x050604 }));
  const rim = new THREE.Mesh(new THREE.RingGeometry(CUP_R - 0.004, CUP_R + 0.022, 48).rotateX(-Math.PI / 2).translate(0, 0.018, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x55534a, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
  rim.renderOrder = 4;
  hole.add(new THREE.Mesh(liner, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.BackSide })), cup, rim);
  const k = new Kit(3);
  k.add('paint', 0xf7f0e0, turned([[0.022, 0], [0.022, 2.56]], 10));
  for (const y of [0.32, 0.62, 0.92]) k.add('paint', 0xd8322a, turned([[0.0228, y], [0.0228, y + 0.15]], 10));
  k.add('brass', 0xd9a441, turned([[0.024, 2.55], [0.034, 2.56], [0.02, 2.585], [0.036, 2.615], [0.036, 2.64], [0.012, 2.675]], 12));
  for (const y of [2.08, 2.54]) k.add('brass', 0xd9a441, turned([[0.03, y], [0.03, y + 0.02]], 10));
  const pole = k.mesh();
  const clothGeo = new THREE.PlaneGeometry(0.9, 0.55, 18, 8); clothGeo.translate(0.45, 0, 0);
  // a swallowtail: the fly edge is notched towards its middle
  const at = clothGeo.attributes.position;
  for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * (1 - 0.24 * (1 - Math.abs(at.getY(i)) / 0.275)));
  const cloth = new THREE.Mesh(clothGeo, flagCloth());
  cloth.position.y = 2.32; cloth.castShadow = true;
  cloth.userData.base = clothGeo.attributes.position.array.slice();
  // a tall beacon so the pin reads from the tee: soft at the foot, gone at the top
  const shaft = new THREE.CylinderGeometry(0.05, 0.05, 40, 8, 10, true), fade = [];
  for (let i = 0; i < shaft.attributes.position.count; i++) { const h = (shaft.attributes.position.getY(i) + 20) / 40; fade.push(1.3, 1.2, 1, Math.min(1, h * 9) * (1 - h) ** 1.2 * 1.5); }
  shaft.setAttribute('color', new THREE.Float32BufferAttribute(fade, 4));
  const beacon = new THREE.Mesh(shaft, new THREE.MeshBasicMaterial({ color: 0xfff1b0, vertexColors: true, transparent: true, opacity: 0.18, depthWrite: false }));
  beacon.position.y = 22;
  g.add(hole, pole, cloth, beacon);
  g.userData = { cloth, beacon, hole };
  return g;
}
// Red cloth with a rising sun on it; the low sun shines through from behind.
let flagTex = null;
function flagCloth() {
  if (!flagTex) {
    const c = document.createElement('canvas'), W = c.width = 512, H = c.height = 312, x = c.getContext('2d');
    x.fillStyle = '#e8182c'; x.fillRect(0, 0, W, H);
    x.translate(205, H / 2 + 34); x.fillStyle = '#ffd76a';
    x.beginPath(); x.arc(0, 0, 50, Math.PI, 0); x.fill();
    for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI, w = 0.07; x.beginPath(); x.moveTo(Math.cos(a - w) * 62, Math.sin(a - w) * 62); x.lineTo(Math.cos(a) * (i % 2 ? 88 : 106), Math.sin(a) * (i % 2 ? 88 : 106)); x.lineTo(Math.cos(a + w) * 62, Math.sin(a + w) * 62); x.fill(); }
    x.fillRect(-104, 10, 208, 9); x.fillRect(-74, 28, 148, 7);
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff0d0'; x.fillRect(0, 0, 20, H);
    x.strokeStyle = 'rgba(255,225,190,0.55)'; x.lineWidth = 3; x.setLineDash([10, 7]); for (const y of [14, H - 14]) { x.beginPath(); x.moveTo(20, y); x.lineTo(W, y); x.stroke(); }
    flagTex = new THREE.CanvasTexture(c); flagTex.colorSpace = THREE.SRGBColorSpace; flagTex.anisotropy = 8;
  }
  const m = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = s => {
    s.uniforms.uSun = uni.uSun; s.uniforms.uSunC = uni.uSunC; s.uniforms.uSunI = uni.uSunI;
    s.fragmentShader = 'uniform vec3 uSun, uSunC; uniform float uSunI;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance += diffuseColor.rgb * (0.16 + uSunC * uSunI * 0.16 * max(0.0, dot(-normal, (viewMatrix * vec4(uSun, 0.0)).xyz)));');
  };
  return m;
}
export function waveFlag(flag, t, wind) {
  const cloth = flag.userData.cloth;
  const pos = cloth.geometry.attributes.position, base = cloth.userData.base;
  const ws = Math.hypot(wind.x, wind.z);
  cloth.rotation.y = Math.atan2(-wind.z, wind.x); // point downwind
  for (let i = 0; i < pos.count; i++) {
    const bx = base[i * 3], by = base[i * 3 + 1];
    const k = bx / 0.9;
    pos.setZ(i, (Math.sin(t * (4 + ws) - bx * 7) + 0.35 * Math.sin(t * (6.3 + ws) - bx * 13 + by * 6)) * 0.09 * k * (0.4 + ws * 0.12));
    pos.setY(i, by - k * k * Math.max(0, 0.25 - ws * 0.03));
  }
  pos.needsUpdate = true;
  cloth.geometry.computeVertexNormals();
}

// Green-reading chevrons: point downhill, sized by slope.
export function buildSlopeArrows(course) {
  const [cx, cz, rx, rz] = course.green;
  const pts = [];
  const n = { x: 0, y: 1, z: 0 };
  for (let z = cz - rz * 1.3; z <= cz + rz * 1.3; z += 2.4) for (let x = cx - rx * 1.3; x <= cx + rx * 1.3; x += 2.4) {
    const s = course.surf(x, z);
    if (s !== 'green' && s !== 'fringe') continue;
    if (Math.hypot(x - course.hole.pin[0], z - course.hole.pin[1]) < 0.6) continue;
    course.normal(x, z, n);
    const sl = Math.hypot(n.x, n.z);
    if (sl < 0.004) continue;
    pts.push({ x, z, y: course.h(x, z) + 0.03, ang: Math.atan2(n.x, n.z), s: Math.min(1, sl * 25) });
  }
  // a soft chevron, bright at the tip and fading along its arms
  const P = [], C = [], I = [], n2 = 12;
  for (let i = 0; i <= n2; i++) {
    const u = i / n2 * 2 - 1, x = u * 0.22, bend = 0.17 - 0.27 * Math.sqrt(u * u + 0.012), w = 0.062 * (1 - 0.35 * Math.abs(u)), a = (1 - Math.abs(u) ** 4);
    for (const [e, q] of [[-1.7, 0], [-0.7, 1], [0.7, 1], [1.7, 0]]) { P.push(x, bend + e * w, 0); C.push(1.6, 1.42, 1.0, a * q); }
    if (i) for (let j = 0; j < 3; j++) { const k = i * 4 + j; I.push(k - 4, k, k - 3, k - 3, k, k + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); geo.setIndex(I); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.3, depthWrite: false });
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, pts.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  pts.forEach((a, i) => { q.setFromAxisAngle(up, a.ang + Math.PI); m.compose(p.set(a.x, a.y, a.z), q, sc.setScalar(0.3 + a.s * 0.45)); im.setMatrixAt(i, m); });
  im.count = pts.length;
  im.userData.pts = pts;
  return im;
}

function textTexture(lines, w = 256, h = 256, { bg = '#9a9a92', fg = '#2a2a28', font = 'bold 34px Georgia, serif' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => {
    x.font = l.font ?? font;
    x.fillText(l.text ?? l, w / 2, h * (0.3 + i * (0.5 / Math.max(1, lines.length - 1 || 1))));
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --------------------------------------------------------------- goose
export function buildGoose() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.85, emissive: 0x3a3833 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xc9c7c0, roughness: 0.85 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff8a1e, roughness: 0.6 });
  const black = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), white);
  body.scale.set(1, 0.78, 1.45); body.position.y = 0.5; body.castShadow = true;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), white);
  tail.rotation.x = -Math.PI / 2 - 0.5; tail.position.set(0, 0.6, -0.48);
  const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), grey); wingL.scale.set(0.35, 0.7, 1.4); wingL.position.set(0.27, 0.55, -0.05);
  const wingR = wingL.clone(); wingR.position.x = -0.27;
  const neckPivot = new THREE.Group(); neckPivot.position.set(0, 0.62, 0.35);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.55, 8), white); neck.position.y = 0.26; neck.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), white); head.position.set(0, 0.56, 0.05); head.scale.set(0.9, 0.9, 1.2);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 8), orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.54, 0.22);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), black); eyeL.position.set(0.08, 0.6, 0.1);
  const eyeR = eyeL.clone(); eyeR.position.x = -0.08;
  neckPivot.add(neck, head, beak, eyeL, eyeR);
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), orange); legL.position.set(0.1, 0.15, 0.02);
  const legR = legL.clone(); legR.position.x = -0.1;
  const footGeo = new THREE.BoxGeometry(0.12, 0.02, 0.14);
  const footL = new THREE.Mesh(footGeo, orange); footL.position.set(0.1, 0.01, 0.06);
  const footR = footL.clone(); footR.position.x = -0.1;
  g.add(body, tail, wingL, wingR, neckPivot, legL, legR, footL, footR);
  // the stolen ball rides in the beak
  const carry = new THREE.Group(); carry.position.set(0, 0.5, 0.36); neckPivot.add(carry);
  // the "!" alert
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture([{ text: '!', font: 'bold 200px sans-serif' }], 128, 256, { bg: 'rgba(0,0,0,0)', fg: '#ff3b30' }), depthTest: false, transparent: true }));
  alert.scale.set(0.5, 1, 1); alert.position.y = 1.7; alert.visible = false;
  g.add(alert);
  g.userData = { body, neckPivot, wingL, wingR, legL, legR, footL, footR, carry, alert };
  g.scale.setScalar(1.15);
  return g;
}

// A label sprite that stays readable at distance (scaled in the frame loop).
export function buildLabel(text, color = '#ffffff', bg = 'rgba(30,20,50,0.72)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.font = 'bold 54px ui-rounded, system-ui, sans-serif';
  const w = Math.min(500, x.measureText(text).width + 60);
  x.fillStyle = bg; x.beginPath(); x.roundRect((512 - w) / 2, 22, w, 84, 42); x.fill();
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 10;
  s.userData.aspect = 4;
  return s;
}

// ------------------------------------------------------------- balls
// One sphere for every ball in the world, with dimples as a bump map.
let ballGeo = null, dimples = null;
function dimpleMap() {
  const W = 512, H = 256, d = new Uint8Array(W * H).fill(255), N = 150, rad = 0.135;
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N, s = Math.sqrt(1 - y * y), a = i * 2.399963, c = [Math.cos(a) * s, y, Math.sin(a) * s], v = Math.acos(y) / Math.PI * H, reach = Math.ceil(rad / Math.PI * H) + 1;
    for (let j = Math.max(0, Math.floor(v - reach)); j < Math.min(H, v + reach); j++) {
      const t = (j + 0.5) / H * Math.PI, sy = Math.sin(t), cy = Math.cos(t);
      for (let k = 0; k < W; k++) {                                       // the same mapping SphereGeometry's uvs use
        const p = (k + 0.5) / W * Math.PI * 2, q = -Math.cos(p) * sy * c[0] + cy * c[1] + Math.sin(p) * sy * c[2]; if (q < 0.985) continue;
        const e = Math.acos(Math.min(1, q)) / rad; if (e < 1) d[(H - 1 - j) * W + k] = Math.min(d[(H - 1 - j) * W + k], 255 * (0.15 + 0.85 * e * e * (3 - 2 * e)));
      }
    }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export function buildBall(color = 0xffffff, ghost = false) {
  ballGeo ??= new THREE.SphereGeometry(R, 32, 22);
  const mat = ghost
    ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18, bumpMap: dimples ??= dimpleMap(), bumpScale: 1.1 });
  const m = new THREE.Mesh(ballGeo, mat);
  m.castShadow = !ghost;
  if (ghost) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(R * 4.5);
    m.add(halo);
  }
  return m;
}
// Googly eyes and a small smile, three draws. Each child is an eye that holds
// its pupil in userData.pupil; main.js moves the pupils.
export function buildBallEyes() {
  const g = new THREE.Group(), face = new Kit(1), INK = 0x1a1420, flat = { vary: 0, keep: true };
  const eyes = [-1, 1].map(s => {
    const e = s < 0 ? new THREE.Mesh() : new THREE.Object3D(); e.position.set(s * R * 0.4, R * 0.42, R * 0.7); g.add(e);
    const k = new Kit(1);
    k.add('gloss', 0x2f7f9c, ball(R * 0.25, 16), { ...flat, scale: [1, 1, 0.52], glow: 0.35 }).add('gloss', INK, ball(R * 0.18, 14), { ...flat, at: [0, 0, R * 0.055], scale: [1, 1, 0.56] });
    for (const [x, y, r] of [[-0.07, 0.085, 0.052], [0.06, -0.06, 0.026]]) k.add('gloss', 0xffffff, ball(R * r, 8), { ...flat, at: [R * x, R * y, R * 0.135], scale: [1, 1, 0.5], glow: 1.1 });
    const p = k.mesh({ shadow: false }); p.position.set(0, 0, R * 0.28); e.add(p);
    Object.defineProperty(e.userData, 'pupil', { value: p });   // not enumerable, so clone() doesn't serialise a whole mesh
    return e;
  });
  const [ox, oy, oz] = eyes[0].position.toArray(), to = (x, y, z) => [x * R - ox, y * R - oy, z * R - oz];
  for (const s of [-1, 1]) {
    face.add('gloss', 0xfffaf0, ball(R * 0.4, 20), { ...flat, at: to(s * 0.4, 0.42, 0.7), glow: 0.3 });
    const lash = []; for (let i = 0; i <= 6; i++) { const a = 0.35 + i / 6 * 2.44; lash.push(to(s * 0.4 + Math.cos(a) * 0.41, 0.42 + Math.sin(a) * 0.41, 0.72)); }
    face.add('gloss', INK, tube(lash, R * 0.035, 6, 14), flat);
    face.add('gloss', 0xff8d7a, ball(R * 0.13, 10), { ...flat, at: to(s * 0.6, -0.1, 0.755), scale: [1, 0.7, 0.45], rot: [0, s * 0.65, 0], glow: 0.12 });
  }
  const smile = []; for (let i = 0; i <= 6; i++) { const x = (i / 6 - 0.5) * 0.5, y = -0.3 + 1.5 * x * x; smile.push(to(x, y, Math.sqrt(1 - x * x - y * y) + 0.005)); }
  face.add('gloss', INK, tube(smile, R * 0.036, 6, 14), flat);
  eyes[0].geometry = face.geometry(); eyes[0].material = eyes[0].userData.pupil.material;
  return g;
}

// ------------------------------------------------------------- club
// Hands, forearms and heads are sculpted (tools/sculpt/models/clubs.mjs) and
// arrive a moment after the shaft.
export function buildClub() {
  const g = new THREE.Group(), k = new Kit(12);                        // pivot = hands
  k.add('brass', 0xd4d8de, turned([[0.0075, -1.05], [0.011, -0.2]], 10), { vary: 0 }).add('gloss', 0x16161c, turned([[0.0135, -0.29], [0.0165, -0.26], [0.018, 0.02], [0.02, 0.035], [0.014, 0.045]], 12), { vary: 0 });
  for (const y of [-0.31, -0.3]) k.add('paint', 0xd8322a, turned([[0.0125, y], [0.0125, y + 0.006]], 10));
  g.add(k.mesh());
  const heads = {};
  for (const id of ['driver', 'wood', 'iron', 'wedge', 'putter']) { heads[id] = new THREE.Group(); g.add(heads[id]); }
  g.userData.heads = heads;
  const metal = surface(0xffffff, { rough: 0.26, metal: 0.55, fuzz: 0.1 }), skin = surface(0xffffff, { rough: 0.8, fuzz: 0.35, bump: 0.05, grain: 900 });
  loadModels(['clubs']).then(() => {
    for (const p of model('clubs').parts) { const m = new THREE.Mesh(p.geos[0], p.mat === 'metal' ? metal : skin); m.castShadow = m.receiveShadow = true; (heads[p.name] ?? g).add(m); }
  }).catch(e => console.warn('club model', e));
  return g;
}

// Fishing rod held in first person, with a line to the bobber.
export function buildRod() {
  const g = new THREE.Group(), k = new Kit(21), r = new Kit(22), b = new Kit(23);
  // one metre tall: updateRod stretches it to about one and a half
  k.add('wood', 0x7a3f1c, turned([[0.0125, -0.34], [0.009, 0.0], [0.005, 0.5]], 10), { vary: 0 }).add('wood', 0xd9b27c, turned([[0.012, -0.5], [0.019, -0.49], [0.02, -0.42], [0.015, -0.37], [0.019, -0.33], [0.013, -0.31]], 12));
  k.add('brass', 0xd9a441, turned([[0.0165, -0.405], [0.0165, -0.395]], 12));
  for (const y of [-0.2, 0, 0.17, 0.32, 0.43, 0.495]) { const q = 0.0045 + 0.010 * (0.5 - y); k.add('brass', 0xd9a441, new THREE.TorusGeometry(q, 0.0016, 5, 12), { at: [0, y, 0.008 + q], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.7] }).add('cloth', 0xc02a20, turned([[0.0125 - 0.01 * (y + 0.3), y - 0.008], [0.0125 - 0.01 * (y + 0.3), y + 0.008]], 8)); }
  r.add('brass', 0xd9a441, turned([[0.012, -0.022], [0.042, -0.02], [0.044, -0.014], [0.028, -0.01], [0.028, 0.01], [0.044, 0.014], [0.042, 0.02], [0.012, 0.024]], 20)).add('rope', 0xf4f0e4, turned([[0.034, -0.012], [0.034, 0.012]], 16));
  r.add('iron', 0x24262a, box(0.06, 0.006, 0.012), { at: [0.022, 0.03, 0] }).add('wood', 0x7a3f1c, turned([[0.006, 0.03], [0.01, 0.045], [0.009, 0.065], [0.004, 0.07]], 8), { at: [0.047, 0, 0] });
  b.add('gloss', 0xf4281e, turned([[0.012, -0.125], [0.07, -0.095], [0.113, -0.04], [0.12, 0]], 20), { glow: 0.15 }).add('gloss', 0xfff6e4, turned([[0.12, 0], [0.108, 0.05], [0.07, 0.098], [0.03, 0.12]], 20), { glow: 0.1 }).add('gloss', 0x1a1420, turned([[0.1215, -0.008], [0.1215, 0.008]], 20)).add('wood', 0xd9b27c, turned([[0.016, 0.11], [0.013, 0.2]], 8));
  const rod = k.mesh(), reel = r.mesh(), bob = b.mesh();
  const lineGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  line.frustumCulled = false;
  g.add(rod, reel, line, bob);
  g.userData = { rod, reel, line, bob };
  return g;
}
const _tip = new THREE.Vector3(), _base = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();
export function updateRod(g, cam, target, t, tension, progress) {
  const { rod, reel, line, bob } = g.userData;
  cam.getWorldDirection(_f); _r.crossVectors(_f, cam.up).normalize();
  _base.copy(cam.position).addScaledVector(_f, 0.5).addScaledVector(_r, 0.28); _base.y -= 0.45;
  const bend = Math.min(1, tension / 100);
  _tip.copy(_base).addScaledVector(_f, 1.3 - bend * 0.25).addScaledVector(_r, 0.05); _tip.y += 0.75 - bend * 0.35;
  stretch(rod, _base, _tip); rod.position.lerpVectors(_base, _tip, 0.5);
  reel.position.copy(_base).addScaledVector(_f, 0.15);
  // the bobber comes toward the shore as you reel
  const bp = new THREE.Vector3().lerpVectors(target, new THREE.Vector3(_base.x, target.y, _base.z), progress / 100 * 0.7);
  bp.y = target.y + Math.sin(t * 7) * 0.05 * (1 + bend * 2) - bend * 0.08;
  bp.x += Math.sin(t * 13) * 0.04 * bend; bp.z += Math.cos(t * 11) * 0.04 * bend;
  bob.position.copy(bp);
  const pos = line.geometry.attributes.position;
  const sag = (1 - bend) * 1.2;
  for (let i = 0; i < pos.count; i++) {
    const k = i / (pos.count - 1);
    pos.setXYZ(i, _tip.x + (bp.x - _tip.x) * k, _tip.y + (bp.y - _tip.y) * k - Math.sin(k * Math.PI) * sag, _tip.z + (bp.z - _tip.z) * k);
  }
  pos.needsUpdate = true;
}

const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
export function stretch(obj, a, b) {
  _d.subVectors(b, a);
  const len = _d.length();
  obj.position.copy(a);
  obj.quaternion.setFromUnitVectors(_up, _d.normalize());
  obj.scale.set(1, len, 1);
}

export { textTexture };
