import { describe, expect, it } from "vitest";
import { buildPlace, expandReason, kanjiReadingErrors, meaningClashes, sameEnglish } from "./content";
import { GUEST_IDS } from "@/lib/mascot";
import { earlierPlaces, kanaBefore, loadPlaces, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "./offline";

// Every place file in content/syllabus/n5/places must pass the syllabus check before it can be loaded.
describe("N5 place content", async () => {
  const files = placeFiles("n5");
  const { tag, places } = files.length ? await offlineTagger("n5") : { tag: null, places: [] };
  it.each(files.map(([town, place, file]) => [`${town}-${place}`, town, place, file] as const))("%s", async (_, town, number, file) => {
    const place = places.find((p) => p.town === town && p.number === number);
    expect(place, `no syllabus place ${town}-${number}`).toBeTruthy();
    // With the word notes and the full grammar explanations, whose sentences are checked too.
    const { errors, built } = await buildPlace(place!, file, tag!, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(places, place!.seq) });
    expect(errors).toEqual([]);
    for (const g of built.grammar) expect(g.detail, `${town}-${number} ${g.code} has no full explanation`).toBeTruthy();
  }, 60000);

  it("refuses a full grammar explanation with a word not taught yet", async () => {
    const [town, number, file] = files[0];
    const place = places.find((p) => p.town === town && p.number === number)!;
    const { grammarNotes, notes } = notesFor("n5");
    const code = Object.keys(file.grammar ?? {})[0];
    const bad = { ...grammarNotes, [code]: { ...grammarNotes[code], examples: [["これは電車です。", "This is a train."]] as [string, string][] } };
    const { errors } = await buildPlace(place, file, tag!, { notes, grammarNotes: bad });
    expect(errors.some((e) => e.includes("電車"))).toBe(true);
  }, 60000);
  it("words homework pairs from the explanation table, and refuses what it cannot", async () => {
    const { explanations } = notesFor("n5");
    for (const [k, e] of Object.entries(explanations)) {
      expect(e.verb && e.use && /^\d+-\d+$/.test(e.from), `explanations.json ${k}`).toBeTruthy();
      expect(e.use.length, `explanations.json ${k} is too long`).toBeLessThanOrEqual(45);
    }
    expect(expandReason("pair: の / は", explanations).reason).toBe(
      `の ${explanations["の"].verb} ${explanations["の"].use}, and は ${explanations["は"].verb} ${explanations["は"].use}.`,
    );
    expect(expandReason("pair: の / ないもの", explanations).error).toBeTruthy();
    expect(expandReason("pair: の / 何", explanations).error).toMatch(/動詞/);
    expect(expandReason("X is a.", explanations)).toEqual({ reason: "X is a." });
    // a sense taught later may not be used yet
    const [town, number, file] = files.find(([t, n]) => t === 2 && n === 3)!;
    const place = places.find((p) => p.town === town && p.number === number)!;
    const early = { ...file, homework: [["パン[が]ください。", "を", "の", "Bread, please.", "pair: を / が:like"] as [string, string, string, string, string]] };
    const { errors } = await buildPlace(place, early, tag!, { explanations });
    expect(errors.some((e) => e.includes("2-5 で教える"))).toBe(true);
    // the third choice must be another correction, and use only words taught so far
    const sameAlt = { ...file, homework: [["パン[が]ください。", "を", "を", "Bread, please.", "With ください, the thing you ask for takes を."] as [string, string, string, string, string]] };
    expect((await buildPlace(place, sameAlt, tag!, { explanations })).errors.some((e) => e.includes("違う直し"))).toBe(true);
    const lateAlt = { ...file, homework: [["パン[が]ください。", "を", "電車", "Bread, please.", "With ください, the thing you ask for takes を."] as [string, string, string, string, string]] };
    expect((await buildPlace(place, lateAlt, tag!, { explanations })).errors.some((e) => e.includes("違う直しの文に未習の語"))).toBe(true);
    const blanks = { ...file, homework: [["パン[が]ください。", "を", "の", "Bread, please.", "It takes {を|が}."] as [string, string, string, string, string]] };
    expect((await buildPlace(place, blanks, tag!, { explanations })).errors.some((e) => e.includes("ふつうの文"))).toBe(true);
  }, 60000);
  it("checks Kappa's translations: good Japanese that says something else", async () => {
    const { explanations } = notesFor("n5");
    const [town, number, file] = files.find(([t, n]) => t === 2 && n === 3)!;
    const place = places.find((p) => p.town === town && p.number === number)!;
    const row = ["This is bread.", "[それ]はパンです。", "これ", "あれ", "pair: これ / それ"] as [string, string, string, string, string];
    const { errors, built } = await buildPlace(place, { ...file, homework: [], translate: [row] }, tag!, { explanations });
    expect(errors).toEqual([]);
    expect(built.translate?.[0]).toMatchObject({ ja: "これはパンです。", en: "This is bread.", fix: "これ", alt: "あれ" });
    expect(built.translate?.[0].parts[built.translate[0].wrong].text).toBe("それ");
    // Kappa's own sentence is checked like any other: a word not taught yet is refused.
    const late = { ...file, translate: [["This is bread.", "[電車]はパンです。", "これ", "あれ", "This one is in my hand."] as [string, string, string, string, string]] };
    expect((await buildPlace(place, late, tag!, { explanations })).errors.some((e) => e.includes("翻訳") && e.includes("電車"))).toBe(true);
    const shape = { ...file, translate: [["", "[それ]はパンです。", "これ", "あれ", "x."]] as unknown as [string, string, string, string, string][] };
    expect((await buildPlace(place, shape, tag!, { explanations })).errors.some((e) => e.includes("翻訳の形"))).toBe(true);
  }, 60000);
  it("checks Kappa's essays: their length, their mistakes, their words", async () => {
    const [town, number, file] = files.find(([t, n]) => t === 2 && n === 3)!;
    const place = places.find((p) => p.town === town && p.number === number)!;
    const essay = {
      title: "At the bakery",
      lines: [
        ["これはパンです。", "This is bread."],
        ["パンは[二つ]です。", "一つ", "三つ", "There is one bread.", "Kappa wrote one bread in the first sentence."],
        ["パンをください。", "Bread, please."],
      ] as ([string, string] | [string, string, string, string, string])[],
    };
    const { errors, built } = await buildPlace(place, { ...file, essay: [essay] }, tag!);
    expect(errors).toEqual([]);
    const lines = built.essay![0].lines;
    expect(lines.map((l) => l.ja)).toEqual(["これはパンです。", "パンは一つです。", "パンをください。"]);
    expect(lines[1].mistake).toMatchObject({ fix: "一つ", alt: "三つ" });
    expect(lines[1].parts[lines[1].mistake!.wrong].text).toBe("二つ");
    expect(lines[0].parts.map((p) => p.text).join("")).toBe("これはパンです。");
    expect(lines[0].parts.filter((p) => p.tile).length).toBeGreaterThan(1);
    const none = { title: "At the bakery", lines: [essay.lines[0], essay.lines[2], ["パンは一つです。", "One bread."]] as [string, string][] };
    expect((await buildPlace(place, { ...file, essay: [none] }, tag!)).errors.some((e) => e.includes("間違いが 0"))).toBe(true);
    const short = { title: "", lines: essay.lines.slice(0, 2) };
    const said = (await buildPlace(place, { ...file, essay: [short] }, tag!)).errors.join("\n");
    expect(said).toMatch(/題/);
    expect(said).toMatch(/2 文/);
    const late = { title: "Train", lines: [...essay.lines.slice(0, 2), ["これは電車です。", "This is a train."]] as [string, string][] };
    expect((await buildPlace(place, { ...file, essay: [late] }, tag!)).errors.some((e) => e.includes("作文") && e.includes("電車"))).toBe(true);
  }, 60000);
  it("has a phone call at every third place", () => {
    for (const [town, number, file] of files) expect(!!file.call, `${town}-${number}`).toBe(number % 3 === 0);
  });
  it("checks a phone call: its words, its new words, and its turns", async () => {
    const [town, number, file] = files.find(([t, n]) => t === 2 && n === 3)!;
    const place = places.find((p) => p.town === town && p.number === number)!;
    const call = {
      from: "tanuki",
      about: "Tanuki needs bread.",
      new: { もしもし: "hello (on the phone)" },
      lines: [
        ["tanuki", "もしもし、パンをください。", "Hello, bread, please."],
        ["you", "一つですか。", "Ask if it is one.", [], ["電車ですか。", "二つです。"]],
        ["tanuki", "はい、一つです。", "Yes, one."],
        ["you", "はい。", "Say yes.", [], ["いいえ。", "これです。"]],
        ["tanuki", "ありがとうございます。", "Thank you."],
        ["you", "さようなら。", "Say goodbye.", [], ["こんにちは。", "すみません。"]],
        ["tanuki", "さようなら。", "Bye."],
      ],
    };
    const { errors, built } = await buildPlace(place, { ...file, call }, tag!);
    expect(errors.filter((e) => e.includes("電話"))).toEqual([expect.stringContaining("電車")]); // wrong answers are checked too
    expect(built.call?.lines[1]).toMatchObject({ who: "you", ja: "一つですか。", wrong: ["電車ですか。", "二つです。"] });
    expect((built.call?.lines[1] as { answers: string[] }).answers.length).toBeGreaterThan(1); // with its reading
    const bad = { ...call, from: "nurikabe", new: {}, lines: [call.lines[1], ...call.lines.slice(2, 4)] };
    const r = await buildPlace(place, { ...file, call: bad }, tag!);
    const said = r.errors.join("\n");
    expect(said).toMatch(/nurikabe/);
    expect(said).toMatch(/もしもし|行（/);
    expect(said).toMatch(/相手が話し始め/);
  }, 60000);
  it("checks a meeting on the road like a call, with a yokai of the towns and never at a place with a call", async () => {
    const [town, number, file] = files.find(([t, n]) => t === 2 && n === 3)!;
    const place = places.find((p) => p.town === town && p.number === number)!;
    const lines = [
      ["tanuki", "こんにちは。パンです。", "Hello. Bread!"],
      ["you", "いくらですか。", "Ask how much it is.", [], ["電車ですか。", "二つです。"]],
      ["tanuki", "百円です。", "100 yen."],
      ["you", "一つください。", "Ask for one.", [], ["二つください。", "いいえ。"]],
      ["tanuki", "ありがとうございます。", "Thank you."],
      ["you", "さようなら。", "Say goodbye.", [], ["こんにちは。", "すみません。"]],
      ["tanuki", "さようなら。", "Bye."],
    ];
    const meet = { who: "tanuki", about: "Tanuki jumps out with bread.", lines };
    const { errors, built } = await buildPlace(place, { ...file, call: undefined, meet }, tag!);
    expect(errors.filter((e) => e.includes("出会い"))).toEqual([expect.stringContaining("電車")]);
    expect(built.meet).toMatchObject({ from: "tanuki", about: meet.about });
    expect(built.meet?.lines).toHaveLength(7);
    const r = await buildPlace(place, { ...file, meet: { ...meet, who: "kappa" } }, tag!); // (2-3 has a call)
    const said = r.errors.join("\n");
    expect(said).toMatch(/出会う妖怪「kappa」/);
    expect(said).toMatch(/電話のある Chapter に出会いは置かない/);
  }, 60000);
  it("has files or nothing to check", () => expect(files.length).toBeGreaterThanOrEqual(0));
  it("finds the same English said with other Japanese", () => {
    expect(sameEnglish("Thanks, Mr. Kappa.")).toBe(sameEnglish("thanks, kappa"));
    expect(sameEnglish("An apple, please.")).toBe(sameEnglish("Apple, please"));
    const one = (ja: string, en: string, accepted: string[] = []) => ({ name: "x", sentences: [{ ja, en, accepted }], words: [] });
    expect(meaningClashes([one("コーヒーをください。", "Coffee, please."), one("コーヒーをおねがいします。", "Coffee, please.")])).toHaveLength(1);
    expect(meaningClashes([one("コーヒーをください。", "Coffee, please.", ["コーヒーをおねがいします。"]), one("コーヒーをおねがいします。", "Coffee, please.")])).toEqual([]);
    expect(meaningClashes([one("おはよう。", "Morning."), one("おはようございます。", "Good morning.")])).toEqual([]);
  });
});

