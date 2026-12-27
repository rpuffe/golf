// The ground: a tiled mesh on the physics grid, turf painted in the shader from
// distances (so every edge stays crisp up close), and real blades of grass
// round the camera.

import * as THREE from 'three';
import { fbm } from '../course.js';
import { CUP_R } from '../physics.js';
import { uni, rgb } from './shared.js';

const PAD = 70, CELL = 0.5, TILE = 128;   // metres past the bounds; the physics grid; cells per tile
const SPAN = 4;                          // surface distances are stored for +-4 m round each edge

const PAL = {
  rough: 0x5f9a2c, rough2: 0x3f7d2e, fair: 0xa6d24e, fair2: 0x74ad35, green: 0xa9dd55, green2: 0x8fcf4a,
  sand: 0xffe2a6, lip: 0x3c6e28, felt: 0x2fae5a, felt2: 0x3cc46a, stone: 0xa89d8c, kerb: 0x5b5148,
};

// Signed distance to an ellipse's edge, positive inside (first-order, good near the edge).
function ellDist(x, z, [cx, cz, rx, rz]) {
  const dx = (x - cx) / rx, dz = (z - cz) / rz, q = Math.hypot(dx, dz);
  return q < 1e-3 ? Math.min(rx, rz) : (1 - q) * q / Math.hypot(dx / rx, dz / rz);
}

// Sample the hole into grids: height, surface distances, shade.
function survey(course, trees, sunDir) {
  const [x0, z0, x1, z1] = course.bounds, h = course.hole;
  const X = x0 - PAD, Z = z0 - PAD;
  const nx = Math.ceil((x1 - x0 + PAD * 2) / CELL / TILE) * TILE + 1, nz = Math.ceil((z1 - z0 + PAD * 2) / CELL / TILE) * TILE + 1;
  // past the bounds: a coarse grid of the same hills, lifting into a soft bowl
  const C = 8, cx = Math.ceil((nx - 1) / C) + 2, cz = Math.ceil((nz - 1) / C) + 2, coarse = new Float32Array(cx * cz);
  const seed = h.seed ?? 7;
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const x = X + i * C * CELL, z = Z + j * C * CELL, out = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1));
    coarse[j * cx + i] = course.height(x, z) + out * 0.1 + out * out * 0.0012 + fbm(x * 0.03, z * 0.03, seed + 40, 2) * out * 0.12;
  }
  const H = new Float32Array(nx * nz), F = new Uint8Array(nx * nz * 4), S = new Uint8Array(nx * nz * 2).fill(255);
  const enc = d => Math.max(0, Math.min(255, Math.round((0.5 + d / SPAN / 2) * 255)));
  const fw = (h.fairwayWidth ?? 22) / 2, g = course.green, collar = [g[0], g[1], g[2] * 1.204, g[3] * 1.204];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = X + i * CELL, z = Z + j * CELL;
    const out = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1));
    let y = out < 3 ? course.h(x, z) : 0;
    if (out > 0) {
      const fi = i / C, fj = j / C, a = fi | 0, b = fj | 0, u = fi - a, v = fj - b, q = b * cx + a;
      const far = (coarse[q] * (1 - u) + coarse[q + 1] * u) * (1 - v) + (coarse[q + cx] * (1 - u) + coarse[q + cx + 1] * u) * v;
      const w = Math.min(1, out / 3); y += (far - y) * w;
    }
    H[k] = y; F[k * 4 + 3] = 255;
    if (out > 0) continue;
    const green = ellDist(x, z, g);
    let sand = -SPAN; for (const b of h.bunkers ?? []) sand = Math.max(sand, ellDist(x, z, b));
    // on crazy golf the turf channel is the patio and the green channel is the felt
    F[k * 4] = enc(h.mini ? ellDist(x, z, [g[0], g[1], g[2] * 1.38, g[3] * 1.38])
      : Math.max(fw - course.fairwayDist(x, z), 4.5 - Math.hypot(x - h.tee[0], z - h.tee[1]), ellDist(x, z, collar)));
    F[k * 4 + 1] = enc(h.mini ? h.mini.w / 2 - course.distToPath(x, z) : green);
    F[k * 4 + 2] = enc(sand);
  }
  const height = (x, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - X) / CELL)), fz = Math.max(0, Math.min(nz - 1.001, (z - Z) / CELL));
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v;
  };
  // shade under each tree, and its long shadow for beyond the reach of the real ones
  const splat = (arr, stride, ch, x, z, along, across, dx, dz, dark, floor) => {
    const r = Math.max(along, across) / CELL, ci = (x - X) / CELL, cj = (z - Z) / CELL;
    for (let j = Math.max(0, Math.ceil(cj - r)); j < Math.min(nz, cj + r); j++) for (let i = Math.max(0, Math.ceil(ci - r)); i < Math.min(nx, ci + r); i++) {
      const px = (i - ci) * CELL, pz = (j - cj) * CELL, a = (px * dx + pz * dz) / along, b = (px * dz - pz * dx) / across, d = a * a + b * b;
      if (d < 1) { const k = (j * nx + i) * stride + ch; arr[k] = Math.max(255 * floor, arr[k] * (1 - dark * Math.min(1, (1 - d) * 1.6))); }
    }
  };
  const flat = Math.hypot(sunDir.x, sunDir.z) || 1, tan = sunDir.y / flat, sx = -sunDir.x / flat, sz = -sunDir.z / flat;
  for (const t of trees) {
    splat(F, 4, 3, t.x, t.z, t.canopyR * 1.35, t.canopyR * 1.35, 1, 0, 0.35, 0.55);
    const reach = Math.min(45, (t.trunkH + t.canopyR * 0.8) / tan);
    splat(S, 2, 0, t.x + sx * reach, t.z + sz * reach, Math.min(30, t.canopyR / sunDir.y * 0.8), t.canopyR * 0.9, sx, sz, 0.75, 0.2);
  }
  return { X, Z, nx, nz, H, F, S, height, course };
}

