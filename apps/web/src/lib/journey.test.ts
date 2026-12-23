import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { currentPlace, GATES, lessonOpen, N4_TOWNS, placeStops, reachedTown, regionStates, townOfMap, TOWNS, walkingRank } from "./journey";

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

  it("shares ten lessons out over a set of three squares, played one after the other", () => {
    const p = { ...place(1, [1, 2, 4, 5]), practice: 7 };
    const stops = placeStops([p, place(2)], currentPlace([p, place(2)]));
    expect(stops.map((s) => s.lessons.map((l) => l.n))).toEqual([[1, 2, 4], [5, 6, 7], [8, 9, 10, 3], [1, 2, 3]]);
    expect(stops.map((s) => s.state)).toEqual(["done", "current", "locked", "locked"]);
    expect(stops.map((s) => [s.name, s.part?.n])).toEqual([["Place 1", 1], ["Place 1", 2], ["Place 1", 3], ["Place 2", undefined]]);
    expect(stops[1].lessons.map((l) => l.status)).toEqual(["done", "current", "locked"]);
    expect(stops[1].lessons[1]).toMatchObject({ title: "Lesson 2", href: "/place/p1?lesson=6" });
    expect(stops[1].next).toBe("/place/p1?lesson=6");
    expect(stops[2].next).toBeNull();
  });

  it("a place finished before it had practice stays done, with the practice open to play", () => {
    const p = { ...place(1, [1, 2, 3]), practice: 7 };
    const places = [p, place(2)];
    expect(currentPlace(places)?.id).toBe("p2");
    const stops = placeStops(places, currentPlace(places));
    expect(stops.map((s) => s.state)).toEqual(["done", "done", "done", "current"]);
    expect(stops.flatMap((s) => s.lessons).filter((l) => l.status === "open").map((l) => l.n)).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(stops[1].next).toBe("/place/p1?lesson=5");
  });

  it("the lessons done and the next one may be played, on whichever square they are", () => {
    const done = { ...place(1, [1, 2, 3]), practice: 7 };
    const now = { ...place(2, [1, 2, 4, 5]), practice: 7 };
    const open = (p: typeof done) => [1, 2, 4, 5, 6, 7, 8, 9, 10, 3].filter((n) => lessonOpen(p, now, n));
    expect(open(done)).toEqual([1, 2, 4, 5, 6, 7, 8, 9, 10, 3]);
    expect(open(now)).toEqual([1, 2, 4, 5, 6]);
    expect(open({ ...place(3), practice: 7 })).toEqual([]);
  });

  it("an admin finds every square open", () => {
    const places = [place(1), { ...place(2), practice: 7 }];
    const stops = placeStops(places, currentPlace(places), { openAll: true });
    expect(stops.map((s) => s.state)).toEqual(["current", "open", "open", "open"]);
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

describe("regionStates with the region walked", () => {
  it("a student placed at N4 is in N4 without passing the Spring Gate", () => {
    expect(regionStates([], "n4")).toEqual(["done", "current", "locked", "locked", "locked"]);
  });
  it("past the Spring Gate, N4 is the region you are in even while N5's towns are still walked", () => {
    expect(regionStates(["n5"], "n5")).toEqual(["done", "current", "locked", "locked", "locked"]);
  });
  it("past the Summer Gate, N3 is the region you are in, also for a student who started at N4", () => {
    expect(regionStates(["n5", "n4"], "n4")).toEqual(["done", "done", "current", "locked", "locked"]);
    expect(regionStates(["n4"], "n4")).toEqual(["done", "done", "current", "locked", "locked"]);
  });
});

describe("walkingRank", () => {
  it("walks the student's rank once its lessons are in", () => {
    expect(walkingRank("n4", ["n5", "n4"])).toBe("n4");
    expect(walkingRank("n5", ["n5", "n4"])).toBe("n5");
  });
  it("stays on the region below until then", () => {
    expect(walkingRank("n4", ["n5"])).toBe("n5");
    expect(walkingRank("n4", [])).toBe("n5");
  });
  it("a rank above the built ones walks the last built region with lessons", () => {
    expect(walkingRank("n3", ["n5", "n4"])).toBe("n4");
    expect(walkingRank("n1", ["n5"])).toBe("n5");
  });
});

describe("the built regions' towns", () => {
  it("N4 has eight towns, each with its 3D map built and its title as on the map", () => {
    expect(N4_TOWNS.map((t) => t.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const t of N4_TOWNS) {
      const file = join(__dirname, "../../public/world", t.map!, "region.json");
      expect(existsSync(file), t.map).toBe(true);
      const title = JSON.parse(readFileSync(file, "utf8")).title;
      expect(title).toEqual({ name: t.name, number: t.number, of: 8 });
    }
  });
  it("every map belongs to one town, in its own region", () => {
    for (const [rank, towns] of Object.entries(TOWNS)) for (const t of towns) expect(townOfMap(t.map!)).toMatchObject({ rank, number: t.number });
  });
  it("N5's and N4's gates are built", () => {
    expect(GATES.n5.built).toBe(true);
    expect(GATES.n4.built).toBe(true);
  });
});
