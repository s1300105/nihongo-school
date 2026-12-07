"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";

export async function rateLesson(formData: FormData) {
  const s = await requireSession();
  const rating = Math.min(5, Math.max(1, Number(formData.get("rating")) || 0));
  const { error } = await s.supabase.from("lesson_feedback").upsert({
    lesson_id: String(formData.get("lessonId")),
    student_id: s.userId,
    rating,
    comment: String(formData.get("comment") ?? "").trim().slice(0, 500) || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/home");
}
