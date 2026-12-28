import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { painting, SURFACES, type SurfaceName } from "./paint";

/** Stands in for the browser's worker: paints at once, answers a moment later (or breaks). */
class FakeWorker {
  static made: FakeWorker[] = [];
  static breaks = false;
  onmessage?: (e: unknown) => void;
  onerror?: () => void;
  asked: SurfaceName[] = [];
  ended = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(name: SurfaceName) {
    this.asked.push(name);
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
    vi.stubGlobal("Worker", FakeWorker);
  });
  afterEach(() => vi.unstubAllGlobals());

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
});
