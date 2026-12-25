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
 * squares of a set follow the road away from you, the next ones stand right behind the kappa. They keep their height,
 * and one in their way goes on ahead of them, so that no two overlap more than on the road. They all
 * go to the same side, and stay on it (`lastSide`) as long as there is one to move and room beside the head:
 * else they would jump over the head as the kappa walks.
 */
export function clearHead<M extends Mark>(markers: readonly M[], { x, head, feet }: { x: number; head: number; feet: number }, width: number, lastSide = 0): { markers: M[]; side: number } {
  const r = Math.max(0, feet - head) * HEAD;
  const y = head + r;
  /** How far across from a point one has to be, `dy` above or below it, to be `need` away. */
  const across = (need: number, dy: number) => (Math.abs(dy) < need ? Math.sqrt(need * need - dy * dy) : 0);
  const fromHead = markers.map((m) => across(m.r + r + FROM_HEAD, m.y - y));
  if (markers.every((m, i) => Math.abs(m.x - x) >= fromHead[i])) return { markers: [...markers], side: 0 };

  const going = (side: 1 | -1) => {
    const xs = markers.map((m) => m.x);
    const settled: number[] = [];
    for (const i of markers.map((_, k) => k).sort((a, b) => side * (markers[a].x - markers[b].x))) {
      const m = markers[i];
      // (past the head, then past each one before it, the nearest first)
      if (Math.abs(xs[i] - x) < fromHead[i]) xs[i] = x + side * fromHead[i];
      for (const k of settled.sort((a, b) => side * (xs[a] - xs[b]))) {
        const o = markers[k];
        const apart = across(Math.min(Math.hypot(o.x - m.x, o.y - m.y), o.r + m.r), o.y - m.y);
        if (Math.abs(xs[i] - xs[k]) < apart) xs[i] = xs[k] + side * apart;
        if (Math.abs(xs[i] - x) < fromHead[i]) xs[i] = x + side * fromHead[i];
      }
      settled.push(i);
    }
    const inside = (at: number, m: Mark) => at >= m.r && at <= width - m.r;
    return {
      side,
      markers: markers.map((m, i) => (xs[i] === m.x ? m : { ...m, x: xs[i] })),
      // (once on a side, only those that would cover the head have to fit: one pushed along far off may leave the frame
      // sooner, rather than all of them jump to the other side)
      fits: markers.every((m, i) => inside(xs[i], m) || !inside(m.x, m) || (lastSide !== 0 && Math.abs(m.x - x) >= fromHead[i])),
      moved: markers.reduce((sum, m, i) => sum + Math.abs(xs[i] - m.x), 0),
    };
  };
  const [right, left] = [going(1), going(-1)];
  const [last, other] = lastSide === -1 ? [left, right] : [right, left];
  const best = last.fits === other.fits ? (lastSide !== 0 || last.moved <= other.moved ? last : other) : last.fits ? last : other;
  return { markers: best.markers, side: best.side };
}

/** How fast a marker glides to where it makes way: most of the way in a fifth of a second. */
const GLIDE = 10;

/** How far aside a marker is drawn, `dt` seconds after it was `from` aside, on its way to `to` (at once when it was not
 * drawn before). */
export function glide(from: number | undefined, to: number, dt: number): number {
  if (from === undefined || Math.abs(to - from) < 0.3) return to;
  return to + (from - to) * Math.exp(-GLIDE * dt);
}
