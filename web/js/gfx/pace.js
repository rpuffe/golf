// When to give up picture quality, told the frame rate once a second.
// Three slow seconds drop a step. A step is only kept for next time if it made
// the game faster; after two duds in a row the limit is something quality can't
// fix (a 30 fps battery saver, another busy program), so the picture is left alone.

const SLOW = 45, SETTLE = 10, HELPED = 1.1, mean = a => a.reduce((x, y) => x + y) / a.length;

export function createPace(drop, helped) {
  let settle = SETTLE, slow = [], trial = null, duds = 0;    // settle: seconds still to ignore
  return {
    restart(secs = SETTLE) { settle = Math.max(settle, secs); slow = []; trial = null; },
    // true when it dropped a step
    tick(fps) {
      if (settle > 0) { settle--; return false; }
      if (trial) {
        trial.seen.push(fps); if (trial.seen.length < 3) return false;
        if (mean(trial.seen) > trial.before * HELPED) { duds = 0; helped(); } else duds++;
        slow = trial.seen.every(f => f < SLOW) ? trial.seen : []; trial = null;
      } else slow = fps < SLOW ? [...slow, fps].slice(-3) : [];
      if (duds >= 2 || slow.length < 3 || !drop()) return false;
      trial = { before: mean(slow), seen: [] }; slow = []; settle = 1;
      return true;
    },
  };
}
