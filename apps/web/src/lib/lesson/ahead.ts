/** What an exercise reads aloud, so that the recordings can be fetched before they are asked for: what it says as it
 * opens, while the one before is answered; what its buttons say, as it opens. */

import { tileSpeech, type Voice, voiceOfSpeaker, wordSpeechText } from "@/lib/speech";
import type { Exercise } from "./build";

/** What a tap on a card to match says: a syllabus word, or (without a code) a kana letter. */
export const pairSays = (p: { ja: string; code?: string }) => (p.code ? wordSpeechText(p.ja) : p.ja);
/** What a tap on a Japanese option says: き offered as the reading of 木 is a word, not the letter. */
export const optionSays = (x: { asksReading?: true }, option: string) => (x.asksReading ? wordSpeechText(option) : option);

/** The first thing the exercise says by itself (or, for a scene to listen to, its first line); null when it waits for a tap. */
export function saysFirst(x: Exercise): { text: string; voice: Voice } | null {
  const by = (text: string | undefined, voice: Voice = "nanami") => (text?.trim() ? { text, voice } : null);
  switch (x.kind) {
    case "intro":
      return by(x.phrase.mark ? x.phrase.exampleJa : wordSpeechText(x.phrase.expression));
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
      return x.kind === "build" && x.cue ? by(x.cue.ja, voiceOfSpeaker(x.cue.name)) : by(x.say);
    case "say":
      return by(x.items[0]?.text);
    case "comprehend":
      return by(x.lines[0]?.ja, voiceOfSpeaker(x.lines[0]?.name ?? "you"));
    default:
      return null;
  }
}

/** Everything a tap on the exercise can read (its own buttons, options and tiles), each once. Words that open a card,
 * and what recall and Kappa's homework say after an answer, are not here: they are fetched when they come up. */
export function saysOnTap(x: Exercise): { text: string; voice: Voice }[] {
  const out = new Map<string, { text: string; voice: Voice }>();
  const add = (text: string | undefined, voice: Voice = "nanami") => {
    if (text?.trim()) out.set(`${voice}|${text}`, { text, voice });
  };
  const first = saysFirst(x);
  if (first) add(first.text, first.voice);
  switch (x.kind) {
    case "intro":
      if (!x.phrase.mark) add(wordSpeechText(x.phrase.expression));
      add(x.phrase.exampleJa);
      break;
    case "kana":
      for (const e of x.examples) add(e.kana);
      break;
    case "story":
    case "comprehend":
      for (const l of x.lines) add(l.ja, voiceOfSpeaker(l.name));
      break;
    case "tip":
      for (const e of x.tip.detail?.examples ?? x.tip.examples) add(e.ja);
      break;
    case "choice":
      if (x.optionsJa) x.options.forEach((o) => add(optionSays(x, o)));
      add(x.sayAfter);
      break;
    case "listen":
      x.options.forEach((o) => add(o));
      break;
    case "match":
    case "memory":
      for (const p of x.pairs) add(pairSays(p));
      break;
    case "build":
      for (const t of x.tiles) add(tileSpeech(t, x.answer).text);
      break;
    case "say":
      for (const i of x.items) add(i.text); // (each is read as it comes up)
      break;
    case "fill":
    case "type":
    case "spot":
      add(x.say); // (heard after the answer)
      break;
  }
  return [...out.values()];
}
