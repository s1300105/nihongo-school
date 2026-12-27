import { createHash } from "node:crypto";

/**
 * What each corrected recording was made from, so that scripts/speech.ts makes one again only when its correction has
 * changed. Kept in the bucket beside the recordings (MADE_AT) as { "<path>": "<hash of what was sent to the voice>" }.
 */
export type Made = Record<string, string>;
export const MADE_AT = "made.json";
export const madeOf = (sent: string | Uint8Array) => createHash("sha256").update(sent).digest("hex").slice(0, 16);

/** made.json as read from the bucket. Anything but what madeOf writes means that the file is broken, and must stop the run. */
export function readAsMade(x: unknown): Made {
  if (typeof x !== "object" || x === null || Array.isArray(x)) throw new Error(`${MADE_AT} is broken: not a list of recordings`);
  for (const [path, from] of Object.entries(x))
    if (!/^\w+\/[0-9a-f]+\.mp3$/.test(path) || typeof from !== "string" || !/^[0-9a-f]{16}$/.test(from)) throw new Error(`${MADE_AT} is broken at ${JSON.stringify(path)}`);
  return x as Made;
}
/** With what a run has made: from a correction (its hash), or without one (null: the recording is no longer a corrected one). */
export function withMade(made: Made, now: Readonly<Record<string, string | null>>): Made {
  const all = Object.entries({ ...made, ...now }).filter((e): e is [string, string] => e[1] !== null);
  return Object.fromEntries(all.sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** `elsewhere`: the correction is in the other rank's list (both ranks have the line, and one recording of it). */
type Line = { path: string; corrected: boolean; elsewhere: boolean; stays: boolean; asked: boolean; from: string };
/** Whether a line is to be made: it has no recording, was asked for by name, or its correction is not the one its recording has
 * (it has changed, or was taken out: then the line is read as it is again). */
export function isToMake(l: Line, have: ReadonlySet<string>, made: Made): boolean {
  if (!have.has(l.path)) return true;
  if (l.stays) return false;
  if (l.asked) return true;
  return l.corrected ? made[l.path] !== l.from : l.path in made && !l.elsewhere;
}
