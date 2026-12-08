import { describe, expect, it } from "vitest";
import { type RankProgress, readiness, requirements, testState } from "./rank";

const base: RankProgress = {
  rank: "n4", next_rank: "n3", since: "2026-01-01", weeks: 40, min_weeks: 36, sets_done: 31, min_sets: 30,
  acquired: 200, min_acquired: 180, teacher_ok: true, needs_teacher_ok: true, pass_score: 80, retake_days: 14,
  test_id: "t", open_attempt: null, last_score: null, retake_from: null, eligible: true,
};

describe("rank requirements", () => {
  it("lists what is met and what is not", () => {
    const r = requirements({ ...base, weeks: 10, teacher_ok: false });
    expect(r.map((x) => [x.key, x.met])).toEqual([["weeks", false], ["sets", true], ["acquired", true], ["teacher", false]]);
  });
  it("leaves out the teacher when not needed", () => {
    expect(requirements({ ...base, needs_teacher_ok: false }).some((x) => x.key === "teacher")).toBe(false);
  });
  it("says what the final test box shows", () => {
    expect(testState(base)).toBe("open");
    expect(testState({ ...base, eligible: false })).toBe("locked");
    expect(testState({ ...base, open_attempt: "a" })).toBe("in_progress");
    expect(testState({ ...base, retake_from: "2999-01-01", eligible: false })).toBe("wait_retake");
    expect(testState({ ...base, test_id: null })).toBe("no_test");
    expect(testState({ ...base, rank: "n1", next_rank: null })).toBe("top");
  });
  it("measures how ready the student is", () => {
    expect(readiness(base)).toBe(100);
    // weeks 18/36 = 0.5, sets 31/30 counts as 1, acquired 1, teacher 0 → 2.5 / 4
    expect(readiness({ ...base, weeks: 18, teacher_ok: false })).toBe(63);
  });
});
