"use client";

import { Check, Heart, Lightbulb, Mic, Play as PlayIcon, Snail, Sparkles, Volume2, X as XIcon } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Furigana } from "@/components/furigana";
import { btn } from "@/components/game/ui";
import { GrammarDetail } from "@/components/grammar-card";
import { Glossed, usePictureAlt } from "@/components/word-card";
import { dropSlot } from "@/lib/lesson/drop-slot";
import { buildSaid, type Cue, type Exercise } from "@/lib/lesson/build";
import { saidAloud, saidStart } from "@/lib/lesson/aloud";
import { optionColumns } from "@/lib/lesson/columns";
import { toKana, typedIsRight } from "@/lib/lesson/kana";
import { romajiOf } from "@/lib/lesson/script";
import { optionSays, pairSays } from "@/lib/lesson/ahead";
import { tileSpeech, type Voice, voiceOfSpeaker, wordSpeechText } from "@/lib/speech";
import { recognizerClass } from "@/lib/listen";
import { MIC_LABEL, UNHEARD, useMic } from "./mic";
import { useGate, useRuby, useRubyMixed, useShow } from "./script";
import { heardNow, isSpeaking, onHeardChange, onSpeakingChange, play, speak, speakAll, speakAside, speechRefused } from "./sound";

/** The English of the sentence a question is about, under its Japanese: it says what to answer, so it is read as easily
 * as the question itself, set apart by a line. */
function Meaning({ children }: { children: ReactNode }) {
  return <span className="mt-3 block border-t-[1.5px] border-stone-200 pt-2.5 text-lg leading-snug font-bold text-stone-800 sm:text-xl flat:mt-1.5 flat:pt-1.5 flat:text-base">{children}</span>;
}
/** The English under a line that is read or heard (a story, an example, an answer). */
const ENGLISH = "font-semibold text-stone-700";

/** What is asked, on a card of paper: paper is to read, wood is to tap. The character stays in the bar below (one on
 * a screen, docs/世界観.md 5 節). */
function Asks({ children }: { children: ReactNode }) {
  return <div className={`rounded-3xl px-5 py-4 text-[15px] font-semibold text-stone-800 flat:py-2.5 ${CARD}`}>{children}</div>;
}

/** The talk so far, one line under the other: theirs on the left, yours on the right. */
export function TalkSoFar({ lines }: { lines: NonNullable<Cue["before"]> }) {
  return lines.map((l, i) => (
    <div key={i} className={`w-fit max-w-[88%] rounded-3xl px-4 py-1 ${l.name === "You" ? "ml-auto rounded-br-lg bg-[#dfe8cf]" : `rounded-bl-lg ${CARD}`}`}>
      <span className="sr-only">{l.name}: </span>
      <Glossed text={l.ja} className="jp block text-base" />
    </div>
  ));
}

/** The whole talk once your last reply is right, with the line that ends it, said aloud. */
function TalkEnd({ cue, end, reply, en }: { cue: Cue; end: NonNullable<Cue["end"]>; reply: string; en: string }) {
  const voice = voiceOfSpeaker(cue.name);
  useEffect(() => {
    const t = setTimeout(() => speak(end.ja, false, voice), 900); // (after the sound of a right answer)
    return () => clearTimeout(t);
  }, [end.ja, voice]);
  return (
    <div className="space-y-2.5">
      <TalkSoFar lines={[...cue.before, { name: cue.name, ja: cue.ja }, { name: "You", ja: reply }]} />
      <p className={`text-right text-[15px] ${ENGLISH}`}>{en}</p>
      <TalkSoFar lines={[{ name: cue.name, ja: end.ja }]} />
      <p className={`text-[15px] ${ENGLISH}`}>{end.en}</p>
    </div>
  );
}

/** What someone says to you, where you are, and what to answer: the answer is your reply. The line's English shows on a
 * tap, for reading it is part of the question; the answer's comes once answered. Said aloud at the start. */
function CueCard({ cue }: { cue: Cue }) {
  const [english, setEnglish] = useState(false);
  const voice = voiceOfSpeaker(cue.name);
  useEffect(() => {
    const t = setTimeout(() => speak(cue.ja, false, voice), 300);
    return () => clearTimeout(t);
  }, [cue.ja, voice]);
  return (
    <div className="space-y-2.5 text-left">
      <TalkSoFar lines={cue.before} />
      {cue.scene ? <p className="text-base font-semibold text-stone-600">{cue.scene}</p> : null}
      <div className={`rounded-3xl rounded-bl-lg px-4 py-2.5 ${CARD}`}>
        <span className="block text-xs font-extrabold tracking-wide text-stone-500 uppercase">{cue.name}</span>
        <span className="mt-0.5 flex items-center gap-3">
          <Glossed text={cue.ja} className="jp block min-w-0 flex-1 text-xl" />
          <SpeakButton text={cue.ja} voice={voice} />
        </span>
        {english ? (
          <span className={`block text-[15px] ${ENGLISH}`}>{cue.en}</span>
        ) : (
          <button type="button" onClick={() => setEnglish(true)} className="py-1 text-sm font-bold text-stone-500 underline underline-offset-4 hover:text-stone-700">
            Show English
          </button>
        )}
      </div>
      <p className="text-lg leading-snug font-bold text-stone-800">{cue.hint}</p>
    </div>
  );
}

/** What a graded exercise reports up: is an answer ready to check, and is it right. */
// `given`: what was answered (the option picked, or the tiles in order), for a test scored on the server
/** `hint`: what a screen reader hears after "Not quite" where the right answer is not one short text (`correct` empty). */
export type Answer = { ready: boolean; right: boolean; correct: string; hint?: string; given?: number | string[] };

function SpeakButton({ text, size = "md", slow = false, voice, spoken }: { text: string; size?: "md" | "lg"; slow?: boolean; voice?: Voice; spoken?: string }) {
  const big = size === "lg";
  return (
    <button
      type="button"
      onClick={() => speak(text, slow, voice, spoken)}
      aria-label={slow ? "Listen slowly" : "Listen"}
      className={`inline-flex shrink-0 items-center justify-center bg-[#3f5a3a] text-[#fffaf0] shadow-[0_4px_0_#2a3d27] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_#2a3d27] ${big ? "size-24 rounded-full low:size-18" : "size-11 rounded-full"}`}
    >
      {slow ? <Snail className={big ? "size-10" : "size-5"} aria-hidden /> : <Volume2 className={big ? "size-11" : "size-5"} aria-hidden />}
    </button>
  );
}

/**
 * After an answer, the Japanese it was about, to hear on a tap. It is not read out by itself: the lesson moves on
 * at once, and before the answer it would give the answer away.
 */
