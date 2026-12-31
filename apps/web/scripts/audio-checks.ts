/**
 * Loads what a check by machine doubted in a town's recordings, for an admin to hear at /admin/audio (table
 * audio_checks). Answers already given are kept. Run from apps/web:
 *
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/audio-checks.ts --rank n5 --town 1 /path/items.json          # shows what it would load
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/audio-checks.ts --rank n5 --town 1 /path/items.json --write  # loads it
 *   … --again   # also takes the answers of these recordings back: they were made again and have to be heard again
 *
 * The file is a list, in the order to hear them, of
 *   { text, voice, label, why, m, st, hi, hot, same?, alt? }
 * label and why are Japanese (a few words, a sentence); m, st, hi, hot are the pitch (lib/town-audio.ts, Pitch); alt is
 * the same line with the doubt corrected, an mp3 in base64, stored in the "speech" bucket under check/.
 *
 * Env: SUPABASE_URL (default the production project). The secret key (apikey) is added by the session's network
 * proxy; set SUPABASE_SECRET_KEY to send it yourself elsewhere.
 */
import { scriptArgs } from "@/lib/script-args";
import { speechPath, type Voice, VOICES } from "@/lib/speech";
import type { Pitch } from "@/lib/town-audio";

import { readFileSync } from "node:fs";

type Item = Pitch & { text: string; voice: Voice; label: string; why: string; same?: string[]; alt?: string };

const args = scriptArgs(process.argv.slice(2), { switches: ["--write", "--again"], values: ["--rank", "--town"], word: (w) => w.endsWith(".json") });
const rank = args.value("--rank");
const town = Number(args.value("--town"));
const [file, ...more] = args.words;
if (more.length || (rank !== "n5" && rank !== "n4") || !Number.isInteger(town) || town < 1 || !file) throw new Error("--rank n5|n4 --town <number> <items.json>");
const supabase = (process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "");
const secret = process.env.SUPABASE_SECRET_KEY;
const auth: Record<string, string> = secret ? { apikey: secret, Authorization: `Bearer ${secret}` } : {};

async function send(path: string, headers: Record<string, string>, body: BodyInit) {
  const r = await fetch(`${supabase}${path}`, { method: "POST", headers: { ...auth, ...headers }, body });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
}

async function main() {
  const items = JSON.parse(readFileSync(file!, "utf8")) as Item[];
  const rows = items.map((x, i) => {
    if (!Object.hasOwn(VOICES, x.voice) || !x.text || !x.label) throw new Error(`item ${i + 1}: text, voice and label are needed`);
    const path = speechPath(x.text, x.voice);
    return {
      path, text: x.text, voice: x.voice, rank, town, seq: i + 1, label: x.label, why: x.why,
      alt_path: x.alt ? `check/${path.replace("/", "-")}` : null,
      pitch: { m: x.m, st: x.st, hi: x.hi, hot: x.hot },
      same: x.same ?? [],
      ...(args.has("--again") ? { verdict: null, issues: [], comment: "", answered_by: null, answered_at: null } : {}),
    };
  });
  for (const r of rows) console.log(`${r.path}  ${r.text}  ${r.label}${r.alt_path ? "  ＋直した案" : ""}`);
  console.log(`${rows.length} recordings, ${rows.filter((r) => r.alt_path).length} with a corrected one`);
  if (!args.has("--write")) return;
  for (const [i, r] of rows.entries()) {
    if (!r.alt_path) continue;
    await send(`/storage/v1/object/speech/${r.alt_path}`, { "Content-Type": "audio/mpeg", "x-upsert": "true" }, new Uint8Array(Buffer.from(items[i].alt!, "base64")));
  }
  await send("/rest/v1/audio_checks?on_conflict=path", { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" }, JSON.stringify(rows));
  console.log("loaded");
}

void main();
