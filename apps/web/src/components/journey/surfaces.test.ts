import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { painting, SURFACES, type SurfaceName } from "./paint";

/** Stands in for the browser's worker: paints at once, answers a moment later (or breaks). */
class FakeWorker {
  static made: FakeWorker[] = [];
  static breaks = false;
  static silent = new Set<SurfaceName>();
  onmessage?: (e: unknown) => void;
  onerror?: () => void;
  asked: SurfaceName[] = [];
  ended = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(name: SurfaceName) {
    this.asked.push(name);
    if (FakeWorker.silent.has(name)) return;
    const steps = painting(SURFACES[name]);
    let step = steps.next();
    while (!step.done) step = steps.next();
    const pixels = step.value;
    setTimeout(() => (this.ended ? null : FakeWorker.breaks ? this.onerror?.() : this.onmessage?.({ data: { name, pixels } })));
  }
  terminate() {
    this.ended = true;
  }
}

const steps = (g: Generator<void, void>) => [...g].length;

describe("the surfaces painted by the worker", () => {
  beforeEach(() => {
    vi.resetModules(); // (each time as on a page just opened)
    FakeWorker.made = [];
    FakeWorker.breaks = false;
    FakeWorker.silent.clear();
    vi.stubGlobal("Worker", FakeWorker);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("are ready when a file that needs them is put on the map, each asked for once", async () => {
    const { bakeFor, paintFor } = await import("./surfaces");
    await Promise.all([paintFor(["wood", "timber", "shore_foam", "ground"]), paintFor(["wood"])]);
    expect(FakeWorker.made.map((w) => w.asked)).toEqual([["planks", "foam"]]);
    expect(FakeWorker.made[0].ended).toBe(true);
    expect(["wood", "timber", "shore_foam", "ground"].map((m) => steps(bakeFor(m)))).toEqual([0, 0, 0, 0]);
    await paintFor(["wood"]);
    expect(FakeWorker.made).toHaveLength(1);
  });

  it("are left to the page when the worker breaks, or there is none", async () => {
    FakeWorker.breaks = true;
    const first = await import("./surfaces");
    await first.paintFor(["wood", "stone"]);
    await first.paintFor(["shoji"]);
    expect(FakeWorker.made).toHaveLength(1);
    expect(steps(first.bakeFor("stone"))).toBeGreaterThan(0);
    expect(steps(first.bakeFor("stone"))).toBe(0);

    vi.resetModules();
    vi.stubGlobal("Worker", undefined);
    const second = await import("./surfaces");
    await second.paintFor(["shoji"]);
    expect(steps(second.bakeFor("shoji"))).toBeGreaterThan(0);
  });

  it("do not hold up a journey: what the worker has not painted by then is left to the page", async () => {
    // The clock is the test's own: painting takes as long as it takes on a busy machine, and must not eat the 60 ms.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    FakeWorker.silent.add("sheet");
    const { bakeFor, paintBy, paintFor } = await import("./surfaces");
    const state = { early: false, late: false };
    const early = paintFor(["cascade", "wood"]).then(() => (state.early = true));
    const end = paintBy(60);
    await vi.advanceTimersByTimeAsync(30);
    expect(state.early).toBe(false); // (it still has time)
    await vi.advanceTimersByTimeAsync(30);
    await early;
    await paintFor(["cascade"]); // a file that comes in after that does not wait at all
    expect(steps(bakeFor("wood"))).toBe(0);
    expect(steps(bakeFor("cascade"))).toBeGreaterThan(0);
    end();
    FakeWorker.silent.add("foam");
    void paintFor(["shore_foam"]).then(() => (state.late = true));
    await vi.advanceTimersByTimeAsync(30);
    expect(state.late).toBe(false); // the next one waits for the worker again
  });
});
