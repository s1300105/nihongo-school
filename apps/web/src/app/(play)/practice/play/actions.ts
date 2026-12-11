"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";

/** XP for the cards just reviewed (counted by the database from the reviews it holds). */
export async function finishPractice(): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const { data, error } = await s.supabase.rpc("claim_review_xp");
  if (error || !data) return { error: "Could not save. Check your connection." };
  revalidatePath("/practice");
  return data as Reward;
}
