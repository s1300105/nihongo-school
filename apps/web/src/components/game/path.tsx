import { BookOpen, Check, Crown, Lock, MessageCircle, Star } from "lucide-react";
import Link from "next/link";
import { Mascot } from "@/components/mascot";
import { Pop } from "@/components/pop";
import { PART_LABEL } from "@/lib/lesson/build";
import { MASCOT_NAME } from "@/lib/mascot";
import type { PathLesson, PathUnit } from "@/lib/path";
import { btn } from "./ui";

/** Each unit has its own colour, as on a game map. Literal class names, so Tailwind keeps them. */
const COLORS = [
  { bg: "bg-kappa", edge: "shadow-[0_6px_0_#168049]", ring: "#22a565", soft: "bg-kappa-soft", text: "text-kappa-strong", banner: "bg-kappa", bannerEdge: "shadow-[0_5px_0_#168049]" },
  { bg: "bg-sky", edge: "shadow-[0_6px_0_#147aae]", ring: "#1c9bdc", soft: "bg-sky-50", text: "text-sky-700", banner: "bg-sky", bannerEdge: "shadow-[0_5px_0_#147aae]" },
  { bg: "bg-violet-500", edge: "shadow-[0_6px_0_#6d28d9]", ring: "#8b5cf6", soft: "bg-violet-50", text: "text-violet-700", banner: "bg-violet-500", bannerEdge: "shadow-[0_5px_0_#6d28d9]" },
  { bg: "bg-orange-500", edge: "shadow-[0_6px_0_#c2410c]", ring: "#f97316", soft: "bg-orange-50", text: "text-orange-700", banner: "bg-orange-500", bannerEdge: "shadow-[0_5px_0_#c2410c]" },
  { bg: "bg-rose-500", edge: "shadow-[0_6px_0_#be123c]", ring: "#f43f5e", soft: "bg-rose-50", text: "text-rose-700", banner: "bg-rose-500", bannerEdge: "shadow-[0_5px_0_#be123c]" },
  { bg: "bg-teal-500", edge: "shadow-[0_6px_0_#0f766e]", ring: "#14b8a6", soft: "bg-teal-50", text: "text-teal-700", banner: "bg-teal-500", bannerEdge: "shadow-[0_5px_0_#0f766e]" },
] as const;
export const unitColor = (u: Pick<PathUnit, "index">) => COLORS[u.index % COLORS.length];
type Color = ReturnType<typeof unitColor>;

/** The path winds left and right, one lesson after another. */
const OFFSETS = [0, 52, 78, 52, 0, -52, -78, -52];
const shiftOf = (n: number) => OFFSETS[n % OFFSETS.length];

const XP = { new: 15, replay: 10 };

function Node({ x, c }: { x: PathLesson; c: Color }) {
  const box = "relative flex size-[72px] items-center justify-center rounded-full transition hover:brightness-105";
  if (x.status === "locked") {
    return (
      <span className={`${box} bg-stone-200 text-stone-400 shadow-[0_6px_0_#d6d3d1]`}>
        <Lock className="size-7" strokeWidth={2.6} aria-hidden />
      </span>
    );
  }
  if (x.status === "done") {
    return (
      <span className={`${box} ${c.bg} ${c.edge} text-white`}>
        <Crown className="size-8" fill="currentColor" strokeWidth={1.6} aria-hidden />
      </span>
    );
  }
  if (x.status === "open") {
    return (
      <span className={`${box} ${c.bg} ${c.edge} text-white opacity-80`}>
        <Star className="size-8" strokeWidth={2.2} aria-hidden />
      </span>
    );
  }
  // Current: a ring around it fills with the parts done.
  const r = 46;
  const len = 2 * Math.PI * r;
  return (
    <span className="relative flex size-[104px] items-center justify-center">
      <svg viewBox="0 0 104 104" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="52" cy="52" r={r} fill="none" stroke="#e7e5e4" strokeWidth="8" />
        <circle cx="52" cy="52" r={r} fill="none" stroke={c.ring} strokeWidth="8" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - x.parts / 3)} />
      </svg>
      <span className={`${box} ${c.bg} ${c.edge} text-white`}>
        <Star className="size-8" fill="currentColor" strokeWidth={1.6} aria-hidden />
      </span>
    </span>
  );
}

