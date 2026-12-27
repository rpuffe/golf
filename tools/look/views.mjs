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
  'h1-lost': { hole: 1, run: `(async () => { const x = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r => setTimeout(r, 400)); x.restoreContext(); })()`, wait: 2500 },   // the graphics card was taken away and given back: must match h1-tee
  'h1-unscope': { hole: 1, run: `(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); golf.scope(true); await w(900); golf.aim(55, -248); await w(500); golf.scope(false); })()`, wait: 1500 },   // zoomed in, aimed right, zoomed out: no missing trees at the sides
  'h1-tee-hud': { hole: 1, hideHud: false },
  'h1-fairway': place(1, -2, -120),
  'h1-green': place(1, 10, -240),
  'h1-bunker': place(1, 26, -252),
  'h1-geese': { hole: 1, run: `golf.place(-2,-150); golf.placeGoose(-1,-154)` },
  'h1-cup': place(1, 14.9, -246.7),
  'h1-bigcup': { hole: 1, run: `golf.place(14.9,-246.7); golf.powerUp('bucket')`, wait: 1200 },
  'h1-over': { hole: 1, run: `dispatchEvent(new KeyboardEvent('keydown',{code:'KeyO',key:'o',bubbles:true}))`, wait: 1600 },
  'h1-wash': { hole: 1, hideHud: false, run: `golf.choreTest('wash'); new Promise(r => setTimeout(r, 3500)).then(() => { for (let i = 0; i < 12; i++) golf.choreWash(90 + i * 9, 120); })`, wait: 300 },   // muck on the ball, a clean stripe, and a moving bar
  'h2-tee': { hole: 2 },
  'h2-bank': place(2, 14, -62),
  'h2-low': place(2, -8, -38),        // beside the pond, on land lower than its water
  'h2-dam': place(2, -6, -42.5),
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
  'h9-pond': place(9, -6, -143),
  'h9-boss': place(9, 8, -350),
  'h1-flight': { hole: 1, run: `golf.swing({power:1})`, wait: 2300 },
  'h1-walk': { hole: 1, run: `golf.swing({power:.5}); new Promise(r=>setTimeout(()=>{golf.skip();r()},400))`, wait: 900 },
  // the Sasquack: milliseconds into its scene (drop 1500, roar 1850, grab 3400, pine 3800, strike 5400)
  ...Object.fromEntries(Object.entries({ drop: 1680, roar: 2500, roar2: 2950, grab: 3700, pine: 4500, swing: 5250 }).map(([k, at]) => ['sasquack-' + k, { hole: 2, run: `golf.sasquackAt(); new Promise(ok => { const t0 = performance.now(), f = () => (golf.state().mode !== 'sasquack' || performance.now() - t0 > ${at} ? ok() : requestAnimationFrame(f)); f(); })`, wait: 0 }])),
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