// One mesh per 64 m tile: the physics grid where the ball is read closely, half
// that on open rough, a quarter past the bounds. Skirts hide the joins.
function tiles(s, mat) {
  const group = new THREE.Group(), index = {}, { X, Z, nx, nz, H, F } = s;
  const indexFor = n => index[n] ??= (() => {
    const I = [], w = n + 1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    let base = w * w;
    for (const [at, flip] of [[i => i, 0], [i => n * w + i, 1], [i => i * w, 1], [i => i * w + n, 0]]) {
      for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), c = base + i, d = c + 1; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
      base += w;
    }
    return new THREE.BufferAttribute(new Uint16Array(I), 1);
  })();
  const at = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  for (let tj = 0; tj < nz - 1; tj += TILE) for (let ti = 0; ti < nx - 1; ti += TILE) {
    let fine = false, inside = false;
    for (let j = 0; j <= TILE; j += 2) for (let i = 0; i <= TILE; i += 2) {
      const k = ((tj + j) * nx + ti + i) * 4;
      if (F[k] + F[k + 1] + F[k + 2]) inside = true;
      if (F[k + 1] || F[k + 2]) fine = true;
    }
    const step = fine ? 1 : inside ? 2 : 4, n = TILE / step, w = n + 1;
    const P = new Float32Array((w * w + w * 4) * 3), N = new Float32Array(P.length);
    let v = 0;
    const put = (i, j, drop) => {
      const gi = ti + i * step, gj = tj + j * step, dx = at(gi - 1, gj) - at(gi + 1, gj), dz = at(gi, gj - 1) - at(gi, gj + 1), l = Math.hypot(dx, 2 * CELL, dz);
      P[v] = X + gi * CELL; P[v + 1] = at(gi, gj) - drop; P[v + 2] = Z + gj * CELL;
      N[v] = dx / l; N[v + 1] = 2 * CELL / l; N[v + 2] = dz / l; v += 3;
    };
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) put(i, j, 0);
    for (const e of [i => [i, 0], i => [i, n], i => [0, i], i => [n, i]]) for (let i = 0; i < w; i++) put(...e(i), 0.35);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setIndex(indexFor(n));
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; group.add(m);
  }
  return group;
}

