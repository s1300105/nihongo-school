import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { PlaceData } from "./place";
import { isGraded } from "./build";
import { GATE_LINES } from "@/lib/speech";
import { gateBetween } from "./gate";
import { contrasts } from "./near";
import { bothFit, bothRight, PARTICLES, sameMeaning } from "./kit";
import { plain } from "./tiles";
import { PAGES } from "./notebook";
import { buildReview, pickRank, readableSentences, reviewables } from "./review";
import { glossaryOf } from "@/lib/syllabus/gloss";
import { buildGate, GATE_BACKGROUND, GATE_PARTS, GATE_TOTAL, gradeGate, keyOf, scoreGate, spread, sentenceOf, weightOf } from "./gate";

// Every place of N5 and of N4, built as the database stores it.
const RANKS = ["n5", "n4"] as const;
const byRank: Record<string, PlaceData[]> = {};
const problems: Record<string, string[]> = { n5: [], n4: [] };
let all: PlaceData[] = [];
beforeAll(async () => {
  for (const rank of RANKS) {
    const { tag, places } = await offlineTagger(rank);
    const last = Math.max(...places.map((p) => p.seq));
    for (const list of [...Object.values(GATE_LINES[rank]), Object.values(gateBetween(rank))])
      for (const [ja] of list) for (const p of (await tag(ja, last + 1)).problems) problems[rank].push(`${ja}: ${JSON.stringify(p)}`);
    const pictures = pictureCodes();
    const categories = wordCategories(rank);
    const { notes, grammarNotes, explanations, kanjiReadings } = notesFor(rank);
    const built: PlaceData[] = [];
    for (const [t, n, f] of placeFiles(rank)) {
      const p = places.find((x) => x.town === t && x.number === n)!;
      built.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { pictures, categories, notes, grammarNotes, explanations, kanjiReadings, kanaBefore: kanaBefore(places, p.seq) })).built });
    }
    byRank[rank] = built.sort((a, b) => a.seq - b.seq);
  }
  all = byRank.n5;
}, 240000);

/** Freezes a value and everything in it, so that a write to it throws. */
const freeze = <T>(x: T): T => {
  if (x && typeof x === "object" && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(freeze);
  }
  return x;
};

describe.each(RANKS)("content shared between students at %s (lib/server/syllabus.ts)", (rank) => {
  it("is only read by the gate, the review and the glossary", () => {
    const places = freeze(structuredClone(byRank[rank]));
    const met = new Set(places.flatMap((p) => [...p.content.words, ...p.content.grammar, ...(p.content.kana ?? [])].map((i) => i.code)));
    for (const seed of [1, 2, 3]) {
      expect(() => buildGate({ rank, places, memory: new Map(), seed })).not.toThrow();
      for (const gated of [false, true]) expect(() => buildReview({ places, met, known: new Set(), memory: new Map(), now: new Date(), seed, gated, first: new Set() })).not.toThrow();
    }
    expect(() => reviewables(places)).not.toThrow();
    expect(() => readableSentences(places, met)).not.toThrow();
    expect(() => glossaryOf(places, rank, new Map([...met].map((c) => [c, 1])))).not.toThrow();
  });
});

