import { describe, expect, it } from "vitest";
import { ago, exerciseSummary } from "./admin";

describe("exerciseSummary", () => {
  it("shows the question and its answer", () => {
    expect(exerciseSummary({ kind: "choice", label: "What does it mean?", prompt: "りんご", promptJa: true, options: ["apple", "pear"], optionsJa: false, answer: 0 })).toEqual({
      kind: "選ぶ",
      prompt: "What does it mean?：りんご",
      answer: "apple",
    });
    expect(exerciseSummary({ kind: "fill", before: "りんご", after: "たべます。", en: "I eat an apple.", options: ["を", "に"], answer: 0, say: "" }).prompt).toBe(
      "りんご＿＿たべます。（I eat an apple.）",
    );
    expect(
      exerciseSummary({
        kind: "fix",
        parts: [{ text: "りんご", tile: true }, { text: "に", tile: true }, { text: "たべます", tile: true }],
        wrong: 1,
        fix: "を",
        cards: [
          { text: "りんご is what you eat", half: "because" },
          { text: "so it takes を", half: "so" },
        ],
        answer: [0, 1],
        right: "りんごをたべます",
        en: "",
        say: "",
        why: "",
      }).answer,
    ).toBe("に → を（りんごをたべます）");
  });
});

describe("ago", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  it("says how long ago", () => {
    expect(ago(null, now)).toBe("—");
    expect(ago("2026-12-14T11:55:00Z", now)).toBe("5分前");
    expect(ago("2026-12-14T09:00:00Z", now)).toBe("3時間前");
    expect(ago("2026-12-12T12:00:00Z", now)).toBe("2日前");
  });
});
