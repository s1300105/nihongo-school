import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adapt, type Quality, savedQuality } from "./look";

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
