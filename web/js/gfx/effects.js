// Things that move through the air: bursts of sand, water, grass, feathers and
// confetti, and the ribbon a ball leaves behind it. One draw for every
// particle in the world, one for each ribbon.

import * as THREE from 'three';
import { uni } from './shared.js';

let _glow = null;
export function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.4})`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return _glow = new THREE.CanvasTexture(c);
}
const fogged = own => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...own });

// ----------------------------------------------------------------- particles
// size: metres across [smallest, largest]. fine: the share that come out as
// grains instead of puffs.
const KINDS = {
  dust: { id: 0, size: [0.16, 0.42], fine: 0.5 }, drop: { id: 1, size: [0.05, 0.12], fine: 0.45 }, blade: { id: 2, size: [0.09, 0.17], fine: 0 },
  leaf: { id: 2, size: [0.16, 0.3], fine: 0 }, paper: { id: 3, size: [0.1, 0.18], fine: 0 }, feather: { id: 4, size: [0.16, 0.34], fine: 0 },
  spark: { id: 5, size: [0.07, 0.17], fine: 0 }, clod: { id: 0, size: [0.08, 0.26], fine: 0.7 },
};
// What each burst colour in the game is made of. Anything else is a spark.
const MADE_OF = {
  0xeacc90: 'dust', 0xcfbf8f: 'dust', 0xcbb89a: 'dust', 0x9a9a92: 'clod', 0x6b4a2b: 'clod', 0x6b4a2a: 'clod', 0xc29a5b: 'clod',
  0xbfe6ff: 'drop', 0xdff4ff: 'drop', 0xd8fbff: 'drop', 0x9fdcff: 'drop',
  0x9ae07a: 'blade', 0x3f6e28: 'blade', 0x6fae48: 'blade', 0x4e8a30: 'leaf', 0x4fd39a: 'leaf',
  0xffffff: 'feather', 0xfff6e6: 'paper', 0xfff6e0: 'paper',
};
export function createParticles(count = 900) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), look = new Float32Array(count * 4), vel = new Float32Array(count * 3), life = new Float32Array(count), span = new Float32Array(count), pull = new Float32Array(count);
  const geo = new THREE.BufferGeometry(), attr = (k, a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, b); return b; };
  const aPos = attr('position', pos, 3), aCol = attr('color', col, 3), aLook = attr('look', look, 4);   // look: kind, age 0..1, size, seed
  for (let i = 0; i < count; i++) look[i * 4 + 1] = 1;
  const mat = new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: fogged({ uTop: uni.uTop, uMid: uni.uMid, uSunC: uni.uSunC, uSunI: uni.uSunI, uSun: uni.uSun, uNight: uni.uNight, px: { value: 900 } }),
    vertexShader: `attribute vec3 color; attribute vec4 look; uniform float px; varying vec3 vC; varying vec4 vK; varying float vBack; uniform vec3 uSun;
      #include <fog_pars_vertex>
      void main(){ vC=color; vK=look; float k=look.x, age=look.y, seed=look.w, size=look.z; vec3 p=position;
        if(k>1.5&&k<4.5){ float w=age*(k>3.5?7.:11.)+seed*6.28; p.xz+=vec2(sin(w),cos(w*.8))*(k>3.5?.16:.07)*age; }
        if(k<.5&&size>.13) size*=.6+1.7*sqrt(age);
        vec4 mvPosition=viewMatrix*vec4(p,1.); vBack=pow(max(dot(normalize(p-cameraPosition),uSun),0.),3.);
        gl_Position=projectionMatrix*mvPosition; gl_PointSize=age>=1.?0.:max(1.5,size*projectionMatrix[1][1]*px*.5/max(.2,-mvPosition.z)); if(age>=1.) gl_Position=vec4(2.,2.,2.,1.);
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uTop,uMid,uSunC; uniform float uSunI,uNight; varying vec3 vC; varying vec4 vK; varying float vBack;
      #include <fog_pars_fragment>
      void main(){ float k=vK.x, age=vK.y, seed=vK.w, a=0., add=0.; vec2 q=gl_PointCoord*2.-1.; q.y=-q.y;
        float t=seed*6.28+age*(k>3.5?3.:9.)*(seed>.5?1.:-1.); vec2 r=mat2(cos(t),sin(t),-sin(t),cos(t))*q;
        vec3 sky=mix(uMid,uTop,.35)*(1.1+uNight*1.6), sun=uSunC*uSunI*.17, L=sky*(.75+.25*q.y)+sun*(.75+.45*q.y+vBack*1.6), c=vC;
        if(k<.5){ float d=length(q); if(vK.z<.13){ a=smoothstep(1.,.55,d); c*=.8; } else { d+=.22*sin(atan(q.y,q.x)*3.+seed*20.)*d; a=pow(max(1.-d,0.),1.3)*.62; } }
        else if(k<1.5){ float d=length(q); a=smoothstep(1.,.7,d)*.75; c=c*.8+vec3(1.3)*smoothstep(.6,.1,length(q-vec2(-.25,.3)))+.2; }
        else if(k<2.5){ float w=.3*(1.-r.y*r.y); a=smoothstep(w,w-.12,abs(r.x))*step(abs(r.y),1.); c*=(.75+.5*step(0.,r.x))*(1.+vBack); }
        else if(k<3.5){ float turn=cos(age*22.+seed*9.); vec2 e=abs(vec2(r.x/max(abs(turn),.12),r.y*1.5)); float d=length(max(e-.62,0.)); a=smoothstep(.24,.12,d); c*=turn>0.?1.15:.72; }
        else if(k<4.5){ float x=r.x-.25*r.y*r.y, w=.34*sqrt(max(0.,1.-r.y*r.y))*(1.-.35*r.y); a=smoothstep(w,w*.45,abs(x))*.95; c*=1.-.25*smoothstep(.05,.0,abs(x)); }
        else { float d=length(q), star=max(0.,1.-abs(q.x*q.y)*26.-d); a=pow(max(1.-d,0.),2.6)+star*.7; float tw=.7+.3*sin(age*40.+seed*30.); c*=(2.6+uNight)*tw; add=1.; L=vec3(1.); }
        a*=smoothstep(1.,.62,age); if(a<.004) discard;
        gl_FragColor=vec4(c*L,1.);
        #include <fog_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add)); }`,
  });
  const mesh = new THREE.Points(geo, mat), size = new THREE.Vector2(), c = new THREE.Color();
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false;
  mesh.onBeforeRender = r => { mat.uniforms.px.value = r.getDrawingBufferSize(size).y; };
  let next = 0;
  return {
    mesh,
    burst(x, y, z, n, color, { speed = 3, up = 2, life: secs = 1.2, grav = 9, spread = 1, kind = MADE_OF[color] ?? 'spark' } = {}) {
      const K = KINDS[kind]; c.set(color);
      for (let i = 0; i < n; i++) {
        const k = next; next = (next + 1) % count;
        const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7) * spread, v = 0.8 + Math.random() * 0.4, u = Math.random();
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        vel[k * 3] = Math.cos(a) * s; vel[k * 3 + 1] = up * (0.5 + Math.random()); vel[k * 3 + 2] = Math.sin(a) * s;
        col[k * 3] = c.r * v; col[k * 3 + 1] = c.g * v; col[k * 3 + 2] = c.b * v;
        life[k] = span[k] = secs * (0.6 + Math.random() * 0.6); pull[k] = grav;
        const mist = kind === 'drop' && u > 0.84;                    // a splash carries a little spray with it
        look[k * 4] = mist ? KINDS.dust.id : K.id; look[k * 4 + 1] = 0; look[k * 4 + 3] = Math.random();
        look[k * 4 + 2] = mist ? 0.3 + Math.random() * 0.3 : Math.random() < K.fine ? 0.025 + u * 0.035 : K.size[0] + (K.size[1] - K.size[0]) * u;
      }
      aCol.needsUpdate = true;
    },
    update(dt) {
      let alive = false;
      for (let k = 0; k < count; k++) {
        if (life[k] <= 0) continue;
        alive = true; life[k] -= dt; look[k * 4 + 1] = life[k] <= 0 ? 1 : 1 - life[k] / span[k];
        vel[k * 3 + 1] -= pull[k] * dt;
        for (let i = 0; i < 3; i++) pos[k * 3 + i] += vel[k * 3 + i] * dt;
      }
      if (alive) aPos.needsUpdate = aLook.needsUpdate = true;
      mesh.visible = alive;
    },
  };
}

