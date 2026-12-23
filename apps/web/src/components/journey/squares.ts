import type { Stop } from "@/lib/journey";
import type { Region } from "./region";

/** The colours of the sets, taken in turn so that two side by side differ: from the cloth of the stalls, away from the
 * green of a square done and the yellow of the one to play. `soft`: under its lock and its dots. */
const SET_COLORS = [
  { main: "#c8452f", soft: "#fbd9d0" },
  { main: "#3a5fae", soft: "#d5e0f7" },
  { main: "#8a4fa3", soft: "#ecd9f4" },
];
/** The colour a square shares with the rest of its set (none for a place of one square). */
export const setColor = (stop?: Pick<Stop, "part">) => (stop?.part ? SET_COLORS[(stop.part.set - 1) % SET_COLORS.length] : null);

/** The most metres of road between two squares of a set: they stand together, near their place. */
const STEP = 4.5;

/** The square its set starts on: where its place is on the map (itself, for a place of one square). */
export const setStart = (stops: readonly Pick<Stop, "part">[] | null | undefined, i: number) => i - ((stops?.[i]?.part?.n ?? 1) - 1);

/** How many squares each place of a town takes, in order (lib/journey.ts placeStops). */
export function setSizes(stops: readonly Stop[]): number[] {
  return stops.filter((s) => !s.part || s.part.n === 1).map((s) => s.part?.of ?? 1);
}

/**
 * The region with a place for every square: the first square of a set is where its place is on the map, and the rest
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
