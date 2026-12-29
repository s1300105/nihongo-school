import type { Stop } from "@/lib/journey";
import type { CharacterId } from "@/lib/mascot";
import type { Atmos } from "./atmos";
import type { Mood, Zone } from "./mood";
import type { TileInfo } from "./world";

// What the map's page (map.tsx) and its 3D scene (scene.ts) share. No three.js here: the page is up before it.

/** A region as tools/world/build.py writes it: the road (x, y, z in metres), its towns and its places, and
 * the files of its model (tiles, loaded by distance, and the kit of trees, grass and rocks). */
export type Region = {
  road: [number, number, number][];
  towns: { id: string; name: string; host: CharacterId; at: [number, number] }[];
  places: { town: string; name: string; t: number }[];
  size: [number, number];
  zones?: Zone[];
  tiles: TileInfo[];
  kit: string;
  /** A town on its own (tools/world/<region>-<town>.json): its name and place in the region. Its "towns" are
   * then its areas. */
  title?: { name: string; number: number; of: number } | null;
  /** Where the road leaves a town for the next one. */
  exit?: { name: string; next: string; t: number } | null;
  rim?: { h: number } | null;
  openings?: [number, number][];
  /** The town's own air between its areas (a clear spring day if none). */
  mood?: Mood | null;
  /** Weather over the whole town: "rain" (soft rain with bright spells and a rainbow). */
  weather?: string | null;
  /** The town's own hour and weather: sun, sky, land, hues, wind, wetness, grade, haze, what moves in its air. */
  atmos?: Atmos | null;
};

export const SKY = "#e6f0ea"; // a soft spring haze
// The kappa's Rive artboard is 480 × 390 with its feet at (240, 352); drawn 150 px wide here.
export const KAPPA_W = 150;
// A yokai met on the road, drawn in 2D until it has a 3D model (lib/yokai.ts): the same artboard as the kappa's.
export const YOKAI_W = 220;

/** Where the place last gone into is remembered on this device (its number among the town's squares, so a town whose
 * places take a few squares each has a key of its own). */
const placeKey = (regionId: string, stops: Stop[]) => `journey-at:${regionId}${stops.some((s) => s.part) ? `:${stops.length}` : ""}`;
/** The place last gone into on this device, if it is one of the town's and open. */
export function rememberedPlace(regionId: string, stops: Stop[]): number | null {
  const saved = Number(window.localStorage.getItem(placeKey(regionId, stops)) ?? NaN);
  return Number.isInteger(saved) && stops[saved] && stops[saved].state !== "locked" ? saved : null;
}
/** Keep a note on this device. A full or closed store loses the note, never the map (setItem throws there). */
const keep = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};
export const rememberPlace = (regionId: string, stops: Stop[], i: number) => keep(placeKey(regionId, stops), String(i));

/** The towns a student has been in on this device, by their maps. */
const beenKey = (who: string) => `journey-been:${who}`;
const beenIn = (who: string): string[] => {
  try {
    const maps: unknown = JSON.parse(window.localStorage.getItem(beenKey(who)) ?? "[]");
    return Array.isArray(maps) ? maps.filter((m) => typeof m === "string") : [];
  } catch {
    return [];
  }
};
/** Whether the student has been in this town: seen on this device, or with a lesson done there (`begun`, from any device).
 * The trip there and its host's welcome are for the first time only (docs/町の移動の動画.md). */
export const hasBeenIn = (who: string, map: string, begun: readonly string[] = []) => begun.includes(map) || beenIn(who).includes(map);
export const rememberTown = (who: string, map: string) => {
  const maps = beenIn(who);
  if (!maps.includes(map)) keep(beenKey(who), JSON.stringify([...maps, map]));
};

const regions = new Map<string, Promise<unknown>>();

/** The region's region.json (the same for the whole visit to the site). */
export function loadRegion<T>(id: string): Promise<T> {
  let r = regions.get(id);
  if (!r) {
    r = fetch(`/world/${id}/region.json`, { signal: AbortSignal.timeout(15_000) }).then((x) => {
      if (!x.ok) throw new Error(`region ${id}: ${x.status}`);
      return x.json();
    });
    regions.set(id, r);
    r.catch(() => regions.delete(id));
  }
  return r as Promise<T>;
}
