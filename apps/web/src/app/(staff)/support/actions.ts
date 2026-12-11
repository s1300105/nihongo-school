"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";

const Level = z.enum(["n5", "n4", "n3", "n2", "n1"]);

export async function updateStudent(formData: FormData) {
  const s = await requireArea("support");
  const id = String(formData.get("id"));
  const level = formData.get("level") ? Level.parse(formData.get("level")) : null;
  const status = z.enum(["trial", "active", "paused", "cancelled"]).parse(formData.get("status"));
  const { error } = await s.supabase.from("students").update({ level, status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/support");
}
