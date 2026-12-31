"use client";

import "@fontsource/klee-one/600.css";
import { Check, ChevronDown, Flag, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { btn } from "@/components/game/ui";
import { useModal } from "@/components/modal";
import { Mascot, prefetchMascot } from "@/components/mascot";
import { KAPPA_JOY_KEY, lessonMove, lessonMovesAhead, type YokaiId } from "@/lib/mascot";
import { GlossaryProvider } from "@/components/word-card";
import { ScriptProvider, Shown, type ScriptGateData } from "./script";
import type { GlossEntry } from "@/lib/glossary";
import type { Reward } from "@/lib/game";
import { saysFirst, saysOnTap } from "@/lib/lesson/ahead";
import { buildAccepts, buildIsRight, type Exercise, isGraded, talkBefore } from "@/lib/lesson/build";
import type { LessonGrammar } from "@/lib/lesson/grammar";
import { recognizerClass } from "@/lib/listen";
import { enterPresses } from "@/lib/lesson/keys";
import { savedReward } from "@/app/(play)/actions";
import { type Halfway, keep, printOf, RESUME_KEY, takeUp } from "@/lib/lesson/resume";
import { onceSaver, tally } from "@/lib/lesson/saving";
import { RewardScreens, useEnding } from "./reward";
import { play, prepareSpeech, prepareTaps, preloadSounds, setSound, SOUNDS, soundOn, stopSpeaking } from "./sound";
import {
  type Answer,
  BuildView,
  ChoiceView,
  ComprehendView,
  FillView,
  IntroView,
  KanaView,
  ListenView,
  MatchView,
  MemoryView,
  PictureView,
  SayView,
  SpotView,
  StoryView,
  TipView,
  TrueFalseView,
  TypeView,
} from "./views";
import { FixView, HomeworkIntro } from "./homework";
import { GrammarButton, GrammarSheet } from "./grammar-sheet";
import { MarkView } from "./notebook";
import { moodOf, type Progress } from "@/lib/lesson/kappa-mood";
import { RecallView } from "./recall";

/** The exercise as it is asked without sound: heard sentences and words given as text instead. */
function quiet(x: Exercise, noSound: boolean): Exercise {
  if (!x || !noSound) return x; // (x is missing past the end of the queue)
  if (x.kind === "build" && x.say) return { kind: "build", en: x.en, tiles: x.tiles, answer: x.answer, accepted: x.accepted };
  if (x.kind === "type" && x.listen) return { ...x, listen: false };
  return x;
}

/** The play cut off last, kept in this browser (nothing where storage is off or full). */
const halfway = {
  read: () => {
    try {
      return localStorage.getItem(RESUME_KEY);
    } catch {
      return null;
    }
  },
  write: (kept: string) => {
    try {
      localStorage.setItem(RESUME_KEY, kept);
    } catch {}
  },
  clear: () => {
    try {
      localStorage.removeItem(RESUME_KEY);
    } catch {}
  },
};

const PRAISE = ["Nice!", "Great!", "Correct!", "Awesome!", "You got it!", "Perfect!"];

/**
 * Plays a list of exercises: one at a time, a check button, a feedback bar, wrong answers come back at the end.
 * The score is first tries: `correct` of `total` graded exercises. At the end `finish` saves it and returns the
 * reward to show; it also gets each exercise's first try (null when not graded or skipped), for item memory.
 * `onGraded` hears each graded exercise's first try (practice uses it to schedule cards).
 */
export function Player(props: PlayerProps) {
  // One play keeps what it started with. Saving refreshes the page on the server (the lesson rebuilt as played
  // once: fewer new-word cards, another title, no phone ringing), and the queue's numbers point into this list.
  const [frozen] = useState(props);
  const { exercises, finish, exitHref, title = "Lesson complete!", onGraded, glossary = [], doneHref, gate = null, notes, scene, once, character, play, grammar, moreHref, saved } = frozen;
  const ending = useEnding();
  if (ending)
    return (
      <div className="notebook min-h-dvh">
        <RewardScreens {...ending} keep />
      </div>
    );
  return <Play {...{ exercises, finish, exitHref, title, onGraded, glossary, doneHref, gate, notes, scene, once, character, play, grammar, moreHref, saved }} />;
}

type PlayerProps = {
  exercises: Exercise[];
  // `given`: what was answered first to each exercise (the tengu's gate scores it on the server)
  finish: (key: string, correct: number, total: number, firsts: (boolean | null)[], given: (number | string[] | null)[]) => Promise<Reward | { error: string }>;
  exitHref: string;
  title?: string;
  onGraded?: (index: number, right: boolean) => void;
  glossary?: GlossEntry[]; // words that can be tapped for an explanation in cards, tips and the story
  saved?: (key: string) => Promise<Reward | null>; // the result of a play saved with this key, if it was (else savedReward)
  moreHref?: string; // another review, offered after the reward while enough is still due (`due_left`)
  doneHref?: string; // where Continue goes after the reward (else exitHref): a phone call ringing, after a place
  gate?: ScriptGateData | null; // kana not learned yet are shown in romaji (Kappa's Pond)
  notes?: (string | null)[]; // a short explanation for each exercise, shown when it is answered wrong
  scene?: { image: string }; // a still of the town across the top, on washi paper (the review at Kappa's pond)
  once?: boolean; // a test (the tengu's gate): what is answered wrong is not asked again
  character?: "kappa" | YokaiId; // who reacts (the kappa; the tengu at his gate)
  play?: string; // the student and the lesson: a play cut off is taken up again under this name (lib/lesson/resume.ts)
  grammar?: LessonGrammar; // the points in each exercise's sentence, a button away once it is answered
};

/** How long a play that may have been saved is looked for. */
const LOOK_MS = 6000;

/** A page of Kappa's notebook, and whether he made a mistake on it. */
const isPage = (e: Exercise): e is Extract<Exercise, { kind: "fix" | "mark" }> => e.kind === "fix" || e.kind === "mark";
const hasMistake = (e: Exercise | undefined) => (e?.kind === "fix" && !e.grade?.handedRight) || (e?.kind === "mark" && e.lines.some((l) => l.mistake));

function Play({
  exercises,
  finish,
  exitHref,
  title,
  onGraded,
  glossary,
  doneHref,
  moreHref,
  saved: savedWith = savedReward,
  gate,
  notes,
  scene,
  once,
  character,
  play: playName,
  grammar,
}: PlayerProps & { title: string; glossary: GlossEntry[]; gate: ScriptGateData | null }) {
  const [queue, setQueue] = useState<number[]>(() => exercises.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState<{ right: boolean; correct: string; hint?: string } | null>(null);
  const [first, setFirst] = useState<Map<number, boolean>>(new Map());
  const given = useRef(new Map<number, number | string[]>());
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [combo, setCombo] = useState(0);
  const [reward, setReward] = useState<Reward | null>(null);
  // A lesson finished: the kappa on the map is glad when it is next shown.
  useEffect(() => {
    if (reward) window.sessionStorage.setItem(KAPPA_JOY_KEY, "1");
  }, [reward]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sound, setSoundState] = useState(true);
  const [quit, setQuit] = useState(false);
  const [reading, setReading] = useState(false); // the grammar of this question, opened
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set()); // the points the student has looked at
  const doneReading = useCallback(() => setReading(false), []);
  const quitBox = useModal<HTMLDivElement>(quit, () => setQuit(false));
  const [mended, setMended] = useState<ReadonlySet<number>>(new Set()); // where in the queue a mistake of Kappa's was put right
  const [introSeen, setIntroSeen] = useState(false); // Kappa hands in his homework once, before its first sentence
  const [rested, setRested] = useState(false); // a long lesson stops once, halfway
  const middle = Math.floor(exercises.length / 2);
  const inTalk = (i: number) => i > 0 && cueOf(exercises[i - 1])?.goesOn; // (not between the two halves of a talk)
  const resting = !once && !rested && exercises.length >= LONG_LESSON && pos === (inTalk(middle) ? middle + 1 : middle);
  const answer = useRef<Answer>({ ready: false, right: false, correct: "" });
  const [ready, setReady] = useState(false);
  const started = useRef(Date.now());
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    setSoundState(soundOn());
    const homework = exercises.some((e) => e.kind === "fix" || e.kind === "mark");
    preloadSounds(once ? SOUNDS.test : homework ? SOUNDS.homework : SOUNDS.lesson);
  }, []);

  // After "Can't listen now", the rest of the lesson asks nothing by ear: what can be read is shown as text
  // (the English to write, the word to type), and a "tap what you hear" is left out like the one skipped.
  const [noSound, setNoSound] = useState(false);
  const index = queue[pos];
  // A later reply of a talk shows what the student really said before it.
  const replied = useMemo(() => {
    const now = exercises[index];
    if (now?.kind !== "build" || !now.cue?.before.length) return null;
    const turns = now.cue.before.filter((l) => l.name === "You").length;
    const earlier = Array.from({ length: turns }, (_, k) => index - turns + k).map((i) => ({ x: exercises[i], given: given.current.get(i) }));
    return { ...now, cue: { ...now.cue, before: talkBefore(now.cue, earlier) } };
  }, [exercises, index]);
  const x = quiet(exercises[index], noSound);
  const homework = x?.kind === "fix" || x?.kind === "mark";
  const graded = x ? isGraded(x) : false;
  const points = grammar?.of[index]?.map((i) => grammar.notes[i]) ?? [];
  // While this one is answered, the next one's recording is fetched.
  const after = pos + 1 < queue.length ? quiet(exercises[queue[pos + 1]], noSound) : undefined;
  const upNext = after ? saysFirst(after) : null;
  // (after what this one's own buttons say, so that a tap is answered at once)
  useEffect(() => {
    if (x) prepareTaps(saysOnTap(x));
  }, [index, noSound]); // eslint-disable-line react-hooks/exhaustive-deps -- (x is made of these two)
  useEffect(() => {
    if (upNext) prepareSpeech(upNext.text, upNext.voice);
  }, [upNext?.text, upNext?.voice]); // eslint-disable-line react-hooks/exhaustive-deps -- (a new object each time)
  const doneSteps = pos + (checked ? 1 : 0);
  const progress = queue.length ? doneSteps / queue.length : 1;

  // How Kappa hands in this page of his notebook: by what was corrected on the pages before it.
  // (another notebook starts with the other of each two moves)
  const notebook: Progress = {
    turn: pos + (exercises.find(isPage)?.say.length ?? 0),
    mood: moodOf([...mended].filter((p) => p < pos).length, exercises.filter(isPage).length),
    last: !queue.slice(pos + 1).some((i) => isPage(exercises[i])),
  };

  const onAnswer = useCallback((a: Answer) => {
    answer.current = a;
    setReady(a.ready);
  }, []);

  const record = useCallback(
    (right: boolean, again = true) => {
      if (!first.has(index)) {
        setFirst((m) => new Map(m).set(index, right));
        onGraded?.(index, right);
      }
      if (!right && again && !once) setQueue((q) => [...q, index]);
      // (a test shows nothing of right or wrong until the end)
      if (!once) {
        setCombo((c) => (right ? c + 1 : 0));
        play(right ? "right" : "wrong");
      }
    },
    [first, index, onGraded, once],
  );

  const check = useCallback(() => {
    if (!graded || checked || !answer.current.ready) return;
    const right = answer.current.right;
    if (!given.current.has(index) && answer.current.given !== undefined) given.current.set(index, answer.current.given);
    // (Kappa's notebook has as many pages as it says: each is put right on the spot, not asked again)
    record(right, !exercises.some(isPage));
    if (right && hasMistake(x)) setMended((m) => new Set(m).add(pos));
    if (!once) setResult({ right, correct: answer.current.correct, hint: answer.current.hint });
    setChecked(true);
  }, [graded, checked, record, exercises, x, once, index, pos]);

  // The lesson is saved once at the end (a failed save again only with Try again), with what is counted then: the
  // skipped set is passed in when a skip ends the lesson, as the state has not caught up yet (lib/lesson/saving.ts).
  const [saver] = useState(() => onceSaver<Reward | { error: string }>((out) => "error" in out));

  // A play cut off (signed out, reloaded) is offered again where it was; when its questions have changed since, the
  // student is told that it starts over.
  const [back, setBack] = useState<ReturnType<typeof takeUp>>(null);
  const [print] = useState(() => (playName ? printOf(exercises) : ""));
  const [looking, setLooking] = useState(false);
  const [sent, setSent] = useState(false);
  const looked = useRef(false);
  useLayoutEffect(() => {
    if (!playName || looked.current) return;
    looked.current = true;
    const found = takeUp(halfway.read(), playName, print, Date.now());
    setBack(found);
    const sent = found && ("lost" in found ? found : found.from.sent ? found.from : null);
    if (!sent?.key) return;
    // It may have been saved after all, with the answer lost on the way (its questions may have changed for that): then
    // its reward.
    setLooking(true);
    // (not waited for long: the lesson can start over without the answer)
    Promise.race([savedWith(sent.key), new Promise<null>((r) => setTimeout(() => r(null), LOOK_MS))])
      .catch(() => null)
      .then((saved) => {
        setLooking(false);
        if (!saved) return;
        setFirst(new Map(sent.first));
        setSeconds(sent.seconds);
        setReward(saved);
        setBack(null);
      });
  }, [playName, print, savedWith]);
  useEffect(() => {
    if (back) stopSpeaking(); // (the first question may have begun to speak)
  }, [back]);
  useEffect(() => {
    if (!playName || back) return;
    if (reward) halfway.clear();
    else if (first.size && !quit) {
      const at = checked && pos + 1 < queue.length ? pos + 1 : pos; // (what is answered is not asked again)
      halfway.write(
        keep(
          playName,
          print,
          { queue, pos: at, first: [...first], given: [...given.current], skipped: [...skipped], mended: [...mended], seconds: Math.round((Date.now() - started.current) / 1000), key: saver.key, ...(sent ? { sent } : {}) },
          Date.now(),
        ),
      );
    }
  }, [playName, print, back, reward, first, queue, pos, checked, skipped, mended, saver, quit, sent]);
  const goOn = (from: Halfway | null) => {
    if (from) {
      setQueue(from.queue);
      setPos(from.pos);
      setFirst(new Map(from.first));
      given.current = new Map(from.given);
      setSkipped(new Set(from.skipped));
      setMended(new Set(from.mended));
      setIntroSeen(true);
      saver.key = from.key;
      started.current = Date.now() - from.seconds * 1000;
    } else {
      halfway.clear();
      started.current = Date.now();
    }
    setBack(null);
  };

  const saveWith = useCallback(
    (skippedNow: ReadonlySet<number>) => async () => {
      setSaving(true);
      setSent(true);
      setError(null);
      setSeconds(Math.round((Date.now() - started.current) / 1000));
      const { correct, total, firsts } = tally(exercises, first, skippedNow);
      try {
        const out = await finish(saver.key, correct, total, firsts, exercises.map((_, i) => (skippedNow.has(i) ? null : (given.current.get(i) ?? null))));
        if ("error" in out) setError(out.error);
        else setReward(out);
        return out;
      } catch {
        const out = { error: "Could not save. Check your connection." };
        setError(out.error);
        return out;
      } finally {
        setSaving(false);
      }
    },
    [exercises, finish, first, saver],
  );

  // The lesson moves on at once, even while Japanese is being read aloud: the reading stops there.
  const next = useCallback(
    (skippedNow: ReadonlySet<number> = skipped) => {
      stopSpeaking();
      setChecked(false);
      setResult(null);
      setReady(false);
      answer.current = { ready: false, right: false, correct: "" };
      if (pos + 1 >= queue.length) void saver.request(saveWith(skippedNow));
      else setPos((p) => p + 1);
    },
    [pos, queue.length, saver, saveWith, skipped],
  );
  /** Leave this question out (can't listen or speak now) and go on. */
  const skip = useCallback(() => {
    const now = new Set(skipped).add(index);
    setSkipped(now);
    next(now);
  }, [skipped, index, next]);

  useEffect(() => {
    if (noSound && x?.kind === "listen" && !checked && saver.state === "idle") skip();
  }, [noSound, x?.kind, checked, saver, skip]);

  // After "Can't speak now", nothing more is asked aloud. Where the browser cannot hear, a word to say from its English
  // is left out from the start: nothing else on the screen could be learned from (a sentence to say can be read).
  const [noVoice, setNoVoice] = useState(false);
  const unheard = (noVoice && (x?.kind === "say" || x?.kind === "recall")) || (x?.kind === "recall" && !recognizerClass());
  useEffect(() => {
    if (unheard && !checked && saver.state === "idle") skip();
  }, [unheard, checked, saver, skip]);
  // While a question to hear or to say waits for its answer, the kappa listens; what he may do next is fetched ahead.
  const heard = x?.kind === "listen" || x?.kind === "say" || x?.kind === "recall" || (x?.kind === "type" && !!x.listen);
  useEffect(() => {
    if ((character ?? "kappa") === "kappa" && !once) prefetchMascot("kappa", [...lessonMovesAhead(pos, combo), "listen"], 76);
  }, [character, once, pos, combo]);
  const cantSpeak = () => {
    setNoVoice(true);
    skip();
  };

  // A test goes on as soon as an answer is in, before anything shows whether it was right.
  useLayoutEffect(() => {
    if (once && checked && graded) next();
  }, [once, checked, graded, next]);

  // A talk goes on by itself after a right reply, when what comes next is its other half.
  const talksOn = checked && !!result?.right && !!cueOf(exercises[index])?.goesOn && queue[pos + 1] === index + 1 && !reading && !quit;
  useEffect(() => {
    if (!talksOn) return;
    const t = setTimeout(() => next(), TALK_PAUSE);
    return () => clearTimeout(t);
  }, [talksOn, next]);

  // Whether the student is going round with Tab: then Enter presses what is in focus, and each new question starts at
  // its top. (After a tap the focus stays on what was tapped, so Enter means Check there.)
  const tabbing = useRef(false);
  useEffect(() => {
    const onTab = (e: KeyboardEvent) => e.key === "Tab" && (tabbing.current = true);
    const onPointer = () => (tabbing.current = false);
    window.addEventListener("keydown", onTab);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onTab);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);
  // What Tab goes to is shown whole, above the check bar and the arrow over it.
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const at = e.target as HTMLElement;
      const bar = document.querySelector("[data-check]");
      if (!tabbing.current || !bar || bar.contains(at) || !page.current?.contains(at) || at === page.current) return;
      const box = at.getBoundingClientRect();
      const over = box.bottom + 84 - bar.getBoundingClientRect().top;
      if (over > 0) window.scrollBy({ top: Math.min(over, box.top - 8) });
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
  const page = useRef<HTMLElement>(null);
  // Each question opens at its top, wherever the one before was left (on a small screen, or in large text, it scrolls).
  useLayoutEffect(() => {
    if (pos > 0) window.scrollTo(0, 0);
  }, [pos]);
  // ... and with the focus on it, not lost with the button that was pressed.
  useEffect(() => {
    if (!document.activeElement || document.activeElement === document.body) page.current?.focus({ preventScroll: true });
  }, [pos]);
  // Once it is checked, the right answer is in sight: on a small phone it can be under the bar, which grows then.
  useEffect(() => {
    if (!checked) return;
    const t = requestAnimationFrame(() => {
      const right = page.current?.querySelector(".nb-stamp")?.getBoundingClientRect();
      const bar = document.querySelector("[data-check]")?.getBoundingClientRect();
      if (right && bar && right.bottom + 8 > bar.top) window.scrollBy({ top: Math.min(right.bottom + 8 - bar.top, right.top - 8) });
    });
    return () => cancelAnimationFrame(t);
  }, [checked]);

  // Enter checks, then continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // (Enter also ends a word being typed in kana: that is not an answer yet)
      if (e.key !== "Enter" || e.isComposing || reward || saving || quit || back || reading) return;
      if (enterPresses(document.activeElement, tabbing.current, answer.current.ready)) return;
      e.preventDefault();
      if (resting) setRested(true);
      else if (!graded || checked) next();
      else check();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [graded, checked, check, next, reward, saving, resting, quit, back, reading]);

  if (reward) {
    const total = [...first.values()].length;
    const right = [...first.values()].filter(Boolean).length;
    return (
      <div className="notebook min-h-dvh">
        <RewardScreens keep={!once} reward={reward} accuracy={total ? Math.round((right / total) * 100) : null} seconds={seconds} title={title} exitHref={doneHref ?? exitHref} more={moreHref && reward.due_left ? { href: moreHref, label: `Review more (${reward.due_left} due)` } : undefined} />
      </div>
    );
  }

  if (back && looking)
    return (
      <div className="notebook flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center" role="status">
        <Mascot character={character} action="think" size={150} />
        <p className="font-bold text-stone-500">Looking for your answers…</p>
      </div>
    );

  if (back) {
    const from = "from" in back ? back.from : null;
    // (above the development switch, which would sit on "Start over" on a small screen)
    return (
      <div className="notebook relative z-[55] flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <Mascot character={character} action={from ? "joy" : "think"} once size={150} />
        <h1 className="text-2xl font-black text-stone-700">{from ? "Welcome back!" : "Starting again"}</h1>
        <p className="max-w-sm font-bold text-stone-500">
          {from
            ? `You stopped partway. Your answers are still here: go on from question ${from.pos + 1} of ${from.queue.length}.`
            : "You stopped partway, and the questions have changed since then. This time starts from question 1."}
        </p>
        <button type="button" onClick={() => goOn(from)} className={`${btn.cover} mt-2 w-full max-w-xs`} autoFocus>
          {from ? "Go on" : "Start"}
        </button>
        {from ? (
          <button type="button" onClick={() => goOn(null)} className={`${btn.ghost} w-full max-w-xs`}>
            Start over
          </button>
        ) : null}
      </div>
    );
  }

  if (resting)
    return (
      <div className="notebook flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <Mascot character={character} action="joy" once size={150} />
        <p className="text-2xl font-black text-stone-700">Halfway there!</p>
        <p className="font-bold text-stone-500">This is a long lesson. Take a breath, then go on.</p>
        <button type="button" onClick={() => setRested(true)} className={`${btn.cover} mt-2 w-full max-w-xs`} autoFocus>
          Continue
        </button>
      </div>
    );

  return (
    <ScriptProvider gate={gate}>
    <GlossaryProvider entries={glossary}>
    <div className="notebook relative flex min-h-dvh flex-col pl-3.5 sm:pl-5">
      {/* The notebook's binding down the left edge: the green cover and its stitch holes. */}
      <div aria-hidden className="pointer-events-none fixed inset-y-0 left-0 z-10 w-3.5 bg-[#3f5a3a] bg-[radial-gradient(circle,#f4ecdb_3px,transparent_3.5px)] bg-[length:100%_120px] bg-[position:0_40px] sm:w-5" />
      {scene ? (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-36 overflow-hidden sm:h-44">
          {/* eslint-disable-next-line @next/next/no-img-element -- a still of the town */}
          <img src={scene.image} alt="" className="size-full object-cover object-[50%_40%]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(244,236,219,0)_0,rgba(244,236,219,0.55)_45%,#f4ecdb_100%)]" />
        </div>
      ) : null}
      {/* Top: quit, the stamps so far, sound */}
      <header className="relative mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-6 flat:pt-2">
        <button type="button" onClick={() => setQuit(true)} aria-label="Quit" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/70 text-stone-500 ring-[1.5px] ring-stone-300 transition hover:text-stone-800">
          <X className="size-5" strokeWidth={2.8} aria-hidden />
        </button>
        {/* (over the picture they stand on paper, to be read) */}
        <div className={`flex min-w-0 flex-1 items-center ${scene ? "rounded-full bg-[#f4ecdb]/90 px-3 py-2" : ""}`}>
          <Stamps done={doneSteps} total={queue.length} progress={progress} />
        </div>
        {combo >= 3 ? <span className={`jp shrink-0 animate-pop rounded-lg border-2 border-[#c8402a] px-2 text-sm text-[#c8402a] ${scene ? "bg-[#f4ecdb]/90" : ""}`}>{combo} in a row</span> : null}
        <button
          type="button"
          onClick={() => {
            setSound(!sound);
            setSoundState(!sound);
          }}
          aria-label={sound ? "Sound off" : "Sound on"}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/70 text-stone-500 ring-[1.5px] ring-stone-300 transition hover:text-stone-800"
        >
          {sound ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
        </button>
      </header>

      {/* The exercise */}
      <main ref={page} tabIndex={-1} aria-label="Lesson" className={`relative outline-none mx-auto w-full max-w-2xl flex-1 px-4 ${scene ? "pt-14 pb-8 low:pt-6 sm:pt-20 flat:pt-2!" : "py-8 low:py-5 flat:py-2!"}`} key={`${index}-${pos}`}>
        <div className="animate-rise">
          {x.kind === "intro" ? (
            <IntroView x={x} />
          ) : x.kind === "kana" ? (
            <KanaView x={x} />
          ) : x.kind === "story" ? (
            <StoryView x={x} />
          ) : x.kind === "tip" ? (
            <TipView x={x} />
          ) : x.kind === "choice" ? (
            <ChoiceView x={x} checked={checked} onAnswer={onAnswer} />
          ) : x.kind === "listen" ? (
            <ListenView
              x={x}
              checked={checked}
              onAnswer={onAnswer}
              onSkip={() => {
                setNoSound(true);
                skip();
              }}
            />
          ) : x.kind === "match" ? (
            <MatchView
              x={x}
              onDone={(right) => {
                // Up to MATCH_SLIPS mistakes still count as right; past that it comes back at the end.
                record(right);
                setResult({ right, correct: "" });
                setChecked(true);
              }}
            />
          ) : x.kind === "picture" ? (
            <PictureView x={x} checked={checked} onAnswer={onAnswer} />
          ) : x.kind === "fill" ? (
            <FillView x={x} checked={checked} onAnswer={onAnswer} />
          ) : x.kind === "type" ? (
            <TypeView x={x} checked={checked} onAnswer={onAnswer} onNoSound={() => setNoSound(true)} />
          ) : x.kind === "spot" ? (
            <SpotView x={x} checked={checked} onAnswer={onAnswer} />
          ) : x.kind === "fix" ? (
            introSeen ? <FixView x={x} checked={checked} onAnswer={onAnswer} progress={notebook} /> : <HomeworkIntro onDone={() => setIntroSeen(true)} />
          ) : x.kind === "mark" ? (
            introSeen ? <MarkView x={x} checked={checked} onAnswer={onAnswer} progress={notebook} /> : <HomeworkIntro onDone={() => setIntroSeen(true)} />
          ) : x.kind === "truefalse" ? (
            <TrueFalseView x={x} checked={checked} onAnswer={onAnswer} />
          ) : x.kind === "comprehend" ? (
            <ComprehendView x={x} checked={checked} onAnswer={onAnswer} />
          ) : x.kind === "memory" ? (
            <MemoryView
              x={x}
              onDone={(right) => {
                record(right, false);
                setResult({ right, correct: "" });
                setChecked(true);
              }}
            />
          ) : x.kind === "say" ? (
            <SayView
              x={x}
              onDone={(right) => {
                record(right, false);
                setResult({ right, correct: "" });
                setChecked(true);
              }}
              onSkip={cantSpeak}
            />
          ) : x.kind === "recall" ? (
            <RecallView
              x={x}
              onDone={(right) => {
                record(right, false);
                setResult({ right, correct: "" });
                setChecked(true);
              }}
              onSkip={cantSpeak}
            />
          ) : (
            <BuildView x={replied ?? x} checked={checked} onAnswer={onAnswer} isRight={(c) => buildIsRight(c, buildAccepts(x))} onNoSound={() => setNoSound(true)} />
          )}
          <MoreBelow />
        </div>
      </main>

      {/* Bottom: check / feedback */}
      <footer data-check className="sticky bottom-0 border-t-[1.5px] border-dashed border-stone-300 bg-[#f4ecdb]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:py-4 flat:py-1.5!">
          {/* The mascot stays beside the button all lesson and reacts to each answer, in a note on the page. */}
          {/* (the words of praise are green, not the vermilion of the stamp: in the notebook, sky is green) */}
          <div className={`flex min-w-0 flex-1 items-end gap-2 ${result ? (result.right ? "text-sky-600" : "text-rose-700") : ""}`}>
            {/* (on Kappa's homework he is on the page itself, handing it in, and comes here when that is out of sight: KappaSays) */}
            {homework ? <div data-kappa className="-mb-1 shrink-0 empty:-mr-2 flat:hidden" /> : character && character !== "kappa" ? <Mascot character={character} action={result ? (result.right ? "joy" : "shake") : "idle"} once={!!result} size={76} className="-mb-1 shrink-0 flat:hidden" /> : <Mascot action={lessonMove(result, combo, pos, heard)} once={!!result} size={76} className="-mb-1 shrink-0 flat:hidden" />}
            {result ? (
              <div className="relative mb-2 min-w-0 animate-rise rounded-2xl rounded-bl-sm bg-white px-3.5 py-2 ring-[1.5px] ring-stone-200">
                <p className="text-xl font-black">{result.right ? PRAISE[(pos + index) % PRAISE.length] : "Not quite"}</p>
                {homework ? <div data-kappa-words /> : null}
                {!result.right && result.correct ? (
                  <p className="font-bold">
                    <span className="opacity-70">Answer: </span>
                    <span className="jp">
                      <Shown text={result.correct} readings={"readings" in x ? x.readings : undefined} />
                    </span>
                  </p>
                ) : null}
                {x.kind === "choice" && x.note ? <Note key={`${pos}-choice`} text={x.note} /> : null}
                {!result.right && notes?.[index] ? <Note key={pos} text={notes[index]!} /> : null}
                {points.length ? (
                  <GrammarButton
                    marked={points.some((p) => p.isNew && !opened.has(p.code))}
                    onOpen={() => {
                      setOpened((o) => new Set([...o, ...points.map((p) => p.code)]));
                      setReading(true);
                    }}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
          {saving ? (
            <button type="button" disabled className={`${btn.cover} sm:w-48`}>
              Saving…
            </button>
          ) : error ? (
            <div className="flex items-center gap-3">
              <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>
              <button type="button" onClick={() => void saver.retry(saveWith(skipped))} className={btn.ai}>
                Try again
              </button>
            </div>
          ) : !graded || checked ? (
            <div className="flex flex-col items-center">
              {homework ? <div data-kappa className="hidden flat:block" /> : null}
              <button key="next" type="button" onClick={() => next()} className={`${result && !result.right ? btn.ai : btn.cover} w-full sm:w-48`} autoFocus>
                {result ? (
                  result.right ? (
                    <>
                      <Check className="size-5" strokeWidth={3} aria-hidden /> Continue
                    </>
                  ) : (
                    "Got it"
                  )
                ) : (
                  "Continue"
                )}
              </button>
            </div>
          ) : x.kind === "match" || x.kind === "memory" || x.kind === "say" || x.kind === "recall" ? (
            <span />
          ) : (
            <button type="button" onClick={check} disabled={!ready} className={`${btn.cover} sm:w-48`}>
              Check
            </button>
          )}
        </div>
      </footer>

      {reading && points.length ? <GrammarSheet notes={points} onClose={doneReading} /> : null}
      {quit ? (
        <div ref={quitBox} tabIndex={-1} className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 outline-none sm:items-center" role="dialog" aria-modal aria-label="Leave the lesson? You'll lose this lesson's progress.">
          <div className="w-full max-w-sm animate-rise rounded-3xl bg-white p-6 text-center ring-[1.5px] ring-stone-200">
            <Mascot character={character} action="sad" size={130} className="mx-auto" />
            <p className="mt-3 text-xl font-black">Wait, don&apos;t go!</p>
            <p className="mt-1 font-bold text-stone-500">You&apos;ll lose this lesson&apos;s progress.</p>
            <button type="button" onClick={() => setQuit(false)} className={`${btn.cover} mt-5 w-full`} data-first>
              Keep learning
            </button>
            <Link href={exitHref} onClick={halfway.clear} className={`${btn.ghost} mt-2 w-full text-rose-600`}>
              <Flag className="size-4" aria-hidden /> End lesson
            </Link>
          </div>
        </div>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {result ? (
          result.right ? "Correct" : ["Not quite.", result.correct ? `Answer: ${result.correct}` : result.hint].filter(Boolean).join(" ")
        ) : (
          <>
            {`${Math.min(doneSteps + 1, queue.length)} of ${queue.length}`}
            {/* (a card has nothing to answer: the focus is on its button, past what it shows) */}
            {x.kind === "intro" ? (
              <>
                . {x.phrase.mark ? "New word" : "New phrase"}: <span lang="ja">{x.phrase.expression}</span>. {x.phrase.mark ? x.phrase.exampleEn : x.phrase.meaning}
              </>
            ) : graded ? null : (
              ". Something new to read, above the button."
            )}
          </>
        )}
      </span>
    </div>
    </GlossaryProvider>
    </ScriptProvider>
  );
}

/** From this many cards on, a lesson stops for a breath halfway. */
const LONG_LESSON = 45;
/** How long a right reply stays before the talk goes on (ms). */
const TALK_PAUSE = 1300;
const cueOf = (x: Exercise | undefined) => (x?.kind === "build" ? x.cue : undefined);

/** A small arrow above the Check button while part of the question is still hidden below it. */
function MoreBelow() {
  const end = useRef<HTMLSpanElement>(null);
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const look = () => {
      const footer = document.querySelector("footer[data-check]");
      if (end.current && footer) setBelow(end.current.getBoundingClientRect().top > footer.getBoundingClientRect().top + 8);
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(document.body);
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      sizes.disconnect();
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, []);
  return (
    <>
      <span ref={end} aria-hidden className="block" />
      {below ? (
        <span aria-hidden className="pointer-events-none sticky bottom-37 z-10 -mt-8 ml-auto flat:bottom-18 flex size-8 items-center justify-center rounded-full bg-[#3f5a3a] text-[#fffaf0] shadow-md">
          <ChevronDown className="size-5" strokeWidth={3} />
        </span>
      ) : null}
    </>
  );
}

/**
 * How far the lesson has come, as the notebook's stamps: one vermilion stamp for each question done, an empty
 * circle for each still to come. A long queue, or one whose stamps don't fit beside the buttons, shows as a red
 * cord instead (and stays one, so it doesn't change back and forth with the "in a row" sign).
 */
/** The least room one stamp and its gap take, in px. */
const STAMP_ROOM = 8;

function Stamps({ done, total, progress }: { done: number; total: number; progress: number }) {
  const label = `${Math.min(done, total)} of ${total} done`;
  const box = useRef<HTMLDivElement>(null);
  const [cord, setCord] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || cord) return;
    const look = () => {
      if (el.clientWidth < total * STAMP_ROOM) setCord(true);
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [total, cord]);
  if (total > 30 || cord)
    return (
      <div role="img" aria-label={label} className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#e2d5b8]">
        <div className="h-full rounded-full bg-[#c8402a] transition-[width] duration-500 ease-out" style={{ width: `${Math.max(3, progress * 100)}%` }} />
      </div>
    );
  return (
    <div ref={box} role="img" aria-label={label} className="flex min-w-0 flex-1 items-center justify-end gap-[3px] sm:gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`aspect-square max-w-4 min-w-1 flex-1 rounded-full transition-colors duration-300 ${
            i < done ? "bg-[#c8402a]" : i === done ? "border-2 border-[#c8402a]/60" : "border-[1.5px] border-dashed border-[#b49d74]"
          }`}
        />
      ))}
    </div>
  );
}

/** A long explanation in the bar at the bottom: on a phone held sideways it begins as two lines, opened with More, so
 * it does not cover the question. */
function Note({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > NOTE_LINES;
  return (
    <div className="mt-1 max-w-xl text-sm leading-snug font-semibold">
      <p className={`opacity-80 ${long ? (open ? "flat:max-h-[45dvh] flat:overflow-y-auto" : "flat:line-clamp-2") : ""}`}>
        <Shown text={text} />
      </p>
      {long ? (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="hidden py-1 font-extrabold underline underline-offset-2 flat:inline-block">
          {open ? "Less" : "More"}
        </button>
      ) : null}
    </div>
  );
}
/** Letters that surely fit two lines there, also with large text. */
const NOTE_LINES = 80;
