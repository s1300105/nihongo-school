/** A round marker on the map as it is drawn: its middle and its radius, in pixels. */
export type Mark = { x: number; y: number; r: number };

/** The room between the marker over the kappa and its head, and between two markers. */
const OVER_HEAD = 6;
const APART = 4;
/** The room between a marker and the frame's top, at least. */
const FROM_TOP = 12;

/**
 * Where the marker of the square the kappa stands on goes: over its head, clear of it at any size of letters or
 * screen, and to the side when another marker is there (the side last taken, while it is as good). With no room over
 * the head (the map near, on a low screen) it goes beside the kappa. `at` is its place by the map, `head` and `feet`
 * the top and the bottom of the kappa, `width` the frame's.
 */
export function overHead(at: Mark, { head, feet }: { head: number; feet: number }, markers: readonly Mark[], width: number, lastSide = 0): { x: number; y: number; side: number } {
  const over = Math.min(at.y, head - OVER_HEAD - at.r);
  const top = at.r + FROM_TOP;
  // (a kappa outside the frame has its marker where it is: the map keeps that one at its edge)
  const low = over < top && head >= 0;
  const y = low ? top : over;
  const others = low ? [...markers, { x: at.x, y: (head + feet) / 2, r: (feet - head) / 2 }] : markers;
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

/** How much of the kappa, from the top, is its head (as a circle: the radius, as a share of its height). */
const HEAD = 0.27;
/** The room between the kappa's head and the marker of another square. */
const FROM_HEAD = 2;

/**
 * Moves the markers that would cover the kappa's head to one side of it, each no further than it takes: where the
 * squares of a set follow the road away from you, the next ones stand right behind the kappa. All go to the same side
 * (the one last taken, while it is as good) and keep their height, so they stay in the road's order, apart as before.
 */
export function clearHead<M extends Mark>(markers: readonly M[], { x, head, feet }: { x: number; head: number; feet: number }, width: number, lastSide = 0): { markers: M[]; side: number } {
  const r = Math.max(0, feet - head) * HEAD;
  const y = head + r;
  // For each marker, how far from the head's middle it has to be across, at its height (0: it is clear as it is).
  const needs = markers.map((m) => {
    const need = m.r + r + FROM_HEAD;
    const dy = Math.abs(m.y - y);
    const across = dy < need ? Math.sqrt(need * need - dy * dy) : 0;
    return Math.abs(m.x - x) < across ? across : 0;
  });
  if (needs.every((n) => n === 0)) return { markers: [...markers], side: 0 };
  const cost = (side: number) =>
    markers.reduce((sum, m, i) => {
      const to = x + side * needs[i];
      return needs[i] ? sum + Math.abs(to - m.x) + (to < m.r || to > width - m.r ? 1000 : 0) : sum;
    }, 0) * (side === lastSide ? 0.6 : 1);
  const side = cost(1) <= cost(-1) ? 1 : -1;
  return { markers: markers.map((m, i) => (needs[i] ? { ...m, x: x + side * needs[i] } : m)), side };
}
