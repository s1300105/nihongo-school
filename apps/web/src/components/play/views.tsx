"use client";

import { Check, Heart, Lightbulb, Mic, Play as PlayIcon, Snail, Sparkles, Volume2, X as XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MascotSays } from "@/components/mascot";
import { GrammarDetail } from "@/components/grammar-card";
import { Glossed } from "@/components/word-card";
import type { Exercise } from "@/lib/lesson/build";
import { saidRight, toKana, typedIsRight } from "@/lib/lesson/kana";
import { romajiOf } from "@/lib/lesson/script";
import { type Voice, voiceOfSpeaker } from "@/lib/speech";
import { useGate, useShow, useShowMixed } from "./script";
import { play, speak, speakAll } from "./sound";

/** What a graded exercise reports up: is an answer ready to check, and is it right. */
export type Answer = { ready: boolean; right: boolean; correct: string };

function SpeakButton({ text, size = "md", slow = false, voice, spoken }: { text: string; size?: "md" | "lg"; slow?: boolean; voice?: Voice; spoken?: string }) {
  const big = size === "lg";
  return (
    <button
      type="button"
      onClick={() => speak(text, slow, voice, spoken)}
      aria-label={slow ? "Listen slowly" : "Listen"}
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-b from-[#36b0ee] to-[#1789c6] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_8px_18px_-8px_rgba(23,137,198,0.75)] transition hover:-translate-y-0.5 active:scale-95 ${big ? "size-24 rounded-[1.75rem]" : "size-11 rounded-2xl"}`}
    >
      {slow ? <Snail className={big ? "size-10" : "size-5"} aria-hidden /> : <Volume2 className={big ? "size-11" : "size-5"} aria-hidden />}
    </button>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => <h2 className="text-[22px] font-extrabold tracking-tight text-stone-800 sm:text-[26px]">{children}</h2>;

function optionClass(state: "idle" | "picked" | "right" | "wrong") {
  const base = "flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-[17px] font-bold transition duration-150";
  return {
    idle: `${base} bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_6px_16px_-10px_rgba(28,25,23,0.2)] ring-1 ring-stone-900/[0.07] hover:-translate-y-px hover:shadow-[0_2px_4px_rgba(28,25,23,0.05),0_10px_22px_-10px_rgba(28,25,23,0.25)] active:scale-[0.99]`,
    picked: `${base} bg-sky-50 text-sky-800 ring-2 ring-sky-400 shadow-[0_8px_20px_-10px_rgba(23,137,198,0.5)]`,
    right: `${base} bg-emerald-50 text-emerald-800 ring-2 ring-emerald-400 shadow-[0_8px_20px_-10px_rgba(16,185,129,0.5)]`,
    wrong: `${base} bg-rose-50 text-rose-700 ring-2 ring-rose-400 animate-shake`,
  }[state];
}

/** Four options to pick from (keys 1–4). */
function Options({ options, ja, picked, setPicked, checked, answer }: { options: string[]; ja: boolean; picked: number | null; setPicked: (n: number) => void; checked: boolean; answer: number }) {
  const show = useShow();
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
    <ul className="grid gap-3">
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
                if (ja) speak(o);
              }}
              className={optionClass(state)}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-stone-900/[0.05] text-xs font-extrabold text-stone-400">{i + 1}</span>
              <span className={ja ? "jp text-xl leading-snug" : ""}>{ja ? show(o) : o}</span>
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
    <div className="space-y-6">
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
  const gate = useGate();
  useEffect(() => {
    speak(p.expression);
  }, [p.expression]);
  return (
    <div className="space-y-6">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-violet-100 px-3 py-1 text-sm font-extrabold tracking-wide text-violet-700 uppercase">
        <Sparkles className="size-4" aria-hidden /> New phrase
      </p>
      <div className="flex items-center gap-4">
        <SpeakButton text={p.expression} />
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
          <span className="jp font-bold">{p.expression}</span> is the dictionary form, as word cards show verbs. Politely you say{" "}
          <span className="jp font-bold">{p.polite}</span>.
        </p>
      ) : null}
      <div className="flex items-start gap-3 rounded-3xl p-4 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
        <SpeakButton text={p.exampleJa} />
        <div>
          <p className="jp text-lg">
            <Glossed text={p.exampleJa} />
          </p>
          <p className="font-semibold text-stone-500">{p.exampleEn}</p>
        </div>
      </div>
    </div>
  );
}

