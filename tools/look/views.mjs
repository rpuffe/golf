// The fixed views every graphics change is judged on.
// place(): ball position; the game camera stands behind it facing the pin.
const place = (hole, x, z, extra = {}) => ({ hole, run: `golf.place(${x},${z})`, ...extra });
export const VIEWS = {
  title: { title: true },
  'h1-tee': { hole: 1 },
  'h1-worst': { hole: 1, run: `for(let i=0;i<9&&golf.gfx.degrade();i++); dispatchEvent(new Event('resize'))` },   // every quality step given up
  'h1-lost': { hole: 1, run: `(async () => { const x = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r => setTimeout(r, 400)); x.restoreContext(); })()`, wait: 2500 },   // the graphics card was taken away and given back: must match h1-tee
  'h1-unscope': { hole: 1, run: `(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), c = document.querySelector('canvas'), m = (t, o) => (t === 'mousedown' ? c : window).dispatchEvent(new MouseEvent(t, { button: 2, bubbles: true, ...o })); m('mousedown'); await w(900); m('mouseup'); })()`, wait: 1500 },   // zoomed in and out again: no missing trees at the sides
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
