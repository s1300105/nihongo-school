import { Brain, Dumbbell, Layers, PenLine, Timer } from "lucide-react";
import Link from "next/link";
import { btn, Tile } from "@/components/game/ui";
import { Mascot, MascotSays } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { phraseOf } from "@/lib/practice-session";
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

/** Practice: the phrases and fixes that are due, as a quick game; speed review; and what is waiting. */
export default async function PracticeHub() {
  const s = await requireSession();
  const now = new Date().toISOString();
  const [{ count: due }, { count: total }, { data: mistakes }, review] = await Promise.all([
    s.supabase.from("cards").select("id", { count: "exact", head: true }).eq("student_id", s.userId).lte("due_at", now),
    s.supabase.from("cards").select("id", { count: "exact", head: true }).eq("student_id", s.userId),
    s.supabase.from("cards").select("id, front, back").eq("student_id", s.userId).eq("kind", "mistake").order("created_at", { ascending: false }).limit(5),
    reviewDue(s),
  ]);
  const dueN = due ?? 0;

  if (!total && !review) {
    return (
      <div className="flex flex-col items-center gap-5 py-12 text-center">
        <Mascot action="think" size={170} />
        <h1 className="text-2xl font-black">Nothing to practice yet</h1>
        <p className="max-w-sm font-bold text-stone-500">Phrases from your lessons come here, so you never forget them.</p>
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
      {review ? <ReviewCard due={review.due} /> : null}

      <SpeedCard />

      {total ? <Cards dueN={dueN} total={total} mistakes={mistakes ?? []} /> : null}
    </div>
  );
}

/** The phrases and fixes from the older set lessons (for students who have cards). */
function Cards({ dueN, total, mistakes }: { dueN: number; total: number; mistakes: { id: string; front: string; back: string }[] }) {
  return (
    <>
      <Tile className="flex flex-col items-center gap-4 py-8 text-center sm:flex-row sm:text-left">
        <Mascot action={dueN ? "wave" : "fun"} size={140} />
        <div className="flex-1">
          <h1 className="text-2xl font-black">{dueN ? `${dueN} to practice` : "All caught up!"}</h1>
          <p className="mt-1 font-bold text-stone-500">{dueN ? "A quick round keeps them fresh. +1 XP each." : "Practice anyway to earn XP and stay sharp."}</p>
          <Link href="/practice/play" className={`${btn.green} mt-4 w-full sm:w-auto`}>
            <Dumbbell className="size-5" aria-hidden /> {dueN ? "Start" : "Practice anyway"}
          </Link>
        </div>
      </Tile>

      <div className="grid gap-4 sm:grid-cols-2">
        <Tile className="flex items-center gap-4">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky">
            <Layers className="size-6" aria-hidden />
          </span>
          <div>
            <p className="text-2xl font-black">{total}</p>
            <p className="text-sm font-bold text-stone-500">phrases and fixes</p>
          </div>
        </Tile>
        <Tile className="flex items-center gap-4">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-xp">
            <PenLine className="size-6" aria-hidden />
          </span>
          <div>
            <p className="text-2xl font-black">{mistakes?.length ?? 0}</p>
            <p className="text-sm font-bold text-stone-500">recent fixes</p>
          </div>
        </Tile>
      </div>

      {mistakes?.length ? (
        <Tile>
          <h2 className="mb-3 font-black">Your recent fixes</h2>
          <ul className="space-y-3">
            {mistakes.map((m) => (
              <li key={m.id} className="jp rounded-2xl bg-stone-50 px-4 py-2.5">
                <span className="block text-stone-400 line-through">{m.front}</span>
                <span className="block font-bold text-kappa-strong">{phraseOf(m.back)}</span>
              </li>
            ))}
          </ul>
        </Tile>
      ) : (
        <MascotSays size={76}>
          Talk with me at the end of each unit, and your fixes show up here.
        </MascotSays>
      )}
    </>
  );
}
