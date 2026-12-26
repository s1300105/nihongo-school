import { describe, expect, it } from "vitest";
import { BOX, makeBoxes, type BoxInput } from "./boxes";

/** A student who has finished `n` places of three items each, nine places to a town. */
const boxes = (n: number, over: Partial<BoxInput> = {}, held: Record<string, Partial<{ due_at: string; last_review_at: string; missed_right: number; missed_on: string }>> = {}) => {
  const codes = Array.from({ length: n * 3 }, (_, i) => `V${String(i).padStart(4, "0")}`);
  const at = new Map(codes.map((c, i) => [c, { seq: 1 + Math.floor(i / 3), town: 1 + Math.floor(i / 27) }]));
  const memory = new Map(codes.map((c) => [c, { due_at: "2027-01-01T00:00:00Z", last_review_at: "2026-12-01T00:00:00Z", ...held[c] }]));
  return makeBoxes({ codes, at, memory, due: new Set(), finished: new Set(Array.from({ length: n }, (_, i) => i + 1)), turn: 0, ...over });
};
const seqOf = (c: string) => 1 + Math.floor(Number(c.slice(1)) / 3);
const townOf = (c: string) => 1 + Math.floor(Number(c.slice(1)) / 27);

describe("the boxes of Kappa's notebook", () => {
  it("lately: the last five places finished, and the one the student is in; long ago: the towns before", () => {
    const b = boxes(30);
    expect(b.recent.map((g) => seqOf(g[0]))).toEqual([26, 27, 28, 29, 30]);
    expect(b.past.map((g) => townOf(g[0]))).toEqual([1, 2, 3]);
    expect(b.past.flat().every((c) => seqOf(c) <= 25)).toBe(true);
    const inTheNext = boxes(30, { finished: new Set(Array.from({ length: 29 }, (_, i) => i + 1)) });
    expect(inTheNext.recent.map((g) => seqOf(g[0]))).toEqual([25, 26, 27, 28, 29, 30]);
  });
  it("has nothing of long ago in the first five places", () => {
    expect(boxes(5).past).toEqual([]);
    expect(boxes(5).recent).toHaveLength(5);
  });
  it("lets every town have its turn within two reviews, though there are eight", () => {
    const asked = [6, 7].flatMap((turn) => boxes(77, { turn }).past.slice(0, BOX.past).map((g) => townOf(g[0])));
    expect(new Set(asked).size).toBe(8);
  });
  it("puts what has been due longest first, then what was not met for longest, each from another place of the town", () => {
    const b = boxes(30, { due: new Set(["V0001", "V0002", "V0010"]) }, { V0001: { due_at: "2026-12-02T00:00:00Z" }, V0002: { due_at: "2026-12-03T00:00:00Z" }, V0010: { due_at: "2026-12-04T00:00:00Z" }, V0020: { last_review_at: "2026-11-01T00:00:00Z" } });
    expect(b.past[0].slice(0, 4)).toEqual(["V0001", "V0010", "V0002", "V0020"]);
  });
  it("keeps what was missed in its own box: the gate's first, then the longest waiting", () => {
    const b = boxes(30, { first: new Set(["V0050"]) }, { V0003: { missed_right: 1, missed_on: "2026-12-05" }, V0080: { missed_right: 0, missed_on: "2026-12-04" } });
    expect(b.missed).toEqual(["V0050", "V0080", "V0003"]);
    expect([...b.recent, ...b.past].flat()).not.toEqual(expect.arrayContaining(["V0003"]));
  });
});
