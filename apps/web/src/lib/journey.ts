import type { CharacterId } from "@/lib/mascot";

/**
 * The towns of each region of the journey (docs/旅の構成.md), in order. A town with a `map` has its 3D map
 * built (tools/world/<map>.json → public/world/<map>/); the others are still to come. `at` is where the town
 * sits on the region's 2D overview (a 1000 × 560 drawing). Names are working names.
 */
export type JourneyTown = {
  number: number;
  name: string;
  host: CharacterId;
  map?: string;
  at: [number, number];
};

export const N5_TOWNS: JourneyTown[] = [
  { number: 1, name: "Kappa's Pond", host: "kappa", map: "n5-pond", at: [105, 440] },
  { number: 2, name: "Tanuki's Market", host: "tanuki", map: "n5-market", at: [245, 330] },
  { number: 3, name: "The Ferry Landing", host: "kappa", at: [385, 425] },
  { number: 4, name: "Inari Shrine Town", host: "kitsune", at: [505, 300] },
  { number: 5, name: "Tea Hill Village", host: "kitsune", at: [640, 400] },
  { number: 6, name: "Night Festival", host: "chochin", at: [745, 265] },
  { number: 7, name: "Hot Spring Town", host: "tanuki", at: [865, 360] },
  { number: 8, name: "Tengu's Pass", host: "tengu", at: [880, 175] },
];

/** The region's last step: the gate and its test, after the last town. */
export const N5_GATE = { name: "Spring Gate", at: [935, 80] as [number, number] };

export const townOfMap = (map: string) => N5_TOWNS.find((t) => t.map === map);
