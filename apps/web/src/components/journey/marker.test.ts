import { describe, expect, it } from "vitest";
import { type Mark, overHead } from "./marker";

const gap = (a: { x: number; y: number }, r: number, o: Mark) => Math.hypot(a.x - o.x, a.y - o.y) - r - o.r;

describe("the marker over the kappa's head (docs/依頼/app/2026-12-24_assetsからapp_地図の丸い印を河童の頭から離す.md)", () => {
  it("clears the head, and stays where the map has it when that is higher", () => {
    expect(overHead({ x: 100, y: 90, r: 30 }, 100, [], 600)).toEqual({ x: 100, y: 64, side: 0 });
    expect(overHead({ x: 100, y: 40, r: 30 }, 100, [], 600)).toEqual({ x: 100, y: 40, side: 0 });
  });

  it("goes to the nearer side of a marker in the way, and past the next one too", () => {
    const near: Mark = { x: 110, y: 60, r: 24 };
    const a = overHead({ x: 100, y: 90, r: 30 }, 100, [near], 600);
    expect(a.side).toBe(-1);
    expect(gap(a, 30, near)).toBeGreaterThanOrEqual(3.99);
    const next: Mark = { x: 40, y: 60, r: 24 };
    const b = overHead({ x: 300, y: 90, r: 30 }, 100, [{ ...near, x: 310 }, { ...next, x: 240 }], 600);
    for (const o of [{ ...near, x: 310 }, { ...next, x: 240 }]) expect(gap(b, 30, o)).toBeGreaterThanOrEqual(3.99);
  });

  it("stays inside the frame, and on the side it took", () => {
    expect(overHead({ x: 40, y: 90, r: 30 }, 100, [{ x: 45, y: 64, r: 24 }], 600).side).toBe(1);
    const other = { x: 302, y: 64, r: 24 };
    expect(overHead({ x: 300, y: 90, r: 30 }, 100, [other], 600).side).toBe(-1);
    expect(overHead({ x: 300, y: 90, r: 30 }, 100, [other], 600, 1).side).toBe(1);
  });
});
