/**
 * Writes src/lib/lesson/said-words.json: other ways to write the words of the syllabus, by how they sound (面白い for
 * おもしろい, 景観 for 警官). Speech recognition picks the spelling, so an answer said right can come back in another one
 * (lib/lesson/respell.ts). Run from apps/web after content/syllabus/<rank>/vocab.csv or data/levels/vocab.csv changes:
 *
 *   pnpm exec tsx scripts/said-words.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { HAS_KANJI, rubyOf } from "@/lib/furigana";
import { ROOT } from "@/lib/syllabus/offline";

/** The rows of a CSV file, by column name (quoted fields may hold commas). */
function rows(file: string): Record<string, string>[] {
  const [head, ...lines] = readFileSync(path.join(ROOT, file), "utf8").trim().split(/\r?\n/);
  const cells = (line: string) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2]).replaceAll('""', '"'));
  const names = cells(head);
  return lines.map((l) => Object.fromEntries(cells(l).map((c, i) => [names[i], c])));
}

/** Spellings the rules below leave out, or that the list of levels does not have, seen in what recognizers wrote. */
const BY_HAND: [string, string][] = [
  ["入り口", "いりぐち"], ["お祖父さん", "おじいさん"], ["お祖母さん", "おばあさん"], ["下さい", "ください"], ["何時も", "いつも"],
  ["一昨日", "おととい"], ["一昨年", "おととし"], ["景観", "けいかん"], ["葵", "あおい"], ["一番", "いちばん"], ["1番", "いちばん"],
];

const plain = (s: string) => s.replace(/[〜～]|[（(].*?[）)]/g, "");
const taught = new Set(
  ["n5", "n4"].flatMap((rank) => rows(`content/syllabus/${rank}/vocab.csv`)).flatMap((v) => (v.reading || v.written).split(/[・、/]/).map(plain)),
);
const found = new Map<string, Set<string>>();
for (const v of rows("data/levels/vocab.csv")) {
  if (!taught.has(v.reading)) continue;
  for (const w of [v.lemma, ...v.variants.split("|")]) {
    // (numbers have rules of their own: lib/lesson/kana.ts)
    if (!HAS_KANJI.test(w) || /[一二三四五六七八九十百千万]/.test(w)) continue;
    // a spelling the content reads another way is that other word (前 is まえ, not さき; 何時か is なんじか, not いつか), but
    // for a verb or an adjective, which its kana tell (建つ)
    const read = rubyOf(w).map((p) => p.ruby ?? p.text).join("");
    if (!HAS_KANJI.test(read) && read !== v.reading && (/^[一-鿿々]+$|[何彼]/.test(w))) continue;
    found.set(w, (found.get(w) ?? new Set()).add(v.reading));
  }
}
for (const [w, r] of BY_HAND) found.set(w, (found.get(w) ?? new Set()).add(r));
const words = Object.fromEntries([...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([w, r]) => [w, [...r].join("|")]));
writeFileSync(path.join(ROOT, "apps/web/src/lib/lesson/said-words.json"), `${JSON.stringify(words).replace(/^\{/, "{\n").replace(/","/g, '",\n"').replace(/\}$/, "\n}")}\n`);
console.error(`${found.size} spellings`);