function LessonCard({ x, c }: { x: PathLesson; c: Color }) {
  if (x.status === "locked") {
    return (
      <div className="rounded-3xl border-2 border-stone-200 bg-stone-50 p-4 text-center">
        <p className="font-extrabold text-stone-500">{x.set ? x.set.title : "Coming soon"}</p>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-sm font-bold text-stone-400">
          <Lock className="size-4" aria-hidden /> Locked
        </p>
      </div>
    );
  }
  const replay = x.status === "done";
  return (
    <div className={`rounded-3xl ${c.bg} p-4 text-white`}>
      <p className="text-lg font-extrabold leading-tight">{x.set?.title}</p>
      <p className="mt-1 text-sm font-bold text-white/80">{replay ? "Practice" : `Part ${x.nextPart} of 3 · ${PART_LABEL[x.nextPart]}`}</p>
      <ol className="mt-3 flex gap-1.5" aria-label={`${x.parts} of 3 parts done`}>
        {[1, 2, 3].map((p) => (
          <li key={p} className={`h-2 flex-1 rounded-full ${p <= x.parts ? "bg-white" : "bg-white/30"}`} />
        ))}
      </ol>
      <Link href={`/lesson/${x.set!.code}?part=${x.nextPart}`} className={`${btn.white} mt-4 w-full border-0 ${c.text}`}>
        {replay ? "Practice" : "Start"} +{replay ? XP.replay : XP.new} XP
      </Link>
    </div>
  );
}

function TalkStop({ u, c, startTalk }: { u: PathUnit; c: Color; startTalk: (formData: FormData) => Promise<void> }) {
  const open = u.talk.state !== "locked";
  return (
    <Pop
      label={`Talk with ${MASCOT_NAME}`}
      className="flex flex-col items-center"
      panelClass="w-72"
      trigger={
        <span className={`relative flex size-28 items-center justify-center rounded-full ${open ? `${c.soft} ring-4 ring-offset-4` : "bg-stone-100 grayscale"}`} style={open ? { ["--tw-ring-color" as string]: c.ring } : undefined}>
          <Mascot action={u.talk.state === "done" ? "fun" : open ? "wave" : "sleep"} size={92} />
          <span className={`absolute -right-1 -bottom-1 flex size-9 items-center justify-center rounded-full border-4 border-white ${open ? c.bg : "bg-stone-300"} text-white`}>
            {u.talk.state === "done" ? <Check className="size-4" strokeWidth={3.5} aria-hidden /> : <MessageCircle className="size-4" strokeWidth={3} aria-hidden />}
          </span>
        </span>
      }
    >
      <div className={`rounded-3xl p-4 text-center ${open ? `${c.bg} text-white` : "border-2 border-stone-200 bg-stone-50 text-stone-500"}`}>
        <p className="text-lg font-extrabold">Talk with {MASCOT_NAME}</p>
        <p className={`mt-1 text-sm font-bold ${open ? "text-white/80" : ""}`}>{open ? "Use this unit's Japanese in a real chat." : "Finish the unit's lessons first."}</p>
        {open ? (
          <form action={startTalk} className="mt-4">
            <input type="hidden" name="unitId" value={u.id} />
            <button className={`${btn.white} w-full border-0 ${c.text}`}>{u.talk.state === "done" ? "Talk again +15 XP" : "Start +30 XP"}</button>
          </form>
        ) : null}
      </div>
    </Pop>
  );
}

