"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";

const uuid = /^[0-9a-f-]{36}$/;

export async function bookLive(formData: FormData) {
  const s = await requireSession();
  const unit = String(formData.get("unitId"));
  const lesson = String(formData.get("lessonId"));
  if (!uuid.test(unit) || !uuid.test(lesson)) redirect("/home");
  const { error } = await s.supabase.rpc("book_live", { p_lesson: lesson, p_unit: unit });
  revalidatePath("/home");
  redirect(`/live/${unit}${error ? `?error=${error.message.includes("full") ? "full" : "book"}` : ""}`);
}

export async function cancelLive(formData: FormData) {
  const s = await requireSession();
  const unit = String(formData.get("unitId"));
  const lesson = String(formData.get("lessonId"));
  if (!uuid.test(unit) || !uuid.test(lesson)) redirect("/home");
  const { error } = await s.supabase.rpc("cancel_live", { p_lesson: lesson });
  revalidatePath("/home");
  redirect(`/live/${unit}${error ? "?error=cancel" : ""}`);
}
