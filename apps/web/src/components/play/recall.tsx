"use client";

import { Mic } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { btn } from "@/components/game/ui";
import type { Exercise } from "@/lib/lesson/build";
import { saidWord } from "@/lib/lesson/recall";
import { wordSpeechText } from "@/lib/speech";
import { useRuby } from "./script";
import { play, prepareSpeech, speakWord, stopSpeaking } from "./sound";
import { type Recognizer, recognizerClass } from "./views";

const TRIES = 2;
/** A recognizer that never answers must not leave the mic stuck on "Listening…". */
const LISTEN_MS = 10000;

/** An English word alone: say its Japanese from memory. Two tries, then the word is shown and read. Nothing Japanese is
 * on the screen before that. A miss waits to be read, and the student may say the browser misheard. */
export function RecallView({ x, onDone, onSkip }: { x: Extract<Exercise, { kind: "recall" }>; onDone: (right: boolean) => void; onSkip: () => void }) {
  const ruby = useRuby();
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<(boolean | null)[]>(() => x.items.map(() => null));
  const [tries, setTries] = useState(0);
  const [heard, setHeard] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const rec = useRef<Recognizer | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const main = useRef<HTMLButtonElement>(null);
  const item = x.items[at];
  const mark = marks[at];
  const last = at + 1 === x.items.length;

  const hush = () => {
    clearTimeout(timer.current);
    const r = rec.current;
    rec.current = null; // (what it still sends is of a word already answered)
    r?.abort();
    setListening(false);
  };
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      const r = rec.current;
      rec.current = null;
      r?.abort();
    },
    [],
  );
  useEffect(() => prepareSpeech(wordSpeechText(item.text, item.reading)), [item]);
  // (the button pressed goes away with each step: the focus stays on the one that goes on)
  useEffect(() => {
    if (at > 0 || mark !== null) main.current?.focus({ preventScroll: true });
  }, [at, mark]);

  const settle = (ok: boolean) => {
    hush();
    setProblem(null);
    const now = marks.map((m, i) => (i === at ? ok : m));
    setMarks(now);
    speakWord(item.text, item.reading);
    // (the last word said: the lesson's own Continue goes on, with its own sound)
    if (last && ok) finish(now);
    else play(ok ? "right" : "wrong");
  };
  const finish = (now: (boolean | null)[]) => {
    setFinished(true);
    onDone(now.filter(Boolean).length >= Math.ceil(x.items.length / 2));
  };

  const listen = () => {
    const R = recognizerClass();
    if (!R || mark !== null) return;
    hush();
    stopSpeaking();
    const r = new R();
    r.lang = "ja-JP";
    r.interimResults = false;
    r.maxAlternatives = 5;
    r.onresult = (e) => {
      if (rec.current !== r) return;
      const alts = Array.from(e.results[0] ?? []).map((a) => a.transcript);
      setHeard(alts[0] ?? "");
      setProblem(null);
      if (saidWord(alts, item)) settle(true);
      else if (tries + 1 >= TRIES) settle(false);
      else setTries(tries + 1);
    };
    r.onerror = (e) => {
      if (rec.current !== r) return;
      setProblem(e.error === "not-allowed" ? "Allow the microphone to answer by speaking." : e.error === "no-speech" ? "I didn't hear anything. Try again." : "Something went wrong. Try again.");
    };
    r.onend = () => {
      if (rec.current === r) setListening(false);
    };
    rec.current = r;
    setListening(true);
    setHeard(null);
    setProblem(null);
    r.start();
    timer.current = setTimeout(() => {
      if (rec.current !== r) return;
      hush();
      setProblem("I didn't hear anything. Try again.");
    }, LISTEN_MS);
  };

  /** On to the next word, this one counted as `ok`. */
  const go = (ok: boolean) => {
    const now = marks.map((m, i) => (i === at ? ok : m));
    setMarks(now);
    if (last) return finish(now);
    stopSpeaking();
    setHeard(null);
    setTries(0);
    setProblem(null);
    setAt(at + 1);
  };

  return (
    <div className="space-y-6 flat:space-y-3">
      <div className="flex items-end justify-between gap-3 border-b-[1.5px] border-stone-200 pb-2 flat:pb-1">
        <h2 className="text-[21px] font-extrabold tracking-tight text-stone-700 sm:text-[24px] flat:text-lg">Say it in Japanese</h2>
        <span role="img" className="flex gap-1.5 pb-2" aria-label={`Word ${at + 1} of ${x.items.length}`}>
          {marks.map((m, i) => (
            <span key={i} className={`h-2 rounded-full transition-all ${m === true ? "w-5 bg-emerald-500" : m === false ? "w-5 bg-rose-400" : i === at ? "w-5 bg-sky-400" : "w-2 bg-stone-300"}`} />
          ))}
        </span>
      </div>
      <div
        key={at}
        className={`animate-rise flex min-h-44 flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center transition flat:min-h-24 flat:p-3 ${
          mark === true ? "bg-emerald-50 ring-2 ring-emerald-400" : mark === false ? "bg-rose-50 ring-2 ring-rose-300" : "bg-white shadow-[0_1px_2px_rgba(28,25,23,0.05),0_8px_24px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]"
        }`}
      >
        <p className={mark === null ? "text-3xl font-extrabold text-stone-800" : "font-semibold text-stone-500"}>{item.en}</p>
        {mark !== null ? (
          <button type="button" onClick={() => speakWord(item.text, item.reading)} className="jp text-4xl font-bold" aria-label={`Listen to ${item.reading}`}>
            {ruby(item.text, { readings: { [item.text]: item.reading } })}
          </button>
        ) : null}
      </div>
      <div className="flex flex-col items-center gap-3">
        {mark === null ? (
          <button
            ref={main}
            type="button"
            disabled={listening}
            onClick={listen}
            aria-label="Speak"
            className={`flex size-24 items-center justify-center rounded-full text-white transition flat:size-16 ${
              listening ? "animate-pulse bg-[#2f4a6b] shadow-[0_0_0_10px_rgba(47,74,107,0.2)]" : "bg-[#3f5a3a] shadow-[0_5px_0_#2a3d27] hover:-translate-y-0.5"
            }`}
          >
            <Mic className="size-10 flat:size-7" aria-hidden />
          </button>
        ) : null}
        <p aria-live="polite" className="text-sm font-bold text-stone-500">
          {mark === true ? "Nice!" : mark === false ? "Say it once to yourself, then go on" : listening ? "Listening…" : tries ? "Not quite. Try once more" : "Tap and say the Japanese word"}
        </p>
        {heard !== null ? (
          <p className="jp rounded-2xl bg-stone-100 px-4 py-2 text-lg">
            <span className="mr-2 text-sm font-bold text-stone-500">I heard:</span>
            {heard || "…"}
          </p>
        ) : null}
        {problem ? (
          <p role="alert" className="text-sm font-bold text-rose-600">
            {problem}
          </p>
        ) : null}
        {finished ? null : mark !== null ? (
          <>
            <button ref={main} type="button" onClick={() => go(mark)} className={`${btn.cover} w-full max-w-xs`}>
              {last ? "Done" : "Next word"}
            </button>
            {/* (only when something was heard: not for a word given up) */}
            {mark === false && heard ? (
              <button type="button" onClick={() => go(true)} className="text-sm font-extrabold text-stone-500 underline underline-offset-4 hover:text-stone-700">
                I said it right
              </button>
            ) : null}
          </>
        ) : (
          <button type="button" onClick={() => settle(false)} className="text-sm font-extrabold text-stone-500 underline underline-offset-4 hover:text-stone-700">
            Show me the word
          </button>
        )}
      </div>
      {!finished && mark === null ? (
        <button
          type="button"
          onClick={() => {
            hush();
            onSkip();
          }}
          className="mx-auto block text-sm font-extrabold tracking-wide text-stone-500 uppercase hover:text-stone-700"
        >
          Can&apos;t speak now
        </button>
      ) : null}
    </div>
  );
}