function UnitBanner({ u, c }: { u: PathUnit; c: Color }) {
  return (
    <div className={`sticky top-[4.25rem] z-20 flex items-center justify-between gap-3 rounded-3xl ${c.banner} ${c.bannerEdge} px-5 py-4 text-white lg:top-16`}>
      <div className="min-w-0">
        <p className="text-sm font-extrabold tracking-wider text-white/80 uppercase">Unit {u.position}</p>
        <h3 className="truncate text-xl font-extrabold">{u.title}</h3>
      </div>
      <Pop
        label="Guidebook"
        side="end"
        panelClass="w-80"
        buttonClass="rounded-2xl"
        trigger={
          <span className="flex items-center gap-2 rounded-2xl border-2 border-white/40 px-3 py-2 text-sm font-extrabold uppercase hover:bg-white/10">
            <BookOpen className="size-5" aria-hidden /> <span className="hidden sm:inline">Guide</span>
          </span>
        }
      >
        <div className="game rounded-3xl border-2 border-stone-200 bg-white p-5 text-stone-800 shadow-[var(--shadow-lift)]">
          <p className="font-extrabold">{u.goal}</p>
          {u.focus.length ? (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {u.focus.map((f) => (
                <li key={f} className={`jp rounded-xl ${c.soft} px-2.5 py-0.5 text-sm font-bold ${c.text}`}>
                  {f}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Pop>
    </div>
  );
}

/**
 * The rank as a winding path: unit by unit, lesson nodes that open a card with their next part, and a talk
 * with the mascot at the end of each unit. `goal` is the stop after the last unit.
 */
export function LessonPath({ units, goal, startTalk }: { units: PathUnit[]; goal?: React.ReactNode; startTalk: (formData: FormData) => Promise<void> }) {
  return (
    <div className="space-y-10">
      {units.map((u) => {
        const c = unitColor(u);
        const current = u.items.find((x) => x.status === "current");
        return (
          <section key={u.id} aria-label={`Unit ${u.position}: ${u.title}`} className="space-y-8">
            <UnitBanner u={u} c={c} />
            <ol className="relative flex flex-col items-center gap-7 pb-2">
              {u.items.map((x, i) => {
                const isCurrent = x.status === "current";
                return (
                  <li key={x.key} id={isCurrent ? "next-lesson" : undefined} className={`w-full scroll-mt-40 ${isCurrent ? "pt-9" : ""}`}>
                    <Pop
                      label={`Lesson ${x.number}${x.set ? `: ${x.set.title}` : ""}`}
                      className="flex flex-col items-center"
                      triggerStyle={{ transform: `translateX(${shiftOf(x.number - 1)}px)` }}
                      panelClass="w-72"
                      trigger={
                        <span className="relative flex flex-col items-center">
                          {isCurrent ? (
                            <span className={`absolute -top-12 z-10 animate-bounce rounded-2xl border-2 border-stone-200 bg-white px-4 py-2 text-[15px] font-extrabold tracking-wide whitespace-nowrap uppercase ${c.text}`}>
                              {x.parts ? `Part ${x.nextPart}` : "Start"}
                              <span aria-hidden className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-stone-200 bg-white" />
                            </span>
                          ) : null}
                          <Node x={x} c={c} />
                        </span>
                      }
                    >
                      <LessonCard x={x} c={c} />
                    </Pop>
                    {/* The mascot keeps you company beside the path, once per unit. */}
                    {i === 1 && u.items.length > 2 ? (
                      <div className="pointer-events-none absolute" style={{ left: `calc(50% ${shiftOf(x.number - 1) > 0 ? "-" : "+"} 150px)`, marginTop: -70 }} aria-hidden>
                        <Mascot action={current ? "wave" : u.state === "done" ? "fun" : "sleep"} once={!!current} size={96} className={shiftOf(x.number - 1) > 0 ? "" : "-scale-x-100"} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
              <li className="w-full pt-2">
                <TalkStop u={u} c={c} startTalk={startTalk} />
              </li>
            </ol>
          </section>
        );
      })}
      {goal}
    </div>
  );
}
