/** How long the work of one frame may take (ms), and how much of a slow device's frame (where the pieces are few and
 * the frames long, 8 ms a frame would never come to an end). */
const TURN = 8;
const OF_FRAME = 0.3;
const TURN_MOST = 80;

const nextFrame = () => new Promise<number>((done) => requestAnimationFrame(done));

/**
 * Does `jobs` a few in each frame, so that none is held up for long: the first
 * ones in the frame after this call. `ready` is waited for before each turn. Stops when `off` says so, and resolves to
 * whether all of them were done.
 */
export async function inTurns(jobs: Iterable<() => void>, ready: () => Promise<void>, off: () => boolean, frame = nextFrame) {
  const left = jobs[Symbol.iterator]();
  let last = await frame();
  for (;;) {
    const at = await frame();
    await ready();
    if (off()) return false;
    const until = performance.now() + Math.min(TURN_MOST, Math.max(TURN, (at - last) * OF_FRAME));
    last = at;
    do {
      const job = left.next();
      if (job.done) return true;
      job.value();
    } while (performance.now() < until);
  }
}
