"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireArea } from "@/lib/auth";

const MistakeType = z.enum(["conjugation", "particle", "vocabulary", "word_order", "unnatural", "other"]);

export async function reviewMistake(formData: FormData) {
  const s = await requireArea("teach");
  const id = String(formData.get("id"));
  const decision = String(formData.get("decision"));
  const patch: Record<string, unknown> = { status: decision === "reject" ? "rejected" : "approved" };
  if (decision !== "reject") {
    const correct = String(formData.get("correct") ?? "").trim();
    const note = String(formData.get("note_en") ?? "").trim();
    const type = MistakeType.safeParse(formData.get("type"));
    if (correct) patch.correct = correct;
    if (note) patch.note_en = note;
    if (type.success) patch.type = type.data;
  }
  const { error } = await s.supabase.from("mistakes").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/teach/lessons/${formData.get("lessonId")}`);
}

export async function addMistake(formData: FormData) {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const type = MistakeType.parse(formData.get("type"));
  const { data: lesson } = await s.supabase.from("lessons").select("set_id").eq("id", lessonId).single();
  const { error } = await s.supabase.from("mistakes").insert({
    student_id: String(formData.get("studentId")),
    source: "lesson",
    source_id: lessonId,
    set_id: lesson?.set_id ?? null,
    said: String(formData.get("said")).trim(),
    correct: String(formData.get("correct")).trim(),
    type,
    note_en: String(formData.get("note_en")).trim(),
    status: "approved",
    added_by_teacher: true,
    approved_by: s.userId,
    approved_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/teach/lessons/${lessonId}`);
}

export async function saveAttendance(formData: FormData) {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const ids = formData.getAll("studentId").map(String);
  const rows = ids.map((id) => ({
    lesson_id: lessonId,
    student_id: id,
    attended: formData.get(`attended:${id}`) === "on",
    teacher_comment: String(formData.get(`comment:${id}`) ?? "").trim().slice(0, 300) || null,
  }));
  const { error } = await s.supabase.from("lesson_attendance").upsert(rows, { onConflict: "lesson_id,student_id" });
  if (error) throw new Error(error.message);
  await s.supabase.from("lessons").update({ status: "held" }).eq("id", lessonId).eq("status", "scheduled");
  revalidatePath(`/teach/lessons/${lessonId}`);
}

/** Ends a Live in one step: everyone who booked it attended (unless already marked), and it is held. */
export async function finishLive(formData: FormData) {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const { data: roster, error: rosterError } = await s.supabase.rpc("live_roster", { p_lesson: lessonId });
  if (rosterError) throw new Error(rosterError.message);
  const rows = ((roster ?? []) as { student_id: string }[]).map((r) => ({ lesson_id: lessonId, student_id: r.student_id, attended: true }));
  if (rows.length) {
    const { error } = await s.supabase.from("lesson_attendance").upsert(rows, { onConflict: "lesson_id,student_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  await s.supabase.from("lessons").update({ status: "held" }).eq("id", lessonId).eq("status", "scheduled");
  revalidatePath(`/teach/lessons/${lessonId}`);
}

export async function finishApproval(formData: FormData): Promise<void> {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const { error } = await s.supabase.rpc("finish_lesson_approval", { p_lesson_id: lessonId });
  if (error) throw new Error(error.message);
  revalidatePath(`/teach/lessons/${lessonId}`);
  revalidatePath("/teach");
}

/** The teacher picks what students review: expressions of the set and/or one card they write. */
export async function pickForReview(formData: FormData) {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const students = formData.getAll("student").map(String);
  // Expressions as "set:position": a Live picks from every set of its unit, one call per set.
  const bySet = new Map<string, number[]>();
  for (const v of formData.getAll("expr").map(String)) {
    const [set, pos] = v.split(":");
    const n = Number(pos);
    if (/^[0-9a-f-]{36}$/.test(set) && n >= 1 && n <= 8) bySet.set(set, [...(bySet.get(set) ?? []), n]);
  }
  const front = String(formData.get("front") ?? "").trim();
  const back = String(formData.get("back") ?? "").trim();
  if (!students.length || (!bySet.size && !front)) redirect(`/teach/lessons/${lessonId}?pick=empty#picks`);
  const note = String(formData.get("note") ?? "").trim().slice(0, 200) || null;
  const calls: [string | null, number[]][] = bySet.size ? [...bySet] : [[null, []]];
  for (const [i, [set, positions]] of calls.entries()) {
    const { error } = await s.supabase.rpc("pick_for_review", {
      p_lesson: lessonId,
      p_students: students,
      p_positions: positions,
      // The written card goes with the first call only.
      p_front: i === 0 ? front || null : null,
      p_back: i === 0 ? back || null : null,
      p_note: note,
      p_set: set,
    });
    if (error) redirect(`/teach/lessons/${lessonId}?pick=${error.message.includes("both sides") ? "sides" : "error"}#picks`);
  }
  revalidatePath(`/teach/lessons/${lessonId}`);
  redirect(`/teach/lessons/${lessonId}?pick=ok#picks`);
}

/** A Live's meeting link (a group lesson uses its group's). */
export async function saveMeetingUrl(formData: FormData) {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const url = String(formData.get("url") ?? "").trim();
  if (url && !url.startsWith("https://")) redirect(`/teach/lessons/${lessonId}`);
  const { error } = await s.supabase.from("lessons").update({ meeting_url: url || null }).eq("id", lessonId).is("group_id", null);
  if (error) throw new Error(error.message);
  revalidatePath(`/teach/lessons/${lessonId}`);
}

export async function unpickReview(formData: FormData) {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const { error } = await s.supabase.rpc("unpick_review", { p_card: String(formData.get("cardId")) });
  if (error) throw new Error(error.message);
  revalidatePath(`/teach/lessons/${lessonId}`);
}
