import { describe, expect, it } from "vitest";
import { clearHead, type Mark, overHead } from "./marker";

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

describe("the markers of the squares behind the kappa's head (app-108)", () => {
  const at = { x: 300, head: 100, feet: 160 };
  const covers = (o: Mark) => Math.hypot(o.x - 300, o.y - 116) < o.r + 16;

  it("go to one side of it, at their height, in the road's order", () => {
    const row: Mark[] = [130, 114, 98, 82].map((y, i) => ({ x: 302 + i, y, r: 18 }));
    expect(row.some(covers)).toBe(true);
    const { markers, side } = clearHead(row, at, 600);
    expect(side).toBe(1);
    expect(markers.some(covers)).toBe(false);
    expect(markers.map((o) => o.y)).toEqual(row.map((o) => o.y));
    markers.slice(1).forEach((o, i) => expect(gap(o, 0, { ...markers[i], r: 0 })).toBeGreaterThanOrEqual(16));
  });

  it("stay where they are when clear of the head, over its feet too", () => {
    const clear: Mark[] = [{ x: 300, y: 165, r: 18 }, { x: 340, y: 116, r: 18 }];
    expect(clearHead(clear, at, 600)).toEqual({ markers: clear, side: 0 });
  });

  it("stay inside the frame, and on the side they took", () => {
    expect(clearHead([{ x: 575, y: 110, r: 18 }], { ...at, x: 570 }, 600).side).toBe(-1);
    const o = [{ x: 303, y: 110, r: 18 }];
    expect(clearHead(o, at, 600).side).toBe(1);
    expect(clearHead(o, at, 600, -1).side).toBe(-1);
  });
});