describe.each(RANKS)("the tengu's gate at %s", (rank) => {
  const places = () => byRank[rank];
  it("has 30 graded questions, 10 in each part, none spoken or typed", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const g = buildGate({ rank, places: places(), memory: new Map(), seed });
      expect(g.exercises.filter(isGraded)).toHaveLength(GATE_TOTAL);
      expect(g.exercises.filter((x) => x.kind === "story")).toHaveLength(2);
      expect(g.parts.every((p, i) => (p === null) === (g.exercises[i].kind === "story"))).toBe(true);
      expect(g.answers.every((a, i) => !isGraded(g.exercises[i]) || (a.q && a.a))).toBe(true);
      expect(g.exercises.some((x) => x.kind === "say" || x.kind === "type")).toBe(false);
      for (const p of Object.keys(GATE_PARTS) as (keyof typeof GATE_PARTS)[]) expect(g.parts.filter((x) => x === p)).toHaveLength(GATE_PARTS[p].count);
      expect(g.tested.every((t, i) => t.length > 0 || g.parts[i] === null)).toBe(true);
      const listens = g.exercises.filter((x) => x.kind === "listen");
      expect(listens).toHaveLength(5);
      // every option heard is a sentence of the content (nothing given away without listening)
      const content = new Set(places().flatMap((p) => p.content.sentences.map((s) => s.ja)));
      for (const x of listens) if (x.kind === "listen") for (const o of x.options) expect(content.has(o)).toBe(true);
      // the tengu's words between the parts are this gate's
      const said = g.exercises.flatMap((x) => (x.kind === "story" ? x.lines.map((l) => l.ja) : []));
      expect(said).toEqual([GATE_LINES[rank].grammar[0][0], GATE_LINES[rank].reading[0][0]]);
    }
  });

  it("asks about every town", () => {
    const g = buildGate({ rank, places: places(), memory: new Map(), seed: 7 });
    const townOfCode = new Map<string, number>();
    for (const p of places()) for (const w of p.content.words) if (!townOfCode.has(w.code)) townOfCode.set(w.code, Math.ceil(p.seq / 9));
    const towns = new Set(g.tested.filter((_, i) => g.parts[i] === "words").flat().map((c) => townOfCode.get(c)));
    expect(towns.size).toBe(8);
  });

  it("asks only about this rank's items", () => {
    const g = buildGate({ rank, places: places(), memory: new Map(), seed: 11 });
    const taught = new Set(places().flatMap((p) => [...p.content.words, ...p.content.grammar].map((i) => i.code)));
    for (const c of g.tested.flat()) expect(taught.has(c)).toBe(true);
  });

  it("never offers two particles that often both fit, one against the other (ここに・ここで並ぶ, 高い所に・まで行く, 島が・を見られる, 近くに・の, 背が・の高い人, 山を・に登る)", () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const x of buildGate({ rank, places: places(), memory: new Map(), seed }).exercises) {
        if (x.kind === "fill" && PARTICLES.has(x.options[x.answer])) for (const o of x.options) if (o !== x.options[x.answer]) expect(bothFit(x.options[x.answer], o, x.before, x.after), `${seed}: ${x.before}＿${x.after} ${o}`).toBe(false);
        if (x.kind === "spot") expect(bothFit(x.right, x.parts[x.wrong].text, x.parts.slice(0, x.wrong).map((p) => p.text).join(""), x.parts.slice(x.wrong + 1).map((p) => p.text).join("")), `${seed}: ${x.say} ${x.parts[x.wrong].text}`).toBe(false);
      }
  }, 120000);

  it("never offers two words for the same thing, one against the other (贈り物・プレゼント, 準備・支度), but those that contrast (毎朝・毎晩)", () => {
    const wordOf = new Map(places().flatMap((p) => p.content.words.map((w) => [w.label, w] as const)));
    for (let i = 0; i < 40; i++) {
      const seed = 1798027200 + i * 900;
      for (const x of buildGate({ rank, places: places(), memory: new Map(), seed }).exercises) {
        if (x.kind !== "fill") continue;
        const right = wordOf.get(x.options[x.answer]);
        if (right) for (const o of x.options) if (o !== right.label && wordOf.has(o) && !contrasts(right.label, o)) expect(sameMeaning(right, wordOf.get(o)!), `${seed}: ${x.say} ${o}`).toBe(false);
      }
    }
  }, 60000);

  it("asks about a sentence once in a test (review-48)", () => {
    // (among them the tests of spring and summer where one came twice)
    for (const seed of [1798027200, 1798030200, 1798039800, 1798043100, 1798053000, ...Array.from({ length: 30 }, (_, i) => i + 1)]) {
      const g = buildGate({ rank, places: places(), memory: new Map(), seed });
      const asked = g.exercises.filter(isGraded).map((x) => plain(sentenceOf(x))).filter((s) => s.length > 5);
      expect(asked.filter((s, i) => asked.indexOf(s) !== i), String(seed)).toEqual([]);
    }
  }, 60000);

  it("has the tengu say nihongo-content's lines (content/syllabus/<rank>/scenes.json)", () => {
    const file = new URL(`../../../../../content/syllabus/${rank}/scenes.json`, import.meta.url);
    if (!existsSync(file)) return;
    const { gate } = JSON.parse(readFileSync(file, "utf8")) as { gate: Record<string, [string, string][]> };
    for (const [part, lines] of Object.entries(gate)) expect(GATE_LINES[rank][part as keyof (typeof GATE_LINES)[typeof rank]]).toEqual(lines);
  });

  it("has the tengu say only what has been taught by the gate", () => {
    expect(problems[rank]).toEqual([]);
  });
});

describe("the memory review after a failed test at N4's gate", () => {
  it("reads N4's sentences with N5 known, and grades only N4's items", () => {
    const own = (ps: PlaceData[]) => new Set(ps.flatMap((p) => [...p.content.words, ...p.content.grammar, ...(p.content.kana ?? [])].map((i) => i.code)));
    const n4 = own(byRank.n4);
    const n5 = own(byRank.n5);
    const missed = new Set([...n4].slice(0, 7));
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = buildReview({ places: byRank.n4, met: new Set(n4), known: n5, memory: new Map(), now: new Date(), seed, gated: false, first: missed });
      expect(r.exercises.length).toBeGreaterThan(0);
      for (const c of r.tested.flat()) expect(n4.has(c)).toBe(true);
    }
  });
});

