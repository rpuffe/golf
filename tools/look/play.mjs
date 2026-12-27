// Not a view: a quick trip round all nine holes in one page. On each it plays a
// full shot, then holes a putt, and says what happened. Used by shoot.mjs --play.
export const PLAY = `(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
  const until = async (ok, ms) => { const t = performance.now(); while (performance.now() - t < ms) { if (ok()) return true; await wait(40); } return false; };
  for (let i = 0; i < 9; i++) {
    const t0 = performance.now(); golf.loadHole(i); const load = Math.round(performance.now() - t0);
    for (let k = 0; k < 40 && golf.state().mode !== 'address'; k++) { golf.skip(); await wait(50); }
    const swung = golf.swing({ power: i === 7 ? 0.4 : 0.9 }); await wait(250); golf.skip();
    await until(() => !golf.state().shot, 2500); const lie = golf.state().ball.surface;
    golf.loadHole(i); for (let k = 0; k < 40 && golf.state().mode !== 'address'; k++) { golf.skip(); await wait(50); }
    const c = golf.state().cup; golf.place(c.x + 0.9, c.z + 0.6); golf.aimPin();
    let best = null; for (let p = 0.04; p < 0.9 && best === null; p += 0.02) if (/hol|cup|in/i.test(String(golf.simulate('putter', p).result))) best = p;
    const putt = best !== null && golf.swing({ club: 'putter', power: best });
    const holed = putt && await until(() => ['holed', 'wheel', 'between', 'scare'].includes(golf.state().mode), 4000);
    out.push('hole ' + (i + 1) + ': built in ' + load + ' ms, tee shot ' + (swung ? 'ended on ' + lie : 'REFUSED') + ', putt ' + (holed ? 'holed' : i === 8 && golf.state().mode === 'walk' ? 'bounced off the Boss lid, as it should' : 'NOT HOLED (' + golf.state().mode + ', p=' + best + ')'));
  }
  return out.join('\\n');
})()`;
