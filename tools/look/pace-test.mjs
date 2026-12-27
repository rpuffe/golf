// node tools/look/pace-test.mjs: does the quality stepping (web/js/gfx/pace.js) behave?
import fs from 'node:fs';
import assert from 'node:assert/strict';
const src = fs.readFileSync(new URL('../../web/js/gfx/pace.js', import.meta.url));
const { createPace } = await import('data:text/javascript;base64,' + src.toString('base64'));

function play(secs, fpsAt, steps = 6) {
  let dropped = 0, kept = 0; const p = createPace(() => dropped < steps && !!++dropped, () => kept = dropped);
  for (let t = 0; t < secs; t++) { const f = fpsAt(t, dropped); if (f === 'hole') p.restart(); else p.tick(f); }
  return { dropped, kept };
}
assert.deepEqual(play(300, () => 60), { dropped: 0, kept: 0 }, 'a fast device keeps everything');
assert.deepEqual(play(300, t => t < 9 ? 20 : 60), { dropped: 0, kept: 0 }, 'loading stutter is ignored');
assert.deepEqual(play(300, t => t === 50 ? 'hole' : t > 50 && t < 60 ? 20 : 60), { dropped: 0, kept: 0 }, 'and so is the next hole loading');
const cap = play(300, () => 30); assert.equal(cap.kept, 0, 'a 30 fps cap is never remembered'); assert.ok(cap.dropped <= 3, 'and costs three steps at most');
assert.deepEqual(play(300, t => t >= 60 && t < 68 ? 25 : 60), { dropped: 0, kept: 0 }, 'a hiccup costs nothing');
assert.deepEqual(play(600, t => t % 60 > 50 ? 25 : 60), { dropped: 0, kept: 0 }, 'nor does one every minute');
assert.deepEqual(play(300, (t, n) => 20 + n * 9), { dropped: 3, kept: 3 }, 'a slow device steps down until it is smooth, and remembers');
assert.equal(play(300, (t, n) => 10 + n * 2, 4).dropped, 4, 'a very slow device goes all the way');
console.log('pace: ok');
