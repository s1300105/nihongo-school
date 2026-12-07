"use server";

import { revalidatePath } from "next/cache";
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

export async function finishApproval(formData: FormData): Promise<void> {
  const s = await requireArea("teach");
  const lessonId = String(formData.get("lessonId"));
  const { error } = await s.supabase.rpc("finish_lesson_approval", { p_lesson_id: lessonId });
  if (error) throw new Error(error.message);
  revalidatePath(`/teach/lessons/${lessonId}`);
  revalidatePath("/teach");
}
