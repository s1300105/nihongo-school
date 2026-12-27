import "server-only";
import { adminClient } from "./admin";
import { allRows, must } from "./rows";

/**
 * The tables with something of a person's in, for "Download my data": the column that says whose, the order that
 * keeps the pages of rows apart, and which columns (all, unless given). A new table with a student's rows is added here.
 * Left out: sign-in links and the audit log (kept to protect accounts), and what an admin wrote about the lessons.
 */
const TABLES: Record<string, { whose: string; order: string[]; columns?: string }> = {
  profiles: { whose: "id", order: ["id"] },
  students: { whose: "id", order: ["id"] },
  user_roles: { whose: "user_id", order: ["role"] },
  placement_tests: { whose: "student_id", order: ["id"] },
  place_runs: { whose: "student_id", order: ["id"] },
  item_exposures: { whose: "student_id", order: ["rank", "code"] },
  item_memory: { whose: "student_id", order: ["rank", "code"] },
  sentence_exposures: { whose: "student_id", order: ["rank", "sentence"] },
  memory_reviews: { whose: "student_id", order: ["id"] },
  speed_rounds: { whose: "student_id", order: ["id"] },
  call_runs: { whose: "student_id", order: ["id"] },
  meet_runs: { whose: "student_id", order: ["id"] },
  // (not the questions and their answers: a test begun may still be handed in)
  gate_tests: { whose: "student_id", order: ["id"], columns: "id, rank, created_at, finished_at" },
  gate_runs: { whose: "student_id", order: ["id"] },
  study_days: { whose: "student_id", order: ["day"] },
  // (XP, achievements and leagues are gone from the app; what was kept of them is still the person's)
  xp_events: { whose: "student_id", order: ["id"] },
  coin_events: { whose: "student_id", order: ["id"] },
  student_achievements: { whose: "student_id", order: ["key"] },
  streak_freezes_used: { whose: "student_id", order: ["day"] },
  league_members: { whose: "student_id", order: ["group_id"] },
  saved_words: { whose: "student_id", order: ["label", "reading"] },
  subscriptions: { whose: "student_id", order: ["id"] },
  notifications: { whose: "user_id", order: ["id"] },
  data_requests: { whose: "user_id", order: ["id"] },
};

/** Everything kept about a person, by table. Call only with the signed-in user's own id: it reads past the access rules. */
export async function exportOf(userId: string): Promise<Record<string, unknown>> {
  const db = adminClient();
  const [{ data: account }, ...tables] = await Promise.all([
    must(db.auth.admin.getUserById(userId)),
    ...Object.entries(TABLES).map(async ([table, { whose, order, columns = "*" }]) => {
      const { data } = await allRows<unknown>((from, to) => {
        let q = db.from(table).select(columns).eq(whose, userId);
        for (const by of order) q = q.order(by);
        return q.range(from, to);
      });
      return [table, data] as const;
    }),
  ]);
  return {
    account: { id: userId, email: account.user?.email ?? null, created_at: account.user?.created_at ?? null, last_sign_in_at: account.user?.last_sign_in_at ?? null },
    ...Object.fromEntries(tables),
  };
}
