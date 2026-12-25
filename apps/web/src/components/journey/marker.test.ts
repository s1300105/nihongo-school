import { describe, expect, it } from "vitest";
import { clearKappa, glide, type Mark, overHead } from "./marker";

const gap = (a: { x: number; y: number }, r: number, o: Mark) => Math.hypot(a.x - o.x, a.y - o.y) - r - o.r;

const kappa = { head: 100, feet: 160 };

describe("the marker over the kappa's head (docs/依頼/app/2026-12-24_assetsからapp_地図の丸い印を河童の頭から離す.md)", () => {
  it("clears the head, and stays where the map has it when that is higher", () => {
    expect(overHead({ x: 100, y: 90, r: 30 }, kappa, [], 600)).toEqual({ x: 100, y: 64, side: 0 });
    expect(overHead({ x: 100, y: 50, r: 30 }, kappa, [], 600)).toEqual({ x: 100, y: 50, side: 0 });
  });

  it("goes to the nearer side of a marker in the way, and past the next one too", () => {
    const near: Mark = { x: 110, y: 60, r: 24 };
    const a = overHead({ x: 100, y: 90, r: 30 }, kappa, [near], 600);
    expect(a.side).toBe(-1);
    expect(gap(a, 30, near)).toBeGreaterThanOrEqual(3.99);
    const next: Mark = { x: 40, y: 60, r: 24 };
    const b = overHead({ x: 300, y: 90, r: 30 }, kappa, [{ ...near, x: 310 }, { ...next, x: 240 }], 600);
    for (const o of [{ ...near, x: 310 }, { ...next, x: 240 }]) expect(gap(b, 30, o)).toBeGreaterThanOrEqual(3.99);
  });

  it("stays inside the frame, and on the side it took", () => {
    expect(overHead({ x: 40, y: 90, r: 30 }, kappa, [{ x: 45, y: 64, r: 24 }], 600).side).toBe(1);
    const other = { x: 302, y: 64, r: 24 };
    expect(overHead({ x: 300, y: 90, r: 30 }, kappa, [other], 600).side).toBe(-1);
    expect(overHead({ x: 300, y: 90, r: 30 }, kappa, [other], 600, 1).side).toBe(1);
  });

  it("goes beside the kappa when there is no room over its head, and not out of the frame's top", () => {
    const low = { head: 60, feet: 160 };
    const a = overHead({ x: 300, y: 20, r: 39 }, low, [], 600);
    expect(a.y).toBe(51);
    expect(a.side).not.toBe(0);
    expect(gap(a, 39, { x: 300, y: 110, r: 50 })).toBeGreaterThanOrEqual(3.99);
    // (out of the frame itself: the map puts it at the edge)
    expect(overHead({ x: 300, y: -90, r: 39 }, { head: -40, feet: 60 }, [], 600).side).toBe(0);
  });
});

