/**
 * The recordings an admin hears one after another (/admin/audio): every one a town can play, in the order of its
 * places, and what the admin answered about each (table audio_checks). Pure (no server code), so the page, the
 * actions and the tests share it.
 */
import { placeLabel } from "@/lib/admin-review";
import { madeUpLines } from "@/lib/lesson/made-up";
import { ARRIVALS, type SpeechLine, speechLines, speechPath, speechText, type Voice, voiceOfCaller, wordLines } from "@/lib/speech";
import type { BuiltPlace } from "@/lib/syllabus/content";

/** What can be wrong with a recording. The codes are checked by the table too. */
export const AUDIO_ISSUES = [
  ["reading", "読みがちがう"],
  ["pitch", "高低がおかしい"],
  ["cut", "音が切れる"],
  ["pause", "間がおかしい"],
  ["robotic", "機械っぽい"],
] as const;
export type AudioIssue = (typeof AUDIO_ISSUES)[number][0];
export const isAudioIssue = (x: string): x is AudioIssue => AUDIO_ISSUES.some(([c]) => c === x);

export type AudioVerdict = "ok" | "fix";
export type AudioAnswer = { verdict: AudioVerdict; issues: AudioIssue[]; comment: string };
/** The pitch measured, one entry for each mora: its kana, how high (semitones, null where there is no voice), whether
 * it should be high, and whether the two disagree. */
export type Pitch = { m: string[]; st: (number | null)[]; hi: boolean[]; hot: boolean[] };
/** Why a check by machine found a recording doubtful, and the same line with that corrected, to compare. */
export type Doubt = { label: string; why: string; altPath: string | null; pitch: Pitch | null; same: string[] };
export type Recording = { path: string; text: string; voice: Voice; /** Set where the voice reads something other than the text. */ say?: string; where: string };
export type CheckItem = Recording & { doubt?: Doubt; answer?: AudioAnswer };

export const VOICE_LABEL: Record<Voice, string> = { nanami: "女の人の声", keita: "男の人の声", aoi: "河童の声" };

export type TownPlace = { town: number; number: number; content: BuiltPlace };

/**
 * Every recording a town can play, once each: its host's welcome, then place by place the lines of the lessons, the
 * calls and the meetings (the kana letters too), then its word cards. What belongs to no place (the kappa's cheers,
 * the yokai's names, the tengu's gate) comes with N5's first town. `places` are all of the rank's, in order. The
 * answers a lesson makes up are apart (townMadeUp): a town can have thousands.
 */
export function townRecordings(rank: "n5" | "n4", places: readonly TownPlace[], town: number): Recording[] {
  const out = new Map<string, Recording>();
  const add = (l: SpeechLine, where: string) => {
    const path = speechPath(l.text, l.voice);
    if (!out.has(path)) out.set(path, { path, text: l.text, voice: l.voice, ...(l.say === l.text ? {} : { say: l.say }), where });
  };
  const id = (l: SpeechLine) => `${l.voice}|${l.text}`;
  const shared = speechLines([]);
  const sharedIds = new Set(shared.map(id));
  const written = new Map(speechLines(places.map((p) => p.content)).map((l) => [id(l), l]));
  const here = places.filter((p) => p.town === town);

  const arrival = ARRIVALS[rank][town];
  for (const [ja] of arrival?.lines ?? []) {
    const voice = voiceOfCaller(arrival.who);
    add(written.get(`${voice}|${speechText(ja)}`)!, "町に着いたとき");
  }
  for (const p of here) {
    // (a line of a place can also be a shared one, the yokai's name say: it is heard here too)
    const own = speechLines([p.content]);
    const inPlace = new Set([...p.content.words.flatMap((w) => [w.label, w.ja]), ...p.content.sentences.map((s) => s.ja), ...p.content.dialogue.map((l) => l.ja)].map(speechText));
    for (const l of own) if (!sharedIds.has(id(l)) || inPlace.has(l.text)) add(written.get(id(l)) ?? l, placeLabel(p.town, p.number));
  }
  for (const l of wordLines(here.flatMap((p) => p.content.words.map((w) => ({ label: w.label, reading: w.reading }))))) add(l, "単語カード");
  if (rank === "n5" && town === 1) for (const l of shared) add(l, "どの町でも");
  return [...out.values()];
}

/** The answers the lessons of a town can make up out of what is known by then (りんごはどれですか。), without the ones
 * an earlier town could make already and the ones written in the lessons. */
export function townMadeUp(places: readonly TownPlace[], town: number): Recording[] {
  const upTo = (n: number) => places.filter((p) => p.town <= n).map((p) => p.content);
  const path = (l: SpeechLine) => speechPath(l.text, l.voice);
  const skip = new Set([...madeUpLines(upTo(town - 1)), ...speechLines(places.map((p) => p.content))].map(path));
  return madeUpLines(upTo(town))
    .filter((l) => !skip.has(path(l)))
    .map((l) => ({ path: path(l), text: l.text, voice: l.voice, ...(l.say === l.text ? {} : { say: l.say }), where: "レッスンが組み立てる文" }));
}

/** The next one not answered yet after `from`, round to the start; -1 when all are. */
export function nextUnheard(items: readonly { answer?: AudioAnswer }[], from: number): number {
  for (let k = 1; k <= items.length; k++) {
    const i = (from + k) % items.length;
    if (!items[i].answer) return i;
  }
  return -1;
}

/** How fast it can be played, in steps of 0.1. */
export const RATES = { min: 0.5, max: 2.5, step: 0.1 };
export const clampRate = (r: number) => (Number.isFinite(r) ? Math.min(RATES.max, Math.max(RATES.min, Math.round(r * 10) / 10)) : 1);
