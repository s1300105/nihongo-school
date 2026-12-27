/**
 * Puts the recordings tools/speech-check chose in the place of the ones in the "speech" bucket. Run from apps/web:
 *
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech-put.ts <chosen.jsonl> --takes <folder> --backup backup/2026-12-24
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech-put.ts <chosen.jsonl> --undo backup/2026-12-24
 *
 * How every line was (its recording, or that it had none, and its accent) is first kept under <backup>/ in the bucket,
 * never over an older copy, and nothing is replaced until all of it is; --undo puts that back (lib/speech-swap.ts). The
 * new one is evened out like the rest (lib/speech-level.ts). What was said for it is added to
 * scripts/speech-accents.json, so scripts/speech.ts makes it the same way; a letter's take is only kept as a file, as its
 * voice never says it twice the same way.
 */
import { scriptArgs } from "@/lib/script-args";
import { measure, RATE, shiftGain, stepsFor } from "@/lib/speech-level";
import { speechSwap, type Accents, type SwapLine } from "@/lib/speech-swap";

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = scriptArgs(process.argv.slice(2), { switches: [], values: ["--takes", "--backup", "--undo"], word: () => true });
const [file, ...more] = args.words;
const takes = args.value("--takes");
const backup = args.value("--backup");
const undo = args.value("--undo");
if (!file || more.length || (undo ? takes || backup : !(takes && backup))) throw new Error("speech-put.ts <chosen.jsonl> --takes <folder> --backup <prefix>, or --undo <prefix>");

const storage = `${(process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "")}/storage/v1`;
const secret = process.env.SUPABASE_SECRET_KEY;
const auth: Record<string, string> = secret ? { apikey: secret, Authorization: `Bearer ${secret}` } : {};
type Chosen = SwapLine & { take: string };
const chosen = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Chosen);

function level(mp3: Buffer): Buffer {
  const r = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-ar", String(RATE), "-ac", "1", "-f", "s16le", "pipe:1"], { input: mp3, maxBuffer: 1 << 26 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error(`ffmpeg: ${r.stderr?.toString().slice(0, 300) ?? r.error}`);
  return Buffer.from(shiftGain(mp3, stepsFor(measure(new Int16Array(new Uint8Array(r.stdout).buffer, 0, r.stdout.length >> 1)))));
}

async function main() {
  const file = join(dirname(fileURLToPath(import.meta.url)), "speech-accents.json");
  const accents: Accents = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const swap = speechSwap({
    storage,
    auth,
    backup: (undo ?? backup)!,
    onStep: (what, done, all) => {
      if (done % 250 === 0 || done === all) console.error(`${what} ${done}/${all}`);
    },
  });
  const after = undo ? await swap.undo(chosen, accents) : await swap.replace(chosen, accents, (i) => level(readFileSync(join(takes!, chosen[i]!.take))));
  const sorted = Object.fromEntries(Object.entries(after).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(file, `${JSON.stringify(sorted, null, 1)}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