// N4's place files (content/syllabus/n4/places) pass the same check, with N4's syllabus and notes.
describe("N4 place content", async () => {
  const files = placeFiles("n4");
  const { tag, places } = files.length ? await offlineTagger("n4") : { tag: null, places: [] };
  if (!files.length) it("has no place files yet", () => expect(files).toEqual([]));
  else
    it.each(files.map(([town, place, file]) => [`${town}-${place}`, town, place, file] as const))("%s", async (_, town, number, file) => {
      const place = places.find((p) => p.town === town && p.number === number);
      expect(place, `no syllabus place ${town}-${number}`).toBeTruthy();
      const { errors, built } = await buildPlace(place!, file, tag!, { pictures: pictureCodes(), categories: wordCategories("n4"), ...notesFor("n4"), kanaBefore: kanaBefore(places, place!.seq) });
      expect(errors).toEqual([]);
      for (const g of built.grammar) expect(g.detail, `${town}-${number} ${g.code} has no full explanation`).toBeTruthy();
    }, 60000);
  it("has a phone call at every third place, from the town's guest", () => {
    for (const [town, number, file] of files) {
      expect(!!file.call, `${town}-${number}`).toBe(number % 3 === 0);
      if (file.call) expect(file.call.from, `${town}-${number}`).toBe(GUEST_IDS[town - 1]);
    }
  });
});

