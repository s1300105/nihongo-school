import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasBeenIn, rememberTown } from "./region";

describe("the towns a student has been in", () => {
  let kept: Map<string, string>;
  beforeEach(() => {
    kept = new Map();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("are new until seen here, for that student only", () => {
    expect(hasBeenIn("a", "n5-market")).toBe(false);
    rememberTown("a", "n5-market");
    rememberTown("a", "n5-pond");
    rememberTown("a", "n5-market");
    expect(hasBeenIn("a", "n5-market")).toBe(true);
    expect(hasBeenIn("a", "n5-pond")).toBe(true);
    expect(hasBeenIn("a", "n5-shrine")).toBe(false);
    expect(hasBeenIn("b", "n5-market")).toBe(false);
  });

  it("are known from the lessons done on another device", () => {
    expect(hasBeenIn("a", "n5-market", ["n5-pond", "n5-market"])).toBe(true);
  });

  it("does not mind what it cannot read", () => {
    kept.set("journey-been:a", "{oops");
    expect(hasBeenIn("a", "n5-market")).toBe(false);
    rememberTown("a", "n5-market");
    expect(hasBeenIn("a", "n5-market")).toBe(true);
  });
});
