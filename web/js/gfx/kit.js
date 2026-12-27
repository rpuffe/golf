// The workshop every prop is built in. A Kit collects shapes and hands back
// ONE mesh with ONE shared material, so a whole windmill is a single draw.
// What each shape is made of (wood, stone, plaster...) travels in its vertices
// and the material paints it, so nothing here needs a texture file.
import * as THREE from 'three';
import { mulberry32 } from '../trees.js';
import { uni } from './shared.js';

const KINDS = ['paint', 'wood', 'stone', 'plaster', 'iron', 'cloth', 'voxel', 'brass', 'rope', 'blocks', 'glow', 'gloss'];

// ------------------------------------------------------------------ material
// vL: position on the part itself, long side along y, so grain follows each
// plank. vS: kind, glow, moss. carve: an optional texture of lettering, cut
// into stone and painted on to everything else.
const PARS = `varying vec3 vL, vWN; varying vec4 vS; uniform sampler2D uN;
vec4 n3(vec3 p, vec3 w){ return texture2D(uN,p.zy)*w.x+texture2D(uN,p.xz)*w.y+texture2D(uN,p.xy)*w.z; }
vec3 bumped(vec3 n, vec2 dh, float face){
  vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1)*face;
  return normalize(abs(det)*n-sign(det)*(dh.x*r1+dh.y*r2)); }
// courses of blocks round a cylinder or along a wall: x = joint, y = block id
vec2 courses(vec2 q, vec2 size){ float row=floor(q.y/size.y); q.x+=mod(row,2.)*size.x*.5; vec2 c=q/size, f=fract(c), e=min(f,1.-f)*size; return vec2(smoothstep(.004,.03,min(e.x,e.y)),fract(sin(dot(floor(c),vec2(12.9,78.2)))*43758.5)); }`;
const PAINT = `
  int kind=int(vS.x+.5); vec3 col=vColor, fw=pow(abs(normalize(cross(dFdx(vL),dFdy(vL)))),vec3(6.)); fw/=fw.x+fw.y+fw.z;
  float hgt=0., rgh=.8, mtl=0., painted=0.; vec4 big=n3(vL*.35,fw), fine=n3(vL*2.3,fw);
  if(kind==0){ col*=.86+.26*big.g; float worn=smoothstep(.62,.8,fine.r*.6+big.b*.5); col=mix(col,col*.72+vec3(.035,.025,.015),worn*.28); rgh=.5+.25*fine.g; hgt=fine.g*.0012; }
  else if(kind==1){ vec4 g=n3(vec3(vL.x*2.2,vL.y*.13,vL.z*2.2),fw), h=n3(vec3(vL.x*7.,vL.y*.3,vL.z*7.),fw);
    float ring=.5+.5*sin((vL.x+vL.z*.6+g.r*.35)*70.); float k=g.g*.55+h.b*.35+ring*.18; col*=.52+.86*k; rgh=.82; hgt=k*.005; }
  else if(kind==2||kind==9){ float j=1.;
    if(kind==9){ vec2 c=courses(vec2(atan(vL.x,vL.z)*2.5,vL.y),vec2(.62,.3)); j=c.x; col*=.72+.5*c.y; }
    float s=big.r*.5+fine.g*.32+n3(vL*7.,fw).b*.18; col*=.55+.85*s; col=mix(col*.42,col,j);
    col=mix(col,vec3(.42,.36,.2),smoothstep(.66,.74,big.b*.6+fine.r*.4)*.5);
    hgt=s*.014+j*.02; rgh=.92; }
  else if(kind==3){ float a=atan(vL.x,vL.z)*2.42, b=big.r*.65+fine.r*.35; col*=.8+.34*b;
    col*=mix(vec3(1.),vec3(.8,.72,.6),smoothstep(.45,.75,n3(vec3(vL.x*1.2,vL.y*.06,vL.z*1.2),fw).g)*.5);
    float bare=smoothstep(.69,.71,texture2D(uN,vec2(a*.045+.13,vL.y*.06+.31)).r*.8+fine.g*.2); vec2 c=courses(vec2(a,vL.y),vec2(.34,.13));
    col=mix(col,mix(vec3(.4,.34,.28),vec3(.42,.13,.07)*(.6+.8*c.y),c.x),bare); hgt=(1.-bare)*.02+b*.006+bare*c.x*.008; rgh=.92; }
  else if(kind==4){ float r=smoothstep(.5,.72,big.g*.5+fine.r*.5); col=mix(col,vec3(.2,.075,.03),r*.6); mtl=.55*(1.-r); rgh=.5+.4*r; hgt=fine.g*.002; }
  else if(kind==5){ vec2 q=vec2(vL.x+vL.z,vL.y)*260.; float lod=1.-smoothstep(.5,2.,length(fwidth(q))); col*=.88+.2*big.g+.1*sin(q.x)*sin(q.y)*lod; rgh=.95; }
  else if(kind==6){ vec3 c=floor(vL+.001), f=fract(vL+.001), e=min(f,1.-f); vec3 u=mix(vec3(9.),e,1.-step(.5,fw)); float j=smoothstep(.02,.09,min(u.x,min(u.y,u.z)));
    float h=fract(sin(dot(c,vec3(12.9,78.2,37.7)))*43758.5); col*=(.74+.42*h)*mix(.72,1.,j); hgt=j*.004; rgh=.45; }
  else if(kind==7){ col*=.8+.35*big.g; mtl=.9; rgh=.28+.25*fine.r; }
  else if(kind==8){ float t=.5+.5*sin(vL.y*150.+atan(vL.x,vL.z)*2.); col*=.45+.75*t; hgt=t*.006; rgh=1.; }
  else if(kind==11) rgh=.12;
  vec2 dh=vec2(dFdx(hgt),dFdy(hgt));
#ifdef USE_MAP
  { float ink=texture2D(map,vMapUv).r; vec2 ex=dFdx(vMapUv), ey=dFdy(vMapUv);
    if(kind==2){ dh-=vec2(texture2D(map,vMapUv+ex).r-ink,texture2D(map,vMapUv+ey).r-ink)*.014; col=mix(col*1.12,col*.2,ink); }
    else { col=mix(col,vec3(.98,.78,.36),ink); painted=ink; } }
#endif
  if(vS.z>0.){ float up=smoothstep(-.1,.9,vWN.y), m=smoothstep(.62,.8,big.g*.55+fine.b*.35+vS.z*(.35+up*.75)); vec3 moss=mix(vec3(.05,.09,.015),vec3(.2,.27,.05),fine.g*.7+up*.3); col=mix(col,moss,m*.92); rgh=mix(rgh,1.,m); }
  diffuseColor.rgb=col;`;
