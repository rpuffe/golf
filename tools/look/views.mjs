// The fixed views every graphics change is judged on.
// place(): ball position; the game camera stands behind it facing the pin.
const place = (hole, x, z, extra = {}) => ({ hole, run: `golf.place(${x},${z})`, ...extra });
// close(): look at a prop from anywhere. eye and at are [x, metres above the
// ground at `on`, z]; the ball waits at `ball`, out of the picture.
const close = (hole, eye, at, { on = [at[0], at[2]], ball = null, run = '', first = '', ...extra } = {}) => ({ hole, ...extra, run: `(() => { ${first};
  golf.place(${on}); const y = golf.state().ball.y - .07; ${ball ? `golf.place(${ball});` : `golf.place(${eye[0]}, ${eye[2]} + 3);`} ${run};
  const g = golf.gfx, draw = g.__draw ??= g.render; let cam = null; g.scene.onBeforeRender = (r, s, c) => { if (c.isPerspectiveCamera) cam = c; };
  g.render = (...a) => { if (cam) { cam.position.set(${eye[0]}, y + ${eye[1]}, ${eye[2]}); cam.lookAt(${at[0]}, y + ${at[1]}, ${at[2]}); } draw(...a); };
})()` });
// crazy golf draws one of three decks per round: keep drawing until it's this one
const deck = name => `for (let i = 0; i < 60 && golf.state().deck !== '${name}'; i++) { golf.newRoundSeed(); golf.loadHole(7); } golf.skip()`;
// one burst of everything, side by side, caught `ms` after it goes off
const bursts = (x, z, dx = 0.9) => `setTimeout(() => { const y = golf.state().ball.y; [
  [0xeacc90, 26, { speed: 2.5, up: 3, life: 0.9 }], [0xbfe6ff, 50, { speed: 2.5, up: 5, life: 1.2 }], [0x3f6e28, 14, { speed: 1.5, up: 2.5, life: 0.8 }], [0x4e8a30, 18, { speed: 2, up: 2, life: 1.4, grav: 1.5 }],
  [0xffffff, 40, { speed: 3, up: 3, life: 1.6, grav: 2 }], [0xff6f61, 40, { speed: 4, up: 6, life: 2, grav: 5, kind: 'paper' }], [0xffc84a, 30, { speed: 2, up: 3 }]]
  .forEach(([c, n, o], i) => golf.burst(${x} + (i - 3) * ${dx} * 1.6, y, ${z}, n, c, o)); }, 700)`;
