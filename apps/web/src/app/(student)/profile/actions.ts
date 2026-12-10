"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { DAILY_GOALS } from "@/lib/game";

export async function setDailyGoal(formData: FormData) {
  const s = await requireSession();
  const xp = Number(formData.get("xp"));
  if (!DAILY_GOALS.some((g) => g.xp === xp)) return;
  await s.supabase.from("students").update({ daily_goal: xp }).eq("id", s.userId);
  revalidatePath("/", "layout");
}
