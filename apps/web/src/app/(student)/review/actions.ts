"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";

export async function submitDiary(formData: FormData) {
  const s = await requireSession();
  const text = String(formData.get("text") ?? "").trim().slice(0, 600);
  const setId = String(formData.get("setId") ?? "") || null;
  if (!text) return;
  const { error } = await s.supabase.from("diary_entries").insert({ student_id: s.userId, set_id: setId, text });
  if (error) throw new Error(error.message);
  revalidatePath("/review");
}
