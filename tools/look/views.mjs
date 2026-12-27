// The fixed views every graphics change is judged on.
// place(): ball position; the game camera stands behind it facing the pin.
const place = (hole, x, z, extra = {}) => ({ hole, run: `golf.place(${x},${z})`, ...extra });
export const VIEWS = {
  title: { title: true },
  'h1-tee': { hole: 1 },
  'h1-tee-hud': { hole: 1, hideHud: false },
  'h1-fairway': place(1, -2, -120),
  'h1-green': place(1, 10, -240),
  'h1-bunker': place(1, 26, -252),
  'h1-geese': { hole: 1, run: `golf.place(-2,-150); golf.placeGoose(-1,-154)` },
  'h2-tee': { hole: 2 },
  'h2-pond': place(2, -3, -40),
  'h3-tee': { hole: 3 },
  'h3-trees': place(3, -26, -84),
  'h4-tee': { hole: 4 },
  'h5-tee': { hole: 5 },
  'h6-windmill': place(6, 0, -70),
  'h7-tee': { hole: 7 },
  'h7-plot': place(7, 4, -80),
  'h8-tee': { hole: 8 },
  'h9-tee': { hole: 9 },
  'h9-boss': place(9, 8, -350),
  'h1-flight': { hole: 1, run: `golf.swing({power:1})`, wait: 2300 },
  'h1-walk': { hole: 1, run: `golf.swing({power:.5}); new Promise(r=>setTimeout(()=>{golf.skip();r()},400))`, wait: 900 },
  // the Sasquack: milliseconds into its scene (drop 1500, roar 1850, grab 3400, pine 3800, strike 5400)
  ...Object.fromEntries(Object.entries({ drop: 1680, roar: 2500, roar2: 2950, grab: 3700, pine: 4500, swing: 5250 }).map(([k, at]) => ['sasquack-' + k, { hole: 2, run: `golf.sasquackAt(); new Promise(ok => { const t0 = performance.now(), f = () => (golf.state().mode !== 'sasquack' || performance.now() - t0 > ${at} ? ok() : requestAnimationFrame(f)); f(); })`, wait: 0 }])),
};
