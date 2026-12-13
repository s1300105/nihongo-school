import { BookOpenCheck, ChevronRight } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { QUIZ_MIN_WORDS } from "@/lib/lesson/quiz";
import { quizCounts } from "@/lib/server/dictionary";

const LEVELS = [
  { source: "n5", label: "N5", note: "Beginner", tone: "from-[#e9faf1] to-[#d3f3e2] text-emerald-800" },
  { source: "n4", label: "N4", note: "Elementary", tone: "from-[#e8f5fd] to-[#d2ebfa] text-sky-800" },
  { source: "n3", label: "N3", note: "Intermediate", tone: "from-[#fff6e0] to-[#ffeab8] text-amber-800" },
  { source: "n2", label: "N2", note: "Upper intermediate", tone: "from-[#fdeef3] to-[#fbd9e5] text-rose-800" },
  { source: "n1", label: "N1", note: "Advanced", tone: "from-[#f1ecfd] to-[#e2d8fb] text-violet-800" },
] as const;

/** Words → Quiz: ten questions with four choices, on the words met in lessons or on one level's words. */
export default async function QuizPick() {
  const s = await requireSession();
  const counts = await quizCounts(s);
  const metOk = counts.met >= QUIZ_MIN_WORDS;
  return (
    <div className="space-y-6">
      <p className="font-bold text-stone-500">Ten questions, four choices each. The first three quizzes a day earn XP.</p>
      <Link
        href={metOk ? "/quiz?source=met" : "/home"}
        className="group flex items-center gap-4 rounded-3xl bg-gradient-to-br from-[#2bbf76] to-[#168049] p-5 text-white shadow-[0_14px_30px_-14px_rgba(22,128,73,0.8)] transition hover:-translate-y-0.5"
      >
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
          <BookOpenCheck className="size-7" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-extrabold tracking-[0.12em] text-white/80 uppercase">Your words</span>
          <span className="block text-lg font-black">Words you have met</span>
          <span className="block text-sm font-bold text-white/80">
            {metOk ? `${counts.met} words from your lessons` : `Finish a lesson or two first (${counts.met} of ${QUIZ_MIN_WORDS} words)`}
          </span>
        </span>
        <ChevronRight className="size-6 shrink-0 opacity-80 transition group-hover:translate-x-0.5" aria-hidden />
      </Link>

      <div>
        <p className="mb-3 text-sm font-extrabold tracking-wide text-stone-400 uppercase">Or pick a level</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <li key={l.source}>
              <Link
                href={`/quiz?source=${l.source}`}
                className={`flex h-full flex-col gap-1 rounded-3xl bg-gradient-to-br p-4 ring-1 ring-stone-900/[0.05] transition hover:-translate-y-0.5 ${l.tone}`}
              >
                <span className="text-3xl font-black">{l.label}</span>
                <span className="text-sm font-extrabold opacity-80">{l.note}</span>
                <span className="text-xs font-bold opacity-60">{counts[l.source].toLocaleString()} words</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
