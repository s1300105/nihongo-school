/**
 * The recordings an admin hears one after another (/admin/audio): every one a town can play, in the order of its
 * places, and what the admin answered about each (table audio_checks). Pure (no server code), so the page, the
 * actions and the tests share it.
 */
import { FRIENDS, N4_GUESTS } from "@/lib/friends";
import { placeCode } from "@/lib/lesson/code";
import { madeUpLines } from "@/lib/lesson/made-up";
import { arrivalLines, ARRIVALS, cheerLines, gateLines, nameLines, type SpeechLine, speechLines, speechPath, type Voice, wordLines } from "@/lib/speech";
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
export type CheckItem = Recording & { doubt?: Doubt; answer?: AudioAnswer; /** When it was answered, as the database says. */ answeredAt?: string };

export const VOICE_LABEL: Record<Voice, string> = { nanami: "女の人の声", keita: "男の人の声", aoi: "河童の声" };

export type TownPlace = { town: number; number: number; content: BuiltPlace };

/**
 * Every recording a town can play, once each: its host's welcome, then place by place the lines of the lessons, the
 * calls and the meetings (the kana letters too), then its word cards. What belongs to no place comes with a town of its
 * rank: the names of the yokai met there (and, in N5, the kappa's cheers) with the first, the tengu's gate with the
 * last. `places` are all of the rank's, in order. The answers a lesson makes up are apart (townMadeUp): a town can have
 * thousands.
 */
export function townRecordings(rank: "n5" | "n4", places: readonly TownPlace[], town: number): Recording[] {
  const out = new Map<string, Recording>();
  // (how a line is said can come from a word taught elsewhere, so it is looked up among all the places' lines)
  const said = new Map(speechLines(places.map((p) => p.content)).map((l) => [speechPath(l.text, l.voice), l.say]));
  const add = (lines: readonly SpeechLine[], where: string) => {
    for (const l of lines) {
      const path = speechPath(l.text, l.voice);
      const say = said.get(path) ?? l.say;
      if (!out.has(path)) out.set(path, { path, text: l.text, voice: l.voice, ...(say === l.text ? {} : { say }), where });
    }
  };
  const here = places.filter((p) => p.town === town);
  add(speechLines([], arrivalLines(ARRIVALS[rank][town])), "町に着いたとき");
  for (const p of here) add(speechLines([p.content], []), placeCode(rank, p.town, p.number));
  add(wordLines(here.flatMap((p) => p.content.words.map((w) => ({ label: w.label, reading: w.reading })))), "単語カード");
  if (town === 1) {
    if (rank === "n5") add(speechLines([], cheerLines()), "河童の一言");
    add(speechLines([], nameLines(rank === "n5" ? FRIENDS : N4_GUESTS)), "妖怪の名前");
  }
  if (town === LAST_TOWN) add(speechLines([], gateLines(rank)), "関所");
  return [...out.values()];
}
const LAST_TOWN = 8;

/** The answers the lessons of a town offer that are not in the content as written (readings of a kanji word), without the ones
 * an earlier town could make already and the ones written in the lessons. */
export function townMadeUp(places: readonly TownPlace[], town: number): Recording[] {
  const upTo = (n: number) => places.filter((p) => p.town <= n).map((p) => p.content);
  const path = (l: SpeechLine) => speechPath(l.text, l.voice);
  const skip = new Set([...madeUpLines(upTo(town - 1)), ...speechLines(places.map((p) => p.content))].map(path));
  return madeUpLines(upTo(town))
    .filter((l) => !skip.has(path(l)))
    .map((l) => ({ path: path(l), text: l.text, voice: l.voice, ...(l.say === l.text ? {} : { say: l.say }), where: "読みの問題の選択肢" }));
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
