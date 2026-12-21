import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, homeworkParts } from "./content";
import { notesFor, offlineTagger, placeFiles } from "./offline";

// docs/依頼/app/2026-12-21_reviewからapp_宿題と翻訳と作文の誤答候補から前後の文字が消える件.md
const withAlt = (parts: { text: string }[], wrong: number, alt: string) => parts.map((p, i) => (i === wrong ? alt : p.text)).join("");

describe("the other correction (alt) keeps what the part keeps around the brackets", () => {
  it.each([
    // in the middle of a word, and ました at the end
    ["決して忘れ[ます]。", "ません", "ました", ["決して", "忘れません"], "決して忘れました。"],
    // a noun and its particle
    ["日本[は]か。", "です", "", ["日本です", "か"], "日本か。"],
    ["海で歌い[ます]です。", "たい", "", ["海で", "歌いたいです"], "海で歌いです。"],
  ] as const)("%s", (kappa, fix, alt, tiles, sentence) => {
    const hp = homeworkParts(kappa, fix, [...tiles])!;
    expect(hp).not.toBeNull();
    expect(withAlt(hp.parts, hp.wrong, hp.around[0] + alt + hp.around[1])).toBe(sentence);
    expect(withAlt(hp.parts, hp.wrong, hp.fix)).toBe(hp.ja);
  });
});

// Every N5 homework, translation and essay line, built as the database stores it: the alt choice makes the very
// sentence the content check looked at (the brackets with alt in them).
const rows: { where: string; kappa: string; alt: string; parts: { text: string }[]; wrong: number; built: string }[] = [];
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5")) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    const built = (await buildPlace(p, f, tag, { explanations: notesFor("n5").explanations })).built;
    const src = [...(f.homework ?? []).map((r) => [r[0], r[2]]), ...(f.translate ?? []).map((r) => [r[1], r[3]])];
    const out = [...(built.homework ?? []), ...(built.translate ?? [])];
    out.forEach((h, i) => rows.push({ where: `${t}-${n}`, kappa: src[i][0], alt: src[i][1], parts: h.parts, wrong: h.wrong, built: h.alt }));
    const lines = (f.essay ?? []).flatMap((e) => e.lines).filter((l) => l.length === 5) as [string, string, string, string, string][];
    const mist = (built.essay ?? []).flatMap((e) => e.lines).filter((l) => l.mistake);
    mist.forEach((l, i) => rows.push({ where: `${t}-${n} essay`, kappa: lines[i][0], alt: lines[i][2], parts: l.parts, wrong: l.mistake!.wrong, built: l.mistake!.alt }));
  }
}, 180000);

describe("the N5 homework, translations and essays", () => {
  it("make with alt the sentence the check looked at", () => {
    expect(rows.length).toBeGreaterThan(100);
    const off = rows.filter((r) => withAlt(r.parts, r.wrong, r.built) !== r.kappa.replace(/\[[^\]]*\]/, r.alt)).map((r) => `${r.where}: ${r.kappa}`);
    expect(off).toEqual([]);
  });
});
