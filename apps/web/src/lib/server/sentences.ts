import "server-only";
import type { Session } from "@/lib/auth";
import { adminClient } from "./admin";

/** The most sentences of one lesson that are counted. */
const MOST = 200;

/** How often each sentence of a rank was asked of a student, by its text. A lesson can be made without it: when it cannot
 * be read, none is known. */
export async function sentenceCounts(s: Session, rank: string, studentId: string): Promise<Map<string, number>> {
  const { data, error } = await s.supabase.rpc("sentence_counts", { p_student: studentId, p_rank: rank });
  if (error) console.error("sentence counts not read", error.code, error.message);
  return new Map(Object.entries((data ?? {}) as Record<string, number>));
}

/** Counts the sentences of a finished lesson. The caller has checked who the student is: this writes with the service
 * role, as students cannot write the counts themselves. */
export async function recordSentences(studentId: string, rank: string, sentences: readonly string[]): Promise<void> {
  if (!sentences.length) return;
  const { error } = await adminClient().rpc("record_sentences", { p_student: studentId, p_rank: rank, p_sentences: sentences.slice(0, MOST) });
  if (error) throw error;
}
