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

  it("go to one side of it, at their height, in the road's order", () => {
    const row: Mark[] = [130, 114, 98, 82].map((y, i) => ({ x: 302 + i, y, r: 18 }));
    expect(row.some(covers)).toBe(true);
    const { markers, side } = clearKappa(row, at, 600);
    expect(side).toBe(1);
    expect(markers.some(covers)).toBe(false);
    expect(markers.map((o) => o.y)).toEqual(row.map((o) => o.y));
    markers.slice(1).forEach((o, i) => expect(gap(o, 0, { ...markers[i], r: 0 })).toBeGreaterThanOrEqual(16));
  });

  it("stay where they are when clear of it", () => {
    const clear: Mark[] = [{ x: 300, y: 181, r: 18 }, { x: 350, y: 130, r: 18 }, { x: 260, y: 90, r: 18 }];
    expect(clearKappa(clear, at, 600)).toEqual({ markers: clear, side: 0 });
  });

  it("stay inside the frame, and on the side they took", () => {
    expect(clearKappa([{ x: 575, y: 110, r: 18 }], { ...at, x: 570 }, 600).side).toBe(-1);
    const o = [{ x: 303, y: 110, r: 18 }];
    expect(clearKappa(o, at, 600).side).toBe(1);
    expect(clearKappa(o, at, 600, -1).side).toBe(-1);
  });

  // Square 16 of Tanuki's Market with letters at 130% (review of #838): 17 went right, onto 18.
  it("take the ones in their way along, so that no two overlap more than before", () => {
    for (const side of [1, -1] as const) {
      const row: Mark[] = [{ x: 300 - side * 6, y: 104, r: 23.5 }, { x: 300 + side * 26, y: 90, r: 23.5 }, { x: 300 + side * 60, y: 84, r: 23.5 }];
      for (const last of [0, 1, -1]) {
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
      const { markers } = clearKappa([{ x: 296, y: 110, r: 23.5 }, { x: 296 + dx, y: 110, r: 23.5 }], at, 600, 1);
      expect(markers[1].x - markers[0].x).toBeGreaterThanOrEqual(least - 0.01);
    }
  });

  it("keep to their side though one pushed along leaves the frame", () => {
    const row: Mark[] = [0, 1, 2, 3].map((i) => ({ x: 302 + i * 30, y: 110, r: 18 }));
    expect(clearKappa(row, at, 420).side).toBe(-1);
    expect(clearKappa(row, at, 420, 1).side).toBe(1);
  });

  it("keep to their side as the kappa walks past, however far that is, until none is in the way", () => {
    let side = 0;
    const sides = new Set<number>();
    for (let x = 360; x >= 240; x--) {
      side = clearKappa([{ x: 300, y: 108, r: 18 }], { ...at, x }, 600, side).side;
      sides.add(side);
    }
    expect([...sides]).toEqual([0, -1]);
    expect(clearKappa([{ x: 400, y: 108, r: 18 }], at, 600, side).side).toBe(0);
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
});
