"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { substitutionErrorJa } from "@/lib/substitutions";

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

export async function acceptSubstitute(formData: FormData) {
  const s = await requireArea("teach");
  const { error } = await s.supabase.rpc("accept_substitution", { p_id: String(formData.get("id")) });
  if (error) redirect(`/teach?error=${encodeURIComponent(substitutionErrorJa(error.message))}`);
  revalidatePath("/teach");
  redirect(`/teach/lessons/${String(formData.get("lessonId"))}`);
}

export async function cancelSubstitute(formData: FormData) {
  const s = await requireArea("teach");
  const { error } = await s.supabase.rpc("cancel_substitution", { p_id: String(formData.get("id")) });
  if (error) redirect(`/teach?error=${encodeURIComponent(substitutionErrorJa(error.message))}`);
  revalidatePath("/teach");
}

/** The teacher recommends a student for their rank's final test (or takes the recommendation back). */
export async function endorseRank(formData: FormData) {
  const s = await requireArea("teach");
  const studentId = String(formData.get("studentId"));
  const lessonId = String(formData.get("lessonId"));
  if (formData.get("withdraw")) {
    await s.supabase.from("rank_endorsements").delete().eq("student_id", studentId);
  } else {
    const { data: st } = await s.supabase.from("students").select("level").eq("id", studentId).maybeSingle();
    if (st?.level) {
      const { error } = await s.supabase.from("rank_endorsements").upsert(
        { student_id: studentId, rank: st.level, endorsed_by: s.userId, note: String(formData.get("note") ?? "").slice(0, 300) || null },
        { onConflict: "student_id,rank" },
      );
      if (error) throw new Error(error.message);
    }
  }
  revalidatePath(`/teach/lessons/${lessonId}`);
}

/** A wall-clock time in a time zone as an instant (good enough away from a DST change). */
function zonedTime(date: string, time: string, tz: string): Date {
  const guess = new Date(`${date}T${time}:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(guess)
      .map((p) => [p.type, p.value]),
  );
  const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

/** Open Live times: one date and time, repeated weekly for a few weeks. */
export async function addLiveTimes(formData: FormData) {
  const s = await requireArea("teach");
  const date = String(formData.get("date"));
  const time = String(formData.get("time"));
  const weeks = Math.min(8, Math.max(1, Number(formData.get("weeks")) || 1));
  const capacity = Math.min(8, Math.max(1, Number(formData.get("capacity")) || 4));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) redirect("/teach?error=日時を入れてください。");
  const { data: me } = await s.supabase.from("teachers").select("timezone").eq("id", s.userId).maybeSingle();
  const first = zonedTime(date, time, me?.timezone ?? "Asia/Tokyo");
  const starts = Array.from({ length: weeks }, (_, i) => new Date(first.getTime() + i * 7 * 86_400_000).toISOString());
  const { error } = await s.supabase.rpc("add_live_times", { p_starts: starts, p_capacity: capacity });
  if (error) redirect(`/teach?error=${encodeURIComponent("枠を追加できませんでした。")}`);
  revalidatePath("/teach");
}

export async function removeLiveTime(formData: FormData) {
  const s = await requireArea("teach");
  const { error } = await s.supabase.rpc("remove_live_time", { p_lesson: String(formData.get("id")) });
  if (error) redirect(`/teach?error=${encodeURIComponent("予約のある枠は消せません。")}`);
  revalidatePath("/teach");
}
