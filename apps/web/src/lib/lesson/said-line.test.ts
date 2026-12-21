import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltCallLine } from "@/lib/syllabus/content";
import { notesFor, offlineTagger, placeFiles } from "@/lib/syllabus/offline";
import { saidLine } from "./kana";

type You = Extract<BuiltCallLine, { who: "you" }>;

describe("saying a line of a call (docs/依頼/app/2026-12-21_reviewからapp_N4の電話と出会いの誤答が発話で通る件.md)", () => {
  // as the content builds them: each answer and wrong answer, and its reading
  const answers = ["はい、また来ます。しつれいします。", "はい、また行きます。しつれいします。", "はいまたきますしつれいします", "はいまたいきますしつれいします"];
  const wrong = ["はい、もう行きません。しつれいします。", "いいえ、来ません。しつれいします。", "はいもういきませんしつれいします", "いいえこませんしつれいします"];

  it("does not pass a wrong answer that shares the long ending", () => {
    expect(saidLine(["はい、もう行きません。しつれいします。"], answers, wrong)).toBe(false);
    expect(saidLine(["はいもういきませんしつれいします"], answers, wrong)).toBe(false);
    expect(saidLine(["はいもういきませんしつれします"], answers, wrong)).toBe(false);
    expect(saidLine(["はいもう行きませんしつれいします"], answers, wrong)).toBe(false);
  });

  it("passes the answers, and stays lenient with rough recognition", () => {
    for (const a of answers) expect(saidLine([a], answers, wrong)).toBe(true);
    expect(saidLine(["はいまたきますしつれいします"], answers, wrong)).toBe(true);
    expect(saidLine(["はい また来ます 失礼します"], answers, wrong)).toBe(true);
    expect(saidLine(["はいまたきますしつれします"], answers, wrong)).toBe(true);
  });

  it("takes the answer from a lower candidate, but not when the best one is a wrong answer", () => {
    expect(saidLine(["はいまた北"], answers, wrong)).toBe(false);
    expect(saidLine(["はいまた北", "はい、また来ます。しつれいします。"], answers, wrong)).toBe(true);
    expect(saidLine(["はい、もう行きません。しつれいします。", "はい、もう来ます。しつれいします。"], answers, wrong)).toBe(false);
  });

  it("reads numbers heard as digits", () => {
    const yen = ["三百円です。", "さんびゃくえんです"];
    const notYen = ["五百円です。", "八百円です。", "ごひゃくえんです", "はっぴゃくえんです"];
    expect(saidLine(["300円です"], yen, notYen)).toBe(true);
    expect(saidLine(["500円です"], yen, notYen)).toBe(false);
  });
});

// Every N5 call and meeting, built as the database stores it: each answer passes and each wrong answer does not.
const lines: { where: string; line: You }[] = [];
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5")) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    const built = (await buildPlace(p, f, tag, { explanations: notesFor("n5").explanations })).built;
    for (const c of [built.call, built.meet]) for (const l of c?.lines ?? []) if (l.who === "you") lines.push({ where: `${t}-${n}`, line: l });
  }
}, 120000);

describe("the N5 calls and meetings", () => {
  it("pass every answer and its reading, and no wrong answer", () => {
    expect(lines.length).toBeGreaterThan(0);
    for (const { where, line } of lines) {
      for (const a of line.answers) expect(saidLine([a], line.answers, line.wrongSaid ?? line.wrong), `${where} ${a}`).toBe(true);
      for (const w of line.wrongSaid ?? line.wrong) expect(saidLine([w], line.answers, line.wrongSaid ?? line.wrong), `${where} ${w}`).toBe(false);
    }
  });
});