// ---- the HUD, menus and world labels. Shoot these at 1600x900, at 375x812 and
// 812x375 with --touch, and with --query tv=1 (a pretend controller: see TV).
// Rooms run against a pretend server inside the page.
const PRELUDE = `
  const $ = id => document.getElementById(id), nap = ms => new Promise(r => setTimeout(r, ms));
  const till = async (f, ms = 9000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('gave up on ' + f); await nap(40); } };
  const mode = () => golf.state().mode;
  const reach = m => till(() => { if (mode() === m) return true; golf.skip(); }, 25000).catch(e => { throw new Error(e.message + ' at ' + JSON.stringify([mode(), golf.state().strokes, golf.state().ball])); }), toAddress = () => reach('address');
  const TV = location.search.includes('tv=1');
  const tv = () => { if (!TV) return; const pad = { id: 'pretend', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad]; pad.axes[0] = .3; setTimeout(() => pad.axes[0] = 0, 120); };
  // finish the hole you're on with a tap-in
  const sink = async () => { const c = golf.state().cup; golf.placeGoose(c.x + 300, c.z + 300); golf.place(c.x, c.z + .7); golf.aimPin();
    let p = .05; while (p < 1 && golf.simulate('putter', p).result !== 'holed') p += .02;
    golf.swing({ club: 'putter', power: p }); };
  // the Boss guards the last cup, so there the hole is simply called done
  const finish = async () => { golf.swing({ power: .5 }); await till(() => { if (!golf.state().shot) return true; golf.skip(); }); golf.scareNow(); await reach('end'); };
  const people = [['me', 'Pat', 0, 'kid', true], ['b', 'Marguerite', 1, 'mascot'], ['c', 'Old Bill', 2, 'birdie'], ['d', 'Sam & Co', 3, 'pro']];
  const prog = (hole, scores, over = {}) => ({ hole, strokes: 1, scores, rest: null, holed: false, done: false, ball: 'Clover', char: 'kid', aw: { putt: 4.2, goosed: 2, peeled: 1, bonk: 0 }, ...over });
  const room = { code: 'GEES', you: 'me', token: 't', hostId: 'me', round: 0, seed: 7, started: false, members: people.map(([id, name, color, char, host]) => ({ id, name, color, online: id !== 'd', host: !!host, look: { char, balls: ['Clover', 'Boulder', 'Slick', 'Pip'] }, progress: null })) };
  const lobby = async () => {
    const real = window.fetch; window.fetch = (u, o) => String(u).includes('/api/rooms') ? Promise.resolve(new Response(JSON.stringify(room))) : real(u, o);
    window.EventSource = class extends EventTarget { constructor() { super(); window.es = this; this.readyState = 1; setTimeout(() => this.emit('roster', room), 60); } close() {} emit(k, d) { this.dispatchEvent(new MessageEvent(k, { data: JSON.stringify(d) })); } };
    $('name').value = 'Pat'; $('roomBtn').click(); await nap(80); $('roomCreate').click(); await nap(80); if (!$('play').closest('.tstep').classList.contains('hidden')) $('play').click();
    await till(() => !$('roomLobby').closest('.tstep').classList.contains('hidden')); await nap(150);
  };
  const others = f => { for (const [id] of people.slice(1)) es.emit('progress', { from: id, round: 1, progress: f(id) }); };
  const roomRound = async hole => { await lobby(); es.emit('start', { round: 1, seed: 7 }); await toAddress(); if (hole > 1) { golf.jumpTo(hole - 1); await nap(200); await toAddress(); } };
`;
const hud = (hole, body, extra = {}) => ({ hole, hideHud: false, run: `(async () => {${PRELUDE} tv(); await nap(200); ${body}})()`, ...extra });
const menu = (body, extra = {}) => ({ title: true, run: `(async () => {${PRELUDE} tv(); await nap(200); ${body}})()`, ...extra });
Object.assign(VIEWS, {
  'hud-title': menu(''),
  'hud-pick': menu(`$('name').value = 'Pat'; $('soloBtn').click();`),
  'hud-balls': menu(`$('soloBtn').click(); $('ballLine').click(); $('ballPick').querySelector('.on').click();`),
  'hud-ballchip': hud(1, `$('ballChoose').querySelector('.active').click();`, { wait: 300 }),
  'hud-loading': menu(`await nap(500); $('loading').classList.remove('hidden', 'lift');`, { wait: 500 }),
  'hud-room': menu(`$('name').value = 'Pat'; $('roomBtn').click();`),
  'hud-lobby': menu(`await lobby();`),
  'hud-padkeys': menu(`$('name').focus(); $('padKeys').classList.remove('hidden');`),
  'hud-lb': menu(`window.fetch = async () => new Response(JSON.stringify({ today: [{ name: 'Marguerite', strokes: 31 }, { name: 'Pat', strokes: 35 }], allTime: [{ name: 'Old Bill of the Long Grass', strokes: 27 }, { name: 'Marguerite', strokes: 31 }, { name: 'Pat', strokes: 33 }] })); $('lbBtn').click();`),
  'hud-flyover': { hole: 2, hideHud: false, flyover: true, wait: 900 },
  'hud-address': hud(1, '', { wait: 700 }),
  'hud-idle': hud(1, '', { wait: 9000 }),
  'hud-night': hud(7, '', { wait: 700 }),
  'hud-boss': hud(9, 'golf.place(8,-350);', { wait: 900 }),
  'hud-bag': hud(1, `$('clubs').querySelector('.club.active').click();`, { wait: 300 }),
  'hud-power': hud(2, `await till(() => $('wheel').classList.contains('hidden')); golf.powerUp('moon');`, { wait: 500 }),
  'hud-curse': hud(3, `await till(() => $('wheel').classList.contains('hidden')); golf.powerUp('banana');`, { wait: 500 }),
  'hud-windup': hud(1, `golf.windup(.72);`, { wait: 300 }),
  'hud-putt': hud(1, `const c = golf.state().cup; golf.place(c.x + 2, c.z + 6); golf.windup(.6);`, { wait: 700 }),
  'hud-flight': hud(1, 'golf.swing({ power: 1 });', { wait: 1500 }),
  'hud-toasts': hud(1, `golf.useBall(1); $('voiceBtn').click(); await nap(300); $('voiceBtn').click();`, { wait: 200 }),
  'hud-scope': hud(1, 'golf.scope(true);', { wait: 700 }),
  'hud-overview': hud(1, `$('ovBtn').click();`, { wait: 1600 }),
  'hud-help': hud(1, `$('helpBtn').click();`, { wait: 300 }),
  'hud-between': hud(4, `await sink(); await reach('between');`, { wait: 500 }),
  'hud-wheel': hud(4, '', { wait: 3300 }),
  'hud-end': hud(9, `await finish();`, { wait: 500 }),
  'hud-tug': hud(1, 'golf.forceTheft(); await till(() => mode() === "tug", 20000); golf.tugShake(400);', { wait: 2300 }),
  'hud-angler': hud(2, 'golf.place(-3,-40); golf.anglerTest();', { wait: 2600 }),
  'hud-wash': hud(1, `golf.choreTest('wash');`, { wait: 2600 }),
  'hud-ready': hud(1, `golf.choreTest('peel');`, { wait: 500 }),
  'hud-friends': menu(`await roomRound(2); others(id => prog(2, [4], { rest: { x: golf.state().ball.x + (id === 'b' ? 1.6 : -2), y: golf.state().ball.y, z: golf.state().ball.z - 3 } })); es.emit('emote', { from: 'b', round: 1, kind: 'chat', arg: '0' });`, { wait: 900 }),
  'hud-chat': menu(`await roomRound(2); others(() => prog(2, [4])); await nap(300); $('chatToggle').click();`, { wait: 500 }),
  'hud-waiting': menu(`await roomRound(3); others(id => prog(3, [4, 3], { rest: { x: golf.state().ball.x + 2, y: golf.state().ball.y, z: golf.state().ball.z - 30 } })); await sink(); await reach('between');`, { wait: 1200 }),
  'hud-waiting-open': menu(`await roomRound(3); others(id => prog(3, [4, 3])); await sink(); await reach('between'); $('betweenHead').click();`, { wait: 900 }),
  'hud-room-end': menu(`await roomRound(9); others(id => prog(9, [4, 3, 4, 3, 4, 3, 4, 3, 4], { done: true, holed: true })); await finish();`, { wait: 700 }),
  'hud-money': menu(`await roomRound(9); others(id => prog(9, [4, 3, 4, 3, 4, 3, 4, 3], id === 'c' ? { strokes: 2, rest: { x: golf.state().cup.x + 3, y: golf.state().cup.y, z: golf.state().cup.z } } : { scores: [4, 3, 4, 3, 4, 3, 4, 3, 4], done: true, holed: true })); await finish();`, { wait: 1200 }),
});
