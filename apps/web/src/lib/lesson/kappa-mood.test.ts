import { describe, expect, it } from "vitest";
import { FINALE, moodOf, POSES, posesOf, type Mood, type Pose } from "./kappa-mood";

const ORDER: Mood[] = ["sure", "rattled", "careful", "learning"];
const all = [...Object.values(POSES).flatMap((p) => Object.values(p).flat()), ...FINALE.right, FINALE.wrong];

/** The one-off moves of a page, whether or not the student points a mistake out before correcting it. */
const played = (mood: Mood, turn: number, last: boolean) => {
  const p = posesOf({ mood, turn, last });
  const end = last ? p.finale : p.fixed;
  return [
    [p.wait, end],
    [p.wait, p.caught, end],
  ].map((poses) => poses.filter((x: Pose) => x.once).map((x) => x.action));
};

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

  it("waits with another face on the next page, and never reacts the same way twice running", () => {
    ORDER.forEach((mood, m) => {
      for (const turn of [0, 1])
        for (const after of ORDER.slice(m, m + 2)) {
          expect(posesOf({ mood, turn, last: false }).wait.action).not.toBe(posesOf({ mood: after, turn: turn + 1, last: false }).wait.action);
          if (after === "sure") continue; // (a correction made: he is not sure of himself any more)
          for (const last of [false, true])
            for (const here of played(mood, turn, false))
              for (const there of played(after, turn + 1, last)) {
                const run = [...here, ...there];
                run.forEach((a, i) => expect(a, `${mood} ${turn} → ${after}: ${run.join(" ")}`).not.toBe(run[i + 1]));
              }
        }
    });
  });

  it("keeps his face while he waits: he does not go back to the usual smile", () => {
    for (const { wait, caught, fixed } of Object.values(POSES)) for (const p of [...wait, ...caught, ...fixed]) expect(p.once ? p.then : p.action).not.toBe("idle");
  });

  it("never cries or gets angry at being corrected, and ends happy", () => {
    const moves = all.flatMap((p) => [p.action, p.then]);
    expect(moves).not.toContain("sad");
    expect(moves).not.toContain("anger");
    expect(FINALE.right.map((p) => p.action)).toEqual(["hanamaru", "medal"]);
    expect(FINALE.wrong.then).toBe("joy");
  });
});
