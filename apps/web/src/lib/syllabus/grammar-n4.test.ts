import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detectN4Grammar } from "./grammar-n4";
import { parseCsv, ROOT, tokenizer, toTokens } from "./offline";

// Judged by hand (see detectN4Grammar): the godan potential, transitive and intransitive pairs, 〜ている for a state.
const BY_HAND = new Set(["G111", "G128", "G129"]);

describe("the N4 grammar", () => {
  it("finds each point in its example (content/syllabus/n4/grammar.csv)", async () => {
    const tk = await tokenizer();
    const rows = parseCsv(readFileSync(`${ROOT}/content/syllabus/n4/grammar.csv`, "utf8"));
    expect(rows.length).toBeGreaterThan(60);
    const missed: string[] = [];
    for (const r of rows) {
      if (BY_HAND.has(r.id)) continue;
      const codes = detectN4Grammar(toTokens(tk, r.example_ja.replace(/ /g, ""))).flatMap((h) => h.codes);
      if (!codes.includes(r.id)) missed.push(`${r.id} ${r.example_ja}`);
    }
    expect(missed).toEqual([]);
  }, 60000);

  it("finds no N4 point in plain N5 sentences", async () => {
    const tk = await tokenizer();
    for (const s of ["わたしは学生です。", "お茶を飲みませんか。", "駅はどこですか。", "パンを三つください。", "きのう、本を読みました。"]) {
      expect(detectN4Grammar(toTokens(tk, s)).map((h) => `${s} ${h.codes}`)).toEqual([]);
    }
  }, 60000);
});
