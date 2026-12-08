/** Ranks follow the JLPT, N5 (first) to N1 (last). */
export const RANKS = ["n5", "n4", "n3", "n2", "n1"] as const;
export type Rank = (typeof RANKS)[number];
export const rankName = (r: string | null | undefined) => (r ? r.toUpperCase() : "—");

/** What each rank means, in a line (the student UI is in English). */
export const RANK_INFO: Record<Rank, { title: string; can: string }> = {
  n5: { title: "First steps", can: "Greetings, simple sentences, hiragana and katakana." },
  n4: { title: "Everyday basics", can: "Short conversations on familiar, everyday topics." },
  n3: { title: "Everyday Japanese", can: "Everyday conversations at close to natural speed." },
  n2: { title: "Work and news", can: "Most situations, including work and the news." },
  n1: { title: "Advanced", can: "Complex and abstract Japanese, at full speed." },
};

/** One row of rank_progress(): where a student stands against their rank's final-test requirements. */
export type RankProgress = {
  rank: Rank;
  next_rank: Rank | null;
  since: string;
  weeks: number;
  min_weeks: number;
  sets_done: number;
  min_sets: number;
  acquired: number;
  min_acquired: number;
  teacher_ok: boolean;
  needs_teacher_ok: boolean;
  pass_score: number;
  retake_days: number;
  test_id: string | null;
  open_attempt: string | null;
  last_score: number | null;
  retake_from: string | null;
  eligible: boolean;
};

export type Requirement = { key: string; label: string; value: number; target: number; met: boolean; unit?: string; hint: string };

export function requirements(p: RankProgress): Requirement[] {
  const jlpt = rankName(p.rank);
  const list: Requirement[] = [
    { key: "weeks", label: `Weeks at ${jlpt}`, value: p.weeks, target: p.min_weeks, met: p.weeks >= p.min_weeks, unit: "weeks", hint: "Time to let it sink in: a rank takes months, not days." },
    { key: "sets", label: "Sets completed", value: p.sets_done, target: p.min_sets, met: p.sets_done >= p.min_sets, unit: "sets", hint: "Sets of this rank with all four steps done." },
    { key: "acquired", label: `${jlpt} words and grammar learned`, value: p.acquired, target: p.min_acquired, met: p.acquired >= p.min_acquired, hint: "Used correctly and remembered for 3+ weeks." },
  ];
  if (p.needs_teacher_ok)
    list.push({ key: "teacher", label: "Teacher's recommendation", value: p.teacher_ok ? 1 : 0, target: 1, met: p.teacher_ok, hint: "Your teacher says you are ready." });
  return list;
}

/** How far along the requirements are, 0–100: each counts equally and none counts past its target. */
export function readiness(p: RankProgress) {
  const reqs = requirements(p);
  if (!reqs.length) return 100;
  const sum = reqs.reduce((a, r) => a + (r.target ? Math.min(1, r.value / r.target) : 1), 0);
  return Math.round((sum / reqs.length) * 100);
}

/** What the final-test box should say. */
export function testState(p: RankProgress, now = new Date()): "in_progress" | "open" | "wait_retake" | "locked" | "no_test" | "top" {
  if (!p.next_rank) return "top";
  if (p.open_attempt) return "in_progress";
  if (!p.test_id) return "no_test";
  if (p.retake_from && new Date(p.retake_from) > now) return "wait_retake";
  return p.eligible ? "open" : "locked";
}
