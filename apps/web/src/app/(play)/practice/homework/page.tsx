import Link from "next/link";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { loadHomework } from "@/lib/server/review";
import { finishMemoryReview } from "../review/actions";

/**
 * Kappa's homework on its own (docs/ゲームと学び方.md): Kappa hands in sentences, sure each is perfect; the student
 * circles each mistake and makes the reason from two cards. Saved like a memory review whose every exercise is homework.
 */
export default async function HomeworkPage() {
  const s = await requireSession();
  const hw = await loadHomework(s, Math.floor(Date.now() / 1000));
  if (!hw || !hw.exercises.length) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
        <Mascot action="think" size={170} />
        <h1 className="text-2xl font-black">No homework yet</h1>
        <p className="max-w-sm font-bold text-stone-500">
          {hw?.gated ? "Kappa starts writing homework once you know all the kana." : "Learn a few more sentences in lessons, and Kappa will write some homework for you to check."}
        </p>
        <Link href="/practice" className={btn.green}>
          Back to practice
        </Link>
      </div>
    );
  }
  return (
    <Player
      exercises={hw.exercises}
      finish={finishMemoryReview.bind(null, hw.rank, hw.tested, hw.exercises.map((_, i) => i))}
      exitHref="/practice"
      title="Homework checked!"
      glossary={hw.glossary}
      notes={hw.notes}
    />
  );
}
