"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/auth";

export async function startRankTest() {
  const s = await requireSession();
  const { error } = await s.supabase.rpc("start_rank_test");
  if (error) {
    console.error("start rank test failed:", error.message);
    redirect("/roadmap");
  }
  redirect("/rank-test");
}

const Answers = z.record(z.string().max(40), z.number().int().min(0).max(9));

export async function submitRankTest(formData: FormData) {
  const s = await requireSession();
  const attempt = z.string().uuid().parse(formData.get("attempt"));
  const answers = Answers.parse(JSON.parse(String(formData.get("answers") ?? "{}")));
  const { error } = await s.supabase.rpc("submit_rank_test", { p_attempt: attempt, p_answers: answers });
  if (error) throw new Error(error.message);
  redirect(`/rank-test/result?attempt=${attempt}`);
}
