// When to give up picture quality, told the frame rate once a second.
// Ten slow seconds in a row drop a step (a hiccup is not a slow device), and then
// every three more that stay slow. A step is only kept for next time if it made the
// game faster; after three duds in a row the limit is something quality can't fix
// (a 30 fps battery saver, another busy program), so the picture is left alone.

const SLOW = 45, SETTLE = 10, FIRST = 10, NEXT = 3, DUDS = 3, HELPED = 1.1, mean = a => a.reduce((x, y) => x + y) / a.length;

export function createPace(drop, helped) {
  let settle = SETTLE, slow = [], need = FIRST, trial = null, duds = 0;    // settle: seconds still to ignore
  return {
    restart(secs = SETTLE) { settle = Math.max(settle, secs); slow = []; need = FIRST; trial = null; },
    // true when it dropped a step
    tick(fps) {
      if (settle > 0) { settle--; return false; }
      if (trial) {
        trial.seen.push(fps); if (trial.seen.length < NEXT) return false;
        if (mean(trial.seen) > trial.before * HELPED) { duds = 0; helped(); } else duds++;
        const still = trial.seen.every(f => f < SLOW);
        slow = still ? trial.seen : []; need = still ? NEXT : FIRST; trial = null;
      } else if (fps < SLOW) slow.push(fps); else { slow = []; need = FIRST; }
      if (duds >= DUDS || slow.length < need || !drop()) return false;
      trial = { before: mean(slow.slice(-NEXT)), seen: [] }; slow = []; settle = 1;
      return true;
    },
  };
}
