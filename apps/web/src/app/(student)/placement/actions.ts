"use server";

import { redirect } from "next/navigation";
import { requireSession, type Session } from "@/lib/auth";
import { QUESTIONS, scorePlacement } from "@/lib/placement";
import { adminClient } from "@/lib/server/admin";

async function save(s: Session, given: (number | null)[]) {
  // (questions not asked, once the level was clear, are kept as not answered)
  const answers = QUESTIONS.map((_, i) => given[i] ?? null);
  const { score, level } = scorePlacement(answers);
  const { error } = await s.supabase
    .from("placement_tests")
    .insert({ student_id: s.userId, answers, score, suggested_level: level });
  if (error) throw new Error(error.message);
  // The first result sets the level; later an admin changes it (students.level is guarded).
  const { error: unset } = await adminClient().from("students").update({ level }).eq("id", s.userId).is("level", null);
  if (unset) throw new Error(unset.message);
  return level;
}

export async function submitPlacement(answers: (number | null)[]) {
  redirect(`/placement?done=${await save(await requireSession(), answers)}`);
}

/** New to Japanese: no questions, straight to the first town. */
export async function startFromZero() {
  await save(await requireSession(), []);
  redirect("/home");
}