export function HearIt({ text, voice, spoken }: { text: string; voice?: Voice; spoken?: string }) {
  return (
    <div className="flex animate-rise items-center justify-center gap-2 text-sm font-extrabold text-sky-700">
      <SpeakButton text={text} voice={voice} spoken={spoken} />
      Listen
    </div>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => <h2 className="border-b-[1.5px] border-stone-200 pb-2 text-[21px] font-extrabold tracking-tight text-stone-700 sm:text-[24px] flat:pb-1 flat:text-lg">{children}</h2>;

/**
 * Wood (木札) for whatever is tapped to answer: picked, it is held up; right, it has a vermilion ring; wrong, an
 * indigo one. The shape and the size are the caller's.
 */
export const WOOD = {
  idle: "bg-[#e9cf9e] text-[#3b2d18] shadow-[0_3px_0_#b89356] hover:-translate-y-px hover:shadow-[0_4px_0_#b89356] active:translate-y-0.5 active:shadow-[0_1px_0_#b89356]",
  picked: "-translate-y-0.5 bg-[#f3dfb5] text-[#3b2d18] shadow-[0_5px_0_#b89356] ring-[2.5px] ring-[#3f5a3a]",
  right: "bg-[#f3dfb5] text-[#3b2d18] shadow-[0_3px_0_#b89356] ring-[2.5px] ring-[#c8402a]",
  wrong: "animate-shake bg-[#e3dccb] text-[#2f4a6b] shadow-[0_3px_0_#b0a17f] ring-[2.5px] ring-[#2f4a6b]",
};
/** The shape of a tag: cut square where its string goes through, round at the other end. */
export const TAG = "rounded-[6px_16px_16px_6px]";

/** An answer to pick, as a wooden tag hung in Kappa's notebook; the right one gets the vermilion stamp. */
export function optionClass(state: keyof typeof WOOD) {
  const base =
    `relative flex w-full items-center gap-3 ${TAG} py-3.5 pr-4 pl-9 text-left text-[17px] font-bold transition duration-150 ` +
    "before:absolute before:top-1/2 before:left-3 before:size-2.5 before:-translate-y-1/2 before:rounded-full before:bg-[#f4ecdb] before:ring-[1.5px] before:ring-[#9c7a44] before:content-['']";
  return `${base} ${state === "right" ? "nb-stamp " : ""}${WOOD[state]}`;
}

/** Four options to pick from (keys 1–4). */
function Options({ options, ja, asksReading, picked, setPicked, checked, answer, readings }: { options: string[]; ja: boolean; asksReading?: true; readings?: Record<string, string>; picked: number | null; setPicked: (n: number) => void; checked: boolean; answer: number }) {
  const show = useShow();
  const ruby = useRuby();
  useEffect(() => {
    if (checked) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= options.length) {
        setPicked(n - 1);
        play("tap");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [checked, options.length, setPicked]);
  return (
    <ul className={`grid gap-3 low:gap-2.5 flat:grid-cols-2 flat:gap-2 ${ja ? optionColumns(options.map(show)) : ""}`}>
      {options.map((o, i) => {
        const state = checked ? (i === answer ? "right" : i === picked ? "wrong" : "idle") : i === picked ? "picked" : "idle";
        return (
          <li key={o}>
            <button
              type="button"
              disabled={checked}
              onClick={() => {
                setPicked(i);
                play("tap");
                if (ja) speakAside(optionSays({ asksReading }, o));
              }}
              aria-pressed={i === picked}
              className={`${optionClass(state)} low:py-2 flat:h-full`}
            >
              <span className={ja ? "jp text-2xl leading-snug" : ""}>{ja ? ruby(o, { readings }) : <Furigana text={o} />}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function IntroView({ x }: { x: Extract<Exercise, { kind: "intro" }> }) {
  return x.phrase.mark ? <NewWordInSentence p={x.phrase} /> : <PhraseCard p={x.phrase} />;
}

/** A new word, met in a sentence: the sentence with the word highlighted, and what the sentence means. The word's
 * own meaning is a tap away (its card). */
function NewWordInSentence({ p }: { p: Extract<Exercise, { kind: "intro" }>["phrase"] }) {
  useEffect(() => {
    speak(p.exampleJa);
  }, [p.exampleJa]);
  return (
    <div className="space-y-6 flat:space-y-3">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-violet-100 px-3 py-1 text-sm font-extrabold tracking-wide text-violet-700 uppercase">
        <Sparkles className="size-4" aria-hidden /> New word
      </p>
      <div className="flex items-start gap-4 rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
        <SpeakButton text={p.exampleJa} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="jp text-3xl leading-snug sm:text-4xl">
            <Glossed text={p.exampleJa} mark={p.mark} />
          </p>
          <p className="text-lg font-semibold text-stone-600">{p.exampleEn}</p>
        </div>
        {p.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static picture
          <img src={p.picture} alt="" width={112} height={112} className="size-20 shrink-0 object-contain sm:size-24" />
        ) : null}
      </div>
      <p className="text-sm font-semibold text-stone-400">Tap a word to see what it means.</p>
    </div>
  );
}

/** A phrase card (set lessons): the phrase, its reading and meaning, and an example. */
function PhraseCard({ p }: { p: Extract<Exercise, { kind: "intro" }>["phrase"] }) {
  const show = useShow();
  const ruby = useRuby();
  const gate = useGate();
  useEffect(() => {
    speak(wordSpeechText(p.expression));
  }, [p.expression]);
  return (
    <div className="space-y-6 flat:space-y-3">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-violet-100 px-3 py-1 text-sm font-extrabold tracking-wide text-violet-700 uppercase">
        <Sparkles className="size-4" aria-hidden /> New phrase
      </p>
      <div className="flex items-center gap-4">
        <SpeakButton text={wordSpeechText(p.expression)} />
        <div className="min-w-0 flex-1">
          <p className="jp text-3xl font-bold leading-tight sm:text-4xl">{show(p.expression)}</p>
          {gate ? (
            <p className="text-lg font-semibold text-stone-500">{romajiOf(p.reading || p.expression)}</p>
          ) : p.reading !== p.expression ? (
            <p className="jp text-lg text-stone-500">{p.reading}</p>
          ) : null}
        </div>
        {p.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static picture
          <img src={p.picture} alt="" width={112} height={112} className="size-24 shrink-0 object-contain sm:size-28" />
        ) : null}
      </div>
      <p className="text-xl font-extrabold text-stone-700">{p.meaning}</p>
      {p.polite ? (
        <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[15px] font-semibold text-violet-900 ring-1 ring-violet-200/70">
          <span className="jp font-bold">{ruby(p.expression, { readings: { [p.expression]: p.reading || p.expression } })}</span> is the dictionary form, as word cards show verbs. Politely you say{" "}
          <span className="jp font-bold">{ruby(p.polite)}</span>.
        </p>
      ) : null}
      {p.exampleJa ? (
        <div className="flex items-start gap-3 rounded-3xl p-4 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
          <SpeakButton text={p.exampleJa} />
          <div>
            <p className="jp text-lg">
              <Glossed text={p.exampleJa} />
            </p>
            <p className={ENGLISH}>{p.exampleEn}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function StoryView({ x }: { x: Extract<Exercise, { kind: "story" }> }) {
  return (
    <div className="space-y-5 flat:space-y-3">
      <Title>Listen to the story</Title>
      <ol className="space-y-3">
        {x.lines.map((l, i) => (
          <li key={i} className={`flex items-end gap-2 ${l.side === "a" ? "flex-row-reverse" : ""}`}>
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${l.side === "a" ? "bg-kappa" : "bg-violet-500"}`}>{l.name.slice(0, 2)}</span>
            <div
              onClick={() => speak(l.ja, false, voiceOfSpeaker(l.name))}
              className={`max-w-[80%] cursor-pointer rounded-3xl px-4 py-2.5 text-left shadow-[0_6px_16px_-10px_rgba(28,25,23,0.25)] transition hover:-translate-y-px ${l.side === "a" ? "rounded-br-lg bg-[#e6eddc] ring-1 ring-[#3f5a3a]/15" : "rounded-bl-lg bg-white ring-1 ring-stone-900/[0.06]"}`}
            >
              {/* who speaks, in full: two speakers can share the first letters (Kappa, Kasa; review of N4's town 2) */}
              <span className="block truncate text-xs font-extrabold tracking-wide text-stone-400 uppercase">{l.name}</span>
              <span className="flex items-start gap-2">
                <Glossed text={l.ja} className="jp block text-[17px]" />
                <button type="button" onClick={(e) => (e.stopPropagation(), speak(l.ja, false, voiceOfSpeaker(l.name)))} aria-label="Listen" className="mt-1 shrink-0 text-stone-400 hover:text-sky-600">
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </span>
              <span className={`block text-[15px] ${ENGLISH}`}>{l.en}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TipView({ x }: { x: Extract<Exercise, { kind: "tip" }> }) {
  const mixed = useRubyMixed();
  return (
    <div className="space-y-5 flat:space-y-3">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-1 text-sm font-extrabold tracking-wide text-amber-700 uppercase">
        <Lightbulb className="size-4" aria-hidden /> Grammar
      </p>
      <Asks>
        <span className="jp block text-2xl">{mixed(x.tip.pattern)}</span>
        <span className="mt-1 block font-semibold text-stone-600">{mixed(x.tip.explanation)}</span>
      </Asks>
      {x.tip.detail ? (
        <GrammarDetail d={x.tip.detail} />
      ) : (
        <ul className="space-y-2">
          {x.tip.examples.map((e) => (
            <li key={e.ja} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
              <SpeakButton text={e.ja} />
              <span>
                <Glossed text={e.ja} className="jp block text-lg" />
                <span className={`block text-[15px] ${ENGLISH}`}>{e.en}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ChoiceView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "choice" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const shows = usePictureAlt(x.picture);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.correct ?? x.options[x.answer], given: picked ?? undefined });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    if (x.say) speak(x.say, false, x.voice, x.spoken);
  }, [x.say, x.voice, x.spoken]);
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>
        {x.label}
        {/* (which word is highlighted, for who cannot see it) */}
        {x.asksReading && x.mark ? <span lang="ja" className="sr-only"> {x.mark}</span> : null}
      </Title>
      {x.say || x.picture || x.prompt ? (
      <Asks>
        {/* On a narrow phone the play button goes above the sentence, so a romaji word is not cut letter by letter. */}
        <span className="flex flex-col items-start gap-2 min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-3">
          {x.say ? <SpeakButton text={x.say} voice={x.voice} spoken={x.spoken} /> : null}
          {x.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- small static picture
            <img src={x.picture} alt={shows} width={112} height={112} className="size-24 object-contain" />
          ) : null}
          {x.prompt ? x.promptJa ? <Glossed text={x.prompt} mark={x.mark} asked={x.asksReading && !checked} reading={x.readings?.[x.prompt]} className="jp min-w-0 text-2xl break-words" /> : <span className="min-w-0 text-xl break-words">{x.prompt}</span> : null}
        </span>
      </Asks>
      ) : null}
      <Options options={x.options} readings={x.readings} ja={x.optionsJa} asksReading={x.asksReading} picked={picked} setPicked={setPicked} checked={checked} answer={x.answer} />
      {checked && x.sayAfter ? <HearIt text={x.sayAfter} spoken={x.spoken} /> : null}
    </div>
  );
}

/** A sentence with a gap: pick what goes in it. */
export function FillView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "fill" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const ruby = useRuby();
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.say, given: picked ?? undefined });
  }, [picked, x, onAnswer]);
  const gap = picked !== null ? x.options[picked] : "";
  const state = checked ? (picked === x.answer ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-rose-400 bg-rose-50 text-rose-600") : gap ? "border-sky-400 bg-sky-50 text-sky-700" : "border-stone-300 bg-stone-50";
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>Fill in the gap</Title>
      <Asks>
        <span className="flex items-center gap-3">
          {x.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- small static picture
            <img src={x.picture} alt="" width={96} height={96} className="size-20 shrink-0 object-contain" />
          ) : null}
          <span className="block min-w-0 flex-1">
            <span className="jp text-2xl !leading-[1.9]">
              <Glossed text={x.before} />
              <span className={`mx-1 inline-flex min-w-14 items-center justify-center rounded-xl border-2 border-dashed px-2 align-middle ${state}`}>{gap ? ruby(gap, x) : <span className="sr-only">(blank)</span>}{gap ? null : "\u00a0"}</span>
              <Glossed text={x.after} />
            </span>
            <Meaning>{x.en}</Meaning>
          </span>
        </span>
      </Asks>
      <div className="flex flex-wrap justify-center gap-3">
        {x.options.map((o, i) => (
          <button
            key={o}
            type="button"
            disabled={checked}
            onClick={() => {
              setPicked(i);
              play("tap");
            }}
            aria-pressed={i === picked}
            className={`jp min-w-16 ${optionClass(checked ? (i === x.answer ? "right" : i === picked ? "wrong" : "idle") : i === picked ? "picked" : "idle")} justify-center text-xl`}
            style={{ width: "auto" }}
          >
            {ruby(o, x)}
          </button>
        ))}
      </div>
      {checked ? <HearIt text={x.say} /> : null}
    </div>
  );
}

/** Type the Japanese: romaji turns into kana as you type. */
export function TypeView({ x, checked, onAnswer, onNoSound }: { x: Extract<Exercise, { kind: "type" }>; checked: boolean; onAnswer: (a: Answer) => void; onNoSound?: () => void }) {
  const ruby = useRuby();
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    onAnswer({ ready: text.trim() !== "", right: typedIsRight(text, x.answers), correct: x.show });
  }, [text, x, onAnswer]);
  useEffect(() => {
    if (!x.listen) return;
    const t = setTimeout(() => speak(x.say), 300);
    return () => clearTimeout(t);
  }, [x.say, x.listen]);
  useEffect(() => {
    input.current?.focus();
  }, []);
  // The keyboard of a phone held sideways leaves little of the page, and may come after the field was scrolled to: when
  // that leaves the field under the bar with "Check" (or off the top), it is brought back into sight.
  useEffect(() => {
    let t = 0;
    const see = () => {
      clearTimeout(t);
      // (after the phone's own scrolling, which may be all it takes)
      t = window.setTimeout(() => {
        const el = input.current;
        if (!el || document.activeElement !== el) return;
        const { top, bottom } = el.getBoundingClientRect();
        const bar = document.querySelector("[data-check]")?.getBoundingClientRect().top ?? window.innerHeight;
        if (bottom > bar) window.scrollBy({ top: Math.min(bottom - bar + 8, top - 8) });
        else if (top < 0) window.scrollBy({ top: top - 8 });
      }, 250);
    };
    const view = window.visualViewport ?? window;
    view.addEventListener("resize", see);
    return () => {
      clearTimeout(t);
      view.removeEventListener("resize", see);
    };
  }, []);
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>{x.before !== undefined ? (x.listen ? "Type the missing word you hear" : "Type the missing word") : x.listen ? "Type what you hear" : "Type it in Japanese"}</Title>
      {x.before !== undefined ? (
        <Asks>
          <span className="flex items-center gap-3">
            {x.listen ? <SpeakButton text={x.say} /> : null}
            {x.picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- small static picture
              <img src={x.picture} alt="" width={96} height={96} className="size-20 shrink-0 object-contain" />
            ) : null}
            <span className="block min-w-0 flex-1">
              <span className="jp text-2xl !leading-[1.9]">
                <Glossed text={x.before} />
                <span className="mx-1 inline-flex min-w-14 items-center justify-center rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 px-2 align-middle">
                  {checked ? ruby(x.answers[0], x) : "\u00a0"}
                </span>
                <Glossed text={x.after ?? ""} />
              </span>
              {!x.listen || checked ? <Meaning>{x.prompt}</Meaning> : null}
            </span>
          </span>
        </Asks>
      ) : x.listen ? (
        <div className="flex items-end justify-center gap-4">
          <SpeakButton text={x.say} size="lg" />
          <SpeakButton text={x.say} slow />
          {checked ? <p className={`self-center text-lg ${ENGLISH}`}>{x.prompt}</p> : null}
        </div>
      ) : (
        <Asks>
          <span className="flex items-center gap-3">
            {x.picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- small static picture
              <img src={x.picture} alt="" width={96} height={96} className="size-20 object-contain" />
            ) : null}
            <span className="text-xl">{x.prompt}</span>
          </span>
        </Asks>
      )}
      <input
        ref={input}
        value={text}
        disabled={checked}
        onChange={(e) => setText(toKana(e.target.value))}
        lang="ja"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Type in romaji or kana"
        aria-label="Your answer"
        enterKeyHint="done"
        className="jp w-full rounded-2xl bg-white px-5 py-4 text-2xl flat:scroll-mb-20 flat:py-2 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_20px_-12px_rgba(28,25,23,0.25)] ring-1 ring-stone-900/[0.08] outline-none transition focus:ring-2 focus:ring-sky-400 focus-visible:outline-none disabled:bg-stone-50"
      />
      <p className="text-sm font-semibold text-stone-400">For example, type “ringo” for りんご.</p>
      {checked && !x.listen ? <HearIt text={x.say} /> : null}
      {x.listen && !checked && onNoSound ? <NoSoundButton onClick={onNoSound} /> : null}
    </div>
  );
}

/** "Can't listen now": the rest of the lesson is asked without sound. */
function NoSoundButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mx-auto block text-sm font-extrabold tracking-wide text-stone-400 uppercase hover:text-stone-600">
      Can&apos;t listen now
    </button>
  );
}

export function ListenView({ x, checked, onAnswer, onSkip }: { x: Extract<Exercise, { kind: "listen" }>; checked: boolean; onAnswer: (a: Answer) => void; onSkip: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: `${x.options[x.answer]} — ${x.meaning}`, given: picked ?? undefined });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    const t = setTimeout(() => speak(x.say), 300);
    return () => clearTimeout(t);
  }, [x.say]);
  return (
    <div className="space-y-6 low:space-y-4 flat:space-y-3">
      <Title>Tap what you hear</Title>
      <div className="flex items-end justify-center gap-4">
        <SpeakButton text={x.say} size="lg" />
        <SpeakButton text={x.say} slow />
      </div>
      <Options options={x.options} ja picked={picked} setPicked={setPicked} checked={checked} answer={x.answer} />
      {!checked ? (
        <button type="button" onClick={onSkip} className="mx-auto block text-sm font-extrabold tracking-wide text-stone-400 uppercase hover:text-stone-600">
          Can&apos;t listen now
        </button>
      ) : null}
    </div>
  );
}

/** "Which one is りんご?": pick the picture (keys 1–4). */
export function PictureView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "picture" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: `${x.prompt} — ${x.meanings[x.answer]}`, given: picked ?? undefined });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    speak(x.say);
  }, [x.say]);
  useEffect(() => {
    if (checked) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= x.options.length) {
        setPicked(n - 1);
        play("tap");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [checked, x.options.length]);
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>Which one is this?</Title>
      <Asks>
        <span className="flex items-center gap-3">
          <SpeakButton text={x.say} />
          <Glossed text={x.prompt} mark={x.mark} reading={x.readings?.[x.prompt]} className="jp text-2xl" />
        </span>
      </Asks>
      <ul className="grid grid-cols-2 gap-3 flat:grid-cols-4">
        {x.options.map((src, i) => {
          const state = checked ? (i === x.answer ? "right" : i === picked ? "wrong" : "idle") : i === picked ? "picked" : "idle";
          return (
            <li key={src}>
              <button
                type="button"
                disabled={checked}
                onClick={() => {
                  setPicked(i);
                  play("tap");
                }}
                aria-label={x.meanings?.[i] ?? `Picture ${i + 1}`}
                aria-pressed={i === picked}
                className={`${optionClass(state)} relative aspect-square justify-center p-3`}
              >
                <span className="absolute top-2 left-2 flex size-6 items-center justify-center rounded-md bg-stone-900/[0.05] text-xs font-extrabold text-stone-400">{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element -- small static picture */}
                <img src={src} alt="" width={160} height={160} className="size-24 object-contain sm:size-32" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** What just happened, for a screen reader only. */
function Said({ children }: { children: ReactNode }) {
  return (
    <span className="sr-only" aria-live="polite">
      {children}
    </span>
  );
}

/** Tap pairs that go together. Right when every pair is found without a wrong tap. */
/** Mistakes a match allows and still counts as right; one more ends it (it comes back later). */
export const MATCH_SLIPS = 3;
/** What the hearts show, in words. */
const mistakesLeft = (slips: number) => {
  const n = Math.max(0, MATCH_SLIPS - slips);
  return `${n} mistake${n === 1 ? "" : "s"} left`;
};

export function MatchView({ x, onDone }: { x: Extract<Exercise, { kind: "match" }>; onDone: (right: boolean) => void }) {
  const ruby = useRuby();
  const show = useShow();
  const right = useMemo(() => [...x.pairs].sort((a, b) => a.en.localeCompare(b.en)), [x.pairs]);
  const [left, setLeft] = useState<number | null>(null);
  const [rightPick, setRightPick] = useState<number | null>(null);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [miss, setMiss] = useState<{ l: number; r: number } | null>(null);
  const [slips, setSlips] = useState(0);
  const [said, setSaid] = useState("");

  useEffect(() => {
    if (left === null || rightPick === null) return;
    if (x.pairs[left].en === right[rightPick].en) {
      play("right");
      const next = new Set(found).add(x.pairs[left].en);
      setFound(next);
      setSaid(`A pair. ${x.pairs.length - next.size} to go.`);
      if (next.size === x.pairs.length) setTimeout(() => onDone(true), 350);
    } else {
      setSaid(`Not a pair. ${mistakesLeft(slips + 1)}.`);
      play("wrong");
      setSlips((n) => n + 1);
      if (slips + 1 > MATCH_SLIPS) {
        // Out of tries: show the pairs and end it.
        setFound(new Set(x.pairs.map((p) => p.en)));
        setTimeout(() => onDone(false), 600);
      }
      setMiss({ l: left, r: rightPick });
      setTimeout(() => setMiss(null), 450);
    }
    setLeft(null);
    setRightPick(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per pair of taps
  }, [left, rightPick]);

  const cell = (done: boolean, picked: boolean, wrong: boolean) =>
    `size-full min-w-0 ${TAG} px-3 py-3 text-center font-bold break-words transition duration-150 ${
      done ? "scale-[0.97] bg-stone-100/70 text-stone-300" : WOOD[wrong ? "wrong" : picked ? "picked" : "idle"]
    }`;
  return (
    <div className="space-y-6 flat:space-y-3">
      <div className="flex items-end justify-between gap-3">
        <Title>Tap the matching pairs</Title>
        <Said>{said}</Said>
        <span className="flex shrink-0 items-center gap-1 pb-1" aria-label={mistakesLeft(slips)}>
          {Array.from({ length: MATCH_SLIPS }, (_, k) => (
            <Heart key={k} className={`size-5 transition ${k < MATCH_SLIPS - slips ? "fill-[#c8402a] text-[#c8402a]" : "scale-75 fill-stone-200 text-stone-200"}`} aria-hidden />
          ))}
        </span>
      </div>
      {/* (rows of one height, so the two sides line up; and columns that keep to their half, however long a word is) */}
      <div className="grid grid-cols-2 gap-3">
        <ul className="grid grid-cols-1 auto-rows-fr gap-3">
          {x.pairs.map((p, i) => (
            <li key={p.ja}>
              <button
                type="button"
                disabled={found.has(p.en)}
                onClick={() => {
                  setLeft(i);
                  speak(pairSays(p));
                }}
                aria-pressed={left === i}
                className={`jp ${show(p.ja).length <= 4 ? "text-2xl" : show(p.ja).length <= 8 ? "text-lg" : "text-[16px] leading-snug"} ${cell(found.has(p.en), left === i, miss?.l === i)}`}
              >
                {ruby(p.ja, { readings: p.reading ? { [p.ja]: p.reading } : undefined })}
              </button>
            </li>
          ))}
        </ul>
        <ul className="grid grid-cols-1 auto-rows-fr gap-3">
          {right.map((p, i) => (
            <li key={p.en}>
              <button type="button" disabled={found.has(p.en)} onClick={() => setRightPick(i)} aria-pressed={rightPick === i} className={`text-[16px] ${cell(found.has(p.en), rightPick === i, miss?.r === i)}`}>
                <Furigana text={p.en} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Where a dragged tile is: which tile, where it came from, where the pointer is, and where it would drop. */
type Drag = { tile: number; from: "bank" | "answer"; dx: number; dy: number; x: number; y: number; w: number; h: number; moved: boolean; at: number | null };

const TILE =
  `jp touch-none select-none rounded-[5px_12px_12px_5px] px-3.5 py-1.5 text-lg transition ${WOOD.idle}`;

/** Build the sentence from word tiles: tap a tile to move it in or out, or drag it to any place in the line. */
export function BuildView({
  x,
  checked,
  onAnswer,
  isRight,
  onNoSound,
}: {
  x: Extract<Exercise, { kind: "build" }>;
  checked: boolean;
  onAnswer: (a: Answer) => void;
  isRight: (chosen: string[]) => boolean;
  onNoSound?: () => void;
}) {
  const ruby = useRuby();
  // A tile as the sentence reads it (一日 of 六月一日に… is ついたち), when it is one of the sentence's.
  const tileText = (t: string) => {
    const at = x.answer.indexOf(t);
    return ruby(t, at < 0 ? {} : { before: x.answer.slice(0, at), after: x.answer.slice(at + t.length) });
  };
  // Tiles by index, so two equal tiles stay two.
  const [chosen, setChosen] = useState<number[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const answerBox = useRef<HTMLDivElement>(null);
  const placed = useRef(new Map<number, HTMLElement>());
  const lifting = useRef(false); // a drag has begun (and its word was said)
  useEffect(() => {
    const words = chosen.map((i) => x.tiles[i]);
    onAnswer({ ready: chosen.length > 0, right: isRight(words), correct: x.answer, given: words });
  }, [chosen, x, onAnswer, isRight]);
  useEffect(() => {
    if (!x.say) return;
    const t = setTimeout(() => speak(x.say!), 300);
    return () => clearTimeout(t);
  }, [x.say]);

  const put = (tile: number, at?: number) =>
    setChosen((c) => {
      const rest = c.filter((n) => n !== tile);
      const k = at ?? rest.length;
      return [...rest.slice(0, k), tile, ...rest.slice(k)];
    });
  const take = (tile: number) => setChosen((c) => c.filter((n) => n !== tile));
  // A tile read differently by its sentence (空いて, 開きます, 一日) is said as the sentence reads it.
  const sayTile = (tile: number) => {
    const t = tileSpeech(x.tiles[tile], x.answer);
    speakAside(t.text, t.say);
  };
  const tap = (tile: number, from: "bank" | "answer") => {
    if (from === "bank") {
      put(tile);
      sayTile(tile);
    } else take(tile);
    play("tap");
  };

  // Where in the line the dragged tile goes with the pointer at (px, py): the place nearest to the tile as it is
  // drawn; null when it is away from the line.
  const dropAt = (d: Drag, px: number, py: number): number | null => {
    const el = answerBox.current;
    const box = el?.getBoundingClientRect();
    if (!el || !box || px < box.left - 24 || px > box.right + 24 || py < box.top - 40 || py > box.bottom + 40) return null;
    const css = getComputedStyle(el);
    const [padX, padY] = [parseFloat(css.paddingLeft), parseFloat(css.paddingTop)];
    const others = chosen.filter((n) => n !== d.tile).map((n) => {
      const tile = placed.current.get(n);
      return { w: tile?.offsetWidth ?? 0, h: tile?.offsetHeight ?? 0 };
    });
    const x = px - d.dx - box.left - el.clientLeft - padX;
    const y = py - d.dy - box.top - el.clientTop - padY;
    return dropSlot({ w: d.w, h: d.h }, others, el.clientWidth - 2 * padX, parseFloat(css.columnGap) || 0, x, y);
  };

  const handlers = (tile: number, from: "bank" | "answer") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (checked || e.button > 0) return;
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.setPointerCapture(e.pointerId);
      lifting.current = false;
      setDrag({ tile, from, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, w: e.currentTarget.offsetWidth, h: e.currentTarget.offsetHeight, moved: false, at: null });
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag || drag.tile !== tile) return;
      const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6;
      if (!moved) return;
      // The word is said as the tile is lifted, from the words or from the line.
      if (!lifting.current) {
        lifting.current = true;
        sayTile(tile);
      }
      setDrag({ ...drag, x: e.clientX, y: e.clientY, moved: true, at: dropAt(drag, e.clientX, e.clientY) });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag || drag.tile !== tile) return;
      const d = drag;
      setDrag(null);
      if (!d.moved) return tap(tile, from);
      const at = dropAt(d, e.clientX, e.clientY);
      if (at === null) {
        if (from === "answer") {
          take(tile);
          play("tap");
        }
        return;
      }
      put(tile, at);
      play("tap");
      if (speechRefused()) sayTile(tile); // (a browser that would not speak before the finger was up)
    },
    onPointerCancel: () => setDrag(null),
    // Keyboard: Enter or Space taps.
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0 && !checked) tap(tile, from);
    },
  });

  const lifted = drag?.moved ? drag.tile : null;
  // While a tile is dragged, the tiles keep their places in the DOM: a button that is moved there loses the pointer
  // it holds, and the drag stops halfway. The gap that shows where the tile would drop is always the last child, and
  // CSS order puts it in its place.
  const gapAt = drag?.moved ? drag.at : null;
  const others = chosen.filter((n) => n !== lifted);

  const said = checked && x.cue?.end ? buildSaid(x, chosen.map((i) => x.tiles[i])) : undefined;
  if (x.cue?.end && said) return <TalkEnd cue={x.cue} end={x.cue.end} reply={said} en={x.en} />;
  return (
    <div className="space-y-6 flat:space-y-3">
      {x.cue?.before.length ? null : <Title>{x.cue ? "Reply in Japanese" : x.say ? "Write what you hear" : "Write this in Japanese"}</Title>}
      {x.say ? (
        <div className="flex items-end justify-center gap-4">
          <SpeakButton text={x.say} size="lg" />
          <SpeakButton text={x.say} slow />
          {checked ? <p className={`self-center text-lg ${ENGLISH}`}>{x.en}</p> : null}
        </div>
      ) : x.cue ? (
        <>
          <CueCard cue={x.cue} />
          {checked ? <p className={`text-lg ${ENGLISH}`}>{x.en}</p> : null}
        </>
      ) : (
        <Asks>
          <span className="text-xl">{x.en}</span>
        </Asks>
      )}
      {x.say && !checked && onNoSound ? <NoSoundButton onClick={onNoSound} /> : null}
      <div
        ref={answerBox}
        className={`relative flex min-h-[4.5rem] flex-wrap content-start items-center gap-2 rounded-2xl border-2 border-dashed p-3 transition ${
          drag?.moved && drag.at !== null ? "border-sky-300 bg-sky-50/50" : "border-stone-200 bg-stone-50/60"
        }`}
      >
        {chosen.length === 0 && !drag?.moved ? <span className="px-1 text-sm font-semibold text-stone-400">Tap or drag the words here</span> : null}
        {chosen.map((i) => (
          <button
            key={i}
            ref={(el) => {
              if (el) placed.current.set(i, el);
              else placed.current.delete(i);
            }}
            type="button"
            disabled={checked}
            {...handlers(i, "answer")}
            style={gapAt === null || i === lifted ? undefined : { order: others.indexOf(i) < gapAt ? 0 : 2 }}
            className={i === lifted ? `${TILE} pointer-events-none absolute opacity-0` : `${TILE} animate-pop cursor-grab active:cursor-grabbing`}
          >
            {tileText(x.tiles[i])}
          </button>
        ))}
        {gapAt === null ? null : (
          <span aria-hidden className="rounded-xl border-2 border-dashed border-sky-300 bg-sky-100/60" style={{ width: drag?.w, height: drag?.h, order: 1 }} />
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2.5">
        {x.tiles.map((t, i) => {
          const used = chosen.includes(i) || (lifted === i && drag?.from === "bank");
          return used && !(lifted === i && drag?.from === "bank") ? (
            <span key={i} aria-hidden className="jp rounded-xl bg-stone-200/70 px-3.5 py-1.5 text-lg text-transparent">
              {tileText(t)}
            </span>
          ) : (
            <button
              key={i}
              type="button"
              disabled={checked}
              {...handlers(i, "bank")}
              className={lifted === i ? "jp rounded-xl bg-stone-200/70 px-3.5 py-1.5 text-lg text-transparent" : `${TILE} cursor-grab active:cursor-grabbing`}
            >
              {tileText(t)}
            </button>
          );
        })}
      </div>
      {/* The tile under the pointer, drawn on the page itself: inside the lesson an animated (transformed) parent
          would make "fixed" relative to it, not to the screen, and the tile would sit away from the pointer. */}
      {drag?.moved
        ? createPortal(
            <span className="game handwritten" aria-hidden>
              <span
                className={`${TILE} pointer-events-none fixed z-50 m-0 drop-shadow-lg`}
                style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, transform: "scale(1.05)" }}
              >
                {tileText(x.tiles[drag.tile])}
              </span>
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}


const CARD = "bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]";

/** A sentence with one wrong particle: tap it. */
export function SpotView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "spot" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const ruby = useRuby();
  const textOf = (parts: typeof x.parts) => parts.map((p) => p.text).join("");
  const part = (i: number) => ruby(x.parts[i].text, { before: textOf(x.parts.slice(0, i)), after: textOf(x.parts.slice(i + 1)) });
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.wrong, correct: x.say, given: picked ?? undefined });
  }, [picked, x, onAnswer]);
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>Tap the mistake</Title>
      <div className={`rounded-3xl p-5 ${CARD}`}>
        <p className="jp flex flex-wrap items-center gap-x-1 gap-y-2 text-2xl">
          {x.parts.map((p, i) =>
            p.tile ? (
              <button
                key={i}
                type="button"
                disabled={checked}
                onClick={() => {
                  setPicked(i);
                  play("tap");
                }}
                aria-pressed={picked === i}
                className={`relative rounded-[5px_12px_12px_5px] px-2.5 py-0.5 transition ${
                  checked ? (i === x.wrong ? WOOD.wrong : `${WOOD.idle} opacity-60`) : WOOD[picked === i ? "picked" : "idle"]
                }`}
              >
                {checked && i === x.wrong ? <span className="absolute bottom-full left-1/2 z-10 -mb-2 -translate-x-1/2 rounded-md bg-white px-1 text-base leading-tight font-bold text-emerald-600">{ruby(x.right)}</span> : null}
                {part(i)}
              </button>
            ) : (
              <span key={i}>{part(i)}</span>
            ),
          )}
        </p>
        <p><Meaning>{x.en}</Meaning></p>
      </div>
      {checked ? <HearIt text={x.say} /> : <p className="text-center text-sm font-semibold text-stone-400">One piece is wrong. Which one?</p>}
    </div>
  );
}

/** A picture and a sentence: true or not? */
export function TrueFalseView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "truefalse" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const shows = usePictureAlt(x.picture);
  const [picked, setPicked] = useState<boolean | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.correct });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    speak(x.say);
  }, [x.say]);
  const tone = (v: boolean) =>
    checked ? (v === x.answer ? WOOD.right : picked === v ? WOOD.wrong : `${WOOD.idle} opacity-60`) : WOOD[picked === v ? "picked" : "idle"];
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>True or false?</Title>
      <div className={`flex flex-col items-center gap-4 rounded-3xl p-6 ${CARD}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static picture */}
        <img src={x.picture} alt={shows} width={160} height={160} className="size-32 object-contain sm:size-40" />
        <div className="flex items-center gap-3">
          <SpeakButton text={x.say} />
          <Glossed text={x.statement} mark={x.mark} className="jp text-2xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            disabled={checked}
            onClick={() => {
              setPicked(v);
              play("tap");
            }}
            aria-pressed={picked === v}
            className={`flex flex-col items-center gap-1 ${TAG} py-5 text-lg font-extrabold transition ${tone(v)}`}
          >
            {v ? <Check className="size-9 text-emerald-500" strokeWidth={3} aria-hidden /> : <XIcon className="size-9 text-rose-500" strokeWidth={3} aria-hidden />}
            {v ? "True" : "False"}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Turn two cards at a time to find the pairs. A few misses are fine; many count as a slip. */
export function MemoryView({ x, onDone }: { x: Extract<Exercise, { kind: "memory" }>; onDone: (right: boolean) => void }) {
  const show = useShow();
  const ruby = useRuby();
  const cards = useMemo(() => {
    const all = x.pairs.flatMap((p, i) => [
      { pair: i, side: "ja" as const, text: p.ja, says: pairSays(p), reading: p.reading },
      { pair: i, side: "en" as const, text: p.en, says: "", reading: undefined, picture: p.picture },
    ]);
    // A fixed shuffle per exercise, so a re-render does not move the cards.
    let h = 7;
    for (const c of all) for (const ch of c.text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return all
      .map((c, k) => ({ c, k: ((h ^ (k * 2654435761)) >>> 0) % 1000 }))
      .sort((a, b) => a.k - b.k)
      .map((v) => v.c);
  }, [x.pairs]);
  const long = cards.some((c) => c.side === "ja" && /[a-z]{7,}/.test(show(c.text)));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [misses, setMisses] = useState(0);
  const [said, setSaid] = useState<ReactNode>("");
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.has(cards[i].pair)) return;
    const next = [...open, i];
    setOpen(next);
    if (cards[i].side === "ja") speak(cards[i].says);
    else play("tap");
    const face = <span lang={cards[i].side === "ja" ? "ja" : undefined}>{cards[i].text}</span>;
    if (next.length < 2) return setSaid(face);
    const [a, b] = next.map((k) => cards[k]);
    const pair = a.pair === b.pair && a.side !== b.side;
    setSaid(<>{face}. {pair ? "A pair." : "Not a pair."}</>);
    if (pair) {
      play("right");
      const f = new Set(found).add(a.pair);
      setTimeout(() => {
        setFound(f);
        setOpen([]);
        if (f.size === x.pairs.length) setTimeout(() => onDone(misses <= x.pairs.length + 2), 300);
      }, 450);
    } else {
      setMisses((m) => m + 1);
      setTimeout(() => setOpen([]), 900);
    }
  };
  return (
    <div className="space-y-6 flat:space-y-3">
      <div className="flex items-end justify-between gap-3">
        <Title>Find the pairs</Title>
        <Said>{said}</Said>
        <span className="pb-1 text-sm font-bold text-stone-400">{misses} missed</span>
      </div>
      {/* (romaji is long: three cards a row then, so a word fits on its card) */}
      <ul className={`grid gap-2.5 ${long ? "grid-cols-3 flat:grid-cols-6" : "grid-cols-4 flat:grid-cols-8"}`}>
        {cards.map((c, i) => {
          const shown = open.includes(i) || found.has(c.pair);
          return (
            <li key={i} className="aspect-[3/4] [perspective:600px]">
              <button
                type="button"
                onClick={() => flip(i)}
                aria-label={shown ? c.text : `Card ${i + 1}`}
                className={`relative size-full transition-transform duration-300 [transform-style:preserve-3d] ${shown ? "[transform:rotateY(180deg)]" : ""}`}
              >
                <span className="absolute inset-0 flex items-center justify-center rounded-[8px_18px_18px_8px] bg-[#e9cf9e] text-2xl font-black text-[#9c7a44] shadow-[0_4px_0_#b89356] [backface-visibility:hidden]">
                  ?
                </span>
                <span
                  className={`absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl p-1.5 text-center [backface-visibility:hidden] [transform:rotateY(180deg)] ${
                    found.has(c.pair) ? "bg-emerald-50 text-emerald-700 ring-2 ring-emerald-300" : CARD
                  }`}
                >
                  {c.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small static picture
                    <img src={c.picture} alt="" width={56} height={56} className="size-10 object-contain" />
                  ) : null}
                  <span className={`max-w-full break-words ${c.side === "ja" ? `jp font-bold leading-tight ${long ? "text-sm" : "text-lg"}` : "text-xs font-bold leading-tight"}`}>{c.side === "ja" ? ruby(c.text, { readings: c.reading ? { [c.text]: c.reading } : undefined }) : <Furigana text={c.text} />}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Hear the scene, or one sentence, with no text, and answer a question; then read it. */
export function ComprehendView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "comprehend" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [now, setNow] = useState(-1);
  const [heard, setHeard] = useState(false);
  const alone = x.lines.length === 1;
  const label = now >= 0 ? (alone ? "Listen…" : `Line ${now + 1} of ${x.lines.length}`) : heard ? "Listen again" : "Tap to listen";
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.options[x.answer] });
  }, [picked, x, onAnswer]);
  const playAll = () => {
    setHeard(true);
    void speakAll(
      x.lines.map((l) => ({ text: l.ja, voice: voiceOfSpeaker(l.name) })),
      setNow,
    );
  };
  return (
    <div className="space-y-6 flat:space-y-3">
      <Title>Listen and answer</Title>
      <button type="button" onClick={playAll} className={`group flex w-full items-center gap-4 rounded-3xl p-4 text-left ${CARD}`}>
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#3f5a3a] text-[#fffaf0] shadow-[0_4px_0_#2a3d27] transition group-hover:-translate-y-0.5 group-active:translate-y-0.5">
          <PlayIcon className="ml-1 size-7" fill="currentColor" aria-hidden />
        </span>
        <span className="text-lg font-extrabold text-stone-700">{label}</span>
      </button>
      <p className="text-xl font-extrabold text-stone-800">{x.question}</p>
      <Options options={x.options} ja={false} picked={picked} setPicked={setPicked} checked={checked} answer={x.answer} />
      {checked ? (
        <ul className={`space-y-1.5 rounded-3xl p-4 ${CARD}`}>
          {x.lines.map((l, i) => (
            <li key={i} className="text-sm">
              {alone ? null : <span className="font-extrabold text-stone-400">{l.name}: </span>}
              <Glossed text={l.ja} className="jp text-base" />
              <span className="block text-[15px] text-stone-700">{l.en}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** What a student is told when only the start of the answer was heard. The first time costs no try. */
export const CUT_SHORT = "I only heard the start. Say it all in one go.";

/** Who is heard while a sentence to say is read by itself (./sound.ts, `heardNow`). */
const MODEL = "model";

/** Say a run of words or sentences aloud, one after another. Two tries each; a miss waits, and the student may say the
 * browser misheard. Browsers without speech recognition skip the whole run. */
export function SayView({ x, onDone, onSkip }: { x: Extract<Exercise, { kind: "say" }>; onDone: (right: boolean) => void; onSkip: () => void }) {
  const ruby = useRuby();
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<(boolean | null)[]>(() => x.items.map(() => null));
  const [tries, setTries] = useState(0);
  const { mic, listen: hear, hush, busy } = useMic();
  const listening = mic !== "off";
  const [problem, setProblem] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [missed, setMissed] = useState(false); // (heard twice and not right: waiting for the student)
  const goOn = useRef<HTMLButtonElement>(null);
  const cutOnce = useRef(false);
  const can = typeof window !== "undefined" && !!recognizerClass();
  const item = x.items[Math.min(at, x.items.length - 1)];

  // The microphone must not hear the app read the answer: it would pass before the student has said it.
  useEffect(() => {
    const off = onSpeakingChange(() => isSpeaking() && hush());
    return off;
  }, []);
  useEffect(() => {
    if (finished) return;
    const t = setTimeout(() => !busy() && speak(item.text, false, "nanami", undefined, MODEL), 250);
    return () => clearTimeout(t);
  }, [item.text, finished]);
  // The sentence is heard to its end before the microphone can be pressed: pressing it would cut the sentence off (the
  // user, 2026-12-29). Only while it sounds, not while it is fetched: on a slow line nobody is kept waiting.
  const reading = useSyncExternalStore(onHeardChange, () => heardNow() === MODEL, () => false);

  const marked = (ok: boolean) => marks.map((m, i) => (i === at ? ok : m));
  const mark = (ok: boolean) => {
    hush();
    const next = marked(ok);
    setMarks(next);
    play(ok ? "right" : "wrong");
    setTimeout(() => go(next), ok ? 650 : 1000);
  };
  const miss = () => {
    hush();
    setMarks(marked(false));
    setProblem(null);
    setMissed(true);
    play("wrong");
  };
  useEffect(() => {
    if (missed) goOn.current?.focus({ preventScroll: true });
  }, [missed]);
  /** On to the next one, with these marks so far. */
  const go = (next: (boolean | null)[]) => {
    setMarks(next);
    setMissed(false);
    setTries(0);
    setProblem(null);
    cutOnce.current = false;
    if (at + 1 < x.items.length) setAt(at + 1);
    else {
      setFinished(true);
      const good = next.filter(Boolean).length;
      onDone(good >= Math.ceil(x.items.length / 2));
    }
  };

  const listen = () => {
    if (finished) return;
    setProblem(null);
    hear({
      word: x.unit === "word",
      accept: (heard) => saidAloud(heard, item.answers, x.unit),
      onHeard: (heard, right) => {
        if (right) mark(true);
        else if (x.unit === "sentence" && !cutOnce.current && saidStart(heard, item.answers)) {
          cutOnce.current = true;
          setProblem(CUT_SHORT);
        } else if (tries + 1 >= 2) miss();
        else setTries(tries + 1);
      },
      onUnheard: (why, muted) => setProblem(muted ?? UNHEARD[why]),
    });
  };

  const state = marks[at];
  return (
    <div className="space-y-6 flat:space-y-3">
      <div className="flex items-end justify-between gap-3">
        <Title>{x.unit === "word" ? "Say each word" : "Say each sentence"}</Title>
        <span className="flex gap-1.5 pb-2" aria-label={`${at + 1} of ${x.items.length}`}>
          {marks.map((m, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${m === true ? "w-5 bg-emerald-500" : m === false ? "w-5 bg-rose-400" : i === at ? "w-5 bg-sky-400" : "w-2 bg-stone-300"}`}
            />
          ))}
        </span>
      </div>
      <div
        key={at}
        className={`animate-rise flex flex-col items-center gap-3 rounded-3xl p-6 text-center transition ${
          state === true ? "bg-emerald-50 ring-2 ring-emerald-400" : state === false ? "bg-rose-50 ring-2 ring-rose-300" : CARD
        }`}
      >
        {item.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static picture
          <img src={item.picture} alt="" width={96} height={96} className="size-20 object-contain" />
        ) : null}
        <p className={`jp ${x.unit === "word" ? "text-4xl font-bold" : "text-2xl"}`}>{ruby(item.text)}</p>
        <p className={`text-lg ${ENGLISH}`}>{item.en}</p>
        <SpeakButton text={item.text} />
      </div>
      {can ? (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={finished || listening || reading || state !== null}
            onClick={listen}
            aria-label="Speak"
            className={`flex size-24 items-center justify-center rounded-full text-white transition disabled:opacity-60 ${
              mic === "on" ? "animate-pulse bg-[#2f4a6b] shadow-[0_0_0_10px_rgba(47,74,107,0.2)]" : "bg-[#3f5a3a] shadow-[0_5px_0_#2a3d27] hover:-translate-y-0.5"
            }`}
          >
            <Mic className="size-10" aria-hidden />
          </button>
          <p className="text-sm font-bold text-stone-500">
            {state === true ? "Nice!" : state === false ? (missed ? "Not quite" : "Let's go on") : mic !== "off" ? MIC_LABEL[mic] : reading ? "Listen first…" : tries ? "Almost — try once more" : "Tap and speak"}
          </p>
          {problem ? <p className="text-sm font-bold text-rose-600">{problem}</p> : null}
          {missed ? (
            <>
              <button ref={goOn} type="button" onClick={() => go(marks)} className={`${btn.cover} w-full max-w-xs`}>
                {at + 1 < x.items.length ? "Next" : "Done"}
              </button>
              <button type="button" onClick={() => go(marked(true))} className="text-sm font-extrabold text-stone-500 underline underline-offset-4 hover:text-stone-700">
                I said it right
              </button>
            </>
          ) : null}
          {!finished && state === null ? (
            <button type="button" onClick={() => mark(false)} className="text-xs font-extrabold tracking-wide text-stone-400 uppercase hover:text-stone-600">
              Skip this one
            </button>
          ) : null}
        </div>
      ) : (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-center font-bold text-amber-800">Speaking practice needs Chrome, Edge or Safari.</p>
      )}
      {!finished ? (
        <button type="button" onClick={onSkip} className="mx-auto block text-sm font-extrabold tracking-wide text-stone-400 uppercase hover:text-stone-600">
          Can&apos;t speak now
        </button>
      ) : null}
    </div>
  );
}

/** A new kana: big, with its sound in romaji, a note and example words (tap to hear). */
export function KanaView({ x }: { x: Extract<Exercise, { kind: "kana" }> }) {
  const ruby = useRuby();
  useEffect(() => {
    if (!x.rule) speak(x.char);
  }, [x.char, x.rule]);
  return (
    <div className="space-y-6 flat:space-y-3">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-sky-100 px-3 py-1 text-sm font-extrabold tracking-wide text-sky-700 uppercase">
        <Sparkles className="size-4" aria-hidden /> {x.rule ? "New rule" : "New letter"}
      </p>
      <div className={`flex flex-col items-center gap-3 rounded-[2rem] p-8 ${CARD}`}>
        <button type="button" onClick={() => !x.rule && speak(x.char)} className="jp text-8xl leading-none font-bold text-stone-800" aria-label={`Listen to ${x.char}`}>
          {x.char}
        </button>
        {x.romaji ? <p className="text-3xl font-black tracking-wide text-sky-600">{x.romaji}</p> : null}
        {!x.rule ? <SpeakButton text={x.char} /> : null}
      </div>
      {x.note ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[15px] leading-relaxed font-semibold text-amber-900 ring-1 ring-amber-200/70">{x.note}</p> : null}
      {x.examples.length ? (
        <ul className="grid grid-cols-2 gap-2">
          {x.examples.map((e) => (
            <li key={e.kana}>
              <button type="button" onClick={() => speak(e.kana)} className={`w-full rounded-2xl px-3 py-2.5 text-left transition hover:-translate-y-px ${CARD}`}>
                <span className="jp block text-2xl">{ruby(e.kana)}</span>
                <span className="block text-sm font-bold text-sky-600">{e.romaji}</span>
                <span className="block text-xs font-semibold text-stone-500">{e.en}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
