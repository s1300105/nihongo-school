import Link from "next/link";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { loadReview } from "@/lib/server/review";
import { finishMemoryReview, savedReview } from "./actions";

/** The memory review: what is due again, asked the way each item's memory calls for (docs/ゲームと学び方.md).
 * `?rank=`: of the rank the student chose on the practice page. */
export default async function MemoryReviewPage({ searchParams }: { searchParams: Promise<{ rank?: string | string[] }> }) {
  const [s, { rank }] = await Promise.all([requireSession(), searchParams]);
  const review = await loadReview(s, typeof rank === "string" ? rank : undefined);
  if (!review || !review.exercises.length) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
        <Mascot action="think" size={170} />
        <h1 className="text-2xl font-black">Nothing to review yet</h1>
        <p className="max-w-sm font-bold text-stone-500">Words, grammar and kana from your lessons come back here when it is time.</p>
        <Link href="/home" className={btn.green}>
          Go to a lesson
        </Link>
      </div>
    );
  }
  const homework = review.exercises.flatMap((x, i) => (x.kind === "fix" ? [i] : []));
  return (
    <Player
      exercises={review.exercises}
      finish={finishMemoryReview.bind(null, review.rank, review.tested, review.about, homework, review.used, { count: review.dueCount, tested: review.dueTested })}
      exitHref="/practice"
      title="Review complete!"
      saved={savedReview.bind(null, review.rank)}
      moreHref={`/practice/review?rank=${review.rank}`}
      glossary={review.glossary}
      gate={review.gate}
      notes={review.notes}
      play={`${s.userId}:review:${review.rank}`}
      scene={{ image: "/scenes/village.jpg" }}
    />
  );
}
