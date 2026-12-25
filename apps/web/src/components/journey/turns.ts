/** How long the work of one frame may take (ms), and how much of a slow device's frame (where the pieces are few and
 * the frames long, 8 ms a frame would never come to an end). */
const TURN = 8;
/** The same when someone waits for the end of it (a drag made meanwhile shows only then). */
const TURN_AWAITED = 14;
const OF_FRAME = 0.3;
const TURN_MOST = 80;

const nextFrame = () => new Promise<number>((done) => requestAnimationFrame(done));

/**
 * Goes through `work` (each step of it does something) a few steps in each frame, so that none is held up for long: the
 * first ones in the frame after this call. `ready` is waited for before each turn; `awaited`: more is done in each.
 * Stops when `off` says so, and resolves to whether it came to the end.
 */
export async function inTurns(work: Iterable<unknown>, o: { ready: () => Promise<void>; off: () => boolean; awaited: () => boolean }, frame = nextFrame) {
  const left = work[Symbol.iterator]();
  let last = performance.now();
  for (;;) {
    const at = await frame();
    await o.ready();
    if (o.off()) return false;
    const until = performance.now() + Math.min(TURN_MOST, Math.max(o.awaited() ? TURN_AWAITED : TURN, (at - last) * OF_FRAME));
    last = at;
    do {
      if (left.next().done) return true;
    } while (performance.now() < until);
  }
}