describe("the markers of the squares behind the kappa (app-108, app-119)", () => {
  const at = { x: 300, head: 100, feet: 160 };
  const covers = (o: Mark) => Math.hypot(o.x - 300, o.y - 130) < o.r + 30;

  // Tanuki's Market held sideways, square 20: the marks on both sides covered its arms and leaves.
  it("go off its arms, each to its own height", () => {
    const { markers } = clearKappa([{ x: 262, y: 120, r: 18 }], at, 600);
    expect(markers.some(covers)).toBe(false);
    expect(markers[0]).toMatchObject({ y: 120, r: 18 });
    expect(262 - markers[0].x).toBeLessThan(12);
  });

  it("go to the side they are on, at their height, in the road's order", () => {
    const row: Mark[] = [130, 114, 98, 82].map((y, i) => ({ x: 302 + i, y, r: 18 }));
    expect(row.some(covers)).toBe(true);
    const { markers, sides } = clearKappa(row, at, 600);
    expect(sides[0]).toBe(1);
    expect(markers.some(covers)).toBe(false);
    expect(markers.map((o) => o.y)).toEqual(row.map((o) => o.y));
    markers.slice(1).forEach((o, i) => expect(gap(o, 0, { ...markers[i], r: 0 })).toBeGreaterThanOrEqual(16));
  });

  it("stay where they are when clear of it", () => {
    const clear: Mark[] = [{ x: 300, y: 181, r: 18 }, { x: 350, y: 130, r: 18 }, { x: 260, y: 90, r: 18 }];
    expect(clearKappa(clear, at, 600)).toMatchObject({ markers: clear, sides: [0, 0, 0] });
  });

  it("stay inside the frame, and on the side they took", () => {
    expect(clearKappa([{ x: 575, y: 110, r: 18 }], { ...at, x: 570 }, 600).sides).toEqual([-1]);
    const o = [{ x: 303, y: 110, r: 18 }];
    expect(clearKappa(o, at, 600).sides).toEqual([1]);
    expect(clearKappa(o, at, 600, [-1]).sides).toEqual([-1]);
  });

  // Square 16 of Tanuki's Market with letters at 130% (review of #838): 17 went right, onto 18.
  it("take the ones in their way along, so that no two overlap more than before", () => {
    for (const side of [1, -1] as const) {
      const row: Mark[] = [{ x: 300 - side * 6, y: 104, r: 23.5 }, { x: 300 + side * 26, y: 90, r: 23.5 }, { x: 300 + side * 60, y: 84, r: 23.5 }];
      for (const last of [[], [1, 1, 1], [-1, -1, -1]]) {
        const { markers } = clearKappa(row, at, 600, last);
        expect(markers.some(covers)).toBe(false);
        for (const [i, a] of markers.entries())
          for (const [j, b] of markers.entries())
            if (i < j) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(Math.min(Math.hypot(row[i].x - row[j].x, row[i].y - row[j].y), 47) - 0.01);
      }
    }
  });

  it("two side by side behind the head do not end up as one", () => {
    const { markers } = clearKappa([{ x: 295, y: 110, r: 18 }, { x: 315, y: 110, r: 18 }], at, 600);
    expect(Math.abs(markers[0].x - markers[1].x)).toBeGreaterThanOrEqual(19.99);
  });

  it("keep the room they had (35 px stays 35), and none is put over one that was clear of it", () => {
    for (const [dx, least] of [[35, 35], [55, 47]]) {
      const { markers } = clearKappa([{ x: 296, y: 110, r: 23.5 }, { x: 296 + dx, y: 110, r: 23.5 }], at, 600, [1, 1]);
      expect(markers[1].x - markers[0].x).toBeGreaterThanOrEqual(least - 0.01);
    }
  });

  it("on both sides of it go each to their own, and not across it", () => {
    const { markers, sides } = clearKappa([{ x: 290, y: 112, r: 18 }, { x: 312, y: 104, r: 18 }], at, 600);
    expect(sides).toEqual([-1, 1]);
    expect(markers[0].x).toBeLessThan(300);
    expect(markers[1].x).toBeGreaterThan(300);
    expect(markers.some(covers)).toBe(false);
  });

  it("keep to their side as the kappa walks past, however far that is, until none is in the way", () => {
    let side = 0;
    const sides = new Set<number>();
    for (let x = 360; x >= 240; x--) {
      side = clearKappa([{ x: 300, y: 108, r: 18 }], { ...at, x }, 600, [side]).sides[0];
      sides.add(side);
    }
    expect([...sides]).toEqual([0, -1]);
    expect(clearKappa([{ x: 400, y: 108, r: 18 }], at, 600, [side]).sides).toEqual([0]);
  });

  // Tanuki's Market, portrait at 130%, walking from square 16 to 15 (third review of #838): 17 was put right of 16 in one
  // frame and left of it in the next, 33 px apart.
  it("glide, when the place to make way to changes from one frame to the next", () => {
    const first = 225.73 - 179.77;
    const next = 192.79 - 179.67;
    let now = glide(undefined, first, 0.017);
    expect(now).toBe(first);
    const steps: number[] = [];
    for (let i = 0; i < 60; i++) {
      const was = now;
      now = glide(was, next, 0.017);
      steps.push(Math.abs(now - was));
    }
    expect(Math.max(...steps)).toBeLessThan(6);
    expect(now).toBe(next);
  });

  // Tanuki's Market, portrait 375 wide at 130%, walking from square 18 to 17 (review of #948): 17, behind the kappa a
  // little left of it, was drawn from x = 46 to 149 within some frames, across the kappa at 152, as 18 left the frame.
  it("never cross the kappa as it walks by, nor cover it", () => {
    const now = { asides: [0, 0], ways: [undefined, undefined] as (number | undefined)[] };
    const seen: number[][] = [];
    for (let f = 0; f <= 120; f++) {
      const t = f / 120;
      const kappa = { x: 152, head: 158, feet: 226 };
      const row: Mark[] = [{ x: 126 + 14 * t, y: 120 + 66 * t, r: 23.5 }, { x: 118 + 6 * t, y: 76 + 60 * t, r: 23.5 }];
      const { markers, sides, rooms } = clearKappa(row, kappa, 375, now.asides);
      row.forEach((m, i) => {
        now.ways[i] = glide(now.ways[i], markers[i].x - m.x, 1 / 60, (aside) => {
          const out = sides[i] * (m.x + aside - kappa.x);
          return out > 0 && out < rooms[i] ? sides[i] * (rooms[i] - out) : 0;
        });
      });
      now.asides = sides;
      const drawn = row.map((m, i) => m.x + now.ways[i]!);
      drawn.forEach((x, i) => {
        expect(x).toBeLessThan(kappa.x);
        expect(Math.hypot(x - kappa.x, row[i].y - 192) - row[i].r - 34).toBeGreaterThan(-1);
        if (f) expect(Math.abs(x - seen[f - 1][i])).toBeLessThan(5);
      });
      seen.push(drawn);
    }
  });
});
