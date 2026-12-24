/** A round marker on the map as it is drawn: its middle and its radius, in pixels. */
export type Mark = { x: number; y: number; r: number };

/** The room between the marker over the kappa and its head, and between two markers. */
const OVER_HEAD = 6;
const APART = 4;

/**
 * Where the marker of the square the kappa stands on goes: over its head, clear of it at any size of letters or
 * screen, and to the side when another marker is there (the side last taken, while it is as good). `at` is its place
 * by the map, `head` the top of the kappa's head, `width` the frame's.
 */
export function overHead(at: Mark, head: number, others: readonly Mark[], width: number, lastSide = 0): { x: number; y: number; side: number } {
  const y = Math.min(at.y, head - OVER_HEAD - at.r);
  // Going one way, past every marker in the way.
  const past = (side: 1 | -1) => {
    let x = at.x;
    for (const o of [...others].sort((a, b) => side * (a.x - b.x))) {
      const need = at.r + o.r + APART;
      const dy = Math.abs(o.y - y);
      if (dy >= need) continue;
      const clear = Math.sqrt(need * need - dy * dy);
      if (Math.abs(o.x - x) < clear) x = o.x + side * clear;
    }
    return x;
  };
  const ways = ([1, -1] as const).map((side) => ({ side, x: past(side) }));
  if (ways.every((w) => w.x === at.x)) return { x: at.x, y, side: 0 };
  const inside = (x: number) => x >= at.r && x <= width - at.r;
  // (a little in favour of the side it is on, or it would jump from one to the other as the view moves)
  const cost = (w: (typeof ways)[number]) => Math.abs(w.x - at.x) * (w.side === lastSide ? 0.6 : 1) + (inside(w.x) ? 0 : 1000);
  const best = cost(ways[0]) <= cost(ways[1]) ? ways[0] : ways[1];
  return { x: best.x, y, side: best.side };
}
