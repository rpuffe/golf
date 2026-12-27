// What every part of the world renderer shares: the quality tier, the uniforms
// (one set of objects, so a change reaches every shader), the noise texture,
// the haze, and the sky as a GLSL function (the dome, the water and the light
// all read the same sky).

import * as THREE from 'three';

// ------------------------------------------------------------- quality tiers
// blades/farBlades: grass blades along one side of the square patch that
// follows the camera. lod: which tree models to use near, middle and far.
export const TIERS = {
  high:   { name: 'high',   dpr: 1.5,  samples: 4, shadow: 4096, blades: 200, farBlades: 230, ao: 14, rays: true,  mips: 6, lod: [0, 1, 2], lodAt: [38, 95] },
  medium: { name: 'medium', dpr: 1.25, samples: 4, shadow: 2048, blades: 140, farBlades: 170, ao: 8,  rays: true,  mips: 5, lod: [1, 1, 2], lodAt: [30, 70] },
  low:    { name: 'low',    dpr: 1.5,  samples: 2, shadow: 1536, blades: 90,  farBlades: 0,   ao: 0,  rays: false, mips: 4, lod: [1, 2, 2], lodAt: [18, 40] },
};
// ?gfx=high|medium|low wins; otherwise guess from the device. A wrong guess is
// corrected by degrade() in post.js once the real frame rate is known.
export function pickTier(renderer) {
  const asked = new URLSearchParams(location.search).get('gfx');
  if (TIERS[asked]) return TIERS[asked];
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (matchMedia('(pointer: coarse)').matches && !/Xbox/.test(navigator.userAgent)) return TIERS.low;
  if (/SwiftShader|llvmpipe|Basic Render/i.test(gpu)) return TIERS.low;
  if (/Xbox/.test(navigator.userAgent)) return TIERS.medium;
  if (/NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Arc/i.test(gpu)) return TIERS.high;
  return TIERS.medium;
}

// ------------------------------------------------------------------ uniforms
const colour = () => ({ value: new THREE.Color() });
export const uni = {
  uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector2(0, 1) },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: colour(), uSunI: { value: 1 },
  uTop: colour(), uMid: colour(), uHor: colour(), uHaze: colour(),
  uCloud: { value: 0.5 }, uNight: { value: 0 },
  uN: { value: noiseTexture() },
  // the hole: height, surface distances and shade as textures over uB = (x, z, width, depth)
  uH: { value: null }, uF: { value: null }, uS: { value: null }, uB: { value: new THREE.Vector4(0, 0, 1, 1) },
  uDir: { value: new THREE.Vector2(0, 1) }, uCup: { value: new THREE.Vector3() },
  uBall: { value: new THREE.Vector2(1e6, 1e6) }, uShadowAt: { value: new THREE.Vector2() },
};

// Tileable value noise, one roughness per channel.
function noiseTexture() {
  const n = 256, d = new Uint8Array(n * n * 4);
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const acc = new Float32Array(n * n);
    let amp = 1;
    for (let g = [4, 8, 16, 64][c]; g <= 128; g *= 2, amp *= 0.55) {
      const l = Float32Array.from({ length: g * g }, rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = x / n * g, fy = y / n * g, i = fx | 0, j = fy | 0;
        let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const i1 = (i + 1) % g, j1 = (j + 1) % g;
        const a = l[j * g + i], b = l[j * g + i1], e = l[j1 * g + i], f = l[j1 * g + i1];
        acc[y * n + x] += amp * ((a + (b - a) * u) * (1 - v) + (e + (f - e) * u) * v);
      }
    }
    let mn = Infinity, mx = -Infinity;
    for (const q of acc) { mn = Math.min(mn, q); mx = Math.max(mx, q); }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = (acc[i] - mn) / (mx - mn) * 255;
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

export const rgb = h => new THREE.Color(h).toArray().map(v => v.toFixed(4)).join(',');

// ---------------------------------------------------------------------- haze
// Three's fog, replaced for every material at once: it thickens with distance
// (fogNear = where it starts, fogFar = the distance that hides two thirds),
// thins with height, and glows towards the sun. The typed arrays are shared by
// reference with every material, so writing to them is enough.
export const hazeSun = new Float32Array(4), hazeGlow = new Float32Array(3);
export const HAZE = `
uniform vec4 uHazeSun; uniform vec3 uHazeGlow;
vec3 haze(vec3 c, vec3 rel, vec3 fogC, float near, float far, float y){
  float L=length(rel); vec3 v=rel/max(L,.001);
  float k=1.-exp(-max(0.,L-near-max(0.,-rel.y)*1.6)/far*exp(-max(0.,y)*.012));   // looking down from above, there is less of it
  return mix(c, fogC+uHazeGlow*pow(max(dot(v,uHazeSun.xyz),0.),5.), k*uHazeSun.w);
}`;
const chunk = THREE.ShaderChunk;
chunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
chunk.fog_vertex = '#ifdef USE_FOG\nvFogP = mvPosition.xyz * mat3(viewMatrix);\n#endif';
chunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogP; uniform vec3 fogColor; uniform float fogNear, fogFar;${HAZE}\n#endif`;
chunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb = haze(gl_FragColor.rgb, vFogP, fogColor, fogNear, fogFar, cameraPosition.y + vFogP.y);\n#endif';
for (const lib of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map(l => l.uniforms).filter(u => u?.fogColor)]) {
  lib.uHazeSun = { value: hazeSun }; lib.uHazeGlow = { value: hazeGlow };
}

// ----------------------------------------------------------------------- sky
export const SKY = `
uniform vec3 uTop,uMid,uHor,uSun,uSunC; uniform float uCloud,uT,uNight; uniform sampler2D uN;
vec3 skyCol(vec3 d){
  float h=max(d.y,0.), s=max(dot(d,uSun),0.), veil=1.;
  vec3 c=mix(uHor,uMid,smoothstep(0.,.22,h)); c=mix(c,uTop,smoothstep(.15,.8,h));
  c+=uSunC*(pow(s,6.)*.16+pow(s,40.)*.35)*(1.-uNight*.6);
  if(uNight>.5){ vec2 p=d.xz/(d.y+.35)*9.; float q=texture2D(uN,p*.11).a; c+=vec3(smoothstep(.93,.99,q))*1.1*smoothstep(.05,.3,d.y); }
  if(d.y>.005){
    vec2 p=d.xz/(d.y+.16)*.10+uT*.0006;
    float n=texture2D(uN,p).r*.62+texture2D(uN,p*3.1).g*.26+texture2D(uN,p*9.).b*.12;
    vec2 o=uSun.xz*.02; float n2=texture2D(uN,p+o).r*.62+texture2D(uN,(p+o)*3.1).g*.26+.06;
    float k=smoothstep(uCloud-.04,uCloud+.05,n), lit=clamp(.55+(n-n2)*5.,0.,1.);
    vec3 cc=mix(mix(uMid,uTop,.35)*.95,uHor*1.05+uSunC*.35*(1.-uNight*.7),lit); cc+=uSunC*pow(s,8.)*.6*(1.-uNight*.6);
    c=mix(c,cc,k*.95*smoothstep(.005,.12,d.y)*(1.-uNight*.45)); veil=1.-k*.7;
  }
  return c+uSunC*smoothstep(.9992,.9996,s)*9.*veil*(1.-uNight*.72);     // thin cloud dims the sun, it doesn't slice it
}`;
