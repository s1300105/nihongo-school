/**
 * Lists other right answers that "build the sentence" questions may be missing (lib/syllabus/orders.ts), for a person to
 * read: only those that say the same, naturally, go into the sentence's third field. Run from apps/web:
 *
 *   pnpm exec tsx scripts/orders.ts                    # N5: one piece moved, or a word left out
 *   pnpm exec tsx scripts/orders.ts --rank n4 --town 3 # one town of N4
 *   pnpm exec tsx scripts/orders.ts --all              # the orders where more than one piece moved, too
 */
import { placeCode } from "@/lib/lesson/code";
import { missingAnswers } from "@/lib/syllabus/orders";
import { placeFiles, tokenizer } from "@/lib/syllabus/offline";

const args = process.argv.slice(2);
const after = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const RANK = after("--rank") ?? "n5";
const TOWN = after("--town");
if (!["n5", "n4"].includes(RANK)) throw new Error(`--rank n5 or n4, not ${RANK}`);

const tk = await tokenizer();
let sentences = 0;
let found = 0;
let answers = 0;
for (const [town, number, file] of placeFiles(RANK)) {
  if (TOWN && town !== Number(TOWN)) continue;
  for (const [ja, en, accepted = []] of (file.sentences ?? []) as [string, string, string[]?][]) {
    sentences++;
    const missing = missingAnswers({ ja, en, accepted }, (x) => tk.tokenize(x)).filter((m) => m.near || args.includes("--all"));
    if (!missing.length) continue;
    found++;
    answers += missing.length;
    console.log(`${placeCode(RANK, town, number)}\t${ja}\t${en}\t${missing.map((m) => m.ja).join(" / ")}`);
  }
}
console.log(`${RANK}: ${found} of ${sentences} sentences, ${answers} answers to read`);
