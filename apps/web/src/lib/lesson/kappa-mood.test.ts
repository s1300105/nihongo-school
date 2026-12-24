import { describe, expect, it } from "vitest";
import { FINALE, moodOf, POSES, type Mood } from "./kappa-mood";

const ORDER: Mood[] = ["sure", "rattled", "careful", "learning"];

describe("Kappa's mood as his notebook is corrected", () => {
  it("goes from sure of himself to eager to learn", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => moodOf(n, 8))).toEqual(["sure", "rattled", "rattled", "careful", "careful", "learning", "learning"]);
  });

  it("goes through the moods sooner in a short notebook", () => {
    expect([0, 1, 2, 3].map((n) => moodOf(n, 4))).toEqual(ORDER);
  });

  it("never goes back as more is corrected, whatever the length", () => {
    for (let pages = 1; pages <= 12; pages++) {
      const at = Array.from({ length: 14 }, (_, n) => ORDER.indexOf(moodOf(n, pages)));
      expect(at).toEqual([...at].sort((a, b) => a - b));
      expect(at[0]).toBe(0);
    }
  });

  it("does not ask for the same one-off twice on a page", () => {
    for (const { wait, caught, fixed } of Object.values(POSES))
      for (const [a, b] of [[wait, caught], [caught, fixed], [wait, fixed], [wait, FINALE.right], [wait, FINALE.wrong], [caught, FINALE.right]]) if (b.once) expect(b.action).not.toBe(a.action);
  });

  it("never cries or gets angry at being corrected, and ends happy", () => {
    const moves = [...Object.values(POSES).flatMap((p) => Object.values(p)), ...Object.values(FINALE)].flatMap((p) => [p.action, p.then]);
    expect(moves).not.toContain("sad");
    expect(moves).not.toContain("anger");
    expect(FINALE.wrong.then).toBe("joy");
  });
});
