import { describe, expect, it } from "vitest";
import { currentPlace, placeStops, reachedTown, regionStates } from "./journey";

describe("placeStops", () => {
  const place = (number: number, done: number[] = [], hasContent = true) => ({
    id: `p${number}`, seq: 10 + number, town: 2, number, name: `Place ${number}`, hasContent, done,
  });

  it("opens the first unfinished place and its first unfinished lesson", () => {
    const places = [place(1, [1, 2, 3]), place(2, [1]), place(3)];
    const stops = placeStops(places, currentPlace(places));
    expect(stops.map((s) => s.state)).toEqual(["done", "current", "locked"]);
    expect(stops[1].lessons.map((l) => l.status)).toEqual(["done", "current", "locked"]);
    expect(stops[1].next).toBe("/place/p2?lesson=2");
    expect(stops[2].next).toBeNull();
  });

  it("skips places with nothing made yet", () => {
    const places = [place(1, [], false), place(2)];
    const stops = placeStops(places, currentPlace(places));
    expect(stops.map((s) => s.state)).toEqual(["soon", "current"]);
  });

  it("the trial opens every place with lessons", () => {
    const places = [place(1), place(2), place(3, [], false)];
    const stops = placeStops(places, currentPlace(places), { openAll: true });
    expect(stops.map((s) => s.state)).toEqual(["current", "open", "soon"]);
    expect(stops[1].lessons.every((l) => l.href)).toBe(true);
  });

  it("a done place can be practised again", () => {
    const places = [place(1, [1, 2, 3]), place(2)];
    const stops = placeStops(places, currentPlace(places));
    expect(stops[0].next).toBe("/place/p1?lesson=1");
    expect(stops[0].lessons[0].replay).toBe(true);
  });

  // review of #147: with every place done, the map went back to town 1 and the gate could not be reached.
  it("once every place is done, the last town is reached and all its stops are done (its way out open)", () => {
    const all = [1, 2, 8].flatMap((town) => [1, 2].map((n) => ({ id: `t${town}p${n}`, seq: town * 9 + n, town, number: n, name: "", hasContent: true, done: [1, 2, 3] })));
    expect(reachedTown(all)).toBe(8);
    const stops = placeStops(all.filter((p) => p.town === 8), currentPlace(all));
    expect(stops.every((x) => x.state === "done")).toBe(true);
    expect(reachedTown([place(1, [1]), place(2)])).toBe(2);
    expect(reachedTown([])).toBe(1);
  });
});

describe("regionStates", () => {
  it("puts a new student in N5, with the rest ahead", () => {
    expect(regionStates([])).toEqual(["current", "locked", "locked", "locked", "locked"]);
  });
  it("moves on once a region's gate is passed", () => {
    expect(regionStates(["n5"])).toEqual(["done", "current", "locked", "locked", "locked"]);
    expect(regionStates(["n5", "n4", "n3", "n2", "n1"])).toEqual(["done", "done", "done", "done", "done"]);
  });
});
