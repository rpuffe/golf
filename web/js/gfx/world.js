// The front door of the world renderer: main.js makes one of these, asks it to
// build each hole, and lets it draw every frame.

import { pickTier, uni } from './shared.js';
import { createSky } from './sky.js';
import { buildGround } from './ground.js';
import { buildWater } from './water.js';
import { buildTrees } from './trees.js';
import { placeScenery, buildScenery } from './scenery.js';
import { createPicture } from './post.js';
import { createPace } from './pace.js';

// How many quality steps this device had to give up, kept for a week so one bad
// afternoon doesn't dull the game for good.
const KEY = 'golf-gfx-steps', WEEK = 7 * 864e5;
function recall() {
  if (new URLSearchParams(location.search).has('gfx')) return 0;
  try { const { n, t } = JSON.parse(localStorage.getItem(KEY)); return Date.now() - t < WEEK ? n : 0; } catch { return 0; }
}
function remember(n) { try { localStorage.setItem(KEY, JSON.stringify({ n, t: Date.now() })); } catch { /* private window */ } }

export function createGfx(renderer, scene, camera) {
  const tier = { ...pickTier(renderer) };
  renderer.setPixelRatio(Math.min(devicePixelRatio, tier.dpr));
  const env = createSky(scene, renderer, tier), picture = createPicture(renderer, scene, camera, tier);
  let ground = null, trees = null, dropped = 0;
  for (const n = recall(); dropped < n && picture.degrade(null);) dropped++;
  // Drop one step of quality; false when there is nothing left to drop.
  const degrade = () => !!picture.degrade(ground.userData) && !!++dropped;
  const unseen = new Map();    // mesh -> its own layers and how many warm-ups are hiding it
  const pace = createPace(degrade, () => remember(dropped));
  return {
    env, scene, tier: picture.tier,
    // Adds hole i's land, water, woods and horizon to group; returns { trees, light }.
    build(i, course, placed, group) {
      const light = env.apply(i);
      pace.restart();       // a new hole stutters while it loads
      ground = buildGround(course, placed, env.sunDir, picture.tier());
      const { survey } = ground.userData;
      trees = buildTrees(placed, placeScenery(course, placed, survey), tier);
      group.add(ground, buildWater(course, survey, scene), trees, buildScenery(survey));
      return { trees, light };
    },
    // Each frame: time drives the wind and water, ball keeps the grass off the ball.
    render(time, ball) {
      uni.uT.value = time;
      if (ball?.visible) uni.uBall.value.set(ball.position.x, ball.position.z); else uni.uBall.value.set(1e6, 1e6);
      trees?.userData.update(camera);
      picture.render();
    },
    // The whole scene, before the first picture. Hides nothing, so a slow device can start drawing early.
    warmFirst: () => picture.warm(scene).catch(e => console.warn('warm', e)),
    // Get o ready to appear without freezing the game: it stays unseen until its
    // shaders are built, whatever .visible says. Resolves when it can be drawn.
    // rehearse: also draw it once unseen, for things that turn up mid-shot.
    async warm(o, { rehearse = false } = {}) {
      const mine = []; o.traverse(m => { if (m.material) mine.push(m); });
      for (const m of mine) { const u = unseen.get(m) ?? { mask: m.layers.mask, n: 0 }; u.n++; unseen.set(m, u); m.layers.mask = 0; }
      try { await picture.warm(o); } catch (e) { console.warn('warm', e); }
      for (const m of mine) { const u = unseen.get(m); if (!--u.n) { m.layers.mask = u.mask; unseen.delete(m); } }   // two warm-ups can overlap
      if (rehearse) try { picture.rehearse(o); } catch (e) { console.warn('rehearse', e); }
    },
    setCup(r) { uni.uCup.value.z = r; },   // a power-up widened the hole
    degrade,
    // Once a second with the frame rate, or null when that second wasn't a fair
    // one (hidden, a menu). Returns true when the picture changed size.
    pace(fps) { if (fps === null) { pace.restart(3); return false; } return pace.tick(fps); },
    // What a frame costs, for tools/look: the card's own clock, then the
    // processor's, then how much was drawn.
    async bench(frames = 40) {
      const gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), gpu = [], cpu = [], info = renderer.info;
      for (let i = 0; i < frames; i++) {
        const q = timer && gl.createQuery(), t = performance.now();
        if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
        picture.render();
        if (q) gl.endQuery(timer.TIME_ELAPSED_EXT);
        cpu.push(performance.now() - t);
        for (let k = 0; q && k < 50; k++) { await new Promise(r => setTimeout(r, 1)); if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); break; } }
      }
      const mid = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1].toFixed(2) : 'n/a';
      info.autoReset = false; info.reset(); picture.render(); info.autoReset = true;
      return `${picture.tier().name}: card ${mid(gpu)} ms, processor ${mid(cpu)} ms, ${(info.render.triangles / 1e6).toFixed(2)}M triangles, ${info.render.calls} draws`;
    },
  };
}