// ------------------------------------------------------------------- shaders
// turf() is shared by the ground and the blades, so a blade is always the
// colour of the soil it grows from.
const TURF = mini => `
uniform sampler2D uH,uF; uniform vec4 uB; uniform vec2 uDir,uBall; uniform vec3 uCup;
vec2 gUV(vec2 p){ return (p-uB.xy)/uB.zw; }
vec3 edges(vec4 f){ return (f.rgb-.5)*${(SPAN * 2).toFixed(1)}; }                    // metres inside: turf, green, sand
vec3 turf(vec2 p, vec3 e, vec4 n1, vec4 n2){
  float wob=(n2.b-.5)*.5;
  vec3 R=mix(vec3(${rgb(PAL.rough2)}),vec3(${rgb(PAL.rough)}),smoothstep(.25,.75,n1.r*.7+n2.g*.3));
  float along=dot(p,uDir)/6.;
${mini ? `
  float f=smoothstep(-.08,.08,e.r+wob*.5);
  vec2 q=p*1.25+vec2(0.,.5*mod(floor(p.x*1.25),2.)); vec2 j=abs(fract(q)-.5); float joint=smoothstep(.44,.485,max(j.x,j.y));
  vec3 F=vec3(${rgb(PAL.stone)})*(.72+.5*fract(sin(dot(floor(q),vec2(12.99,78.23)))*43758.5)*.6+.2*n2.g); F=mix(F,vec3(${rgb(0x4a4038)}),joint*.8);
  vec3 c=mix(R,F,f);
  c=mix(c,vec3(${rgb(PAL.kerb)}),smoothstep(-.3,-.24,e.g));
  vec3 G=mix(vec3(${rgb(PAL.felt)}),vec3(${rgb(PAL.felt2)}),smoothstep(-.04,.04,sin(along*18.85)));
  return mix(c,G,smoothstep(-.02,.02,e.g));` : `
  float f=smoothstep(-.13,.13,e.r+wob), g=smoothstep(-.05,.05,e.g+wob*.12);
  vec3 F=mix(vec3(${rgb(PAL.fair2)}),vec3(${rgb(PAL.fair)}),smoothstep(-.12,.12,sin(along*3.14159)))*(.93+.14*n1.g);
  F=mix(F,vec3(${rgb(PAL.fair2)})*.92,smoothstep(-1.5,-1.35,e.g));                     // the collar
  float s=dot(p,vec2(uDir.x+uDir.y,uDir.y-uDir.x)*.7071)/1.5;
  vec3 G=mix(vec3(${rgb(PAL.green2)}),vec3(${rgb(PAL.green)}),smoothstep(-.06,.06,sin(s*3.14159)));
  vec3 c=mix(mix(R,F,f),G,g);
  float sk=smoothstep(-.05,.05,e.b+wob*.6);
  c=mix(c,vec3(${rgb(PAL.lip)}),smoothstep(-.55,-.1,e.b+wob)*(1.-sk)*.75);             // the shaded lip
  return mix(c,vec3(${rgb(PAL.sand)})*(.86+.2*n2.b),sk);`}
}
`;

