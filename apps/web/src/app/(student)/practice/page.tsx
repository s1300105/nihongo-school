import { Brain, Check, Dumbbell, Lock, NotebookPen, Phone, Timer } from "lucide-react";
import Link from "next/link";
import { btn, Tile } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { listCalls, type CallEntry } from "@/lib/server/calls";
import { reviewDue } from "@/lib/server/review";
import { CHARACTERS } from "@/lib/mascot";

/** The memory review: the words, grammar and kana from lessons that are due again. */
function ReviewCard({ due }: { due: number }) {
  return (
    <Tile className="flex flex-col items-center gap-4 py-7 text-center sm:flex-row sm:text-left">
      <Mascot action={due ? "wave" : "fun"} size={130} />
      <div className="flex-1">
        <p className="flex items-center justify-center gap-1.5 text-xs font-extrabold tracking-[0.12em] text-kappa-strong uppercase sm:justify-start">
          <Brain className="size-4" aria-hidden /> Review
        </p>
        <h1 className="text-2xl font-black">{due ? `${due} to review` : "All caught up!"}</h1>
        <p className="mt-1 font-bold text-stone-500">{REVIEW_LINE}</p>
        <Link href="/practice/review" className={`${btn.green} mt-4 w-full sm:w-auto`}>
          <Dumbbell className="size-5" aria-hidden /> {due ? "Start" : "Practice anyway"}
        </Link>
      </div>
    </Tile>
  );
}
const REVIEW_LINE = "Words, grammar and kana from your lessons, just before you forget them. Ends with Kappa's homework.";

/** A minute of quick questions on the words met in lessons (Practice → Speed review). */
function SpeedCard() {
  return (
    <Link
      href="/practice/speed"
      className="group flex items-center gap-4 rounded-3xl bg-gradient-to-br from-[#fff4d6] to-[#ffe7b8] p-5 shadow-[0_12px_30px_-16px_rgba(240,165,0,0.7)] ring-1 ring-amber-900/[0.06] transition hover:-translate-y-0.5"
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ffc933] to-[#f0a500] text-amber-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
        <Timer className="size-7" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-xs font-extrabold tracking-[0.12em] text-amber-700 uppercase">Speed review</p>
        <p className="text-lg font-black text-stone-800">How many words in 60 seconds?</p>
        <p className="text-sm font-bold text-stone-500">Words from your lessons · up to 10 XP</p>
      </div>
    </Link>
  );
}

/** Kappa's homework on its own: Kappa hands in sentences, sure they are perfect; the student finds the mistakes. */
function HomeworkCard() {
  return (
    <Link
      href="/practice/homework"
      className="group flex items-center gap-4 rounded-3xl bg-gradient-to-br from-[#fffaf0] to-[#ffe9e4] p-5 shadow-[0_12px_30px_-16px_rgba(225,29,72,0.45)] ring-1 ring-rose-900/[0.06] transition hover:-translate-y-0.5"
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#fb7185] to-[#e11d48] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
        <NotebookPen className="size-7" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-xs font-extrabold tracking-[0.12em] text-rose-600 uppercase">Kappa&apos;s homework</p>
        <p className="text-lg font-black text-stone-800">Kappa says it&apos;s perfect. Is it?</p>
        <p className="text-sm font-bold text-stone-500">Find each mistake and say why · up to 10 XP</p>
      </div>
    </Link>
  );
}

/** Phone calls: the town's characters call once a place is done; call them back here as often as you like. Shows the
 * calls opened so far (newest first) and the next one to open. */
function CallsCard({ calls }: { calls: CallEntry[] }) {
  const open = calls.filter((c) => c.open).reverse();
  const next = calls.find((c) => !c.open);
  if (!open.length && !next) return null;
  return (
    <div className="space-y-3 rounded-3xl bg-gradient-to-br from-[#e6f7ef] to-[#d3efe2] p-5 shadow-[0_12px_30px_-16px_rgba(27,154,91,0.55)] ring-1 ring-emerald-900/[0.06]">
      <div className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
          <Phone className="size-7" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 text-left">
          <p className="text-xs font-extrabold tracking-[0.12em] text-emerald-700 uppercase">Phone calls</p>
          <p className="text-lg font-black text-stone-800">Talk with Kappa and friends</p>
          <p className="text-sm font-bold text-stone-500">Say your part out loud · up to 20 XP</p>
        </div>
      </div>
      <ul className="space-y-2">
        {open.slice(0, 4).map((c) => (
          <li key={c.placeId}>
            <Link href={`/call/${c.placeId}?from=practice`} className="flex items-center gap-3 rounded-2xl bg-white/80 p-2.5 pr-3 transition hover:bg-white">
              <Avatar who={c.from} />
              <div className="min-w-0 flex-1">
                <p className="font-black text-stone-800">{CHARACTERS[c.from].name}</p>
                <p className="truncate text-sm font-semibold text-stone-500">{c.about}</p>
              </div>
              {c.done ? <Check className="size-5 shrink-0 text-emerald-500" strokeWidth={3} aria-label="Done before" /> : null}
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white" aria-hidden>
                <Phone className="size-5" />
              </span>
            </Link>
          </li>
        ))}
        {next ? (
          <li className="flex items-center gap-3 rounded-2xl bg-white/40 p-2.5 pr-3 text-stone-400">
            <span className="grayscale opacity-60">
              <Avatar who={next.from} />
            </span>
            <p className="min-w-0 flex-1 text-sm font-bold">Finish {next.place} and {CHARACTERS[next.from].name} will call you.</p>
            <Lock className="size-5 shrink-0" aria-hidden />
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function Avatar({ who }: { who: CallEntry["from"] }) {
  return (
    <span className="block size-11 shrink-0 overflow-hidden rounded-full bg-[#effaf4] ring-2 ring-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
      <img src={CHARACTERS[who].still} alt="" className="size-full scale-125 object-cover object-[50%_20%]" />
    </span>
  );
}

/** Practice: the memory review of what is due, then the other ways to review (Kappa's homework, speed). */
export default async function PracticeHub() {
  const s = await requireSession();
  const [review, calls] = await Promise.all([reviewDue(s), listCalls(s)]);

  if (!review) {
    return (
      <div className="flex flex-col items-center gap-5 py-12 text-center">
        <Mascot action="think" size={170} />
        <h1 className="text-2xl font-black">Nothing to review yet</h1>
        <p className="max-w-sm font-bold text-stone-500">Words, grammar and kana from your lessons come here, so you never forget them.</p>
        <Link href="/home" className={btn.green}>
          Go to a lesson
        </Link>
        <div className="mt-4 w-full max-w-md">
          <SpeedCard />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <ReviewCard due={review.due} />
      <section className="space-y-3">
        <h2 className="px-1 text-sm font-extrabold tracking-[0.12em] text-stone-500 uppercase">More ways to review</h2>
        <HomeworkCard />
        <CallsCard calls={calls} />
        <SpeedCard />
      </section>
    </div>
  );
}
