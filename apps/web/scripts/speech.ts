/**
 * Makes the lesson recordings: every line the place lessons can play (lib/speech.ts speechLines), read by Azure
 * neural voices and stored in the public "speech" bucket under the name the player looks for. Lines already in the
 * bucket are skipped, so running it again only makes what is new. Run from apps/web:
 *
 *   pnpm exec tsx scripts/speech.ts --dry          # list what would be made, and how many characters
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts
 *
 * Env: SPEECH_REGION (default japaneast), SUPABASE_URL (default the production project). The Azure key
 * (Ocp-Apim-Subscription-Key) and the Supabase secret key (apikey) are added by the session's network proxy; set
 * AZURE_SPEECH_KEY / SUPABASE_SECRET_KEY to send them yourself elsewhere.
 */
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { offlineTagger, pictureCodes, placeFiles } from "@/lib/syllabus/offline";
import { speechLines, speechPath, VOICES, type SpeechLine } from "@/lib/speech";

const RANK = "n5";
const dry = process.argv.includes("--dry");
const region = process.env.SPEECH_REGION ?? "japaneast";
const supabase = (process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "");
const azureKey = process.env.AZURE_SPEECH_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ssml = (l: SpeechLine) =>
  `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP"><voice name="${VOICES[l.voice]}">` +
  (l.say === l.text ? esc(l.text) : `<sub alias="${esc(l.say)}">${esc(l.text)}</sub>`) +
  `</voice></speak>`;

async function synthesize(l: SpeechLine): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        ...(azureKey ? { "Ocp-Apim-Subscription-Key": azureKey } : {}),
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "nihongo-speech",
      },
      body: ssml(l),
    });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    // The free tier allows 20 requests a minute: wait and try again when it says so.
    if (r.status === 429 && attempt < 8) {
      await new Promise((ok) => setTimeout(ok, 4000 * attempt));
      continue;
    }
    throw new Error(`Azure ${r.status} for ${l.voice} "${l.text}": ${(await r.text()).slice(0, 200)}`);
  }
}

const auth = secret ? { apikey: secret, Authorization: `Bearer ${secret}` } : {};

/** The names already in the bucket, per voice folder. */
async function existing(voice: string): Promise<Set<string>> {
  const names = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${supabase}/storage/v1/object/list/speech`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: voice, limit: 1000, offset }),
    });
    if (!r.ok) throw new Error(`list ${voice}: ${r.status} ${await r.text()}`);
    const page = (await r.json()) as { name: string }[];
    for (const f of page) names.add(`${voice}/${f.name}`);
    if (page.length < 1000) return names;
  }
}

async function upload(path: string, mp3: Buffer) {
  const r = await fetch(`${supabase}/storage/v1/object/speech/${path}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "audio/mpeg", "Cache-Control": "max-age=31536000", "x-upsert": "true" },
    body: new Uint8Array(mp3),
  });
  if (!r.ok) throw new Error(`upload ${path}: ${r.status} ${await r.text()}`);
}

async function main() {
  const { tag, places } = await offlineTagger(RANK);
  const pictures = pictureCodes();
  const built: BuiltPlace[] = [];
  for (const [town, number, file] of placeFiles(RANK)) {
    const place = places.find((p) => p.town === town && p.number === number);
    if (!place) continue;
    const { errors, built: b } = await buildPlace(place, file, tag, { pictures });
    if (errors.length) throw new Error(`${town}-${number} has problems; run scripts/syllabus-content.ts`);
    built.push(b);
  }
  const lines = speechLines(built);
  const chars = lines.reduce((n, l) => n + l.say.length, 0);
  console.error(`${lines.length} lines, ${chars} characters, from ${built.length} places`);
  if (dry) {
    for (const l of lines) console.log(`${speechPath(l.text, l.voice)}\t${l.voice}\t${l.text}${l.say !== l.text ? `\t(${l.say})` : ""}`);
    return;
  }
  const have = new Set<string>();
  for (const v of Object.keys(VOICES)) for (const n of await existing(v)) have.add(n);
  const todo = lines.filter((l) => !have.has(speechPath(l.text, l.voice)));
  console.error(`${todo.length} to make (${lines.length - todo.length} already there)`);
  let done = 0;
  for (const l of todo) {
    await upload(speechPath(l.text, l.voice), await synthesize(l));
    if (++done % 25 === 0 || done === todo.length) console.error(`${done}/${todo.length}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
