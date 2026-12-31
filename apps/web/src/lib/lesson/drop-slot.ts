/** Where a dragged word tile drops in the line of "build the sentence". */
export type Size = { w: number; h: number };

/**
 * The place (0 = first … others.length = last) whose slot is nearest to the dragged tile. `others` are the line's
 * other tiles in order, laid out as the line lays them out: wrapping at `width`, `gap` apart, centered in their row.
 * (x, y) is the dragged tile's top left corner, from the top left of the line's content.
 *
 * It is worked out from the sizes alone, not from where the tiles are on the screen now: the gap that shows the
 * place moves them, so reading them back would make the place depend on the way the tile came, or flicker.
 */
export function dropSlot(tile: Size, others: Size[], width: number, gap: number, x: number, y: number): number {
  let best = 0;
  let least = Infinity;
  for (let k = 0; k <= others.length; k++) {
    const spots = [slot([...others.slice(0, k), tile, ...others.slice(k)], k, width, gap)];
    // A tile too wide for the end of a row drops at the start of the next one, and then two places can look the
    // same. Held at the end of the row, right after the tile before it, it means that place too.
    if (k > 0 && spots[0].x === 0) {
      const before = slot(others, k - 1, width, gap);
      spots.push({ x: before.x + others[k - 1].w + gap, y: before.y + (others[k - 1].h - tile.h) / 2 });
    }
    // (the row counts for more: rows are low and tiles are wide)
    const far = Math.min(...spots.map((s) => Math.hypot(s.x - x, 3 * (s.y - y))));
    // (of two places that look the same, the later one: it leaves the row before it full; a pixel or so is rounding)
    if (far <= least + 2) {
      least = Math.min(least, far);
      best = k;
    }
  }
  return best;
}

/** The top left corner of item k in a wrapping row of items. */
function slot(items: Size[], k: number, width: number, gap: number): { x: number; y: number } {
  let top = 0;
  let start = 0;
  while (start < items.length) {
    let end = start;
    let w = 0;
    let h = 0;
    while (end < items.length && (end === start || w + gap + items[end].w <= width)) {
      w += (end === start ? 0 : gap) + items[end].w;
      h = Math.max(h, items[end].h);
      end++;
    }
    if (k < end) {
      const x = items.slice(start, k).reduce((n, i) => n + i.w + gap, 0);
      return { x, y: top + (h - items[k].h) / 2 };
    }
    top += h + gap;
    start = end;
  }
  return { x: 0, y: top };
}