function groundMaterial(mini) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  mat.customProgramCacheKey = () => 'ground' + mini;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=transformed;');
    sh.fragmentShader = 'varying vec3 vW; uniform sampler2D uN,uS; uniform vec3 uCam; uniform vec2 uShadowAt;\n' + TURF(mini) + sh.fragmentShader
      .replace('#include <color_fragment>', `
      if(distance(vW.xz,uCup.xy)<uCup.z) discard;                                       // the hole is a real hole
      vec2 guv=gUV(vW.xz); vec4 f4=texture2D(uF,guv); vec3 e=edges(f4);
      vec4 n1=texture2D(uN,vW.xz*.013), n2=texture2D(uN,vW.xz*.11), n3=texture2D(uN,vW.xz*.9);
      float far=smoothstep(8.,60.,distance(vW,uCam)), sk=${mini ? '0.' : 'smoothstep(-.05,.05,e.b+(n2.b-.5)*.3)'}, ff=smoothstep(-.13,.13,e.r);
      vec3 gc=turf(vW.xz,e,n1,n2);
      gc*=mix(mix(mix(.78,${mini ? '1.' : '.88'},ff),1.,smoothstep(.1,.9,n3.a*.75+n3.b*.25)),.95,max(far*.7,sk));
      vec2 sd=abs(vW.xz-uShadowAt); gc*=mix(vec3(1.),vec3(.40,.46,.62),(1.-texture2D(uS,guv).r)*smoothstep(48.,66.,max(sd.x,sd.y)));
      diffuseColor.rgb=gc*f4.a;`)
      .replace('#include <normal_fragment_maps>', `
      { float d=.03; vec2 q=vW.xz; float k=mix(.22*(1.-.65*ff)${mini ? '*(1.-ff)' : ''},.11,sk)*(1.-far), r=n2.r*2.;
        #define BUMP(o) (texture2D(uN,(q+o)*.9).b+sk*.35*sin((q.x+(o).x+r)*9.))
        float a0=BUMP(vec2(0.)), ax=BUMP(vec2(d,0.)), az=BUMP(vec2(0.,d));
        vec3 wn=normalize(vec3(-(ax-a0),d*7./max(k,.01),-(az-a0)));
        normal=normalize(normal+(viewMatrix*vec4(wn-vec3(0.,1.,0.),0.)).xyz); }`);
  };
  return mat;
}

