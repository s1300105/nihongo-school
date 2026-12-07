"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { adminClient } from "@/lib/server/admin";

const Level = z.enum(["intro", "beginner", "intermediate"]);

export async function updateStudent(formData: FormData) {
  const s = await requireArea("support");
  const id = String(formData.get("id"));
  const level = formData.get("level") ? Level.parse(formData.get("level")) : null;
  const status = z.enum(["trial", "active", "paused", "cancelled"]).parse(formData.get("status"));
  const { error } = await s.supabase.from("students").update({ level, status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/support");
}

export async function createGroup(formData: FormData) {
  const s = await requireArea("support");
  const { error } = await s.supabase.from("groups").insert({
    name: String(formData.get("name")),
    level: Level.parse(formData.get("level")),
    teacher_id: String(formData.get("teacherId") || "") || null,
    weekday: Number(formData.get("weekday")),
    start_time: String(formData.get("start")),
    timezone: String(formData.get("timezone") || "Asia/Tokyo"),
    zoom_url: String(formData.get("zoom") || "") || null,
    status: "forming",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/support");
}

export async function updateGroup(formData: FormData) {
  const s = await requireArea("support");
  const id = String(formData.get("id"));
  const { error } = await s.supabase
    .from("groups")
    .update({
      teacher_id: String(formData.get("teacherId") || "") || null,
      status: z.enum(["forming", "active", "closed"]).parse(formData.get("status")),
      zoom_url: String(formData.get("zoom") || "") || null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/support");
}

export async function addMember(formData: FormData) {
  const s = await requireArea("support");
  const { error } = await s.supabase
    .from("group_members")
    .insert({ group_id: String(formData.get("groupId")), student_id: String(formData.get("studentId")) });
  if (error && error.code !== "23505") throw new Error(error.message);
  revalidatePath("/support");
}

export async function removeMember(formData: FormData) {
  const s = await requireArea("support");
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const { error } = await s.supabase
    .from("group_members")
    .update({ left_on: yesterday })
    .eq("group_id", String(formData.get("groupId")))
    .eq("student_id", String(formData.get("studentId")))
    .is("left_on", null);
  if (error) throw new Error(error.message);
  revalidatePath("/support");
}

/** Creates the next 8 weeks of lessons for active groups now (the weekly cron does the same). */
export async function createLessons() {
  await requireArea("support");
  const { error } = await adminClient().rpc("cron_create_lessons", { p_weeks: 8 });
  if (error) throw new Error(error.message);
  revalidatePath("/support");
}
