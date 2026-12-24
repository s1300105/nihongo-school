"use server";

import { requireAdmin } from "@/lib/auth";
import { speechPath, VOICES, type Voice } from "@/lib/speech";
import { isAudioIssue } from "@/lib/town-audio";

/** Records what an admin heard in a recording: fine, wrong (with what is wrong), or not answered after all (null). */
export async function saveAudioCheck(input: { text: string; voice: Voice; verdict: "ok" | "fix" | null; issues: string[]; comment: string }): Promise<{ ok: true; at: string | null } | { error: string }> {
  const s = await requireAdmin();
  if (!Object.hasOwn(VOICES, input.voice)) return { error: "声が正しくありません" };
  const { data, error } = await s.supabase.rpc("admin_check_audio", {
    p_path: speechPath(input.text, input.voice),
    p_text: input.text,
    p_voice: input.voice,
    p_verdict: input.verdict,
    p_issues: [...new Set(input.issues.filter(isAudioIssue))],
    p_comment: input.comment.slice(0, 2000),
  });
  return error ? { error: error.message } : { ok: true, at: data as string | null };
}