// A square of N x N blades that slides with the camera in whole steps, so each
// blade keeps its place in the world. Everything happens in the vertex shader.
function blades(N, gap, far, mini) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(far ? [-1, 0, 0, 1, 0, 0, 0, 1, 0] : [-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, 0, 1, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(far ? 9 : 15).fill(1), 3));
  geo.setIndex(far ? [0, 1, 2] : [0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 });
  const own = { uSide: { value: N } };
  mat.customProgramCacheKey = () => `blades${far}${mini}${gap}`;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni, own);
    sh.vertexShader = 'uniform sampler2D uN; uniform vec3 uCam; uniform vec2 uLook; uniform float uT,uSide; varying vec3 vC; varying float vY;\n' + TURF(mini) + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
      float id=float(gl_InstanceID), span=uSide*${gap.toFixed(3)}; vec2 mid=uCam.xz+uLook*span*.36;
      vec2 cell=vec2(mod(id,uSide),floor(id/uSide))-floor(uSide*.5)+floor(mid/${gap.toFixed(3)});
      vec3 q=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); vec4 r=fract(vec4((q.x+q.y)*q.z,(q.x+q.z)*q.y,(q.y+q.z)*q.x,(q.x+q.y+q.z)*1.7));
      vec2 gp=(cell+r.xy)*${gap.toFixed(3)}, guv=gUV(gp); vec4 f4=texture2D(uF,guv); vec3 e=edges(f4); float hh=texture2D(uH,guv).r;
      vec4 n1=texture2D(uN,gp*.013), n2=texture2D(uN,gp*.11);
      float fr=smoothstep(-.13,.13,e.r+(n2.b-.5)*.5), dist=distance(gp,uCam.xz);
      float bh=mix(.20*(.55+.9*n2.g),.045,fr)*(.6+.8*r.z);
      ${mini ? 'bh*=1.-fr;' : 'bh*=1.-smoothstep(-.3,-.05,e.b); bh*=1.-smoothstep(-.4,.1,e.g)*.75;'}
      bh*=step(.001,guv.x)*step(guv.x,.999)*step(.001,guv.y)*step(guv.y,.999);
      bh*=mix(.12,1.,smoothstep(.12,.55,distance(gp,uBall)))*smoothstep(uCup.z,uCup.z+.3,distance(gp,uCup.xy));   // never hide the ball or the cup
      float rim=length(gp-mid)/(span*.5); bh*=1.-smoothstep(.72,1.,rim); ${far ? 'bh*=smoothstep(5.,9.,dist)*(1.-fr*.95);' : ''}
      float hx=texture2D(uH,gUV(gp+vec2(.8,0.))).r-hh, hz=texture2D(uH,gUV(gp+vec2(0.,.8))).r-hh;
      vec3 objectNormal=normalize(normalize(vec3(-hx,.8,-hz))+vec3(cos(r.w*6.28),0.,sin(r.w*6.28))*.18);
      vY=position.y; vC=turf(gp,e,n1,n2)*f4.a*mix(mix(.72,.86,fr),mix(1.25,1.08,fr),vY)*(1.+(.3*r.z-.15)*(1.-fr*.6));
      float bloom=step(.985,r.w)*(1.-fr)*step(.55,n1.g)*step(.4,vY);                     // wild flowers
      vC=mix(vC,mix(vec3(1.,.95,.85),mix(vec3(1.,.72,.1),vec3(.95,.35,.5),step(.6,r.x)),step(.35,r.x))*.95,bloom);`)
      .replace('#include <begin_vertex>', `
      float wd=${far ? '.05' : '.014'}*(.7+.6*r.x)*step(.004,bh), a=r.w*6.2832; vec2 sd=vec2(cos(a),sin(a));
      ${far ? 'vec3 vv=normalize(vec3(gp.x,hh,gp.y)-uCam); sd=normalize(vec2(-vv.z,vv.x));' : ''}
      vec3 transformed=vec3(gp.x,hh-.005,gp.y); float w=sin(uT*1.6+gp.x*.35+gp.y*.22+n2.r*5.);
      transformed.xz+=sd*position.x*wd*(1.-vY*.75)+(vec2(cos(r.x*6.28),sin(r.x*6.28))*.35+vec2(.25,.1)*w)*bh*vY*vY; transformed.y+=bh*vY;`);
    sh.fragmentShader = 'varying vec3 vC; varying float vY; uniform vec3 uSun,uSunC; uniform float uNight;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vC;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal), nonPerturbedNormal=normal; float faceDirection=1.;')
      .replace('#include <emissivemap_fragment>', '{ float b=pow(max(dot(normalize(vViewPosition),-(viewMatrix*vec4(uSun,0.)).xyz),0.),3.); totalEmissiveRadiance+=vC*uSunC*b*vY*.5*(1.-uNight*.7); }');
  };
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true;
  m.userData.setSide = n => { own.uSide.value = n; geo.instanceCount = n * n; m.visible = n > 0; };
  m.userData.setSide(N);
  return m;
}

function texture(data, s, format, type) {
  const t = new THREE.DataTexture(data, s.nx, s.nz, format, type);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

export function buildGround(course, trees, sunDir, tier) {
  const s = survey(course, trees, sunDir), h = course.hole, mini = !!h.mini;
  for (const k of ['uH', 'uF', 'uS']) uni[k].value?.dispose();
  // half floats: phones can't filter full ones, and 8 mm is plenty for a blade's foot
  uni.uH.value = texture(Uint16Array.from(s.H, THREE.DataUtils.toHalfFloat), s, THREE.RedFormat, THREE.HalfFloatType);
  uni.uF.value = texture(s.F, s, THREE.RGBAFormat, THREE.UnsignedByteType);
  uni.uS.value = texture(s.S, s, THREE.RGFormat, THREE.UnsignedByteType);
  uni.uB.value.set(s.X - CELL / 2, s.Z - CELL / 2, s.nx * CELL, s.nz * CELL);
  uni.uDir.value.set(h.pin[0] - h.tee[0], h.pin[1] - h.tee[1]).normalize();
  uni.uCup.value.set(h.pin[0], h.pin[1], CUP_R);
  const g = tiles(s, groundMaterial(mini));
  const near = blades(tier.blades, 0.075, 0, mini), far = tier.farBlades ? blades(tier.farBlades, 0.3, 1, mini) : null;
  g.add(near); if (far) g.add(far);
  g.userData = { survey: s, near, far };
  return g;
}
