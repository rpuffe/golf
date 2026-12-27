// Ponds: depth-tinted water that mirrors the sky and the treeline, foam where
// it meets the bank, and reeds and lily pads round the edge.

import * as THREE from 'three';
import { mulberry32 } from '../trees.js';
import { uni, SKY, HAZE, hazeSun, hazeGlow } from './shared.js';

export function buildWater(course, survey, scene) {
  const g = new THREE.Group();
  if (!course.ponds.length) return g;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uni, uHazeSun: { value: hazeSun }, uHazeGlow: { value: hazeGlow }, uFogC: { value: scene.fog.color }, uFogD: { value: new THREE.Vector2() } },
    transparent: true,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform vec3 uCam,uFogC; uniform vec2 uFogD; uniform sampler2D uH; uniform vec4 uB;\n${SKY}${HAZE}
    void main(){
      float d=vW.y-texture2D(uH,(vW.xz-uB.xy)/uB.zw).r; if(d<0.) discard;
      vec3 v=normalize(vW-uCam); float dist=distance(vW,uCam); vec2 q=vW.xz;
      vec2 a=texture2D(uN,q*.045+uT*.008).gb-texture2D(uN,q*.06-uT*.007).bg, b=texture2D(uN,q*.21+uT*.02).ba-texture2D(uN,q*.17-uT*.017).ab;
      vec3 n=normalize(vec3((a*.6+b*.35)*.32,1.).xzy); n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(20.,120.,dist)*.6));
      vec3 r=reflect(v,n); r.y=abs(r.y); vec3 rc=min(skyCol(normalize(r)),vec3(14.));
      float tl=1.-smoothstep(.07,.2,r.y+(texture2D(uN,vec2(atan(r.x,r.z)*1.3,.3)).g-.5)*.16);
      rc=mix(rc,vec3(.045,.10,.035)*(1.-uNight*.6),tl*.85);
      float f=clamp((.03+.97*pow(1.-max(dot(-v,n),0.),5.))*1.3+.06,0.,1.);
      vec3 body=mix(vec3(.08,.36,.33),vec3(.02,.15,.24),smoothstep(0.,1.6,d))*(1.-uNight*.75);
      vec3 c=mix(body,rc,f);
      float foam=smoothstep(.16,.02,d+(texture2D(uN,q*.3+uT*.01).g-.5)*.18); c=mix(c,vec3(1.,.97,.9)*(1.-uNight*.7),foam*.75);
      gl_FragColor=vec4(haze(c,vW-uCam,uFogC,uFogD.x,uFogD.y,vW.y),smoothstep(0.,.05,d)*mix(.72,1.,smoothstep(0.,.8,d)));
    }`,
  });
  mat.onBeforeRender = () => mat.uniforms.uFogD.value.set(scene.fog.near, scene.fog.far);
  const disc = new THREE.CircleGeometry(1, 96); disc.rotateX(-Math.PI / 2);
  for (const p of course.ponds) {
    const m = new THREE.Mesh(disc, mat);
    m.scale.set(p.e[2] * 1.7, 1, p.e[3] * 1.7); m.position.set(p.e[0], p.level, p.e[1]); m.renderOrder = 2;
    g.add(m);
  }
  g.add(...plants(course, survey));
  return g;
}

function reedGeometry() {
  const rnd = mulberry32(4), P = [], N = [], C = [], I = [], green = new THREE.Color(0x7fa83c), root = new THREE.Color(0x35551f), brown = new THREE.Color(0x6b3f1f);
  const strip = (x, z, a, h, w, lean, c0, c1, taper) => {
    const base = P.length / 3, dx = Math.cos(a), dz = Math.sin(a);
    for (let k = 0; k <= 3; k++) {
      const t = k / 3, b = lean * t * t, ww = w * (taper ? 1 - t * 0.92 : 1), c = c0.clone().lerp(c1, t);
      for (const s of [-1, 1]) { P.push(x - dz * b + dx * ww * s, h * t, z + dx * b + dz * ww * s); N.push(-dz * 0.4, 0.8, dx * 0.4); C.push(c.r, c.g, c.b); }
      if (k < 3) { const q = base + k * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  };
  for (let i = 0; i < 16; i++) strip((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, rnd() * 6.28, 0.7 + rnd() * 0.8, 0.018 + rnd() * 0.012, (rnd() - 0.3) * 0.5, root, green, true);
  for (let i = 0; i < 3; i++) {                                    // cattails: a stem and a fat brown head
    const x = (rnd() - 0.5) * 0.4, z = (rnd() - 0.5) * 0.4, h = 1.2 + rnd() * 0.4;
    for (const a of [0, 1.57]) { strip(x, z, a, h, 0.008, 0, root, green, false); const from = P.length; strip(x, z, a, 0.24, 0.032, 0, brown, brown, false); for (let k = from + 1; k < P.length; k += 3) P[k] += h - 0.05; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}

function plants(course, survey) {
  const rnd = mulberry32((course.hole.seed ?? 1) * 77 + 5), reeds = [], pads = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const p of course.ponds) {
    const [cx, cz, rx, rz] = p.e, phase = rnd() * 6.28;
    for (let i = 0; i < 900; i++) {
      const a = rnd() * 6.28, k = 0.55 + rnd() * 0.8, x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k, d = p.level - survey.height(x, z);
      const patch = Math.sin(a * 3 + phase) + Math.sin(a * 7 + phase * 2) * 0.6;
      if (d > -0.1 && d < 0.35 && patch > 0.45) reeds.push([x, survey.height(x, z) - 0.03, z, 0.7 + rnd() * 0.5]);
      else if (d > 0.45 && patch < -0.7 && k > 0.7 && rnd() < 0.5) pads.push([x, p.level + 0.015, z, 0.16 + rnd() * 0.2]);
    }
  }
  const fill = (im, list) => { list.forEach(([x, y, z, s], i) => { m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, rnd() * 6.28), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m); }); return im; };
  const reedMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  reedMat.onBeforeCompile = sh => {
    sh.uniforms.uT = uni.uT;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 ip=instanceMatrix[3].xyz; transformed.xz+=vec2(1.,.4)*sin(uT*1.4+ip.x*.6+ip.z*.4)*.05*position.y*position.y; }');
  };
  const reed = fill(new THREE.InstancedMesh(reedGeometry(), reedMat, reeds.length), reeds); reed.castShadow = reed.receiveShadow = true;
  const padGeo = new THREE.CircleGeometry(1, 18, 0.25, 5.9); padGeo.rotateX(-Math.PI / 2);
  const pad = fill(new THREE.InstancedMesh(padGeo, new THREE.MeshStandardMaterial({ color: 0x5f9a45, roughness: 0.55, side: THREE.DoubleSide }), pads.length), pads);
  pad.receiveShadow = true; pad.renderOrder = 3;
  return [reed, pad];
}
