"use client";

import { Check, ChevronUp, Languages, Lightbulb, MessageCircle, Mic, Phone, PhoneOff, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { btn } from "@/components/game/ui";
import { Introduction } from "@/components/journey/introduction";
import { Mascot } from "@/components/mascot";
import { GlossaryProvider, Glossed } from "@/components/word-card";
import { CALLER_LOOK } from "@/lib/caller-look";
import { whoIs } from "@/lib/friends";
import type { Reward } from "@/lib/game";
import type { GlossEntry } from "@/lib/glossary";
import { saidStart } from "@/lib/lesson/aloud";
import { saidLine } from "@/lib/lesson/kana";
import { playKey } from "@/lib/lesson/saving";
import { CHARACTERS, KAPPA_LOOP_MS, TALK, type YokaiAction } from "@/lib/mascot";
import { voiceOfCaller } from "@/lib/speech";
import type { BuiltCall, BuiltCallLine, Caller } from "@/lib/syllabus/content";
import { RewardScreens, useEnding } from "./reward";
import { ScriptProvider, useRuby, type ScriptGateData } from "./script";
import { heardNow, isSpeaking, onHeardChange, onSpeakingChange, play, preloadSounds, prepareTaps, SOUNDS, speak, speakAll, stopSpeaking } from "./sound";
import { CUT_SHORT, recognizerClass, type Recognizer } from "./views";

/**
 * A phone call from one of the town's characters (docs/ゲームと学び方.md). The caller talks (recordings in its voice, with
 * subtitles); on each of your turns the screen says what to say in English, and you say it in Japanese: the browser
 * hears it (two tries, a hint shows the words), or, with no microphone, you tap the right one of three. Then a short
 * look back at what to say next time, and the reward.
 *
 * `mode` "meet": the same talk face to face, with a yokai who stepped out on the road (the town's map stopped the walk
 * for it): no ringing, the yokai pops up and you talk or walk on.
 */

type Turn = Extract<BuiltCallLine, { who: "you" }>;
type Said = { line: Turn; ok: boolean };
type Bubble = { who: "them"; ja: string; en: string } | { who: "you"; ja: string; ok: boolean };

const RING_EVERY_MS = 2600;
const EN_KEY = "call-english";

const isTurn = (l: BuiltCallLine | undefined): l is Turn => l?.who === "you";
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function CallScreen(props: {
  call: BuiltCall;
  /** The first talk with this yokai: a line says who it is. */
  first?: boolean;
  incoming: boolean;
  exitHref: string;
  mode?: "call" | "meet";
  gate: ScriptGateData | null;
  glossary: GlossEntry[];
  finish: (key: string, said: number, total: number) => Promise<Reward | { error: string }>;
}) {
  const ending = useEnding();
  if (ending) return <RewardScreens {...ending} keep />;
  return (
    <ScriptProvider gate={props.gate}>
      <GlossaryProvider entries={props.glossary}>
        <Call {...props} />
      </GlossaryProvider>
    </ScriptProvider>
  );
}

/** What the caller's own voice is marked with while it plays (./sound heardNow). */
const CALLER = "caller";

/** A talk's course, shared by the call screen and a meeting on the map: the other side's lines, your turns, the end. */
function useTalk(call: BuiltCall, finish: (key: string, said: number, total: number) => Promise<Reward | { error: string }>, opts: { meet: boolean; start: "meeting" | "ringing" | "dialing" }) {
  const { meet } = opts;
  const voice = voiceOfCaller(call.from);
  const turns = useMemo(() => call.lines.filter(isTurn), [call.lines]);

  const [key] = useState(playKey); // (for saving it once)
  const [phase, setPhase] = useState<"meeting" | "ringing" | "dialing" | "talking" | "ended">(opts.start);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [at, setAt] = useState(-1); // the index of your turn waiting for an answer, or -1 while the caller talks
  const [said, setSaid] = useState<Said[]>([]);
  const [talking, setTalking] = useState(false);
  const [mood, setMood] = useState<YokaiAction>("idle");
  // A greeting or a reaction to your answer plays to its end (`held`): the caller's mouth waits for it, and standing
  // idle again (your turn) comes after it, while your answer can be given at once.
  const [held, setHeld] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holding = useRef(false);
  const afterHold = useRef<YokaiAction | null>(null);
  const setAction = useCallback((a: YokaiAction) => {
    if (a === "idle" && holding.current) {
      afterHold.current = a;
      return;
    }
    afterHold.current = null;
    setMood(a);
    clearTimeout(holdTimer.current);
    const ms = a === "idle" ? 0 : (KAPPA_LOOP_MS[a] ?? 0);
    holding.current = ms > 0;
    setHeld(ms > 0);
    if (ms > 0)
      holdTimer.current = setTimeout(() => {
        holding.current = false;
        setHeld(false);
        // (played once: it stands idle after, so that the caller's mouth is all that moves between its lines)
        setMood(afterHold.current ?? "idle");
        afterHold.current = null;
      }, ms);
  }, []);
  // The caller talks only while its own voice really plays (its lines, or one heard again): not while a recording is
  // fetched, in the pause between lines, after a stop or a failure, nor while your own answer is read to you.
  const voicing = useSyncExternalStore(onHeardChange, heardNow, () => null) === CALLER;
  const action: YokaiAction = voicing && !held ? TALK : mood;
  const [seconds, setSeconds] = useState(0);
  const [english, setEnglish] = useState(true);
  const [reward, setReward] = useState<Reward | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  // What waits to happen (the first lines after the line opens, the next after your answer, the end): all let go
  // when you hang up or leave, so that no voice starts after.
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = useCallback((f: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      if (alive.current) f();
    }, ms);
    timers.current.add(t);
  }, []);
  /** Hang up or leave: nothing more is said or played. */
  const stop = useCallback(() => {
    alive.current = false;
    for (const t of timers.current) clearTimeout(t);
    timers.current.clear();
    clearTimeout(holdTimer.current);
    void speakAll([]); // (stops the caller)
  }, []);

  useEffect(() => {
    alive.current = true;
    preloadSounds(meet ? SOUNDS.meet : SOUNDS.call);
    setEnglish(localStorage.getItem(EN_KEY) !== "0");
    return stop;
  }, []);

  useEffect(() => {
    if (phase !== "talking") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Fetched ahead: the caller's first lines while the phone rings; then, at each of your turns, what your answers say
  // and the caller's lines after it.
  useEffect(() => {
    const line = at >= 0 ? call.lines[at] : undefined;
    const mine = line && isTurn(line) ? [line.ja, ...line.wrong] : [];
    const rest = call.lines.slice(at + 1);
    const end = rest.findIndex(isTurn);
    const theirs = rest.slice(0, end < 0 ? undefined : end);
    prepareTaps([...mine.map((text) => ({ text })), ...theirs.map((l) => ({ text: l.ja, voice }))]);
  }, [at, call.lines, voice]);

  /** The caller says its lines from `from` on, up to your next turn (or the end of the call). */
  const run = useCallback(
    async (from: number) => {
      if (!alive.current) return;
      setAt(-1);
      let end = from;
      while (end < call.lines.length && !isTurn(call.lines[end])) end++;
      const mine = call.lines.slice(from, end) as Extract<BuiltCallLine, { en: string }>[];
      if (mine.length) {
        setTalking(true);
        await speakAll(
          mine.map((l) => ({ text: l.ja, voice })),
          (i) => {
            if (i >= 0 && alive.current) setBubbles((b) => [...b, { who: "them", ja: mine[i].ja, en: mine[i].en }]);
          },
          CALLER,
        );
        if (!alive.current) return;
        setTalking(false);
      }
      if (end < call.lines.length) {
        setAction("idle");
        setAt(end);
      } else {
        later(() => {
          if (!meet) play("hangup");
          setPhase("ended");
        }, 700);
      }
    },
    [call.lines, voice, meet, later, setAction],
  );

  const connect = useCallback(() => {
    if (!meet) play("connect");
    setPhase("talking");
    setAction("wave");
    later(() => void run(0), 700);
  }, [run, meet, later, setAction]);

  const answered = (ok: boolean) => {
    const line = call.lines[at] as Turn;
    setSaid((s) => [...s, { line, ok }]);
    setBubbles((b) => [...b, { who: "you", ja: line.ja, ok }]);
    setAction(ok ? "nod" : "think");
    const next = at + 1;
    setAt(-1);
    later(() => void run(next), ok ? 600 : 300);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    // (with no connection the call itself throws)
    const out = await finish(key, said.filter((s) => s.ok).length, turns.length).catch(() => ({ error: "Could not save. Check your connection." }));
    setSaving(false);
    if ("error" in out) setError(out.error);
    else setReward(out);
  };

  const toggleEnglish = () => {
    localStorage.setItem(EN_KEY, english ? "0" : "1");
    setEnglish(!english);
  };

  const turn = at >= 0 ? (call.lines[at] as Turn) : null;
  return { stop, voice, turns, phase, connect, bubbles, at, turn, said, talking, action, seconds, english, toggleEnglish, reward, saving, error, answered, save };
}

function Call({ call, first, incoming, exitHref, finish, mode = "call" }: Parameters<typeof CallScreen>[0]) {
  const meet = mode === "meet";
  const router = useRouter();
  const who = CHARACTERS[call.from];
  const look = CALLER_LOOK[call.from];
  const t = useTalk(call, finish, { meet, start: meet ? "meeting" : incoming ? "ringing" : "dialing" });
  const { voice, turns, phase, connect, bubbles, at, turn, said, talking, action, seconds, english, toggleEnglish, reward, saving, error, answered, save } = t;

  // The phone rings until it is answered (or, when you are the one calling, until the line opens by itself).
  useEffect(() => {
    if (phase !== "ringing" && phase !== "dialing") return;
    let stop = play("ring");
    const i = setInterval(() => {
      stop = play("ring");
    }, RING_EVERY_MS);
    const open = phase === "dialing" ? setTimeout(() => connect(), RING_EVERY_MS + 1400) : null;
    return () => {
      clearInterval(i);
      if (open) clearTimeout(open);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect is stable enough: it only starts the call
  }, [phase]);

  const hangUp = () => {
    t.stop();
    if (!meet) play("hangup");
    router.push(exitHref);
  };

  if (reward) {
    const right = said.filter((s) => s.ok).length;
    return <RewardScreens keep reward={reward} accuracy={turns.length ? Math.round((right / turns.length) * 100) : null} seconds={seconds} title={meet ? "Talk complete!" : "Call complete!"} exitHref={exitHref} />;
  }

  if (phase === "meeting") {
    // Out of the blue: the yokai hops out onto the road and speaks to you.
    return (
      <Opening look={look} className="pt-14">
        <div className={OPENING_NAME}>
          <p className={`text-sm font-extrabold tracking-[0.14em] uppercase ${look.eyebrow}`}>On the road</p>
          <h1 className="text-4xl font-black snug:text-2xl snug:leading-tight">{who.name}!</h1>
          <p className={`max-w-xs font-bold ${look.sub}`}>{call.about}</p>
          {first ? <WhoItIs id={call.from} /> : null}
        </div>
        <div className="relative animate-meet-pop snug:order-1">
          <span className="snug:hidden absolute -top-2 right-2 flex size-12 items-center justify-center rounded-full bg-white text-3xl font-black text-rose-500 shadow-lg" aria-hidden>
            !
          </span>
          <div className="snug:hidden">
            <CallerMascot who={call.from} action="wave" size={240} />
          </div>
          <span className="hidden size-14 overflow-hidden rounded-full bg-white ring-2 ring-white snug:block">
            {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
            <img src={who.still} alt="" className="size-full scale-125 object-cover object-[50%_20%]" />
          </span>
        </div>
        <div className={`${OPENING_ANSWER} max-w-xs flex-col items-center gap-3 flat:w-40 snug:flex-row snug:gap-4 thin:flex-col thin:gap-1`}>
          <button type="button" onClick={connect} className={`${btn.green} w-full`}>
            <MessageCircle className="size-5" aria-hidden /> Talk
          </button>
          <Link href={exitHref} className="shrink-0 text-sm font-extrabold opacity-60 hover:opacity-100 snug:opacity-80">
            Not now
          </Link>
        </div>
      </Opening>
    );
  }

  if (phase === "ringing" || phase === "dialing") {
    return (
      <Opening look={look} className="pt-16">
        <div className={OPENING_NAME}>
          <p className={`text-sm font-extrabold tracking-[0.14em] uppercase ${look.eyebrow}`}>{phase === "ringing" ? "Incoming call" : "Calling…"}</p>
          <h1 className="text-4xl font-black snug:text-2xl snug:leading-tight">{who.name}</h1>
          <p className={`max-w-xs font-bold ${look.sub}`}>{call.about}</p>
          {first ? <WhoItIs id={call.from} /> : null}
        </div>
        <div className="relative flex size-56 shrink-0 items-center justify-center snug:order-1 snug:size-14">
          <span className="absolute inset-0 animate-ping rounded-full bg-white/50 [animation-duration:2.2s]" />
          <span className="absolute inset-5 snug:inset-1 animate-ping rounded-full bg-white/50 [animation-delay:0.5s] [animation-duration:2.2s]" />
          <span className="relative size-44 snug:size-full snug:ring-2 overflow-hidden rounded-full bg-white ring-4 ring-white shadow-[0_18px_36px_-20px_rgba(120,80,40,0.6)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
            <img src={who.still} alt="" className="size-full scale-125 object-cover object-[50%_20%]" />
          </span>
        </div>
        {phase === "ringing" ? (
          <div className={`${OPENING_ANSWER} max-w-xs items-start justify-between flat:w-48`}>
            <RoundButton label="Later" onClick={() => router.push(exitHref)} tone="red">
              <PhoneOff className="size-8 snug:size-5" aria-hidden />
            </RoundButton>
            <RoundButton label="Answer" onClick={connect} tone="green" wiggle>
              <Phone className="size-8 snug:size-5" aria-hidden />
            </RoundButton>
          </div>
        ) : (
          <div className={`${OPENING_ANSWER} justify-center flat:w-auto`}>
            <RoundButton label="Cancel" onClick={() => router.push(exitHref)} tone="red">
              <PhoneOff className="size-8 snug:size-5" aria-hidden />
            </RoundButton>
          </div>
        )}
      </Opening>
    );
  }

  return (
    <div className={`relative flex h-dvh flex-col [container-type:size] ${look.bg} ${look.ink}`}>
      <Glow />
      <header className="relative mx-auto flex w-full max-w-xl items-center gap-3 px-4 pt-5 flat:pt-2 snug:pt-1.5 thin:grid thin:grid-cols-[auto_auto_minmax(0,1fr)_auto] thin:gap-x-2 thin:gap-y-1">
        <span className="size-11 snug:size-8 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
          <img src={who.still} alt="" className="size-full scale-125 object-cover object-[50%_20%]" />
        </span>
        {/* (with no width for one row, the name and the way out come first, the time and the subtitles under them) */}
        <div className="min-w-0 flex-1 snug:leading-tight thin:contents">
          <p className="truncate font-black thin:col-span-2">{who.name}</p>
          <p className={`text-sm snug:text-xs font-bold tabular-nums thin:order-1 thin:col-span-2 ${look.sub}`}>{phase === "ended" ? (meet ? "Talk over" : "Call ended") : clock(seconds)}</p>
        </div>
        <button
          type="button"
          onClick={toggleEnglish}
          aria-pressed={english}
          aria-label="English subtitles"
          className={`flex h-10 snug:h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold transition thin:order-1 thin:col-span-2 thin:justify-self-end ${english ? "bg-white text-stone-700 shadow-sm" : "bg-white/40 text-stone-400"}`}
        >
          <Languages className="size-4" aria-hidden /> EN
        </button>
        {phase === "talking" ? (
          <button type="button" onClick={hangUp} aria-label={meet ? "Leave" : "Hang up"} className="flex size-10 snug:size-8 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg transition hover:bg-rose-600">
            {meet ? <X className="size-5" aria-hidden /> : <PhoneOff className="size-5" aria-hidden />}
          </button>
        ) : null}
      </header>

      {phase === "ended" ? (
        <Ended
          call={call}
          said={said}
          seconds={seconds}
          saving={saving}
          error={error}
          exitHref={exitHref}
          onFinish={save}
          voice={voice}
          action={said.every((s) => s.ok) ? "joy" : "wave"}
          sub={look.sub}
          meet={meet}
        />
      ) : (
        <>
          {/* (on a screen short for its letters the caller steps out while you answer: their last line and its replay stay in view,
              the face in the header is enough; review of N4's calls) */}
          <div className={`relative mx-auto flex w-full max-w-xl shrink-0 flex-col items-center pt-2 flat:hidden ${turn ? "[@container_(max-height:47.5rem)]:hidden" : ""}`}>
            <CallerMascot who={call.from} action={action} size={150} />
            <Voice on={talking} />
          </div>
          <Transcript bubbles={bubbles} english={english} voice={voice} answering={!!turn} />
          {turn ? <YourTurn key={at} line={turn} onAnswered={answered} /> : <div className="h-6 shrink-0" />}
        </>
      )}
    </div>
  );
}

/**
 * A meeting on the town's map (docs/ゲームと学び方.md): the talk plays over the scene, where the camera has come in close
 * behind the kappa. What the yokai says shows in a bubble over its head and what you say over the kappa's: the map
 * moves `anchors.them` and `anchors.you` to the two of them every frame. `start` begins the talk (once the camera is
 * there); `first`, that a card says who the yokai is before it (never talked with yet); `onLeave` walks on without it; `onDone` walks on after the reward.
 */
export function RoadTalk(props: {
  call: BuiltCall;
  first?: boolean;
  gate: ScriptGateData | null;
  glossary: GlossEntry[];
  finish: (key: string, said: number, total: number) => Promise<Reward | { error: string }>;
  start: boolean;
  anchors: { them: React.RefObject<HTMLDivElement | null>; you: React.RefObject<HTMLDivElement | null> };
  onAction: (a: YokaiAction, talking: boolean) => void;
  onLeave: () => void;
  onDone: () => void;
}) {
  return (
    <ScriptProvider gate={props.gate}>
      <GlossaryProvider entries={props.glossary}>
        <Road {...props} />
      </GlossaryProvider>
    </ScriptProvider>
  );
}

function Road({ call, first, finish, start, anchors, onAction, onLeave, onDone }: Parameters<typeof RoadTalk>[0]) {
  const t = useTalk(call, finish, { meet: true, start: "meeting" });
  const { voice, turns, phase, connect, bubbles, at, turn, said, talking, action, seconds, english, toggleEnglish, reward, saving, error, answered, save } = t;
  const ruby = useRuby();

  // Never talked with yet: who it is, in a line, until you say you are ready.
  const [introducing, setIntroducing] = useState(!!first);
  useEffect(() => {
    if (start && !introducing && phase === "meeting") connect();
  }, [start, introducing, phase, connect]);
  useEffect(() => onAction(action, talking), [action, talking, onAction]);
  // While talking on the road, the development switch rests (it would sit on the answers; components/dev-switch.tsx).
  useEffect(() => {
    document.body.dataset.talk = "1";
    return () => void delete document.body.dataset.talk;
  }, []);

  // The last thing each of you said, in a bubble over its head (yours until your next turn).
  const them = [...bubbles].reverse().find((b) => b.who === "them");
  const you = turn || phase !== "talking" ? null : [...bubbles].reverse().find((b) => b.who === "you");

  if (reward) {
    const right = said.filter((s) => s.ok).length;
    return (
      // (keyed: without it React would reuse the bubble's element below, moved to over the yokai's head by the map)
      <div key="result" className="absolute inset-0 washi z-30 overflow-y-auto">
        <RewardScreens reward={reward} accuracy={turns.length ? Math.round((right / turns.length) * 100) : null} seconds={seconds} title="Talk complete!" exitHref="/home" onContinue={onDone} />
      </div>
    );
  }

  return (
    <>
      {/* (the bubbles come and go: what they say is told from one place that stays) */}
      <span className="sr-only" aria-live="polite">
        {phase === "talking" && bubbles.length ? <Heard b={bubbles[bubbles.length - 1]} name={CHARACTERS[call.from].name} english={english} /> : null}
      </span>
      <div ref={anchors.them} className="pointer-events-none absolute top-0 left-0 z-10" style={{ visibility: "hidden" }}>
        {them && phase === "talking" && them.who === "them" ? (
          <div key={bubbles.lastIndexOf(them)} className="pointer-events-auto absolute bottom-0 left-0 w-max max-w-[min(27rem,86vw)] -translate-x-1/2 animate-rise">
            <div className="relative rounded-3xl bg-white px-4 py-2.5 text-stone-800 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55)]">
              <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-4 -translate-x-1/2 rotate-45 bg-white" />
              <div className="relative flex items-start gap-2">
                <div className="min-w-0">
                  <Glossed text={them.ja} className="jp text-lg leading-snug" />
                  {english ? <p className="text-[15px] font-semibold text-stone-700">{them.en}</p> : null}
                </div>
                <button type="button" onClick={() => speak(them.ja, false, voice, undefined, CALLER)} aria-label="Hear it again" className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200">
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
      <div ref={anchors.you} className="pointer-events-none absolute top-0 left-0 z-10" style={{ visibility: "hidden" }}>
        {you && you.who === "you" ? (
          <div key={bubbles.lastIndexOf(you)} className="absolute bottom-0 left-0 w-max max-w-[min(20rem,75vw)] -translate-x-1/2 animate-rise">
            <div className={`relative rounded-3xl px-4 py-2.5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55)] ${you.ok ? "bg-emerald-500 text-white" : "bg-amber-100 text-stone-800"}`}>
              <span aria-hidden className={`absolute -bottom-1.5 left-1/2 size-4 -translate-x-1/2 rotate-45 ${you.ok ? "bg-emerald-500" : "bg-amber-100"}`} />
              <p className="jp relative text-lg leading-snug">{ruby(you.ja)}</p>
            </div>
          </div>
        ) : null}
      </div>

      {introducing ? <Introduction id={call.from} onTalk={() => setIntroducing(false)} onLeave={onLeave} /> : null}

      {phase === "talking" ? (
        <div className="absolute top-[calc(9vh+12px)] right-4 z-20 flat:top-3 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleEnglish}
            aria-pressed={english}
            aria-label="English subtitles"
            className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-extrabold backdrop-blur transition ${english ? "bg-white text-stone-700 shadow-sm" : "bg-white/50 text-stone-500"}`}
          >
            <Languages className="size-4" aria-hidden /> EN
          </button>
          <button
            type="button"
            onClick={() => {
              t.stop();
              onLeave();
            }}
            aria-label="Leave"
            className="flex size-10 items-center justify-center rounded-full bg-white/80 text-stone-600 shadow-lg backdrop-blur transition hover:bg-white"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ) : null}

      {phase === "ended" ? (
        <div className="absolute inset-x-0 bottom-0 z-20 flex max-h-[78%] flex-col rounded-t-[2rem] bg-[#fdf6ea]/95 pt-5 flat:pt-2 pb-[env(safe-area-inset-bottom)] text-stone-800 shadow-[0_-16px_40px_-20px_rgba(0,0,0,0.5)] backdrop-blur animate-rise">
          <Ended
            call={call}
            said={said}
            seconds={seconds}
            saving={saving}
            error={error}
            exitHref="/home"
            onFinish={save}
            voice={voice}
            action="wave"
            sub="text-stone-500"
            meet
            mascot={false}
          />
        </div>
      ) : turn ? (
        // (over the whole scene to know its size, but only the answers take a touch)
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end [container-type:size]">
          <YourTurn key={at} line={turn} onAnswered={answered} />
        </div>
      ) : null}
    </>
  );
}

/** Who is calling, or on the road, the first time: one line (the rest is in the friends' book). */
function WhoItIs({ id }: { id: Caller }) {
  return <p className="relative z-10 mt-1 max-w-xs rounded-2xl bg-white/70 px-4 py-2 text-[15px] leading-snug font-bold text-stone-700">{whoIs(id).short}</p>;
}

/** One line of a talk, for a screen reader. */
function Heard({ b, name, english }: { b: Bubble; name: string; english: boolean }) {
  return (
    <>
      {b.who === "them" ? `${name}: ` : b.ok ? "You said, right: " : "Not quite. You could say: "}
      <span lang="ja">{b.ja}</span>
      {b.who === "them" && english ? ` ${b.en}` : null}
    </>
  );
}

/** The page before a talk opens: the name, the picture, the answer. With little room (snug) the picture stands beside the name. */
function Opening({ look, className, children }: { look: (typeof CALLER_LOOK)[Caller]; className: string; children: React.ReactNode }) {
  return (
    <div className={`relative h-dvh overflow-y-auto [container-type:size] ${look.bg} ${look.ink}`}>
      <div
        className={`relative flex min-h-full flex-col items-center justify-between px-6 pb-12 ${className} flat:flex-row flat:justify-evenly flat:gap-4 flat:py-4 snug:flex-row snug:flex-wrap snug:content-between snug:justify-start snug:gap-3 snug:px-4 snug:py-3 thin:flex-col thin:flex-nowrap thin:justify-between`}
      >
        <Glow />
        {children}
      </div>
    </div>
  );
}
const OPENING_NAME = "relative flex flex-col items-center gap-2 text-center snug:order-2 snug:min-w-0 snug:flex-1 snug:items-start snug:gap-0.5 snug:text-left thin:flex-none thin:items-center thin:text-center";
/** The answer: always in view (what is above it scrolls behind it, so with little room it is on a card of its own). */
const OPENING_ANSWER =
  "sticky bottom-3 z-10 flex w-full snug:order-3 snug:mx-auto snug:w-full snug:rounded-3xl snug:bg-white/85 snug:px-4 snug:py-1.5 snug:text-stone-800 snug:backdrop-blur";

/** A soft light behind the caller, over their color. */
function Glow() {
  return <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(255,255,255,0.85)_0,rgba(255,255,255,0)_260px)]" />;
}

/** The caller, moving: the kappa or one of the yokai (the moves they share). */
function CallerMascot({ who, action, size }: { who: Caller; action: YokaiAction; size: number }) {
  return who === "kappa" ? <Mascot action={action} size={size} /> : <Mascot character={who} action={action} size={size} />;
}

/** Three little bars that move while the caller speaks. */
function Voice({ on }: { on: boolean }) {
  return (
    <span className={`flex h-4 items-end gap-1 transition-opacity ${on ? "opacity-100" : "opacity-0"}`} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="w-1.5 animate-pulse rounded-full bg-[#22a565]/70" style={{ height: `${[8, 14, 10, 16][i]}px`, animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

function RoundButton({ label, onClick, tone, wiggle = false, children }: { label: string; onClick: () => void; tone: "red" | "green"; wiggle?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-2 font-bold snug:flex-row thin:flex-col thin:gap-0.5">
      <span
        className={`flex size-20 snug:size-11 items-center justify-center rounded-full text-white shadow-[0_12px_28px_-10px_rgba(0,0,0,0.6)] transition active:scale-95 ${
          tone === "red" ? "bg-rose-500 hover:bg-rose-600" : "bg-emerald-500 hover:bg-emerald-400"
        } ${wiggle ? "animate-wiggle" : ""}`}
      >
        {children}
      </span>
      {label}
    </button>
  );
}

/** What has been said so far: the caller's lines on the left (tap a word, or hear it again), yours on the right. */
function Transcript({ bubbles, english, voice, answering }: { bubbles: Bubble[]; english: boolean; voice: ReturnType<typeof voiceOfCaller>; answering: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  // Whether the talk follows its last line. A new line follows it again; scrolling up by hand (wheel, touch, keys,
  // the scroll bar) stops it until the student is back at the end.
  const follow = useRef(true);
  const byHand = useRef(false);
  const ruby = useRuby();
  // The caller's last line begins above what shows: a mark says so, and goes back up to it.
  const last = useRef<HTMLDivElement>(null);
  const [above, setAbove] = useState(false);
  const look = () => {
    const el = box.current;
    if (el) setAbove(!!last.current && el.scrollHeight - el.scrollTop - el.clientHeight < 32 && last.current.offsetTop < el.scrollTop - 4);
  };
  useEffect(() => {
    follow.current = true;
    byHand.current = false;
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // (newer browsers return a promise: not a cleanup)
  }, [bubbles.length, english]);
  // The answer area below comes in (and changes its height) after the caller's line: the talk gets shorter, so keep
  // the caller's last line and its button in view.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(() => {
      if (follow.current) el.scrollTop = el.scrollHeight;
      look();
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const hand = () => {
    byHand.current = true;
  };
  const scrolled = () => {
    const el = box.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 32) follow.current = true;
    else if (byHand.current) follow.current = false;
    look();
  };
  const back = () => {
    follow.current = false;
    if (box.current && last.current) box.current.scrollTop = last.current.offsetTop;
  };
  const lastOfTheirs = bubbles.map((b) => b.who).lastIndexOf("them");
  return (
    // (with little room your turn comes first: the talk keeps a line, and scrolls)
    <div className={`relative mx-auto flex min-h-32 w-full max-w-xl flex-1 flex-col ${answering ? "snug:min-h-8" : ""}`}>
      <div
        ref={box}
        onScroll={scrolled}
        onWheel={hand}
        onTouchMove={hand}
        onPointerDown={hand}
        onKeyDown={hand}
        className={`relative min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 snug:py-1.5 ${answering ? "snug:pb-1" : ""}`}
        aria-live="polite"
      >
        {bubbles.map((b, i) =>
          b.who === "them" ? (
            <div key={i} ref={i === lastOfTheirs ? last : undefined} className="animate-rise flex items-start gap-2 snug:nth-last-2:mb-0">
              <div className={`max-w-[85%] rounded-3xl rounded-tl-md bg-white px-4 py-2.5 text-stone-800 shadow-sm ${answering ? "snug:pb-1" : ""}`}>
                <Glossed text={b.ja} className="jp text-lg leading-snug" />
                {english ? <p className="text-[15px] font-semibold text-stone-700">{b.en}</p> : null}
              </div>
              <button type="button" onClick={() => speak(b.ja, false, voice, undefined, CALLER)} aria-label="Hear it again" className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-white/60 text-stone-500 hover:bg-white">
                <Volume2 className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <div key={i} className="animate-rise flex flex-col items-end gap-1">
              <div className={`max-w-[85%] rounded-3xl rounded-tr-md px-4 py-2.5 shadow-sm ${b.ok ? "bg-emerald-500 text-white" : "bg-amber-100 text-stone-800"}`}>
                <span className="sr-only">{b.ok ? "You said, right:" : "Not quite. You could say:"} </span>
                <p className="jp text-lg leading-snug">{ruby(b.ja)}</p>
              </div>
            </div>
          ),
        )}
        <div ref={end} />
      </div>
      {answering && above ? (
        <button type="button" onClick={back} aria-label="Back to the start of the line" className="absolute top-0.5 right-3 hidden size-7 items-center justify-center rounded-full bg-white text-stone-600 shadow-md snug:flex">
          <ChevronUp className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Your turn: what to say, in English. Say it (two tries; a hint shows and reads the words), or tap the right one of
 * three when the browser cannot hear (or you cannot talk now). Tapping counts only when the first tap is right.
 */
function YourTurn({ line, onAnswered }: { line: Turn; onAnswered: (ok: boolean) => void }) {
  const ruby = useRuby();
  const [canHear, setCanHear] = useState(false);
  const [mode, setMode] = useState<"talk" | "tap">("talk");
  const [tries, setTries] = useState(0);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [missed, setMissed] = useState(false);
  const [done, setDone] = useState(false);
  const [wrongTaps, setWrongTaps] = useState<string[]>([]);
  const rec = useRef<Recognizer | null>(null);
  const cutOnce = useRef(false);
  const options = useMemo(() => shuffle([line.ja, ...line.wrong]), [line]);
  // The focus comes to what to say, unless it is on something still there (the line to hear again).
  const task = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!document.activeElement || document.activeElement === document.body) task.current?.focus({ preventScroll: true });
  }, [missed]);

  useEffect(() => {
    const can = !!recognizerClass();
    setCanHear(can);
    const quiet = localStorage.getItem(MODE_KEY) === "tap";
    if (!can || quiet) setMode("tap");
    // The microphone must not hear the app read the answer (the hint, a line heard again).
    const off = onSpeakingChange(() => isSpeaking() && hush());
    return () => {
      off();
      hush();
    };
  }, []);

  const hush = () => {
    const r = rec.current;
    rec.current = null; // (what it still sends is not of this answer)
    r?.abort();
    setListening(false);
  };

  const finish = (ok: boolean) => {
    if (done) return;
    setDone(true);
    play(ok ? "right" : "wrong");
    setTimeout(() => onAnswered(ok), ok ? 500 : 200);
  };

  const listen = () => {
    const R = recognizerClass();
    if (!R || done) return;
    hush();
    stopSpeaking();
    const r = new R();
    r.lang = "ja-JP";
    r.interimResults = false;
    r.maxAlternatives = 5;
    r.onresult = (e) => {
      if (rec.current !== r) return;
      const alts = Array.from(e.results[0] ?? []).map((a) => a.transcript);
      setProblem(null);
      if (saidLine(alts, line.answers, line.wrongSaid ?? line.wrong, line.needs)) finish(true);
      else if (!cutOnce.current && saidStart(alts, line.answers)) {
        cutOnce.current = true; // (the first time costs no try)
        setProblem(CUT_SHORT);
      } else if (tries + 1 >= 2) {
        setTries(2);
        setMissed(true);
        play("wrong");
        speak(line.ja);
      } else setTries(tries + 1);
    };
    r.onerror = (e) =>
      rec.current === r &&
      setProblem(e.error === "not-allowed" ? "Allow the microphone to talk, or tap your answer instead." : e.error === "no-speech" ? "I didn't hear anything. Try again." : "Something went wrong. Try again.");
    r.onend = () => {
      if (rec.current === r) setListening(false);
    };
    rec.current = r;
    setListening(true);
    r.start();
    // A recognizer that never answers must not leave the mic stuck on "Listening…".
    setTimeout(() => {
      if (rec.current === r) hush();
    }, LISTEN_MS);
  };

  const tap = (o: string) => {
    if (done || missed || wrongTaps.includes(o)) return;
    speak(o);
    if (o === line.ja) {
      if (wrongTaps.length) {
        setDone(true);
        setTimeout(() => onAnswered(false), 900);
      } else finish(true);
    } else {
      play("wrong");
      setWrongTaps([...wrongTaps, o]);
    }
  };

  const switchMode = (to: "talk" | "tap") => {
    hush();
    localStorage.setItem(MODE_KEY, to);
    setMode(to);
  };

  // With little height but some width, the mic stands beside what to say: a long task takes two or three lines.
  const beside = mode === "talk" && !missed;

  return (
    <div className="animate-rise pointer-events-auto relative max-h-[62dvh] flat:max-h-[70dvh] shrink overflow-y-auto rounded-t-[2rem] bg-white px-5 pt-5 flat:pt-3 snug:px-4 snug:pt-2 pb-[max(1.75rem,env(safe-area-inset-bottom))] flat:pb-[max(0.5rem,env(safe-area-inset-bottom))] snug:pb-[max(0.5rem,env(safe-area-inset-bottom))] text-stone-800 shadow-[0_-16px_40px_-20px_rgba(120,80,40,0.45)]">
      <div
        className={`mx-auto max-w-xl space-y-4 flat:space-y-2 snug:space-y-1.5 ${beside ? "snug:grid snug:grid-cols-[auto_minmax(0,1fr)] snug:gap-x-3 snug:gap-y-1 snug:space-y-0 thin:block thin:space-y-1.5" : ""}`}
      >
        <span className="sr-only" aria-live="polite">
          {missed ? "Not quite. You could say this." : wrongTaps.length && !done ? `Not that one. Try another: ${options.length - wrongTaps.length} left.` : ""}
        </span>
        <div ref={task} tabIndex={-1} className={`outline-none ${beside ? "snug:col-start-2" : ""}`}>
          <p className="text-xs font-extrabold tracking-[0.14em] text-emerald-600 uppercase">Your turn</p>
          <p className="text-xl font-black snug:text-base snug:leading-tight">{line.task}</p>
        </div>

        {missed ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold tracking-wide text-amber-700 uppercase">You could say</p>
                <p className="jp text-xl">{ruby(line.ja)}</p>
              </div>
              <button type="button" onClick={() => speak(line.ja)} aria-label="Listen" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-200/70 text-amber-900">
                <Volume2 className="size-5" aria-hidden />
              </button>
            </div>
            <button type="button" onClick={() => onAnswered(false)} className={`${btn.green} w-full`}>
              Go on
            </button>
            {/* (only a line spoken comes here: the browser may have misheard it) */}
            <button type="button" onClick={() => onAnswered(true)} className="mx-auto block text-sm font-extrabold text-stone-500 underline underline-offset-4 hover:text-stone-700">
              I said it right
            </button>
          </div>
        ) : mode === "talk" ? (
          <div className="flex items-center gap-4 snug:contents thin:flex thin:gap-3">
            <button
              type="button"
              disabled={listening || done}
              onClick={listen}
              aria-label="Speak"
              className={`flex size-20 snug:size-11 snug:col-start-1 snug:row-span-2 snug:row-start-1 snug:self-center shrink-0 items-center justify-center rounded-full text-white transition disabled:opacity-70 ${
                done
                  ? "bg-emerald-500"
                  : listening
                    ? "animate-pulse bg-gradient-to-b from-[#fb6b85] to-[#e11d48] shadow-[0_0_0_10px_rgba(251,113,133,0.2)]"
                    : "bg-[#3f5a3a] shadow-[0_5px_0_#2a3d27] hover:-translate-y-0.5"
              }`}
            >
              {done ? <Check className="size-9 snug:size-6" strokeWidth={3} aria-hidden /> : <Mic className="size-9 snug:size-6" aria-hidden />}
            </button>
            <div className="min-w-0 flex-1 space-y-1 snug:col-start-2">
              <p aria-live="polite" className="text-sm font-bold text-stone-500">{done ? "Nice!" : listening ? "Listening…" : tries ? "Almost — try once more" : "Tap the mic and say it in Japanese"}</p>
              {problem ? <p role="alert" className="text-sm font-bold text-rose-600">{problem}</p> : null}
              {hint ? (
                <button type="button" onClick={() => speak(line.ja)} className="jp flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-1.5 text-left text-lg text-sky-900 ring-1 ring-sky-200">
                  {ruby(line.ja)} <Volume2 className="size-4 shrink-0" aria-hidden />
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="grid gap-2.5 flat:grid-cols-2 snug:gap-2">
            {options.map((o) => {
              const wrong = wrongTaps.includes(o);
              const right = done && o === line.ja;
              return (
                <button
                  key={o}
                  type="button"
                  onClick={() => tap(o)}
                  disabled={wrong || done}
                  className={`jp flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-lg ring-2 transition snug:px-3 snug:py-1.5 snug:text-base ${
                    right ? "bg-emerald-50 ring-emerald-400" : wrong ? "animate-shake bg-rose-50 text-stone-400 ring-rose-200" : "bg-white ring-stone-200 hover:ring-emerald-300"
                  }`}
                >
                  <span className="flex-1">{ruby(o)}</span>
                  {right ? <Check className="size-5 text-emerald-500" strokeWidth={3} aria-hidden /> : wrong ? <X className="size-5 text-rose-400" aria-hidden /> : null}
                </button>
              );
            })}
          </div>
        )}

        {!missed && !done ? (
          <div className={`flex items-center justify-between gap-3 text-sm font-extrabold text-stone-400 ${beside ? "snug:col-span-2" : ""}`}>
            {mode === "talk" ? (
              <button type="button" onClick={() => (setHint(true), speak(line.ja))} disabled={hint} className="flex items-center gap-1.5 hover:text-stone-600 disabled:opacity-50">
                <Lightbulb className="size-4" aria-hidden /> Hint
              </button>
            ) : (
              <span />
            )}
            {canHear ? (
              <button type="button" onClick={() => switchMode(mode === "talk" ? "tap" : "talk")} className="hover:text-stone-600">
                {mode === "talk" ? "Can't talk now? Tap instead" : "Talk instead"}
              </button>
            ) : (
              <span className="text-right text-xs">This browser can&apos;t hear you, so tap your answer.</span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
const MODE_KEY = "call-mode";
const LISTEN_MS = 10000;

/** The end of the call: how it went, what to say next time, the call's new words, then the reward. */
function Ended({
  call,
  said,
  seconds,
  saving,
  error,
  exitHref,
  onFinish,
  voice,
  action,
  sub,
  meet,
  mascot = true,
}: {
  call: BuiltCall;
  said: Said[];
  seconds: number;
  saving: boolean;
  error: string | null;
  exitHref: string;
  onFinish: () => void;
  voice: ReturnType<typeof voiceOfCaller>;
  action: YokaiAction;
  sub: string;
  meet: boolean;
  mascot?: boolean;
}) {
  const ruby = useRuby();
  const right = said.filter((s) => s.ok).length;
  const missed = said.filter((s) => !s.ok);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus({ preventScroll: true }), []);
  return (
    <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col overflow-y-auto px-4">
      <div className="flex flex-col items-center pt-2 text-center">
        {/* (on a short screen what to say next time comes first) */}
        {mascot ? (
          <div className="[@media(max-height:40rem)]:hidden">
            <CallerMascot who={call.from} action={action} size={140} />
          </div>
        ) : null}
        <h1 ref={head} tabIndex={-1} className="mt-1 text-3xl font-black outline-none">{right === said.length ? (meet ? "Perfect talk!" : "Perfect call!") : meet ? "Talk over" : "Call ended"}</h1>
        <p className={`font-bold ${sub}`}>
          {clock(seconds)} · {right} of {said.length} said right
        </p>
      </div>
      <div className="mt-5 space-y-3 rounded-3xl bg-white p-5 text-stone-800 shadow-[0_14px_30px_-22px_rgba(120,80,40,0.5)]">
        {missed.length ? (
          <>
            <p className="text-xs font-extrabold tracking-[0.14em] text-amber-700 uppercase">Next time, say</p>
            {missed.slice(0, 3).map((m, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-stone-500">{m.line.task}</p>
                  <p className="jp text-lg">{ruby(m.line.ja)}</p>
                </div>
                <button type="button" onClick={() => speak(m.line.ja)} aria-label="Listen" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                  <Volume2 className="size-5" aria-hidden />
                </button>
              </div>
            ))}
          </>
        ) : (
          <p className="font-bold text-stone-600">You said everything right. {CHARACTERS[call.from].name} understood every word!</p>
        )}
        {call.new.length ? (
          <div className="border-t border-stone-100 pt-3">
            <p className="text-xs font-extrabold tracking-[0.14em] text-emerald-700 uppercase">{meet ? "New words" : "Phone words"}</p>
            {call.new.map((w) => (
              <button key={w.word} type="button" onClick={() => speak(w.word, false, voice)} className="flex w-full items-center gap-2 py-1 text-left">
                <span className="jp text-lg">{ruby(w.word)}</span>
                <span className="text-sm font-semibold text-stone-500">{w.meaning}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {/* Always in view, however long the list above is. */}
      <div className="sticky bottom-0 mt-auto pt-5 pb-6 flat:pt-2 flat:pb-2 [container-type:inline-size]">
        {error ? (
          <div className="space-y-3 text-center flat:space-y-1.5">
            {/* (on its own card: the list above scrolls behind it) */}
            <p role="alert" className="rounded-2xl bg-white px-4 py-2 font-bold text-rose-600 shadow-[0_8px_24px_-10px_rgba(120,80,40,0.5)]">
              {error}
            </p>
            <div className="flex gap-3 thin:flex-col thin:gap-2">
              <Link href={exitHref} className={btn.white}>
                Leave
              </Link>
              <button type="button" onClick={onFinish} className={`${btn.green} flex-1`}>
                Try again
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={onFinish} disabled={saving} className={`${btn.green} w-full`}>
            {saving ? "Saving…" : "Finish"}
          </button>
        )}
      </div>
    </div>
  );
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
