import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { placeStops, type PlaceProgress } from "@/lib/journey";
import type { Region } from "./region";
import { setColor, setSizes, setStart, withSquares } from "./squares";

const market = JSON.parse(readFileSync(join(__dirname, "../../../public/world/n5-market/region.json"), "utf8")) as Region;
const places = (practice: number): PlaceProgress[] =>
  market.places.map((p, i) => ({ id: `p${i}`, seq: i, town: 2, number: i + 1, name: p.name, hasContent: true, practice, done: [] }));

describe("withSquares", () => {
  it("leaves a town of single squares as it is", () => {
    expect(withSquares(market, setSizes(placeStops(places(0), null)))).toBe(market);
  });

  it("puts a set's squares down the road from its place, before the next one, with room between their markers", () => {
    const stops = placeStops(places(7), null);
    const { places: squares, road, exit } = withSquares(market, setSizes(stops));
    expect(squares).toHaveLength(stops.length);
    const length = road.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((x, k) => x - road[i][k])), 0);
    const at = [...squares.map((p) => p.t), exit!.t].map((t) => t * length);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(1.9);
    market.places.forEach((p, i) => expect(squares[i * 3]).toEqual(p));
  });
});

describe("setStart", () => {
  it("is the first square of the set, and the square itself where a place has one", () => {
    const part = (n: number, set: number) => ({ part: { n, of: 3, set } });
    const stops = [part(1, 1), part(2, 1), part(3, 1), part(1, 2), {}, part(1, 4), part(2, 4)];
    expect(stops.map((_, i) => setStart(stops, i))).toEqual([0, 0, 0, 3, 4, 5, 5]);
    expect(setStart(null, 2)).toBe(2);
  });
});

describe("setColor", () => {
  it("gives the squares of a set one colour, and the next set another", () => {
    const colors = placeStops(places(7), null).map((s) => setColor(s).main);
    for (let i = 0; i < colors.length; i += 3) {
      expect(new Set(colors.slice(i, i + 3)).size).toBe(1);
      if (i) expect(colors[i]).not.toBe(colors[i - 1]);
    }
    // (a place of one square has a colour of its own, not a set's)
    expect(colors).not.toContain(setColor(placeStops(places(0), null)[0]).main);
  });
});
