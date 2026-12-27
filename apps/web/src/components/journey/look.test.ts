import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adapt, pixelRatio, type Quality, savedQuality, startUp } from "./look";

const DAY = 24 * 60 * 60 * 1000;

/** Runs one visit whose frames take these seconds, and gives the quality it ends with. */
function visit(frame: (i: number) => number) {
  let quality: Quality = savedQuality();
  const watch = adapt(quality, (q) => (quality = q));
  for (let i = 0; i < 100; i++) watch(frame(i));
  return quality;
}

describe("the map's quality", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => kept.get(k) ?? null,
        setItem: (k: string, v: string) => void kept.set(k, v),
        removeItem: (k: string) => void kept.delete(k),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("starts high and stays there on a fast device", () => {
    expect(visit(() => 0.016)).toBe("high");
    expect(savedQuality()).toBe("high");
  });

  it("opens the next visit at what a slow device stepped down to", () => {
    expect(visit(() => 0.035)).toBe("medium");
    expect(savedQuality()).toBe("medium");
    expect(visit(() => 0.016)).toBe("medium"); // (fast at medium says nothing about high)
    expect(visit(() => 0.08)).toBe("low");
    expect(savedQuality()).toBe("low");
  });

  it("tries high again after a few days", () => {
    visit(() => 0.08);
    expect(savedQuality(Date.now() + 2 * DAY)).toBe("low");
    expect(savedQuality(Date.now() + 4 * DAY)).toBe("high");
  });

  it("does not step down for one hitch", () => {
    expect(visit((i) => (i === 50 ? 1.5 : 0.016))).toBe("high");
  });

  it("judges a very slow device by fewer frames", () => {
    let quality: Quality = "high";
    const watch = adapt("high", (q) => (quality = q));
    for (let i = 0; i < 16; i++) watch(0.25);
    expect(quality).toBe("low");
    expect(savedQuality()).toBe("low");
  });

  it("remembers a guess of slow only once low is slow too", () => {
    let quality: Quality = "low";
    const slow = adapt("low", (q) => (quality = q), true);
    for (let i = 0; i < 90; i++) slow(0.03);
    expect([quality, savedQuality()]).toEqual(["low", "low"]);
    window.localStorage.removeItem("map-quality");
    const busy = adapt("low", (q) => (quality = q), true);
    for (let i = 0; i < 90; i++) busy(0.016);
    expect([quality, savedQuality()]).toEqual(["high", "high"]);
  });

  it("works when storage is blocked", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("blocked");
      },
    });
    expect(visit(() => 0.08)).toBe("low");
    expect(savedQuality()).toBe("high");
  });
});

describe("the first frames", () => {
  const judge = (times: number[]) => {
    const said: boolean[] = [];
    const first = startUp((slow) => said.push(slow));
    times.forEach(first);
    return said;
  };

  it("finds a device that draws far too slowly", () => {
    expect(judge([0.02, 0.9, 0.25, 0.3, 0.3, 0.3])).toEqual([true]);
  });

  it("is not misled by getting ready, the first drawing or one hitch", () => {
    expect(judge([1.2, 0.8, 0.016, 0.3, 0.3])).toEqual([false]);
    expect(judge([1.2, 0.8, 0.3, 0.016, 0.3])).toEqual([false]);
  });
});

describe("pixelRatio", () => {
  it("keeps the screen's own points, up to two to a pixel, on a map of the usual size", () => {
    expect(pixelRatio(1, 604, 556, false)).toBe(1);
    expect(pixelRatio(2, 604, 556, false)).toBe(2);
    expect(pixelRatio(3, 390, 520, false)).toBe(2); // a phone
  });
  it("draws a large map on a fine screen with no more points than the limit, and never under one to a pixel", () => {
    const r = pixelRatio(2, 1240, 760, false);
    expect(r).toBeGreaterThan(1.4);
    expect(1240 * 760 * r * r).toBeLessThanOrEqual(2_000_001);
    expect(pixelRatio(2, 2400, 1300, false)).toBe(1);
    expect(pixelRatio(0.8, 2400, 1300, false)).toBe(0.8); // zoomed out
  });
  it("leaves the journey as it is", () => {
    expect(pixelRatio(2, 1850, 930, true)).toBe(2);
  });
});
