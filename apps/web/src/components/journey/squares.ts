import type { Stop } from "@/lib/journey";
import type { Region } from "./region";

/** The ink of a place's squares: the stroke of the brush, the thin line of a square still locked (`mid`) and its lock (`faint`). */
export type PlaceColor = { main: string; mid: string; faint: string };
/** The colours of the places of several squares, taken in turn so that two side by side differ: from the cloth of the stalls. */
const PLACE_COLORS: PlaceColor[] = [
  { main: "#c8452f", mid: "#eeb3a4", faint: "#b9705f" },
  { main: "#3a5fae", mid: "#a9bde6", faint: "#6d84b8" },
  { main: "#8a4fa3", mid: "#cdaadb", faint: "#9f78b0" },
];
/** The ink of a place of one square: the green of the notebook's cover. */
const ONE_SQUARE: PlaceColor = { main: "#3f5a3a", mid: "#b9c9ab", faint: "#71876a" };
/** The colour a square shares with the rest of its place. */
export const placeColor = (stop?: Pick<Stop, "part">): PlaceColor => (stop?.part ? PLACE_COLORS[(stop.part.place - 1) % PLACE_COLORS.length] : ONE_SQUARE);

/** The most metres of road between two squares of a place: they stand together, near where the place is. */
const STEP = 4.5;

/** The first square of its place: where the place is on the map (itself, for a place of one square). */
export const placeStart = (stops: readonly Pick<Stop, "part">[] | null | undefined, i: number) => i - ((stops?.[i]?.part?.n ?? 1) - 1);

/** How many squares each place of a town takes, in order (lib/journey.ts placeStops). */
export function squaresPerPlace(stops: readonly Stop[]): number[] {
  return stops.filter((s) => !s.part || s.part.n === 1).map((s) => s.part?.of ?? 1);
}

/**
 * The region with a place for every square: the first square of a place is where the place is on the map, and the rest
 * follow down the road, sharing the way to the next place (or the way out). The map's own files stay as they are.
 */
export function withSquares<R extends Pick<Region, "road" | "places" | "exit">>(region: R, sizes: readonly number[]): R {
  if (sizes.every((n) => n === 1)) return region;
  const length = region.road.slice(1).reduce((sum, p, i) => sum + Math.hypot(...p.map((x, k) => x - region.road[i][k])), 0);
  const places = region.places.flatMap((p, i) => {
    const n = sizes[i] ?? 1;
    const end = region.places[i + 1]?.t ?? region.exit?.t ?? 1;
    const step = Math.min(STEP / length, (end - p.t) / n);
    return Array.from({ length: n }, (_, k) => ({ ...p, t: p.t + k * step }));
  });
  return { ...region, places };
}
