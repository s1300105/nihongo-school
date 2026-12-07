"use server";

import { requireSession } from "@/lib/auth";

export async function savePrep(input: {
  setId: string;
  known: number[];
  missed?: number[];
  score?: number;
  completed?: boolean;
}) {
  const s = await requireSession();
  const row: Record<string, unknown> = {
    student_id: s.userId,
    set_id: input.setId,
    known_positions: input.known.filter((n) => Number.isInteger(n) && n >= 1 && n <= 8),
  };
  if (input.missed) row.missed_positions = input.missed.filter((n) => Number.isInteger(n) && n >= 1 && n <= 8);
  if (typeof input.score === "number") row.quiz_score = Math.max(0, Math.min(8, Math.round(input.score)));
  if (input.completed) row.completed_at = new Date().toISOString();
  const { error } = await s.supabase.from("prep_progress").upsert(row, { onConflict: "student_id,set_id" });
  if (error) throw new Error(error.message);
}
