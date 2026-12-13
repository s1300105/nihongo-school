"use client";

import { Lightbulb, Snail, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MascotSays } from "@/components/mascot";
import type { Exercise } from "@/lib/lesson/build";
import { voiceOfSpeaker } from "@/lib/speech";
import { play, speak } from "./sound";

/** What a graded exercise reports up: is an answer ready to check, and is it right. */
export type Answer = { ready: boolean; right: boolean; correct: string };

function SpeakButton({ text, size = "md", slow = false }: { text: string; size?: "md" | "lg"; slow?: boolean }) {
  const big = size === "lg";
  return (
    <button
      type="button"
      onClick={() => speak(text, slow)}
      aria-label={slow ? "Listen slowly" : "Listen"}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-sky text-white shadow-[0_4px_0_#147aae] transition hover:brightness-105 active:translate-y-[3px] active:shadow-[0_1px_0_#147aae] ${big ? "size-24" : "size-11"}`}
    >
      {slow ? <Snail className={big ? "size-10" : "size-5"} aria-hidden /> : <Volume2 className={big ? "size-11" : "size-5"} aria-hidden />}
    </button>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => <h2 className="text-2xl font-black text-stone-800 sm:text-[28px]">{children}</h2>;

function optionClass(state: "idle" | "picked" | "right" | "wrong") {
  const base = "flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-[17px] font-bold transition";
  return {
    idle: `${base} border-stone-200 bg-white shadow-[0_3px_0_#e7e5e4] hover:bg-stone-50 active:translate-y-[2px] active:shadow-none`,
    picked: `${base} border-sky bg-sky-50 text-sky-700 shadow-[0_3px_0_#7dc6ee]`,
    right: `${base} border-kappa bg-kappa-soft text-kappa-strong shadow-[0_3px_0_#22a565]`,
    wrong: `${base} border-rose-400 bg-rose-50 text-rose-600 shadow-[0_3px_0_#fb7185] animate-shake`,
  }[state];
}

/** Four options to pick from (keys 1–4). */
function Options({ options, ja, picked, setPicked, checked, answer }: { options: string[]; ja: boolean; picked: number | null; setPicked: (n: number) => void; checked: boolean; answer: number }) {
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
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border-2 border-current/25 text-sm opacity-60">{i + 1}</span>
              <span className={ja ? "jp text-xl leading-snug" : ""}>{o}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function IntroView({ x }: { x: Extract<Exercise, { kind: "intro" }> }) {
  const p = x.phrase;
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
          <p className="jp text-3xl font-bold leading-tight sm:text-4xl">{p.expression}</p>
          {p.reading !== p.expression ? <p className="jp text-lg text-stone-500">{p.reading}</p> : null}
        </div>
        {p.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static picture
          <img src={p.picture} alt="" width={112} height={112} className="size-24 shrink-0 object-contain sm:size-28" />
        ) : null}
      </div>
      <p className="text-xl font-extrabold text-stone-700">{p.meaning}</p>
      <div className="flex items-start gap-3 rounded-2xl border-2 border-stone-200 p-4">
        <SpeakButton text={p.exampleJa} />
        <div>
          <p className="jp text-lg">{p.exampleJa}</p>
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
            <button
              type="button"
              onClick={() => speak(l.ja, false, voiceOfSpeaker(l.name))}
              className={`max-w-[80%] rounded-2xl border-2 px-4 py-2.5 text-left transition hover:brightness-95 ${l.side === "a" ? "rounded-br-md border-kappa/40 bg-kappa-soft" : "rounded-bl-md border-stone-200 bg-white"}`}
            >
              <span className="jp block text-[17px]">{l.ja}</span>
              <span className="block text-sm font-semibold text-stone-500">{l.en}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TipView({ x }: { x: Extract<Exercise, { kind: "tip" }> }) {
  return (
    <div className="space-y-5">
      <p className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-1 text-sm font-extrabold tracking-wide text-amber-700 uppercase">
        <Lightbulb className="size-4" aria-hidden /> Tip
      </p>
      <MascotSays action="think" size={96}>
        <span className="jp block text-2xl">{x.tip.pattern}</span>
        <span className="mt-1 block font-semibold text-stone-600">{x.tip.explanation}</span>
      </MascotSays>
      <ul className="space-y-2">
        {x.tip.examples.map((e) => (
          <li key={e.ja} className="flex items-center gap-3 rounded-2xl border-2 border-stone-200 p-3">
            <SpeakButton text={e.ja} />
            <span>
              <span className="jp block text-lg">{e.ja}</span>
              <span className="block text-sm font-semibold text-stone-500">{e.en}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChoiceView({ x, checked, onAnswer }: { x: Extract<Exercise, { kind: "choice" }>; checked: boolean; onAnswer: (a: Answer) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    onAnswer({ ready: picked !== null, right: picked === x.answer, correct: x.options[x.answer] });
  }, [picked, x, onAnswer]);
  useEffect(() => {
    if (x.say) speak(x.say);
  }, [x.say]);
  return (
    <div className="space-y-6">
      <Title>{x.label}</Title>
      <MascotSays size={92}>
        <span className="flex items-center gap-3">
          {x.say ? <SpeakButton text={x.say} /> : null}
          <span className={x.promptJa ? "jp text-2xl" : "text-xl"}>{x.prompt}</span>
        </span>
      </MascotSays>
      <Options options={x.options} ja={x.optionsJa} picked={picked} setPicked={setPicked} checked={checked} answer={x.answer} />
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
      <Title>Which one is this?</Title>
      <MascotSays size={92}>
        <span className="flex items-center gap-3">
          <SpeakButton text={x.say} />
          <span className="jp text-2xl">{x.prompt}</span>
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
                <span className="absolute top-2 left-2 flex size-7 items-center justify-center rounded-lg border-2 border-current/25 text-sm opacity-60">{i + 1}</span>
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
export function MatchView({ x, onDone }: { x: Extract<Exercise, { kind: "match" }>; onDone: (right: boolean) => void }) {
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
      if (next.size === x.pairs.length) setTimeout(() => onDone(slips === 0), 350);
    } else {
      play("wrong");
      setSlips((n) => n + 1);
      setMiss({ l: left, r: rightPick });
      setTimeout(() => setMiss(null), 450);
    }
    setLeft(null);
    setRightPick(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per pair of taps
  }, [left, rightPick]);

  const cell = (done: boolean, picked: boolean, wrong: boolean) =>
    `w-full rounded-2xl border-2 px-3 py-3.5 text-center text-[16px] font-bold transition ${
      done
        ? "border-stone-100 bg-stone-50 text-stone-300"
        : wrong
          ? "animate-shake border-rose-400 bg-rose-50 text-rose-600"
          : picked
            ? "border-sky bg-sky-50 text-sky-700 shadow-[0_3px_0_#7dc6ee]"
            : "border-stone-200 bg-white shadow-[0_3px_0_#e7e5e4] hover:bg-stone-50"
    }`;
  return (
    <div className="space-y-6">
      <Title>Tap the matching pairs</Title>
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
                {p.ja}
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

/** Build the sentence from word tiles. */
export function BuildView({ x, checked, onAnswer, isRight }: { x: Extract<Exercise, { kind: "build" }>; checked: boolean; onAnswer: (a: Answer) => void; isRight: (chosen: string[]) => boolean }) {
  // Tiles by index, so two equal tiles stay two.
  const [chosen, setChosen] = useState<number[]>([]);
  useEffect(() => {
    const words = chosen.map((i) => x.tiles[i]);
    onAnswer({ ready: chosen.length > 0, right: isRight(words), correct: x.answer });
  }, [chosen, x, onAnswer, isRight]);
  const tile = "jp rounded-xl border-2 border-stone-200 bg-white px-3 py-1.5 text-lg shadow-[0_3px_0_#e7e5e4] transition active:translate-y-[2px] active:shadow-none";
  return (
    <div className="space-y-6">
      <Title>Write this in Japanese</Title>
      <MascotSays action="think" size={92}>
        <span className="text-xl">{x.en}</span>
      </MascotSays>
      <div className="flex min-h-[3.75rem] flex-wrap gap-2 border-b-2 border-stone-200 pb-3">
        {chosen.map((i) => (
          <button
            key={i}
            type="button"
            disabled={checked}
            onClick={() => {
              setChosen((c) => c.filter((n) => n !== i));
              play("tap");
            }}
            className={`${tile} animate-pop`}
          >
            {x.tiles[i]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {x.tiles.map((t, i) => {
          const used = chosen.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={used || checked}
              onClick={() => {
                setChosen((c) => [...c, i]);
                play("tap");
                speak(t);
              }}
              className={used ? "jp rounded-xl border-2 border-stone-200 bg-stone-200 px-3 py-1.5 text-lg text-transparent" : tile}
            >
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );
}
