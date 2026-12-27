import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import heard from "./speech-fixes-kana.json";

/**
 * How a sentence is to be read (content/syllabus/<rank>/speech-fixes.json) works best with its kanji left in: the voice
 * takes the accents from the words it knows, and reads a sentence written all in kana flat (app-158: 55 of them were
 * made again). So only the word it misreads is to be put in kana. `speech-fixes-kana.json` holds the ones that were
 * there before this check.
 */
const KANJI = /[一-龯々]+/g;
const RANKS = ["n5", "n4"];
const fixes = RANKS.flatMap((rank) => Object.entries(JSON.parse(readFileSync(join(process.cwd(), "../../content/syllabus", rank, "speech-fixes.json"), "utf8")) as Record<string, { say?: string }>));

/** A sentence with several kanji words, none of which its reading keeps. (With only one, that is the one to fix.) */
const allKana = (text: string, say = "") => /[。？！]$/.test(text) && (text.match(KANJI)?.length ?? 0) > 1 && !!say && !say.match(KANJI);

describe("the readings given to the voice", () => {
  it("tells a sentence put all in kana from one with only the misread word in kana", () => {
    expect(allKana("先生の番号は何番ですか。", "せんせいのばんごうはなんばんですか。")).toBe(true);
    expect(allKana("電車が空いています。", "電車がすいています。")).toBe(false);
    expect(allKana("ドアが開きました。", "ドアがあきました。")).toBe(false); // (nothing else to keep)
    expect(allKana("空いた", "すいた")).toBe(false);
  });

  it("keep the kanji the voice reads right", () => {
    const kana = fixes.filter(([text, f]) => allKana(text, f.say) && !heard.includes(text)).map(([text, f]) => `${text} → ${f.say}`);
    expect(kana, "読みの指定（speech-fixes.json）が全部かなです。平らに読まれやすいので、読み間違える語だけをかなにして、ほかの漢字は残してください（例：「電車が空いています。」→「電車がすいています。」）。残すと読み間違えるときは、録音を聞いて自然なことを確かめてから、apps/web/src/lib/speech-fixes-kana.json に文を足してください").toEqual([]);
  });

  it("lists no sentence that is no longer read in kana", () => {
    const now = new Set(fixes.filter(([text, f]) => allKana(text, f.say)).map(([text]) => text));
    expect(heard.filter((text) => !now.has(text)), "speech-fixes-kana.json から消してください（もう全部かなの指定ではありません）").toEqual([]);
  });
});
