// The picture: the scene is drawn in high dynamic range, then finished with
// soft contact shadows, light shafts, bloom and the film grade. Labels are
// drawn afterwards so the grade never touches words.

import * as THREE from 'three';
import { uni } from './shared.js';

const LABELS = 1;   // the camera layer for sprites that must stay crisp

export function createPicture(renderer, scene, camera, startTier) {
  let tier = { ...startTier }, rt = null, blank = null;
  const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const make = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: `varying vec2 u;\n${fs}`, depthTest: false, depthWrite: false });
  const tex = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() }), m4 = () => ({ value: new THREE.Matrix4() });
  const mats = {
    // how much sky each point can see, from the depth buffer
    ao: make({ d: tex(), iP: m4(), P: m4(), n: { value: 14 } }, `uniform sampler2D d; uniform mat4 iP,P; uniform int n;
      vec3 at(vec2 q){ vec4 p=iP*vec4(q*2.-1.,texture2D(d,q).r*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=at(u); if(p.z<-120.){ gl_FragColor=vec4(1.); return; }
        vec3 nn=normalize(cross(dFdx(p),dFdy(p))); float turn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))), o=0., rad=.55-.024*p.z;
        for(int i=0;i<14;i++){ if(i>=n) break; float a=(float(i)+turn)*2.4, k=(float(i)+.5)/float(n);
          vec3 q=p+rad*sqrt(k)*vec3(cos(a),sin(a),0.)+nn*rad*.35; vec4 c=P*vec4(q,1.); float dz=at(c.xy/c.w*.5+.5).z-q.z; o+=step(.02,dz)*smoothstep(rad*2.5,rad*.4,dz); }
        gl_FragColor=vec4(vec3(1.-o/float(n)*1.25*smoothstep(120.,60.,-p.z)),1.); }`),
    blur: make({ a: tex(), px: v2() }, 'uniform sampler2D a; uniform vec2 px; void main(){ float o=0.; for(int i=0;i<4;i++)for(int j=0;j<4;j++) o+=texture2D(a,u+(vec2(i,j)-1.5)*px).r; gl_FragColor=vec4(vec3(o/16.),1.); }'),
    down: make({ c: tex(), px: v2(), th: { value: 0 } }, `uniform sampler2D c; uniform vec2 px; uniform float th;
      void main(){ vec3 s=vec3(0.); for(int i=0;i<2;i++)for(int j=0;j<2;j++) s+=min(texture2D(c,u+(vec2(i,j)*2.-1.)*px).rgb,vec3(12.)); s*=.25;
        if(th>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(th,th*2.2,l); } gl_FragColor=vec4(s,1.); }`),
    up: make({ c: tex(), b: tex(), px: v2() }, `uniform sampler2D c,b; uniform vec2 px;
      void main(){ vec3 s=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) s+=texture2D(b,u+vec2(i,j)*px*1.2).rgb*(i==0?2.:1.)*(j==0?2.:1.); gl_FragColor=vec4(texture2D(c,u).rgb+s/16.*.85,1.); }`),
    rays: make({ c: tex(), sun: v2() }, `uniform sampler2D c; uniform vec2 sun;
      void main(){ vec2 st=(sun-u)/24.*.8, q=u+st*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 s=vec3(0.); float w=1.;
        for(int i=0;i<24;i++){ s+=min(texture2D(c,q).rgb,vec3(3.))*w; w*=.94; q+=st; } gl_FragColor=vec4(s/24.,1.); }`),
    out: make({ c: tex(), a: tex(), b: tex(), r: tex(), rk: { value: 0 }, px: v2(), uT: uni.uT, uNight: uni.uNight, uSunC: uni.uSunC }, `uniform sampler2D c,a,b,r; uniform float uT,uNight,rk; uniform vec3 uSunC;
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        x=A*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(B*x,0.,1.); }
      void main(){
        vec3 x=texture2D(c,u).rgb*mix(vec3(.32,.30,.46),vec3(1.),texture2D(a,u).r);
        x+=texture2D(b,u).rgb*.16+texture2D(r,u).rgb*uSunC*rk;
        x=aces(x*1.19*(1.+uNight*.5));
        float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(vec3(l),x,1.12);
        x=mix(x,x*vec3(.93,.97,1.1),1.-smoothstep(0.,.45,l)); x*=mix(vec3(1.),vec3(1.04,1.,.94),smoothstep(.4,1.,l));
        x*=1.-.2*pow(length(u-.5)*1.35,2.6);
        x=mix(12.92*x,1.055*pow(max(x,0.),vec3(1./2.4))-.055,step(.0031308,x));
        x+=(fract(sin(dot(u+fract(uT),vec2(12.98,78.23)))*43758.5)-.5)*.01; gl_FragColor=vec4(x,1.); }`),
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const stage = new THREE.Scene(); stage.add(quad); const flat = new THREE.Camera();
  const pass = (mat, values, to) => {
    for (const k in values) { const v = values[k], q = mat.uniforms[k]; if (v?.isVector2 || v?.isMatrix4) q.value.copy(v); else q.value = v; }
    quad.material = mat; renderer.setRenderTarget(to); renderer.render(stage, flat);
  };
  const px = (t, k = 1) => new THREE.Vector2(k / t.width, k / t.height);

  function targets(w, h) {
    rt?.all.forEach(t => { t.depthTexture?.dispose(); t.dispose(); });
    const all = [], mk = (a, b, o) => { const t = new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); all.push(t); return t; };
    const main = mk(w, h, { samples: tier.samples, depthBuffer: true });
    if (tier.ao) main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    rt = { w, h, all, main, down: [], up: [], ao: tier.ao ? mk(w / 2, h / 2) : null, ao2: tier.ao ? mk(w / 2, h / 2) : null, rays: tier.rays ? mk(w / 4, h / 4) : null };
    for (let i = 1; i <= tier.mips; i++) { rt.down.push(mk(w >> i, h >> i)); rt.up.push(mk(w >> i, h >> i)); }
  }
  blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;

  // Build o's shaders off to the side; resolves when they are ready to draw. The
  // target matters: shaders built for the canvas are not the ones the picture uses.
  async function warm(o) {
    renderer.getDrawingBufferSize(size);
    if (!rt) targets(size.x, size.y);
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt.main);
    const mats = renderer.compile(o, camera, scene); renderer.setRenderTarget(was);
    // not compileAsync: it never resolves if a material is thrown away meanwhile (a new hole loading)
    while (mats.size) {
      for (const m of mats) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) mats.delete(m); }
      await new Promise(ok => setTimeout(ok, 10));
    }
  }
  // Draw o once where nobody sees it, so its meshes are on the card before it first appears.
  function rehearse(o) {
    const LAYER = 1 << 30, undo = [], set = (t, k, v) => { undo.push([t, k, t[k]]); t[k] = v; };
    scene.traverse(l => { if (l.isLight) set(l.layers, 'mask', l.layers.mask | LAYER); });
    o.traverse(m => { set(m, 'visible', true); set(m, 'frustumCulled', false); if (m.material) set(m.layers, 'mask', LAYER); });
    set(camera.layers, 'mask', LAYER); set(renderer.shadowMap, 'autoUpdate', false);
    const loose = !o.parent, tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), was = renderer.getRenderTarget();
    if (loose) scene.add(o);
    try { renderer.setRenderTarget(tiny); renderer.render(scene, camera); } finally {
      renderer.setRenderTarget(was); if (loose) scene.remove(o);
      for (const [t, k, v] of undo.reverse()) t[k] = v;
      tiny.dispose();
    }
  }

  const size = new THREE.Vector2(), look = new THREE.Vector3(), sun = new THREE.Vector3(), labels = [];
  function render() {
    renderer.getDrawingBufferSize(size);
    if (!rt || rt.w !== size.x || rt.h !== size.y) targets(size.x, size.y);
    uni.uCam.value.copy(camera.position); camera.getWorldDirection(look);
    const flatLook = Math.hypot(look.x, look.z); if (flatLook > 1e-3) uni.uLook.value.set(look.x, look.z).multiplyScalar(Math.min(1, flatLook * 1.4) / flatLook);
    labels.length = 0;
    scene.traverseVisible(o => { if (o.isSprite && o.material.depthTest === false && o.renderOrder >= 10) { o.layers.set(LABELS); labels.push(o); } });
    camera.layers.set(0); renderer.setRenderTarget(rt.main); renderer.render(scene, camera);
    const depth = rt.main.depthTexture, iP = camera.projectionMatrixInverse;
    if (rt.ao) {
      pass(mats.ao, { d: depth, iP, P: camera.projectionMatrix, n: tier.ao }, rt.ao);
      pass(mats.blur, { a: rt.ao.texture, px: px(rt.ao) }, rt.ao2);
    }
    let p = rt.main;
    rt.down.forEach((t, i) => { pass(mats.down, { c: p.texture, px: px(p, 0.5), th: i ? 0 : 1 }, t); p = t; });
    for (let i = rt.down.length - 2; i >= 0; i--) { pass(mats.up, { c: rt.down[i].texture, b: p.texture, px: px(p) }, rt.up[i]); p = rt.up[i]; }
    let rk = 0;
    if (rt.rays) {
      sun.copy(uni.uSun.value).multiplyScalar(1000).add(camera.position).project(camera);
      const facing = look.dot(uni.uSun.value), off = Math.max(Math.abs(sun.x), Math.abs(sun.y));
      rk = facing > 0 ? 0.55 * (1 - uni.uNight.value * 0.7) * (1 - THREE.MathUtils.smoothstep(off, 0.9, 1.6)) : 0;
      if (rk > 0.001) pass(mats.rays, { c: rt.down[1].texture, sun: new THREE.Vector2(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5) }, rt.rays);
    }
    pass(mats.out, { c: rt.main.texture, a: rt.ao2?.texture ?? blank, b: p.texture, r: rk > 0.001 ? rt.rays.texture : blank, rk: rk > 0.001 ? rk : 0 }, null);
    if (labels.length) {
      const auto = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      camera.layers.set(LABELS); renderer.render(scene, camera); camera.layers.set(0);
      renderer.autoClear = true; renderer.shadowMap.autoUpdate = auto;
    }
  }

  // Too slow for this machine: give up the next most expensive nicety.
  // Returns false when there is nothing left to give.
  const softer = () => { if (renderer.getPixelRatio() <= 1) return false; renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.25)); steps.unshift(softer); };
  const steps = [
    softer,
    () => { if (!tier.ao && !tier.rays) return false; tier.ao = 0; tier.rays = false; },
    ground => { ground?.near.userData.setSide(80); ground?.far?.userData.setSide(0); tier.blades = 80; tier.farBlades = 0; },
    () => { if (tier.samples <= 2) return false; tier.samples = 2; },
    () => { renderer.setPixelRatio(0.75); },
  ];
  function degrade(ground) {
    while (steps.length) { const step = steps.shift(); if (step(ground) !== false) { rt?.all.forEach(t => t.dispose()); rt = null; return true; } }
    return false;
  }
  return { render, warm, rehearse, degrade, tier: () => tier };
}