describe("kana in the review once every kana is read (docs/依頼/app/2026-12-24_reviewからapp_復習で採点されないカタカナが残る.md)", () => {
  it("asks each due kana that no page of the notebook has, so that it can be put right and the other rank comes", () => {
    const stuck = ["K055", "K063", "K075", "K081", "K083", "K084", "K088", "K089", "K090", "K097"];
    const now = new Date("2026-12-24T00:00:00Z");
    const met = Object.fromEntries(RANKS.map((r) => [r, (({ words, grammar, kana }) => new Set([...words.keys(), ...grammar.keys(), ...kana.keys()]))(reviewables(byRank[r]))]));
    const n4Due = new Set([...met.n4].slice(0, 9));
    const held = (code: string, due: boolean) => ({ code, due_at: due ? "2026-12-20T00:00:00Z" : "2027-06-01T00:00:00Z", stability: 1, lapses: 0, last_grade: 3 });
    for (const seed of [1, 2, 3, 4, 5]) {
      const memory = new Map([...met.n5].map((c) => [c, held(c, stuck.includes(c))]));
      const r = buildReview({ places: byRank.n5, met: met.n5, memory, now, seed, gated: false });
      expect(r.dueCount).toBe(10);
      expect(r.exercises).toHaveLength(PAGES);
      const asked = r.items.map((x) => x.code).filter((c) => stuck.includes(c));
      expect(asked.length).toBeGreaterThanOrEqual(4);
      // what was left comes next time
      const after = new Map([...met.n5].map((c) => [c, held(c, stuck.includes(c) && !asked.includes(c))]));
      const next = buildReview({ places: byRank.n5, met: met.n5, memory: after, now, seed, gated: false });
      expect(new Set([...asked, ...next.tested.flat()])).toEqual(new Set([...asked, ...next.tested.flat(), ...stuck]));
      expect(r.tested.length).toBe(r.exercises.length);
      expect(r.notes.length).toBe(r.exercises.length);
      // the notebook first, then a question that can be answered with the sound off
      const kinds = r.exercises.map((x) => x.kind);
      expect(kinds.lastIndexOf("mark")).toBeLessThan(kinds.indexOf("choice"));
      expect(kinds).not.toContain("listen");
      const ranks = RANKS.map((rank) => ({ rank, codes: [...met[rank]] }));
      const all = (after: ReadonlySet<string>) =>
        new Map([...[...met.n5].map((c) => [`n5|${c}`, held(c, stuck.includes(c) && !after.has(c))] as const), ...[...met.n4].map((c) => [`n4|${c}`, held(c, n4Due.has(c))] as const)]);
      expect(pickRank(ranks, all(new Set()), now)).toBe("n5");
      expect(pickRank(ranks, all(new Set([...r.tested, ...next.tested].flat())), now)).toBe("n4");
    }
  });
});

describe("particles that both fit, in a test", () => {
  it("knows them by what is beside them", () => {
    expect(bothFit("が", "の", "背", "高い人は誰ですか。")).toBe(true);
    expect(bothFit("に", "を", "山", "登るのが好きですか。")).toBe(true);
    expect(bothFit("を", "に", "山", "登るのが好きですか。")).toBe(true);
    expect(bothFit("を", "に", "魚", "食べます。")).toBe(false);
    expect(bothFit("が", "に", "背", "高い人は誰ですか。")).toBe(false);
    // (with my family: 家族と and 家族で)
    expect(bothFit("と", "で", "新しい年に、家族", "温泉に行きます。")).toBe(true);
    expect(bothFit("と", "で", "友達", "温泉に行きます。")).toBe(false);
  });
});

