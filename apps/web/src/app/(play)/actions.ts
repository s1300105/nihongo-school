"use server";

import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { rewardOf } from "@/lib/server/save";

const KEY = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The reward of a play the student does not know was saved: its answer was lost on the way back, and the page closed
 * before another try (components/play/player.tsx). Null when it was not saved. */
export async function savedReward(key: string): Promise<Reward | null> {
  const s = await requireSession();
  return KEY.test(key) ? rewardOf(s.userId, key) : null;
}