export function StoryView({ x }: { x: Extract<Exercise, { kind: "story" }> }) {
  return (
    <div className="space-y-5">
      <Title>Listen to the story</Title>
      <ol className="space-y-3">
        {x.lines.map((l, i) => (
          <li key={i} className={`flex items-end gap-2 ${l.side === "a" ? "flex-row-reverse" : ""}`}>
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${l.side === "a" ? "bg-kappa" : "bg-violet-500"}`}>{l.name.slice(0, 2)}</span>
            <div
              onClick={() => speak(l.ja, false, voiceOfSpeaker(l.name))}
              className={`max-w-[80%] cursor-pointer rounded-3xl px-4 py-2.5 text-left shadow-[0_6px_16px_-10px_rgba(28,25,23,0.25)] transition hover:-translate-y-px ${l.side === "a" ? "rounded-br-lg bg-gradient-to-b from-[#e9faf1] to-[#d9f5e6] ring-1 ring-emerald-600/15" : "rounded-bl-lg bg-white ring-1 ring-stone-900/[0.06]"}`}
            >
              <span className="flex items-start gap-2">
                <Glossed text={l.ja} className="jp block text-[17px]" />
                <button type="button" onClick={(e) => (e.stopPropagation(), speak(l.ja, false, voiceOfSpeaker(l.name)))} aria-label="Listen" className="mt-1 shrink-0 text-stone-400 hover:text-sky-600">
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </span>
              <span className="block text-sm font-semibold text-stone-500">{l.en}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TipView({ x }: { x: Extract<Exercise, { kind: "tip" }> }) {
  const mixed = useShowMixed();
  return (
    <div className="space-y-5">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-1 text-sm font-extrabold tracking-wide text-amber-700 uppercase">
        <Lightbulb className="size-4" aria-hidden /> Grammar
      </p>
      <MascotSays action="think" size={96}>
        <span className="jp block text-2xl">{mixed(x.tip.pattern)}</span>
        <span className="mt-1 block font-semibold text-stone-600">{mixed(x.tip.explanation)}</span>
      </MascotSays>
      {x.tip.detail ? (
        <GrammarDetail d={x.tip.detail} />
      ) : (
        <ul className="space-y-2">
          {x.tip.examples.map((e) => (
            <li key={e.ja} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
              <SpeakButton text={e.ja} />
              <span>
                <Glossed text={e.ja} className="jp block text-lg" />
                <span className="block text-sm font-semibold text-stone-500">{e.en}</span>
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
  const show = useShow();
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.correct ?? x.options[x.answer] });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    if (x.say) speak(x.say, false, x.voice, x.spoken);
  }, [x.say, x.voice, x.spoken]);
  useEffect(() => {
    if (checked && x.sayAfter) speak(x.sayAfter);
  }, [checked, x.sayAfter]);
  return (
    <div className="space-y-6">
      <Title>{x.label}</Title>
      {x.say || x.picture || x.prompt ? (
      <MascotSays size={92}>
        <span className="flex items-center gap-3">
          {x.say ? <SpeakButton text={x.say} voice={x.voice} spoken={x.spoken} /> : null}
          {x.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- small static picture
            <img src={x.picture} alt="" width={112} height={112} className="size-24 object-contain" />
          ) : null}
          {x.prompt ? x.promptJa ? <Glossed text={x.prompt} mark={x.mark} className="jp text-2xl" /> : <span className="text-xl">{x.prompt}</span> : null}
        </span>
      </MascotSays>
      ) : null}
      <Options options={x.options} ja={x.optionsJa} picked={picked} setPicked={setPicked} checked={checked} answer={x.answer} />
    </div>
  );
}

/** A sentence with a gap: pick what goes in it. */
export function FillView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "fill" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.say });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    if (checked) speak(x.say);
  }, [checked, x.say]);
  const gap = picked !== null ? x.options[picked] : "";
  const state = checked ? (picked === x.answer ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-rose-400 bg-rose-50 text-rose-600") : gap ? "border-sky-400 bg-sky-50 text-sky-700" : "border-stone-300 bg-stone-50";
  return (
    <div className="space-y-6">
      <Title>Fill in the gap</Title>
      <MascotSays action="think" size={92}>
        <span className="flex items-center gap-3">
          {x.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- small static picture
            <img src={x.picture} alt="" width={96} height={96} className="size-20 shrink-0 object-contain" />
          ) : null}
          <span className="block">
            <span className="jp text-2xl !leading-[1.9]">
              <Glossed text={x.before} />
              <span className={`mx-1 inline-flex min-w-14 items-center justify-center rounded-xl border-2 border-dashed px-2 align-middle ${state}`}>{gap || "\u00a0"}</span>
              <Glossed text={x.after} />
            </span>
            <span className="mt-1 block font-semibold text-stone-500">{x.en}</span>
          </span>
        </span>
      </MascotSays>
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
            className={`jp min-w-16 ${optionClass(checked ? (i === x.answer ? "right" : i === picked ? "wrong" : "idle") : i === picked ? "picked" : "idle")} justify-center text-xl`}
            style={{ width: "auto" }}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Type the Japanese: romaji turns into kana as you type. */
export function TypeView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "type" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    onAnswer({ ready: text.trim() !== "", right: typedIsRight(text, x.answers), correct: x.show });
  }, [text, x, onAnswer]);
  useEffect(() => {
    if (checked || x.listen) {
      const t = setTimeout(() => speak(x.say), x.listen && !checked ? 300 : 0);
      return () => clearTimeout(t);
    }
  }, [checked, x.say, x.listen]);
  useEffect(() => {
    input.current?.focus();
  }, []);
  return (
    <div className="space-y-6">
      <Title>{x.before !== undefined ? (x.listen ? "Type the missing word you hear" : "Type the missing word") : x.listen ? "Type what you hear" : "Type it in Japanese"}</Title>
      {x.before !== undefined ? (
        <MascotSays action="think" size={92}>
          <span className="flex items-center gap-3">
            {x.listen ? <SpeakButton text={x.say} /> : null}
            {x.picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- small static picture
              <img src={x.picture} alt="" width={96} height={96} className="size-20 shrink-0 object-contain" />
            ) : null}
            <span className="block">
              <span className="jp text-2xl !leading-[1.9]">
                <Glossed text={x.before} />
                <span className="mx-1 inline-flex min-w-14 items-center justify-center rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 px-2 align-middle">
                  {checked ? x.answers[0] : "\u00a0"}
                </span>
                <Glossed text={x.after ?? ""} />
              </span>
              {!x.listen || checked ? <span className="mt-1 block font-semibold text-stone-500">{x.prompt}</span> : null}
            </span>
          </span>
        </MascotSays>
      ) : x.listen ? (
        <div className="flex items-end justify-center gap-4">
          <SpeakButton text={x.say} size="lg" />
          <SpeakButton text={x.say} slow />
          {checked ? <p className="self-center font-semibold text-stone-500">{x.prompt}</p> : null}
        </div>
      ) : (
        <MascotSays action="think" size={92}>
          <span className="flex items-center gap-3">
            {x.picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- small static picture
              <img src={x.picture} alt="" width={96} height={96} className="size-20 object-contain" />
            ) : null}
            <span className="text-xl">{x.prompt}</span>
          </span>
        </MascotSays>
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
        className="jp w-full rounded-2xl bg-white px-5 py-4 text-2xl shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_20px_-12px_rgba(28,25,23,0.25)] ring-1 ring-stone-900/[0.08] outline-none transition focus:ring-2 focus:ring-sky-400 focus-visible:outline-none disabled:bg-stone-50"
      />
      <p className="text-sm font-semibold text-stone-400">For example, type “ringo” for りんご.</p>
    </div>
  );
}

export function ListenView({ x, checked, onAnswer, onSkip }: { x: Extract<Exercise, { kind: "listen" }>; checked: boolean; onAnswer: (a: Answer) => void; onSkip: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: `${x.options[x.answer]} — ${x.meaning}` });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    const t = setTimeout(() => speak(x.say), 300);
    return () => clearTimeout(t);
  }, [x.say]);
  return (
    <div className="space-y-6">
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
  const show = useShow();
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: `${x.prompt} — ${x.meanings[x.answer]}` });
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
    <div className="space-y-6">
      <Title>{x.mark ? "Which picture is the highlighted word?" : "Which one is this?"}</Title>
      <MascotSays size={92}>
        <span className="flex items-center gap-3">
          <SpeakButton text={x.say} />
          <Glossed text={x.prompt} mark={x.mark} className="jp text-2xl" />
        </span>
      </MascotSays>
      <ul className="grid grid-cols-2 gap-3">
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
                aria-label={`Picture ${i + 1}`}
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

/** Tap pairs that go together. Right when every pair is found without a wrong tap. */
/** Mistakes a match allows and still counts as right; one more ends it (it comes back later). */
export const MATCH_SLIPS = 3;

export function MatchView({ x, onDone }: { x: Extract<Exercise, { kind: "match" }>; onDone: (right: boolean) => void }) {
  const show = useShow();
  const right = useMemo(() => [...x.pairs].sort((a, b) => a.en.localeCompare(b.en)), [x.pairs]);
  const [left, setLeft] = useState<number | null>(null);
  const [rightPick, setRightPick] = useState<number | null>(null);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [miss, setMiss] = useState<{ l: number; r: number } | null>(null);
  const [slips, setSlips] = useState(0);

  useEffect(() => {
    if (left === null || rightPick === null) return;
    if (x.pairs[left].en === right[rightPick].en) {
      play("right");
      const next = new Set(found).add(x.pairs[left].en);
      setFound(next);
      if (next.size === x.pairs.length) setTimeout(() => onDone(true), 350);
    } else {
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
    `w-full rounded-2xl px-3 py-3.5 text-center text-[16px] font-bold transition duration-150 ${
      done
        ? "scale-[0.97] bg-stone-100/70 text-stone-300"
        : wrong
          ? "animate-shake bg-rose-50 text-rose-600 ring-2 ring-rose-400"
          : picked
            ? "bg-sky-50 text-sky-800 ring-2 ring-sky-400 shadow-[0_8px_20px_-10px_rgba(23,137,198,0.5)]"
            : "bg-white ring-1 ring-stone-900/[0.07] shadow-[0_1px_2px_rgba(28,25,23,0.05),0_6px_16px_-10px_rgba(28,25,23,0.2)] hover:-translate-y-px"
    }`;
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <Title>Tap the matching pairs</Title>
        <span className="flex shrink-0 items-center gap-1 pb-1" aria-label={`${Math.max(0, MATCH_SLIPS - slips)} mistakes left`}>
          {Array.from({ length: MATCH_SLIPS }, (_, k) => (
            <Heart key={k} className={`size-5 transition ${k < MATCH_SLIPS - slips ? "fill-rose-500 text-rose-500" : "scale-75 fill-stone-200 text-stone-200"}`} aria-hidden />
          ))}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <ul className="space-y-3">
          {x.pairs.map((p, i) => (
            <li key={p.ja}>
              <button
                type="button"
                disabled={found.has(p.en)}
                onClick={() => {
                  setLeft(i);
                  speak(p.ja);
                }}
                className={`jp ${cell(found.has(p.en), left === i, miss?.l === i)}`}
              >
                {show(p.ja)}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-3">
          {right.map((p, i) => (
            <li key={p.en}>
              <button type="button" disabled={found.has(p.en)} onClick={() => setRightPick(i)} className={cell(found.has(p.en), rightPick === i, miss?.r === i)}>
                {p.en}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Where a dragged tile is: which tile, where it came from, where the pointer is, and where it would drop. */
type Drag = { tile: number; from: "bank" | "answer"; dx: number; dy: number; x: number; y: number; w: number; moved: boolean; at: number | null };

const TILE =
  "jp touch-none select-none rounded-xl bg-white px-3.5 py-1.5 text-lg text-stone-800 shadow-[0_1px_2px_rgba(28,25,23,0.06),0_4px_12px_-4px_rgba(28,25,23,0.14)] ring-1 ring-stone-900/[0.07] transition hover:-translate-y-px hover:shadow-[0_2px_4px_rgba(28,25,23,0.06),0_8px_18px_-6px_rgba(28,25,23,0.2)]";

/** Build the sentence from word tiles: tap a tile to move it in or out, or drag it to any place in the line. */
export function BuildView({ x, checked, onAnswer, isRight }: { x: Extract<Exercise, { kind: "build" }>; checked: boolean; onAnswer: (a: Answer) => void; isRight: (chosen: string[]) => boolean }) {
  const show = useShow();
  // Tiles by index, so two equal tiles stay two.
  const [chosen, setChosen] = useState<number[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const answerBox = useRef<HTMLDivElement>(null);
  const placed = useRef(new Map<number, HTMLElement>());
  useEffect(() => {
    const words = chosen.map((i) => x.tiles[i]);
    onAnswer({ ready: chosen.length > 0, right: isRight(words), correct: x.answer });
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
  const tap = (tile: number, from: "bank" | "answer") => {
    if (from === "bank") {
      put(tile);
      speak(x.tiles[tile]);
    } else take(tile);
    play("tap");
  };

  // Where in the line a tile let go at (px, py) goes: before the first other tile it comes before, in reading
  // order; null when it is let go away from the line.
  const dropAt = (px: number, py: number, tile: number): number | null => {
    const box = answerBox.current?.getBoundingClientRect();
    if (!box || px < box.left - 24 || px > box.right + 24 || py < box.top - 40 || py > box.bottom + 40) return null;
    const others = chosen.filter((n) => n !== tile);
    for (let k = 0; k < others.length; k++) {
      const r = placed.current.get(others[k])?.getBoundingClientRect();
      if (!r) continue;
      if (py < r.top) return k;
      if (py <= r.bottom && px < r.left + r.width / 2) return k;
    }
    return others.length;
  };

  const handlers = (tile: number, from: "bank" | "answer") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (checked || e.button > 0) return;
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ tile, from, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, w: r.width, moved: false, at: null });
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag || drag.tile !== tile) return;
      const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6;
      if (!moved) return;
      setDrag({ ...drag, x: e.clientX, y: e.clientY, moved: true, at: dropAt(e.clientX, e.clientY, tile) });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag || drag.tile !== tile) return;
      const d = drag;
      setDrag(null);
      if (!d.moved) return tap(tile, from);
      const at = dropAt(e.clientX, e.clientY, tile);
      if (at === null) {
        if (from === "answer") {
          take(tile);
          play("tap");
        }
        return;
      }
      put(tile, at);
      play("tap");
      if (from === "bank") speak(x.tiles[tile]);
    },
    onPointerCancel: () => setDrag(null),
    // Keyboard: Enter or Space taps.
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0 && !checked) tap(tile, from);
    },
  });

  const lifted = drag?.moved ? drag.tile : null;
  // The line as shown: a lifted tile keeps its place in the DOM (it holds the pointer) but is hidden, and a gap
  // shows where it would drop.
  const line: (number | "gap")[] = [...chosen];
  if (drag?.moved && drag.at !== null) {
    const others = chosen.filter((n) => n !== lifted);
    const before = others[drag.at];
    line.splice(before === undefined ? line.length : line.indexOf(before), 0, "gap");
  }

  return (
    <div className="space-y-6">
      <Title>{x.say ? "Write what you hear" : "Write this in Japanese"}</Title>
      {x.say ? (
        <div className="flex items-end justify-center gap-4">
          <SpeakButton text={x.say} size="lg" />
          <SpeakButton text={x.say} slow />
          {checked ? <p className="self-center font-semibold text-stone-500">{x.en}</p> : null}
        </div>
      ) : (
        <MascotSays action="think" size={92}>
          <span className="text-xl">{x.en}</span>
        </MascotSays>
      )}
      <div
        ref={answerBox}
        className={`relative flex min-h-[4.5rem] flex-wrap content-start items-center gap-2 rounded-2xl border-2 border-dashed p-3 transition ${
          drag?.moved && drag.at !== null ? "border-sky-300 bg-sky-50/50" : "border-stone-200 bg-stone-50/60"
        }`}
      >
        {chosen.length === 0 && !drag?.moved ? <span className="px-1 text-sm font-semibold text-stone-400">Tap or drag the words here</span> : null}
        {line.map((i) =>
          i === "gap" ? (
            <span key="gap" aria-hidden className="h-[2.6rem] rounded-xl border-2 border-dashed border-sky-300 bg-sky-100/60" style={{ width: drag?.w }} />
          ) : (
            <button
              key={i}
              ref={(el) => {
                if (el) placed.current.set(i, el);
                else placed.current.delete(i);
              }}
              type="button"
              disabled={checked}
              {...handlers(i, "answer")}
              className={i === lifted ? `${TILE} pointer-events-none absolute opacity-0` : `${TILE} animate-pop cursor-grab active:cursor-grabbing`}
            >
              {show(x.tiles[i])}
            </button>
          ),
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2.5">
        {x.tiles.map((t, i) => {
          const used = chosen.includes(i) || (lifted === i && drag?.from === "bank");
          return used && !(lifted === i && drag?.from === "bank") ? (
            <span key={i} aria-hidden className="jp rounded-xl bg-stone-200/70 px-3.5 py-1.5 text-lg text-transparent">
              {show(t)}
            </span>
          ) : (
            <button
              key={i}
              type="button"
              disabled={checked}
              {...handlers(i, "bank")}
              className={lifted === i ? "jp rounded-xl bg-stone-200/70 px-3.5 py-1.5 text-lg text-transparent" : `${TILE} cursor-grab active:cursor-grabbing`}
            >
              {show(t)}
            </button>
          );
        })}
      </div>
      {/* The tile under the pointer, drawn on the page itself: inside the lesson an animated (transformed) parent
          would make "fixed" relative to it, not to the screen, and the tile would sit away from the pointer. */}
      {drag?.moved
        ? createPortal(
            <span className="game" aria-hidden>
              <span
                className={`${TILE} pointer-events-none fixed z-50 m-0 shadow-[0_12px_28px_-8px_rgba(28,25,23,0.35)] ring-sky-300`}
                style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, transform: "scale(1.05)" }}
              >
                {show(x.tiles[drag.tile])}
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
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.wrong, correct: x.say });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    if (checked) speak(x.say);
  }, [checked, x.say]);
  return (
    <div className="space-y-6">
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
                className={`relative rounded-xl px-2 py-0.5 transition ${
                  checked && i === x.wrong
                    ? "bg-rose-50 text-rose-600 ring-2 ring-rose-400"
                    : picked === i
                      ? "bg-sky-50 text-sky-800 ring-2 ring-sky-400"
                      : "bg-stone-100/80 hover:bg-stone-200/80"
                }`}
              >
                {checked && i === x.wrong ? <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-base font-bold text-emerald-600">{x.right}</span> : null}
                {p.text}
              </button>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </p>
        <p className="mt-2 font-semibold text-stone-500">{x.en}</p>
      </div>
      <p className="text-center text-sm font-semibold text-stone-400">One piece is wrong. Which one?</p>
    </div>
  );
}

/** Kappa's homework: tap the mistake in Kappa's sentence, then pick what it should be. */
export function FixView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "fix" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const show = useShow();
  useEffect(() => {
    onAnswer({ ready: picked !== null && choice !== null, right: picked === x.wrong && choice === x.answer, correct: x.right });
  }, [picked, choice, x, onAnswer]);
  useEffect(() => {
    if (checked) speak(x.say);
  }, [checked, x.say]);
  return (
    <div className="space-y-5">
      <MascotSays action="think" size={84}>
        <span className="block text-lg font-black text-stone-800">I did my homework! Can you check it?</span>
        <span className="block text-sm font-semibold text-stone-500">One piece is wrong. Tap it, then fix it.</span>
      </MascotSays>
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
                  setChoice(null);
                  play("tap");
                }}
                className={`relative rounded-xl px-2 py-0.5 transition ${
                  checked && i === x.wrong
                    ? "bg-rose-50 text-rose-600 line-through decoration-rose-400 ring-2 ring-rose-400"
                    : picked === i
                      ? "bg-sky-50 text-sky-800 ring-2 ring-sky-400"
                      : "bg-stone-100/80 hover:bg-stone-200/80"
                }`}
              >
                {show(p.text)}
              </button>
            ) : (
              <span key={i}>{show(p.text)}</span>
            ),
          )}
        </p>
        <p className="mt-3 text-sm font-semibold text-stone-500">
          Kappa wanted to say: <span className="text-stone-700">{x.en}</span>
        </p>
      </div>
      {picked !== null && !checked ? (
        <div className="space-y-2">
          <p className="font-black text-stone-700">What should it be?</p>
          <div className="grid grid-cols-2 gap-2">
            {x.options.map((o, i) => (
              <button
                key={o}
                type="button"
                onClick={() => {
                  setChoice(i);
                  play("tap");
                }}
                className={`jp rounded-2xl px-3 py-3 text-lg font-bold transition ${choice === i ? "bg-sky-50 text-sky-800 ring-2 ring-sky-400" : `${CARD} hover:-translate-y-px`}`}
              >
                {show(o)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {checked ? (
        <div className="space-y-1 rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200">
          <p className="jp text-xl font-bold text-emerald-800">{show(x.right)}</p>
          <p className="text-sm font-semibold text-emerald-900/80">{x.why}</p>
        </div>
      ) : null}
    </div>
  );
}

/** A picture and a sentence: true or not? */
export function TrueFalseView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "truefalse" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const show = useShow();
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.correct });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    speak(x.say);
  }, [x.say]);
  const tone = (v: boolean) =>
    checked
      ? v === x.answer
        ? "bg-emerald-50 text-emerald-700 ring-2 ring-emerald-400"
        : picked === v
          ? "bg-rose-50 text-rose-600 ring-2 ring-rose-400 animate-shake"
          : `${CARD} opacity-60`
      : picked === v
        ? "bg-sky-50 text-sky-800 ring-2 ring-sky-400"
        : `${CARD} hover:-translate-y-px`;
  return (
    <div className="space-y-6">
      <Title>True or false?</Title>
      <div className={`flex flex-col items-center gap-4 rounded-3xl p-6 ${CARD}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static picture */}
        <img src={x.picture} alt="" width={160} height={160} className="size-32 object-contain sm:size-40" />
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
            className={`flex flex-col items-center gap-1 rounded-3xl py-5 text-lg font-extrabold transition ${tone(v)}`}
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
  const cards = useMemo(() => {
    const all = x.pairs.flatMap((p, i) => [
      { pair: i, side: "ja" as const, text: p.ja },
      { pair: i, side: "en" as const, text: p.en, picture: p.picture },
    ]);
    // A fixed shuffle per exercise, so a re-render does not move the cards.
    let h = 7;
    for (const c of all) for (const ch of c.text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return all
      .map((c, k) => ({ c, k: ((h ^ (k * 2654435761)) >>> 0) % 1000 }))
      .sort((a, b) => a.k - b.k)
      .map((v) => v.c);
  }, [x.pairs]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [misses, setMisses] = useState(0);
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.has(cards[i].pair)) return;
    const next = [...open, i];
    setOpen(next);
    if (cards[i].side === "ja") speak(cards[i].text);
    else play("tap");
    if (next.length < 2) return;
    const [a, b] = next.map((k) => cards[k]);
    if (a.pair === b.pair && a.side !== b.side) {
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
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <Title>Find the pairs</Title>
        <span className="pb-1 text-sm font-bold text-stone-400">{misses} missed</span>
      </div>
      <ul className="grid grid-cols-4 gap-2.5">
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
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#2bbf76] to-[#168049] text-2xl font-black text-white/70 shadow-[0_8px_18px_-10px_rgba(22,128,73,0.8)] [backface-visibility:hidden]">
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
                  <span className={c.side === "ja" ? "jp text-lg font-bold leading-tight" : "text-xs font-bold leading-tight"}>{c.side === "ja" ? show(c.text) : c.text}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Hear the scene (no text), answer a question; then read it. */
export function ComprehendView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "comprehend" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [now, setNow] = useState(-1);
  const [heard, setHeard] = useState(false);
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
    <div className="space-y-6">
      <Title>Listen and answer</Title>
      <div className={`flex items-center gap-4 rounded-3xl p-4 ${CARD}`}>
        <button
          type="button"
          onClick={playAll}
          aria-label="Play the conversation"
          className="flex size-16 shrink-0 items-center justify-center rounded-[1.4rem] bg-gradient-to-b from-[#36b0ee] to-[#1789c6] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_8px_18px_-8px_rgba(23,137,198,0.75)] transition hover:-translate-y-0.5 active:scale-95"
        >
          <PlayIcon className="ml-1 size-7" fill="currentColor" aria-hidden />
        </button>
        <div className="min-w-0">
          <p className="font-extrabold text-stone-700">{heard ? (now >= 0 ? `Line ${now + 1} of ${x.lines.length}` : "Play it again if you like") : "Play the conversation"}</p>
          <p className="text-sm font-semibold text-stone-400">{x.lines.length} lines · no text until you answer</p>
        </div>
      </div>
      <p className="text-xl font-extrabold text-stone-800">{x.question}</p>
      <Options options={x.options} ja={false} picked={picked} setPicked={setPicked} checked={checked} answer={x.answer} />
      {checked ? (
        <ul className={`space-y-1.5 rounded-3xl p-4 ${CARD}`}>
          {x.lines.map((l, i) => (
            <li key={i} className="text-sm">
              <span className="font-extrabold text-stone-400">{l.name}: </span>
              <Glossed text={l.ja} className="jp text-base" />
              <span className="block text-stone-500">{l.en}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type Recognizer = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
const recognizerClass = () =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => Recognizer }).webkitSpeechRecognition);

/** Say a run of words or sentences aloud, one after another. Two tries each; a miss just moves on. Browsers
 * without speech recognition skip the whole run. */
export function SayView({ x, onDone, onSkip }: { x: Extract<Exercise, { kind: "say" }>; onDone: (right: boolean) => void; onSkip: () => void }) {
  const show = useShow();
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<(boolean | null)[]>(() => x.items.map(() => null));
  const [tries, setTries] = useState(0);
  const [heard, setHeard] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const rec = useRef<Recognizer | null>(null);
  const can = typeof window !== "undefined" && !!recognizerClass();
  const item = x.items[Math.min(at, x.items.length - 1)];

  useEffect(() => () => rec.current?.abort(), []);
  useEffect(() => {
    if (finished) return;
    const t = setTimeout(() => speak(item.text), 250);
    return () => clearTimeout(t);
  }, [item.text, finished]);

  const mark = (ok: boolean) => {
    const next = marks.map((m, i) => (i === at ? ok : m));
    setMarks(next);
    play(ok ? "right" : "wrong");
    setTimeout(
      () => {
        setHeard(null);
        setTries(0);
        setProblem(null);
        if (at + 1 < x.items.length) setAt(at + 1);
        else {
          setFinished(true);
          const good = next.filter(Boolean).length;
          onDone(good >= Math.ceil(x.items.length / 2));
        }
      },
      ok ? 650 : 1000,
    );
  };

  const listen = () => {
    const R = recognizerClass();
    if (!R || finished) return;
    rec.current?.abort();
    const r = new R();
    r.lang = "ja-JP";
    r.interimResults = false;
    r.maxAlternatives = 5;
    r.onresult = (e) => {
      const alts = Array.from(e.results[0] ?? []).map((a) => a.transcript);
      setHeard(alts[0] ?? "");
      setProblem(null);
      if (saidRight(alts, item.answers)) mark(true);
      else if (tries + 1 >= 2) mark(false);
      else setTries(tries + 1);
    };
    r.onerror = (e) =>
      setProblem(e.error === "not-allowed" ? "Allow the microphone to answer by speaking." : e.error === "no-speech" ? "I didn't hear anything. Try again." : "Something went wrong. Try again.");
    r.onend = () => setListening(false);
    rec.current = r;
    setListening(true);
    setHeard(null);
    r.start();
  };

  const state = marks[at];
  return (
    <div className="space-y-6">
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
        <p className={`jp ${x.unit === "word" ? "text-4xl font-bold" : "text-2xl"}`}>{show(item.text)}</p>
        <p className="font-semibold text-stone-500">{item.en}</p>
        <SpeakButton text={item.text} />
      </div>
      {can ? (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={finished || listening || state !== null}
            onClick={listen}
            aria-label="Speak"
            className={`flex size-24 items-center justify-center rounded-full text-white transition disabled:opacity-60 ${
              listening ? "animate-pulse bg-gradient-to-b from-[#fb6b85] to-[#e11d48] shadow-[0_0_0_10px_rgba(251,113,133,0.2)]" : "bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] shadow-[0_10px_24px_-8px_rgba(27,154,91,0.8)] hover:-translate-y-0.5"
            }`}
          >
            <Mic className="size-10" aria-hidden />
          </button>
          <p className="text-sm font-bold text-stone-500">
            {state === true ? "Nice!" : state === false ? "Let's go on" : listening ? "Listening…" : tries ? "Almost — try once more" : "Tap and speak"}
          </p>
          {heard !== null ? (
            <p className="jp rounded-2xl bg-stone-100 px-4 py-2 text-lg">
              <span className="mr-2 text-sm font-bold text-stone-400">I heard:</span>
              {heard || "…"}
            </p>
          ) : null}
          {problem ? <p className="text-sm font-bold text-rose-600">{problem}</p> : null}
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
  const show = useShow();
  useEffect(() => {
    if (!x.rule) speak(x.char);
  }, [x.char, x.rule]);
  return (
    <div className="space-y-6">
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
                <span className="jp block text-2xl">{show(e.kana)}</span>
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
