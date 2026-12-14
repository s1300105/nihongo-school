import { describe, expect, it } from "vitest";
import { currentPlace, placeStops } from "./journey";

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
