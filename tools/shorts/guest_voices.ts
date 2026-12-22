import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { speechUrl, voiceOfSpeaker } from "../../apps/web/src/lib/speech";

// Each source is a whole line. The film cuts only within the silent gaps.
const scenes = [
  [4, 2, 3, 4], [3, 1, 3, 4], [4, 5, 6, 7], [4, 4, 5, 6],
  [2, 5, 6], [1, 5, 6], [3, 1, 2, 3], [1, 1, 4, 5],
];
const guests = ["ittan", "karakasa", "zashiki", "amabie", "ningyo", "oni", "nekomata", "baku"];

async function main() {
  const root = resolve(__dirname, "../..");
  const out = resolve(process.argv[2] || ".");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || out === root || out.startsWith(root + sep)) throw Error("Supply a public speech origin and an external folder.");
  await mkdir(out, { recursive: true });
  const manifest = [];
  for (const [i, [place, ...lines]] of scenes.entries()) {
    const source = `content/syllabus/n4/places/${i + 1}-${place}.json`;
    const scene = JSON.parse(await readFile(resolve(root, source), "utf8"));
    for (const [part, n] of lines.entries()) {
      const [speaker, text] = scene.dialogue[n - 1];
      const id = `${i + 1}-${part}`;
      if (speaker !== (part === 1 ? "you" : guests[i])) throw Error("Dialogue changed at " + id);
      const r = await fetch(speechUrl(url, text, voiceOfSpeaker(speaker)), { signal: AbortSignal.timeout(25000) });
      if (!r.ok || !r.headers.get("content-type")?.startsWith("audio/")) throw Error("Missing speech " + id + " (" + r.status + ")");
      const data = Buffer.from(await r.arrayBuffer());
      await writeFile(resolve(out, id + ".mp3"), data);
      manifest.push({ id, source, line: n, speaker, text });
      console.log(id, data.length);
    }
  }
  await writeFile(resolve(out, "speech.json"), JSON.stringify(manifest, null, 2) + "\n");
}
main().catch((e) => {
  console.error(String(e.message).split("https:")[0]);
  process.exitCode = 1;
});
