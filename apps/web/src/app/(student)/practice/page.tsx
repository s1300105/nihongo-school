import { Brain, Dumbbell, NotebookPen, Timer } from "lucide-react";
import Link from "next/link";
import { btn, Tile } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { reviewDue } from "@/lib/server/review";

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

/** Practice: the memory review of what is due, then the other ways to review (Kappa's homework, speed). */
export default async function PracticeHub() {
  const s = await requireSession();
  const review = await reviewDue(s);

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
        <SpeedCard />
      </section>
    </div>
  );
}
