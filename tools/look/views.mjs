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
