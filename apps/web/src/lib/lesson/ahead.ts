/** What an exercise reads aloud as it opens, so that the recording can be fetched while the one before is answered. */

import { type Voice, voiceOfSpeaker } from "@/lib/speech";
import type { Exercise } from "./build";

/** The first thing the exercise says by itself (or, for a scene to listen to, its first line); null when it waits for a tap. */
export function saysFirst(x: Exercise): { text: string; voice: Voice } | null {
  const by = (text: string | undefined, voice: Voice = "nanami") => (text?.trim() ? { text, voice } : null);
  switch (x.kind) {
    case "intro":
      return by(x.phrase.mark ? x.phrase.exampleJa : x.phrase.expression);
    case "kana":
      return x.rule ? null : by(x.char);
    case "choice":
      return by(x.say, x.voice);
    case "type":
      return x.listen ? by(x.say) : null;
    case "listen":
    case "picture":
    case "truefalse":
    case "build":
      return by(x.say);
    case "say":
      return by(x.items[0]?.text);
    case "comprehend":
      return by(x.lines[0]?.ja, voiceOfSpeaker(x.lines[0]?.name ?? "you"));
    default:
      return null;
  }
}
