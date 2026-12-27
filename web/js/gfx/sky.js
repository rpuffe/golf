// Sky and light. The sun sinks through the round, from low gold on the first
// tee to moonlight on the last three holes, but it never drops so far that a
// lie can't be read.

import * as THREE from 'three';
import { uni, SKY, hazeSun, hazeGlow } from './shared.js';

export const LIGHTING = [
  { elev: 13, az: -30, top: 0x3a74c0, mid: 0xa2c8de, horizon: 0xffcf88, sun: 0xffc37c, haze: 0xffc98c, sunI: 6.2, env: 1.55, cloud: 0.6 },
  { elev: 13, az: -18, top: 0x4a6fc8, mid: 0xe0b8dc, horizon: 0xffc890, sun: 0xffc684, haze: 0xffc9a8, sunI: 5.4, env: 1.5, cloud: 0.62 },
  { elev: 13, az: 10, top: 0x45599f, mid: 0xd3a8c6, horizon: 0xffbc84, sun: 0xffc484, haze: 0xf7b898, sunI: 5.6, env: 1.65, cloud: 0.56 },
  { elev: 12, az: 25, top: 0x3d4796, mid: 0xcf95ba, horizon: 0xffa870, sun: 0xffbf88, haze: 0xf2a48e, sunI: 5.6, env: 1.8, cloud: 0.54 },
  { elev: 12, az: 30, top: 0x37408a, mid: 0xb67fae, horizon: 0xff9c68, sun: 0xffbb8a, haze: 0xe09a90, sunI: 5.4, env: 2.0, cloud: 0.56 },
  { elev: 12, az: 35, top: 0x2f3a84, mid: 0x9c78b4, horizon: 0xff9870, sun: 0xffb892, haze: 0xc494a8, sunI: 5.0, env: 2.3, cloud: 0.56 },
  // night: the sun disc doubles as the moon
  { elev: 24, az: -14, top: 0x0c1c46, mid: 0x24427a, horizon: 0x5f86b4, sun: 0xbcd4ff, haze: 0x3d5f90, sunI: 2.2, env: 1.7, cloud: 0.5, night: true, fogNear: 12, fogFar: 230 },
  { elev: 26, az: -25, top: 0x120c3a, mid: 0x3a2a72, horizon: 0x7a4fa6, sun: 0xcfc4ff, haze: 0x4a3a80, sunI: 2.4, env: 2.2, cloud: 0.56, night: true },
  { elev: 28, az: 8, top: 0x081036, mid: 0x1a3468, horizon: 0x4c72a8, sun: 0xcfdeff, haze: 0x304f82, sunI: 1.9, env: 1.5, cloud: 0.55, night: true },
];

const SHADOW_HALF = 70;   // half the width of the square the real shadows cover (m)

export function createSky(scene, renderer, tier) {
  const VS = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }';
  const dome = env => new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false, vertexShader: VS,
    // the light probe sees lit grass below the horizon, the player never does
    fragmentShader: `varying vec3 vD;\n${SKY}\nvoid main(){ vec3 d=normalize(vD), c=min(skyCol(d),vec3(${env ? '6.' : '24.'}));
      ${env ? 'c=mix(c,(uMid*.25+uSunC*.4)*vec3(.34,.42,.16),smoothstep(.0,-.12,d.y));' : ''} gl_FragColor=vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), dome(false));
  sky.frustumCulled = false; sky.renderOrder = 100;   // last of the solid things, so hidden sky costs nothing
  scene.add(sky);
  const probe = new THREE.Scene(); probe.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), dome(true)));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let probeRT = null;
  const bake = () => { probeRT?.dispose(); probeRT = pmrem.fromScene(probe, 0, 0.1, 100); scene.environment = probeRT.texture; };
  renderer.domElement.addEventListener('webglcontextrestored', bake);   // three.js brings back everything but this

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(tier.shadow, tier.shadow);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -SHADOW_HALF; sc.right = sc.top = SHADOW_HALF; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  scene.fog = new THREE.Fog(0xffffff, 18, 357);
  const sunDir = uni.uSun.value;
  let L = LIGHTING[0], gloom = 0;
  const light = () => {
    sun.intensity = L.sunI * (1 - 0.75 * gloom); uni.uSunI.value = sun.intensity;
    scene.environmentIntensity = L.env * (1 - 0.6 * gloom);
    const far = L.fogFar ?? 357; scene.fog.far = far + (30 - far) * gloom;
    scene.fog.color.set(L.haze).lerp(new THREE.Color(L.horizon), 0.3).multiplyScalar(0.85 * (1 - 0.8 * gloom));
  };
  return {
    sky, sun, sunDir,
    apply(i) {
      L = LIGHTING[Math.min(i, LIGHTING.length - 1)]; gloom = 0;
      const e = L.elev * Math.PI / 180, a = L.az * Math.PI / 180;
      sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
      uni.uTop.value.set(L.top); uni.uMid.value.set(L.mid); uni.uHor.value.set(L.horizon); uni.uSunC.value.set(L.sun); uni.uHaze.value.set(L.haze);
      uni.uCloud.value = L.cloud; uni.uNight.value = L.night ? 1 : 0;
      sun.color.set(L.sun); scene.fog.near = L.fogNear ?? 18;
      hazeSun.set([sunDir.x, sunDir.y, sunDir.z, 0.88]);
      uni.uSunC.value.toArray(hazeGlow); const k = L.night ? 0.12 : 0.55; for (let j = 0; j < 3; j++) hazeGlow[j] *= k;
      light();
      bake();
      return L;
    },
    // 0 = the hole's own light, 1 = the graveyard scare: the lamps go down and the fog comes in
    gloom(k) { gloom = k; light(); },
    follow(p) { // keep the shadows around the action, in whole texels so they don't crawl
      const texel = SHADOW_HALF * 2 / sun.shadow.mapSize.x * 8;
      const x = Math.round(p.x / texel) * texel, z = Math.round(p.z / texel) * texel;
      sun.position.set(x + sunDir.x * 200, p.y + sunDir.y * 200, z + sunDir.z * 200);
      sun.target.position.set(x, p.y, z);
      uni.uShadowAt.value.set(x, z);
    },
  };
}
