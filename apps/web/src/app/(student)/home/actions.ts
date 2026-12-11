"use server";

import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Recall } from "@/lib/practice/session";
import { adminClient } from "@/lib/server/admin";
import { PracticeError, checkBudget, createSession } from "@/lib/server/practice";

/** Starts the talk with the mascot at the end of a unit, on the unit's last lesson that has a role-play. */
export async function startTalk(formData: FormData) {
  const s = await requireSession();
  const unitId = String(formData.get("unitId"));
  const { data: sets } = await s.supabase
    .from("sets")
    .select("id, unit_lesson")
    .eq("unit_id", unitId)
    .eq("status", "published")
    .order("unit_lesson", { ascending: false });
  const db = adminClient();
  let id: string | null = null;
  try {
    await checkBudget(s.userId);
    for (const set of sets ?? []) {
      const { data: content } = await db.from("set_contents").select("practice").eq("set_id", set.id).maybeSingle();
      const practice = (content?.practice ?? {}) as { recall?: Recall[]; roleplays?: unknown[] };
      if (!practice.roleplays?.length) continue;
      id = await createSession(s.userId, set.id, [], practice.recall ?? [], unitId);
      break;
    }
  } catch (e) {
    if (e instanceof PracticeError) redirect(`/home?talk=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect(id ? `/talk/${id}` : "/home");
}