// One English said with two Japanese is checked across the ranks too: a student who has done N5 meets both.
describe("both ranks", () => {
  it("have no two Japanese for one English across places, unless accepted for each other", async () => {
    const built = [];
    for (const rank of ["n5", "n4"]) {
      const files = placeFiles(rank);
      if (!files.length) continue;
      const { tag, places } = await offlineTagger(rank);
      for (const [town, number, file] of files) {
        const place = places.find((p) => p.town === town && p.number === number)!;
        built.push({ name: `${rank.toUpperCase()} ${town}-${number}`, ...(await buildPlace(place, file, tag, { kanaBefore: kanaBefore(places, place.seq) })).built });
      }
    }
    expect(meaningClashes(built)).toEqual([]);
  }, 300000);
});

// Kanji readings (content/syllabus/<rank>/kanji-readings.json): kana traps, not the word's own reading, from a word
// the rank teaches.
describe("kanji readings", () => {
  for (const rank of ["n5", "n4"]) {
    it(`${rank}: every entry is well formed and its traps come from taught words`, () => {
      const { kanjiReadings } = notesFor(rank);
      // (the rank's own words have an entry; a trap may come from them or from a rank before: N5 words for N4)
      const words = (places: { items: { kind: string; label: string; reading?: string }[] }[]) => {
        const out = new Map<string, string>();
        for (const p of places) for (const i of p.items) if (i.kind === "word") out.set(`${i.label}:${i.reading}`, i.reading ?? "").set(i.label, i.reading ?? "");
        return out;
      };
      const own = words(loadPlaces(rank).places);
      const taught = new Map([...words(earlierPlaces(rank).places), ...own]);
      const errors = Object.entries(kanjiReadings).flatMap(([key, k]) =>
        own.has(key) ? kanjiReadingErrors(key, own.get(key)!, k, (from) => taught.has(from)) : [`漢字の読み「${key}」は教材で教える語ではない`],
      );
      expect(errors).toEqual([]);
    });
  }

  it("catches bad entries", () => {
    const errors = kanjiReadingErrors("一人", "ひとり", { kind: "special", traps: [{ reading: "ひとり", kind: "on", from: "X" }, { reading: "Ichi", kind: "kun", from: "一日" }] }, (f) => f === "一日");
    expect(errors.some((e) => e.includes("正しい読みと同じ"))).toBe(true);
    expect(errors.some((e) => e.includes("ひらがなだけ"))).toBe(true);
    expect(errors.some((e) => e.includes("「X」"))).toBe(true);
  });
});
