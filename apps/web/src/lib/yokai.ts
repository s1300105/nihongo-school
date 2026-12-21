import type { GuestId, YokaiId } from "@/lib/mascot";

/**
 * The yokai's 3D models on the town maps, where one steps out onto the road (the meeting: docs/ゲームと学び方.md).
 * The models come from the animation team; until a yokai has one (or if its model fails to load), it is drawn in 2D (its animation from kappa.riv)
 * over the scene at the same spot. To add one: put the file in public/world/yokai/<id>.glb (packed like the kappa:
 * tools/world/pack-kappa.sh) and add it here. What the map expects of a model:
 *   - 1 m tall, standing on its origin, facing +Z (as kappa.glb);
 *   - clips by name: "idle" (looping); optional "appear" (played once as it steps out, then idle) and "talk".
 */
export type YokaiModel = { url: string; /** how tall it stands on the road, in metres */ height: number };

export const YOKAI_MODELS: Partial<Record<YokaiId | GuestId, YokaiModel>> = {
  tanuki: { url: "/world/yokai/tanuki.glb", height: 1.4 },
  kitsune: { url: "/world/yokai/kitsune.glb", height: 1.4 },
  chochin: { url: "/world/yokai/chochin.glb", height: 1.4 },
  tengu: { url: "/world/yokai/tengu.glb", height: 1.4 },
  // N4's town guests (no meeting on the road uses them yet: N4's meetings are the four above)
  ittan: { url: "/world/yokai/ittan.glb", height: 1.4 },
  karakasa: { url: "/world/yokai/karakasa.glb", height: 1.4 },
  zashiki: { url: "/world/yokai/zashiki.glb", height: 1.4 },
  amabie: { url: "/world/yokai/amabie.glb", height: 1.4 },
  ningyo: { url: "/world/yokai/ningyo.glb", height: 1.4 },
  oni: { url: "/world/yokai/oni.glb", height: 1.4 },
  nekomata: { url: "/world/yokai/nekomata.glb", height: 1.4 },
  baku: { url: "/world/yokai/baku.glb", height: 1.4 },
};

/** How tall a yokai stands on the road when drawn in 2D, in metres (a little shorter than the kappa on the walk). */
export const YOKAI_2D_HEIGHT = 1.7;
