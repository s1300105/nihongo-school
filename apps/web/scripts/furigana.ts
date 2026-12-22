/**
 * Writes src/lib/furigana-words.json: how every kanji word of the content is read, for the furigana of the lessons
 * (lib/furigana.ts). Run from apps/web after the content (or a line of lib/speech.ts, lib/friends.ts) changes:
 *
 *   pnpm exec tsx scripts/furigana.ts           # write the file
 *   pnpm exec tsx scripts/furigana.ts --list    # also print each word with its readings and how often each comes
 *
 * A word read wrong is put right with a rule in lib/syllabus/furigana-build.ts, never in the JSON.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { furiganaTexts } from "@/lib/syllabus/furigana-texts";
import { makeWords } from "@/lib/syllabus/furigana-build";
import { ROOT } from "@/lib/syllabus/offline";

const texts = await furiganaTexts();
const words = makeWords(texts);
writeFileSync(path.join(ROOT, "apps/web/src/lib/furigana-words.json"), `${JSON.stringify(words, null, 0).replace(/^\{/, "{\n").replace(/","/g, '",\n"').replace(/\}$/, "\n}")}\n`);
console.error(`${texts.size} texts, ${Object.keys(words).length} words`);
if (process.argv.includes("--list")) {
  const seen = new Map<string, Map<string, string[]>>();
  for (const [text, units] of texts)
    for (const u of units) {
      const r = seen.get(u.text) ?? new Map<string, string[]>();
      r.set(u.reading, [...(r.get(u.reading) ?? []), text]);
      seen.set(u.text, r);
    }
  for (const [word, r] of [...seen].sort(([a], [b]) => (a < b ? -1 : 1))) console.log(`${word} ${[...r].map(([k, v]) => `${k}(${v.length}${r.size > 1 ? `：${v.slice(0, 3).join("／")}` : ""})`).join(" ")}`);
}
