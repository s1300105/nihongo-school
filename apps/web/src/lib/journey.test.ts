import { describe, expect, it } from "vitest";
import { buildPath, type PathSet } from "./path";
import { currentPlace, currentTown, N5_TOWNS, placeStops, townStops } from "./journey";

const unit = (n: number, lessons = 4) => ({ id: `U${n}`, position: n, title: `Unit ${n}`, goal: "", focus: [], lessons });
const set = (u: number, l: number): PathSet => ({ id: `S${u}${l}`, code: `s${u}${l}`, title: `Set ${u}.${l}`, material_type: "dialogue", unit_id: `U${u}`, unit_lesson: l });
const finished = (...ids: string[]) => ({ parts: new Map(ids.map((id) => [id, new Set([1, 2, 3])])), talks: new Set<string>() });

describe("townStops", () => {
  // three units of four lessons; units 1 and 2 made, unit 3 not yet
  const units = [unit(1), unit(2), unit(3)];
  const sets = [1, 2].flatMap((u) => [1, 2, 3, 4].map((l) => set(u, l)));

  it("fills the places with the rank's lessons three by three, in order", () => {
    const path = buildPath({ units, sets, progress: finished("S11", "S12", "S13", "S14") });
    const stops = townStops(path, N5_TOWNS[0]);
    expect(stops.map((x) => x.lessons.map((l) => l.title).join(","))).toEqual([
      "Set 1.1,Set 1.2,Set 1.3",
      "Set 1.4,Set 2.1,Set 2.2",
      "Set 2.3,Set 2.4,Coming soon",
      "Coming soon,Coming soon,Coming soon",
      "",
      "",
      "",
      "",
      "",
    ]);
    expect(stops.map((x) => x.state)).toEqual(["done", "current", "locked", "soon", "soon", "soon", "soon", "soon", "soon"]);
    // the talk of a unit is at the place of its last lesson; arriving starts the first lesson not done
    expect(stops[1].talks.map((t) => [t.unitId, t.state])).toEqual([["U1", "ready"]]);
    expect(stops[1].next).toBe("/lesson/s21?part=1");
    expect(stops[0].next).toBe("/lesson/s11?part=3"); // all done: the first again, to practise
    expect(currentTown(path).number).toBe(1);
  });

  it("with everything open, every place whose lessons are made can be played", () => {
    const path = buildPath({ units, sets, progress: finished(), openAll: true });
    const stops = townStops(path, N5_TOWNS[0]);
    expect(stops.map((x) => x.state).slice(0, 4)).toEqual(["current", "open", "open", "soon"]);
    expect(stops[2].next).toBe("/lesson/s23?part=1");
  });

  it("the second town takes up where the first ends", () => {
    const many = Array.from({ length: 10 }, (_, i) => unit(i + 1, 3));
    const path = buildPath({ units: many, sets: many.flatMap((_, u) => [1, 2, 3].map((l) => set(u + 1, l))), progress: finished() });
    expect(townStops(path, N5_TOWNS[1])[0].lessons[0].title).toBe("Set 10.1"); // 9 places × 3 lessons in the first town
  });

  it("filling (the trial), every place has three lessons: the slots not made yet take the made ones in turn", () => {
    const path = buildPath({ units, sets, progress: finished("S11"), openAll: true });
    const stops = townStops(path, N5_TOWNS[0], { fill: true });
    expect(stops.every((x) => x.lessons.length === 3 && x.state !== "soon")).toBe(true);
    expect(stops[2].lessons.map((l) => l.title)).toEqual(["Set 2.3", "Set 2.4", "Set 1.1"]);
    expect(stops[3].lessons.map((l) => l.title)).toEqual(["Set 1.2", "Set 1.3", "Set 1.4"]);
    expect(stops[3].talks).toEqual([]); // a stand-in brings no talk
    expect(stops[1].talks.map((t) => t.unitId)).toEqual(["U1"]);
  });
});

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
});