describe("particles that both fit, in a lesson", () => {
  it.each([
    ["に", "まで", "公園", "行きましょう。"],
    ["は", "に", "金曜日", "午後五時に帰ります。"],
    ["は", "の", "村", "店が少ないです。"],
    ["は", "の", "昨日", "雨がふりました。"],
    ["を", "で", "空", "飛びます。"],
    ["に", "から", "友達", "カメラを借りました。"],
    ["に", "を", "山", "登ります。"],
    ["を", "から", "駅", "出ます。"],
    ["に", "と", "友達", "会いました。"],
    ["に", "で", "旅館", "泊まります。"],
    ["に", "で", "ここ", "並んでください。"],
    ["が", "を", "何", "食べたいですか。"],
    ["が", "で", "みんな", "踊りはじめました。"],
    ["に", "と", "町の学校に入学すること", "なりました。"],
    ["で", "に", "りんごを切ったあと", "、手を洗いました。"],
    ["で", "は", "ご飯の後", "、散歩します。"],
    ["から", "に", "三時五分", "始まります。"],
    ["から", "は", "午後", "晴れますか。"],
    ["から", "で", "駅", "バスに乗ります。"],
    ["から", "に", "窓", "光が入ります。"],
    ["から", "に", "雲の間", "光が見えました。"],
    ["を", "が", "汚れた布団", "押し入れに入れてある。"],
    ["が", "を", "棚に人形", "飾ってあります。"],
    ["で", "に", "港に行く途中", "、魚を釣りました。"],
    ["と", "に", "去年", "比べて、今年は暑いです。"],
    ["に", "で", "試合", "負けました。"],
    ["に", "を", "魚", "触りました。"],
    ["から", "の", "雲の間", "光が見えました。"],
    ["に", "は", "この旅館", "泊まれます。"],
    ["の", "から", "ベル", "音が聞こえます。"],
    ["に", "から", "猫又さん", "起こされました。"],
  ])("leaves out %s and %s: %s＿%s", (right, x, before, after) => {
    expect(bothRight(right, x, before, after)).toBe(true);
    expect(bothRight(x, right, before, after)).toBe(true);
  });
  it("still asks what the lesson teaches", () => {
    expect(bothRight("で", "に", "公園", "遊びます。")).toBe(false);
    expect(bothRight("に", "と", "読めるよう", "なりました。")).toBe(false);
    expect(bothRight("に", "で", "公園", "行きます。")).toBe(false);
    expect(bothRight("に", "を", "公園", "行きます。")).toBe(false);
    expect(bothRight("は", "に", "私", "学生です。")).toBe(false);
    expect(bothRight("を", "が", "水", "飲みます。")).toBe(false);
    expect(bothRight("が", "を", "犬", "います。")).toBe(false);
    expect(bothRight("を", "が", "何", "食べましたか。")).toBe(false);
    expect(bothRight("から", "に", "午前九時", "午後五時までです。")).toBe(false);
    expect(bothRight("から", "に", "駅", "歩きます。")).toBe(false);
    expect(bothRight("で", "に", "電車", "町に行きます。")).toBe(false);
    expect(bothRight("が", "を", "窓", "開いています。")).toBe(false);
  });
});

describe("the tengu's gate", () => {
  it("is the same test for the same seed", () => {
    const a = buildGate({ places: all, memory: new Map(), seed: 9 });
    const b = buildGate({ places: all, memory: new Map(), seed: 9 });
    expect(a.tested).toEqual(b.tested);
  });

  it("asks weak items more often", () => {
    expect(weightOf({ stability: 0.5, last_grade: 1, lapses: 3 })).toBeGreaterThan(weightOf({ stability: 30, last_grade: 3, lapses: 0 }));
    let rand = 1;
    const next = () => ((rand = (rand * 16807) % 2147483647) / 2147483647);
    let weakFirst = 0;
    for (let i = 0; i < 400; i++) if (spread(new Map([[1, ["weak", "strong"]]]), 1, (x) => (x === "weak" ? 3 : 1), next)[0] === "weak") weakFirst++;
    expect(weakFirst).toBeGreaterThan(260);
  });

  it("scores by part", () => {
    expect(scoreGate(["words", "words", "grammar", "reading"], [true, false, true, null])).toEqual({ words: 1, grammar: 1, reading: 0 });
  });
});

describe("gradeGate", () => {
  it("scores the answers given against the keys kept on the server", () => {
    const keys = [{ pick: 2 }, null, { accepted: ["パンを食べます。"] }, { pick: 0 }, { pick: 1 }];
    expect(gradeGate(keys, [2, null, ["パン", "を", "食べます", "。"], 1, null])).toEqual([true, null, true, false, false]);
    // (a true from the browser is not an answer)
    expect(gradeGate([{ pick: 1 }], [true as unknown as number])).toEqual([false]);
  });

  it("keeps a key for every question of a test, and none for the tengu's lines", () => {
    const built = buildGate({ places: all, memory: new Map(), seed: 3 });
    expect(built.keys).toHaveLength(built.exercises.length);
    built.exercises.forEach((x, i) => expect(built.keys[i] === null).toBe(built.parts[i] === null));
    // the right answers score 30 of 30, the boundary is the database's (24)
    const right = built.exercises.map((x) => {
      const k = keyOf(x);
      return !k ? null : "pick" in k ? k.pick : x.kind === "build" ? [x.answer] : null;
    });
    expect(gradeGate(built.keys, right).filter((f) => f === true)).toHaveLength(GATE_TOTAL);
    expect(gradeGate(built.keys, []).filter((f) => f === true)).toHaveLength(0);
  });
});

describe("the gate's still", () => {
  it.each(Object.entries(GATE_BACKGROUND))("has the %s gate's picture", (_, path) => {
    expect(existsSync(new URL(`../../../public${path}`, import.meta.url))).toBe(true);
  });
});
