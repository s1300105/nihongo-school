"use server";

import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { scorePlacement } from "@/lib/placement";
import { adminClient } from "@/lib/server/admin";

export async function submitPlacement(answers: (number | null)[]) {
  const s = await requireSession();
  const { score, level } = scorePlacement(answers);
  const { error } = await s.supabase
    .from("placement_tests")
    .insert({ student_id: s.userId, answers, score, suggested_level: level });
  if (error) throw new Error(error.message);
  // The first result sets the level; later changes go through support (students.level is guarded).
  const admin = adminClient();
  await admin.from("students").update({ level }).eq("id", s.userId).is("level", null);
  redirect(`/placement?done=${level}`);
}