const bonk = `(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); golf.place(22, -411); golf.swing({ club: 'putter', power: .05 }); for (let i = 0; i < 160 && golf.state().mode !== 'goose'; i++) { golf.skip(); await w(60); } await w(2500); })()`;
export const VIEWS = {
  title: { title: true },
  'h1-tee': { hole: 1 },
  'h1-worst': { hole: 1, run: `for(let i=0;i<9&&golf.gfx.degrade();i++); dispatchEvent(new Event('resize'))` },   // every quality step given up
  'h1-tee-hud': { hole: 1, hideHud: false },
  'h1-fairway': place(1, -2, -120),
  'h1-green': place(1, 10, -240),
  'h1-bunker': place(1, 26, -252),
  'h1-geese': { hole: 1, run: `golf.place(-2,-150); golf.placeGoose(-1,-154)` },
  'h1-cup': place(1, 14.9, -246.7),
  'h1-bigcup': { hole: 1, run: `golf.place(14.9,-246.7); golf.powerUp('bucket')`, wait: 1200 },
  'h1-over': { hole: 1, run: `dispatchEvent(new KeyboardEvent('keydown',{code:'KeyO',key:'o',bubbles:true}))`, wait: 1600 },
  'h2-tee': { hole: 2 },
  'h2-bank': place(2, 14, -62),
  'h2-pond': place(2, -3, -40),
  'h3-tee': { hole: 3 },
  'h3-trees': place(3, -26, -84),
  'h4-tee': { hole: 4 },
  'h5-tee': { hole: 5 },
  'h6-windmill': place(6, 0, -70),
  'h7-tee': { hole: 7 },
  'h7-plot': place(7, 4, -80),
  'h7-scare': { hole: 7, run: `golf.place(6,-134.8); golf.scareNow()`, wait: 1500 },
  'h8-tee': { hole: 8 },
  'h8-end': place(8, 1.2, -16),
  'h9-tee': { hole: 9 },
  'h9-boss': place(9, 8, -350),
  'h1-flight': { hole: 1, run: `golf.swing({power:1})`, wait: 2300 },
  'h1-walk': { hole: 1, run: `golf.swing({power:.5}); new Promise(r=>setTimeout(()=>{golf.skip();r()},400))`, wait: 900 },
  // props, near
  'p-flag': close(1, [13.2, 1.7, -245.2], [14.2, 1.9, -248]),
  'p-tee': close(1, [2.3, 0.45, 0.8], [3.4, 0.12, 0]),
  'p-cemetery': close(1, [-6.6, 1.4, -5], [-9, 1.0, -10], { run: `localStorage.setItem('ghg3d_graveyard', JSON.stringify([...'Clover,Sir Thud,Bounce Springsteen,Nervous Nigel,Lord Floofington,Butterfingers,Clover'].join('').split(',').map((name, i) => ({ name, trait: 'Lucky', hole: i + 1, date: '27 Dec' })))); golf.loadHole(0); golf.place(8, 6)` }),
  'p-dock': { hole: 2, wait: 5200, run: `golf.place(-3,-40); golf.swing({club:'wedge',power:.3}); (async () => { for (let i = 0; i < 150 && golf.state().mode !== 'angler'; i++) { golf.skip(); await new Promise(r => setTimeout(r, 60)); }
    await new Promise(r => setTimeout(r, 900)); const c = golf.state().cam, l = Math.hypot(-3 - c.x, -66 - c.z), ux = (-3 - c.x) / l, uz = (-66 - c.z) / l, g = golf.gfx, draw = g.render; let cam = null; g.scene.onBeforeRender = (r, s, q) => { if (q.isPerspectiveCamera) cam = q; };
    g.render = (...a) => { if (cam) { cam.position.set(c.x - ux * 5.5 - uz * 4.2, c.y + .6, c.z - uz * 5.5 + ux * 4.2); cam.lookAt(c.x - ux * 1.5, c.y - 1.6, c.z - uz * 1.5); } draw(...a); }; })()` },
  'p-rod': { hole: 2, run: `golf.place(-3,-40); golf.swing({club:'wedge',power:.3}); (async()=>{for(let i=0;i<120&&golf.state().mode!=='angler';i++){golf.skip();await new Promise(r=>setTimeout(r,60))}})()`, wait: 3500 },
  'p-billboard': close(4, [-15, 1.8, -57], [-24, 4.2, -70]),
  'p-windmill': close(6, [-7, 2.2, -86], [0, 7.4, -100], { wait: 1600 }),
  'p-windmill-door': close(6, [2.6, 1.7, -92.5], [0, 2.4, -98]),
  'p-windmill-back': close(6, [11, 3, -113], [0, 8, -100]),
  'p-tomb': close(7, [-5.1, 1.0, -32.6], [-6, 0.5, -34.9]),
  'p-tombs': close(7, [3, 1.7, -36], [10, 0.4, -46]),
  'p-green': close(1, [10, 1.6, -238], [13, 0, -244], { ball: [12, -244] }),
  'p-crazy': close(8, [-2.8, 1.8, 2.6], [0.6, 0.6, -7], { on: [0, 0] }),
  'p-blocks': close(8, [2.6, 1.15, -15.6], [2.2, 0.3, -20.5], { on: [2.2, -20] }),
  'p-bumper': close(8, [0.4, 0.8, -1.6], [0.1, 0.2, -5.6], { on: [0, -4], first: deck('Pinball') }),
  'p-turnstile': close(8, [-0.6, 1.0, -9], [0.7, 0.2, -11.6], { first: deck('The Turnstile') }),
  'p-chest': close(9, [-19.4, 1.5, -364.4], [-19, 0.5, -368]),
  'p-chest-open': close(9, [-19.4, 1.5, -364.4], [-19, 0.5, -368], { run: `golf.gfx.scene.traverse(o => { const { lid, glow } = o.userData; if (lid && glow) { lid.rotation.x = -1.9; glow.material.opacity = .6; } })` }),
  'p-bursts': close(1, [0, 1.6, -92], [0, 1.4, -100], { run: bursts(0, -100), wait: 980 }),
  'p-bursts-night': close(9, [-8, 1.6, -92], [-8, 1.4, -100], { run: bursts(-8, -100), wait: 980 }),
  // the Boss on the cup: the spare club, first person
  'p-club': { hole: 9, wait: 200, run: bonk },
  'p-heads': { hole: 9, wait: 400, run: `${bonk}.then(() => { let club; golf.gfx.scene.traverse(o => { if (o.userData.heads) club = o; }); const g = golf.gfx, draw = g.render; let cam = null; g.scene.onBeforeRender = (r, s, c) => { if (c.isPerspectiveCamera) cam = c; };
    g.render = (...a) => { Object.values(club.userData.heads).forEach((h, i) => { h.visible = true; h.position.x = (i - 2) * .24; }); club.updateMatrixWorld(true); if (cam) { const V = cam.position.constructor; cam.position.copy(club.localToWorld(new V(.05, -.62, -.62))); cam.lookAt(club.localToWorld(new V(.03, -1.0, 0))); } draw(...a); }; })` },
};