function make(map) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map });
  m.customProgramCacheKey = () => 'kit';
  m.onBeforeCompile = s => {
    s.uniforms.uN = uni.uN;
    s.vertexShader = 'attribute vec3 grain; attribute vec4 stuff; varying vec3 vL, vWN; varying vec4 vS;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=grain; vS=stuff; vWN=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <map_fragment>', '').replace('#include <color_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mtl;')
      .replace('#include <normal_fragment_maps>', 'normal=bumped(normal,dh,faceDirection);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*vS.y+col*painted*.35;');
  };
  return m;
}
// The shared one outlives every hole, so disposeGroup must not throw it away.
const shared = make(null); shared.dispose = () => {};

// -------------------------------------------------------------------- shapes
const geo = (P, N, I, uv) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(I); return g;
};
// A box with every edge planed off: flat faces, and bevels that catch the light.
export function box(w, h, d, bevel = Math.min(w, h, d) * 0.14) {
  const s = [w / 2, h / 2, d / 2], b = Math.min(bevel, ...s), P = [], N = [], I = [], id = {};
  const signs = [-1, 1];
  for (let a = 0; a < 3; a++) for (const x of signs) for (const y of signs) for (const z of signs) {
    const c = [x, y, z], n = [0, 0, 0]; n[a] = c[a]; id[`${a}${x}${y}${z}`] = P.length / 3;
    P.push(...c.map((v, i) => v * (i === a ? s[i] : s[i] - b))); N.push(...n);
  }
  const tri = (i, j, k) => {   // wind each triangle outwards from the middle
    const v = q => new THREE.Vector3(...P.slice(q * 3, q * 3 + 3)), A = v(i), out = v(j).sub(A).cross(v(k).sub(A)).dot(A) > 0;
    I.push(i, ...(out ? [j, k] : [k, j]));
  };
  const at = (a, c) => id[`${a}${c[0]}${c[1]}${c[2]}`];
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3, c = (x, p, q) => { const o = [0, 0, 0]; o[a] = x; o[u] = p; o[v] = q; return o; };
    for (const x of signs) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(e => at(a, c(x, ...e))); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    for (const p of signs) for (const q of signs) { const e = [at(u, c(-1, p, q)), at(u, c(1, p, q)), at(v, c(1, p, q)), at(v, c(-1, p, q))]; tri(e[0], e[1], e[2]); tri(e[0], e[2], e[3]); }
  }
  for (const x of signs) for (const y of signs) for (const z of signs) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]));
  return geo(P, N, I);
}
// Turned on a lathe: profile is [radius, y] from bottom to top. Closed at both ends.
export function turned(profile, segs = 12) {
  const p = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y));
  if (p[0].x > 1e-3) p.unshift(new THREE.Vector2(1e-4, p[0].y), new THREE.Vector2(p[0].x * 0.97, p[0].y));
  const e = p.at(-1); if (e.x > 1e-3) p.push(new THREE.Vector2(e.x * 0.97, e.y), new THREE.Vector2(1e-4, e.y));
  return new THREE.LatheGeometry(p, segs);
}
export const ball = (r, segs = 12) => new THREE.SphereGeometry(r, segs, Math.max(4, segs * 0.7 | 0));
const v3 = p => new THREE.Vector3(...p);
export function tube(points, r, sides = 5, segs = points.length * 3) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v3)), segs, r, sides);
}
// A slab cut to an outline (points run anticlockwise, star-shaped round
// `mid`), with bevelled edges and uvs 0..1 across its front face.
export function slab(outline, depth, bevel = 0.02, mid = null) {
  const n = outline.length, xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  mid ??= [(x0 + x1) / 2, (y0 + y1) / 2];
  const nor = outline.map((p, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  const P = [], N = [], I = [], uv = [], z = depth / 2;
  const push = (x, y, w, nx, ny, nz, face) => { P.push(x, y, w); N.push(nx, ny, nz); uv.push(face ? (x - x0) / (x1 - x0) : 0, face ? (y - y0) / (y1 - y0) : 0); };
  for (const [w, inset, side, face] of [[-z, bevel, -1, false], [-z + bevel, 0, 0, false], [z - bevel, 0, 0, false], [z, bevel, 1, false], [z, bevel, 1, true]])
    outline.forEach((p, i) => push(p[0] - nor[i][0] * inset, p[1] - nor[i][1] * inset, w, side ? 0 : nor[i][0], side ? 0 : nor[i][1], side, face));
  push(...mid, -z, 0, 0, -1, false); push(...mid, z, 0, 0, 1, true);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (let r = 0; r < 3; r++) I.push(r * n + i, r * n + j, (r + 1) * n + j, r * n + i, (r + 1) * n + j, (r + 1) * n + i);
    I.push(5 * n, j, i, 5 * n + 1, 4 * n + i, 4 * n + j);
  }
  return geo(P, N, I, uv);
}
// A straight-sided timber bent along a path; out[i] points away from the wall.
export function beam(path, out, w, d) {
  const P = [], N = [], I = [], n = path.length, b = Math.min(w, d) * 0.16;
  for (let i = 0; i < n; i++) {
    const t = v3(path[Math.min(n - 1, i + 1)]).sub(v3(path[Math.max(0, i - 1)])).normalize(), o = v3(out[i]), s = new THREE.Vector3().crossVectors(t, o).normalize(); o.crossVectors(s, t);
    for (const [x, y, nx, ny] of [[1, 1, 0, 1], [-1, 1, 0, 1], [-1, 1, -1, 0], [-1, -1, -1, 0], [-1, -1, 0, -1], [1, -1, 0, -1], [1, -1, 1, 0], [1, 1, 1, 0]]) {
      const q = v3(path[i]).addScaledVector(s, x * (w / 2 - (ny ? b : 0))).addScaledVector(o, y * (d / 2 - (nx ? b : 0))); P.push(...q);
      N.push(...s.clone().multiplyScalar(nx).addScaledVector(o, ny));
    }
    if (i) for (let k = 0; k < 8; k++) { const a = i * 8 + k, c = i * 8 + (k + 1) % 8; I.push(a - 8, a, c, a - 8, c, c - 8); }
  }
  const last = (n - 1) * 8; for (let k = 1; k < 7; k++) I.push(0, k, k + 1, last, last + k + 1, last + k);
  return geo(P, N, I);
}

// ----------------------------------------------------------------------- kit
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _c = new THREE.Color();
export const place = (at = [0, 0, 0], rot = [0, 0, 0], scale = 1) => new THREE.Matrix4().compose(v3(at), _q.setFromEuler(_e.set(...rot)), typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : v3(scale));
export class Kit {
  constructor(seed = 1) { this.rnd = mulberry32(seed); this.parts = []; this.stack = [new THREE.Matrix4()]; this.verts = 0; this.tris = 0; }
  // everything build() adds is placed at m
  within(m, build) { this.stack.push(this.stack.at(-1).clone().multiply(m)); build(); this.stack.pop(); return this; }
  /**
   * color: hex. glow: how many times its own colour it gives off (over 1 blooms).
   * moss: 0..1, or (x, y, z) => 0..1 in the kit's space. shade: the same, darkening.
   * grain: where vL comes from when it isn't the shape's own position. both: seen from behind too.
   */
  add(kind, color, g, { at, rot, scale, m, glow = 0, moss = 0, shade = 1, vary = 0.12, grain = null, keep = false, uv = null, both = false } = {}) {
    const mat = _m.copy(this.stack.at(-1)).multiply(m ?? place(at, rot, scale)).clone();
    g.computeBoundingBox(); const s = g.boundingBox.getSize(_v), long = keep ? 1 : s.x >= s.y && s.x >= s.z ? 0 : s.z > s.y ? 2 : 1;
    const c = _c.set(color).clone().multiplyScalar(1 - vary / 2 + this.rnd() * vary), off = keep ? [0, 0, 0] : [this.rnd() * 9, this.rnd() * 9, this.rnd() * 9];
    const part = { g, mat, c, kind: KINDS.indexOf(kind), glow, moss, shade, long, off, grain, uv, both };
    if (part.kind < 0) throw new Error('unknown material: ' + kind);
    this.parts.push(part); this.verts += g.attributes.position.count * (both ? 2 : 1); this.tris += (g.index?.count ?? g.attributes.position.count) * (both ? 2 : 1);
    return this;
  }
  geometry() {
    const P = new Float32Array(this.verts * 3), N = new Float32Array(this.verts * 3), C = new Float32Array(this.verts * 3), L = new Float32Array(this.verts * 3), S = new Float32Array(this.verts * 4), U = new Float32Array(this.verts * 2), I = new Uint32Array(this.tris);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(); let v = 0, t = 0, mapped = false;
    for (const a of this.parts) {
      const gp = a.g.attributes.position, gn = a.g.attributes.normal, gu = a.g.attributes.uv, ix = a.g.index, count = ix?.count ?? gp.count; nm.getNormalMatrix(a.mat);
      const mirrored = a.mat.determinant() < 0;
      for (const side of a.both ? [1, -1] : [1]) {
        const base = v, flip = (side < 0) !== mirrored;
        for (let i = 0; i < gp.count; i++, v++) {
          p.fromBufferAttribute(gp, i); const l = a.grain ? a.grain(p.x, p.y, p.z) : a.long === 0 ? [p.y, p.x, p.z] : a.long === 2 ? [p.x, p.z, p.y] : [p.x, p.y, p.z];
          for (let k = 0; k < 3; k++) L[v * 3 + k] = l[k] + a.off[k];
          p.applyMatrix4(a.mat).toArray(P, v * 3); n.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize().multiplyScalar(side).toArray(N, v * 3);
          const sh = typeof a.shade === 'function' ? a.shade(p.x, p.y, p.z) : a.shade, mo = typeof a.moss === 'function' ? a.moss(p.x, p.y, p.z) : a.moss;
          C[v * 3] = a.c.r * sh; C[v * 3 + 1] = a.c.g * sh; C[v * 3 + 2] = a.c.b * sh;
          S[v * 4] = a.kind; S[v * 4 + 1] = a.glow; S[v * 4 + 2] = Math.max(0, mo);
          if (a.uv) { mapped = true; U[v * 2] = a.uv[0] + gu.getX(i) * a.uv[2]; U[v * 2 + 1] = a.uv[1] + gu.getY(i) * a.uv[3]; }
        }
        for (let i = 0; i < count; i += 3) { const q = j => base + (ix ? ix.getX(i + j) : i + j); I[t++] = q(0); I[t++] = q(flip ? 2 : 1); I[t++] = q(flip ? 1 : 2); }
      }
    }
    const g = new THREE.BufferGeometry(), set = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s));
    set('position', P, 3); set('normal', N, 3); set('color', C, 3); set('grain', L, 3); set('stuff', S, 4); if (mapped) set('uv', U, 2);
    g.setIndex(new THREE.BufferAttribute(this.verts > 65535 ? I : new Uint16Array(I), 1)); g.computeBoundingSphere();
    return g;
  }
  mesh({ map = null, shadow = true } = {}) {
    const m = new THREE.Mesh(this.geometry(), map ? make(map) : shared);
    m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}

// ----------------------------------------------------------------- lettering
/**
 * One texture holding many small drawings, for a Kit's `carve` map.
 * cells: [{ big, draw(ctx, size) }]. Returns { map, uv: [u, v, w, h] per cell };
 * the bottom left corner stays blank for everything that carries no lettering.
 */
export function lettering(cells) {
  const W = 1024, at = []; let x = 0, y = 0, row = 0;
  for (const c of cells) { const s = c.big ? 512 : 256; if (x + s > W) { x = 0; y += row; row = 0; } at.push([x, y, s]); x += s; row = Math.max(row, s); }
  const H = y + row + 8, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  cells.forEach((cell, i) => { const [px, py, s] = at[i]; c.save(); c.beginPath(); c.rect(px, py, s, s); c.clip(); c.translate(px, py); c.scale(s / 256, s / 256); c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; cell.draw(c); c.restore(); });
  const map = new THREE.CanvasTexture(cv); map.anisotropy = 8;
  return { map, uv: at.map(([px, py, s]) => [px / W, 1 - (py + s) / H, s / W, s / H]) };
}
