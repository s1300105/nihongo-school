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

/** The room between the kappa and the marker of another square. */
const FROM_KAPPA = 2;

/**
 * Moves the markers that would cover the kappa (as round as it is tall, with its arms) off it, each no further than it
 * takes: where the squares of a place follow the road away from you, the next ones stand right behind the kappa. Each
 * keeps its height and goes to the side it is on, or to the other where the frame has no room for it, and stays on that
 * side (`lastSides`, by marker: 0 for one that was not in the way) until it is out of the way: else it would jump over
 * the kappa as it walks. One in their way goes on ahead of them, so that no two overlap more than on the road.
 * `rooms` is how far each has to be from the kappa's middle, across.
 */
export function clearKappa<M extends Mark>(
  markers: readonly M[],
  { x, head, feet }: { x: number; head: number; feet: number },
  width: number,
  lastSides: readonly (number | undefined)[] = [],
): { markers: M[]; sides: number[]; rooms: number[] } {
  const r = Math.max(0, feet - head) / 2;
  const y = head + r;
  /** How far across from a point one has to be, `dy` above or below it, to be `need` away. */
  const across = (need: number, dy: number) => (Math.abs(dy) < need ? Math.sqrt(need * need - dy * dy) : 0);
  const rooms = markers.map((m) => across(m.r + r + FROM_KAPPA, m.y - y));
  const sideOf = (m: Mark) => (m.x >= x ? 1 : -1);
  const sides = markers.map((m, i) => {
    if (Math.abs(m.x - x) >= rooms[i]) return 0;
    const inside = (side: number) => x + side * rooms[i] >= m.r && x + side * rooms[i] <= width - m.r;
    return lastSides[i] || (inside(sideOf(m)) || !inside(-sideOf(m)) ? sideOf(m) : -sideOf(m));
  });
  const xs = markers.map((m) => m.x);
  for (const side of [1, -1]) {
    // (past the kappa, then past each one before it, the nearest first)
    const settled: number[] = [];
    const here = markers.map((_, k) => k).filter((k) => (sides[k] || sideOf(markers[k])) === side);
    for (const i of here.sort((a, b) => side * (markers[a].x - markers[b].x))) {
      const m = markers[i];
      if (side * (xs[i] - x) < rooms[i]) xs[i] = x + side * rooms[i];
      for (const k of settled.sort((a, b) => side * (xs[a] - xs[b]))) {
        const o = markers[k];
        const apart = across(Math.min(Math.hypot(o.x - m.x, o.y - m.y), o.r + m.r), o.y - m.y);
        if (Math.abs(xs[i] - xs[k]) < apart) xs[i] = xs[k] + side * apart;
      }
      settled.push(i);
    }
  }
  return { markers: markers.map((m, i) => (xs[i] === m.x ? m : { ...m, x: xs[i] })), sides, rooms };
}

/** How fast a marker glides to where it makes way: most of the way in a quarter of a second. */
const GLIDE = 8;
/** And how fast it gets off the kappa at least, in pixels a second. */
const OFF_KAPPA = 240;

/** How far aside a marker is drawn, `dt` seconds after it was `from` aside, on its way to `to` (at once when it was not
 * drawn before). `short` is how much further out (its sign the side) it still has to go to be off the kappa, seen from
 * where the glide takes it. */
export function glide(from: number | undefined, to: number, dt: number, short: (aside: number) => number = () => 0): number {
  if (from === undefined || Math.abs(to - from) < 0.3) return to;
  const at = to + (from - to) * Math.exp(-GLIDE * dt);
  const more = short(at);
  return at + Math.sign(more) * Math.min(Math.abs(more), OFF_KAPPA * dt);
}
