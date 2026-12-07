"use server";

import { revalidatePath } from "next/cache";
import { requireArea } from "@/lib/auth";

export async function addAvailability(formData: FormData) {
  const s = await requireArea("teach");
  const { error } = await s.supabase.from("teacher_availability").insert({
    teacher_id: s.userId,
    weekday: Number(formData.get("weekday")),
    start_time: String(formData.get("start")),
    end_time: String(formData.get("end")),
    timezone: String(formData.get("timezone") || "Asia/Tokyo"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/teach");
}

export async function removeAvailability(formData: FormData) {
  const s = await requireArea("teach");
  await s.supabase.from("teacher_availability").delete().eq("id", String(formData.get("id"))).eq("teacher_id", s.userId);
  revalidatePath("/teach");
}

export async function requestSubstitute(formData: FormData) {
  const s = await requireArea("teach");
  const { error } = await s.supabase
    .from("substitutions")
    .insert({ lesson_id: String(formData.get("lessonId")), requested_by: s.userId });
  if (error) throw new Error(error.message);
  revalidatePath("/teach");
}
