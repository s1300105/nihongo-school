import { createHash } from "node:crypto";

/**
 * What each corrected recording was made from, so that scripts/speech.ts makes one again only when its correction has
 * changed. Kept in the bucket beside the recordings (MADE_AT) as { "<path>": "<hash of what was sent to the voice>" }.
 */
export type Made = Record<string, string>;
export const MADE_AT = "made.json";
export const madeOf = (sent: string | Uint8Array) => createHash("sha256").update(sent).digest("hex").slice(0, 16);

type Line = { path: string; corrected: boolean; stays: boolean; asked: boolean; from: string };
/** Whether a line is to be made: it has no recording, was asked for by name, or its correction is not the one its recording has. */
export const isToMake = (l: Line, have: ReadonlySet<string>, made: Made) => !have.has(l.path) || (!l.stays && (l.asked || (l.corrected && made[l.path] !== l.from)));
