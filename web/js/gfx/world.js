// The front door of the world renderer: main.js makes one of these, asks it to
// build each hole, and lets it draw every frame.

import { pickTier } from './shared.js';
import { createSky } from './sky.js';
import { buildGround } from './ground.js';
import { buildWater } from './water.js';
import { buildTrees } from './trees.js';
import { placeScenery, buildScenery } from './scenery.js';
import { createPicture } from './post.js';
import { uni } from './shared.js';

export function createGfx(renderer, scene, camera) {
  const tier = { ...pickTier(renderer) };
  renderer.setPixelRatio(Math.min(devicePixelRatio, tier.dpr));
  const env = createSky(scene, renderer, tier), picture = createPicture(renderer, scene, camera, tier);
  let ground = null, trees = null;
  return {
    env, tier: picture.tier,
    // Adds hole i's land, water, woods and horizon to group; returns { trees, light }.
    build(i, course, placed, group) {
      const light = env.apply(i);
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
    degrade: () => picture.degrade(ground.userData),
  };
}
