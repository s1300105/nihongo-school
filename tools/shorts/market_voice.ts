import { mkdir, writeFile } from "node:fs/promises";
import { speechUrl, voiceOfCaller } from "../../apps/web/src/lib/speech";
import place from "../../content/syllabus/n5/places/2-3.json";

async function main() {
  const output = process.argv[2];
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !output) throw new Error("Set the public URL and pass an external output directory");
  await mkdir(output, { recursive: true });
  for (const [i, line] of place.call.lines.slice(2, 5).entries()) {
    const who = String(line[0]);
    const text = String(line[1]);
    if (text !== ["はい。いくつですか。", "三つおねがいします。", "三つ、三百円です。"][i])
      throw new Error("Review the new script before rendering");
    const r = await fetch(speechUrl(base, text, voiceOfCaller(who)));
    if (!r.ok || !r.headers.get("content-type")?.startsWith("audio/")) throw new Error("Recording not available");
    await writeFile(output + "/" + i + ".mp3", Buffer.from(await r.arrayBuffer()));
  }
}
main().catch(() => { console.error("Check the public recording URL, script and output directory."); process.exitCode = 1; });
