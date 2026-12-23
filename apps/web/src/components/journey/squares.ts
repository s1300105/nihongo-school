import type { Stop } from "@/lib/journey";
import type { Region } from "./region";

/** The most metres of road between two squares of a set: they stand together, near their place. */
const STEP = 4.5;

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
