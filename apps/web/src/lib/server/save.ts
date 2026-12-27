import "server-only";
import type { Session } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { adminClient } from "./admin";

export const NOT_SAVED = { error: "Could not save. Check your connection." };

/**
 * Saves a finished lesson, review, … once: `key` is made by the page each time it is played (lib/lesson/saving.ts) and
 * comes with every try. When an earlier try was saved but its answer never reached the page, its reward comes back, with
 * `again`, and nothing is saved twice (the database's save_once; what follows the reward was done then too).
 */
export async function saveOnce(s: Session, key: string, what: "lesson" | "review" | "quiz" | "call" | "meet", args: Record<string, unknown>) {
  const { data, error } = await s.supabase.rpc("save_once", { p_key: key, p_what: what, p_args: args });
  if (error || !data) {
    console.error(`${what} not saved`, error?.code, error?.message);
    return null;
  }
  const { again = false, ...reward } = data as Reward & { again?: boolean };
  return { reward: reward as Reward, again };
}

/** The reward of the student's play saved with `key`, or null when it was not saved (the table is the server's alone). */
export async function rewardOf(studentId: string, key: string): Promise<Reward | null> {
  const { data, error } = await adminClient().from("saves").select("reward").eq("student_id", studentId).eq("key", key).maybeSingle();
  if (error) console.error("saved play not read", error.code, error.message);
  return (data?.reward as Reward | undefined) ?? null;
}