// -------------------------------------------------------------------- trails
// A ribbon that always faces the camera and never gets thinner than a couple
// of pixels. `mat` is a LineBasicMaterial used only as a handle: change its
// colour and the ribbon follows. geometry.setDrawRange(0, n) shows the first
// n points, as it would on a THREE.Line.
const ribbons = new WeakMap();
function ribbon(mat) {
  if (!ribbons.has(mat)) ribbons.set(mat, new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: fogged({ tint: { value: mat.color }, alpha: { value: mat.opacity }, count: { value: 1 } }),
    vertexShader: `attribute vec3 before, from, to, after; uniform float count; varying vec2 vR;
      #include <fog_pars_vertex>
      void main(){ vec3 here=mix(from,to,position.x), along=mix(to-before,after-from,position.x); if(dot(along,along)<1e-9) along=to-from+vec3(1e-5,0.,0.);
        vec4 mvPosition=viewMatrix*vec4(here,1.); vec3 t=mat3(viewMatrix)*along, s=cross(t,mvPosition.xyz); s/=max(length(s),1e-6);
        vR=vec2(position.y,(float(gl_InstanceID)+position.x)/max(count,1.)); mvPosition.xyz+=s*position.y*max(.022,-mvPosition.z*.0021)*(.45+.55*vR.y);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 tint; uniform float alpha; varying vec2 vR;
      #include <fog_pars_fragment>
      void main(){ float core=max(1.-vR.x*vR.x,0.);   // antialiased edges run a hair past 1
        gl_FragColor=vec4(tint*(1.+.7*core*vR.y),alpha*pow(core,.7)*(.3+.7*vR.y));
        #include <fog_fragment>
      }`,
  }));
  return ribbons.get(mat);
}
export function buildTrail(mat, n = 4000) {
  const g = new THREE.InstancedBufferGeometry(), pts = new THREE.InstancedInterleavedBuffer(new Float32Array((n + 2) * 3), 3, 1);
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
  ['before', 'from', 'to', 'after'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(pts, 3, i * 3)));
  g.instanceCount = 0; g.setDrawRange = (from, count) => { g.instanceCount = Math.max(0, count - 1); };
  const m = new THREE.Mesh(g, ribbon(mat)); m.frustumCulled = false; m.userData.room = n;
  m.onBeforeRender = (r, s, c, geo, own) => { own.uniforms.count.value = g.instanceCount; own.uniformsNeedUpdate = true; };
  return m;
}
export function fillTrail(line, shot, upto) {
  const pts = line.geometry.attributes.from.data, a = pts.array, n = Math.min(Math.floor(upto) + 1, shot.n, line.userData.room);
  if (n < 1) return line.geometry.setDrawRange(0, 0);
  a.set(shot.frames.subarray ? shot.frames.subarray(0, n * 3) : shot.frames.slice(0, n * 3), 3);
  for (let i = 0; i < 3; i++) { a[i] = a[3 + i]; a[(n + 1) * 3 + i] = a[n * 3 + i]; }
  pts.needsUpdate = true; line.geometry.setDrawRange(0, n);
}
