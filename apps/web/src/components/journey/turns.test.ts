import { afterEach, describe, expect, it, vi } from "vitest";
import { inTurns } from "./turns";

/** Runs `n` jobs of `cost` ms with frames `gap` ms apart; returns how many were done in each frame. */
async function run(n: number, cost: number, gap: number, { off = () => false, awaited = () => false }: { off?: () => boolean; awaited?: () => boolean } = {}) {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const frames: number[] = [];
  function* work() {
    for (let i = 0; i < n; i++) {
      now += cost;
      frames[frames.length - 1]++;
      yield;
    }
  }
  let at = 0;
  const all = await inTurns(work(), { ready: async () => {}, off, awaited }, async () => {
    frames.push(0);
    return (at += gap);
  });
  return { all, frames: frames.filter((k) => k > 0) };
}

describe("inTurns", () => {
  afterEach(() => vi.restoreAllMocks());

  it("does a few jobs in each frame, and all of them in the end", async () => {
    expect(await run(10, 3, 16)).toEqual({ all: true, frames: [3, 3, 3, 1] });
  });
  it("does one that takes long in a frame of its own", async () => {
    expect((await run(3, 30, 16)).frames).toEqual([1, 1, 1]);
  });
  it("does more in a frame where the frames are long", async () => {
    expect((await run(20, 3, 100)).frames).toEqual([10, 10]);
  });
  it("does more in each when someone waits for it", async () => {
    expect((await run(10, 3, 16, { awaited: () => true })).frames).toEqual([8, 2]);
  });
  it("stops when it is called off", async () => {
    expect(await run(5, 1, 16, { off: () => true })).toEqual({ all: false, frames: [] });
  });
});
