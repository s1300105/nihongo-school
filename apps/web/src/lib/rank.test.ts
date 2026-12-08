import { describe, expect, it } from "vitest";
import { type RankProgress, requirements, testState } from "./rank";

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
});
