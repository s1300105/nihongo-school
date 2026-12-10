import { Dumbbell, Layers, PenLine } from "lucide-react";
import Link from "next/link";
import { btn, Tile } from "@/components/game/ui";
import { Mascot, MascotSays } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { phraseOf } from "@/lib/practice-session";

/** Practice: the phrases and fixes that are due, as a quick game; and what is waiting. */
export default async function PracticeHub() {
  const s = await requireSession();
  const now = new Date().toISOString();
  const [{ count: due }, { count: total }, { data: mistakes }] = await Promise.all([
    s.supabase.from("cards").select("id", { count: "exact", head: true }).eq("student_id", s.userId).lte("due_at", now),
    s.supabase.from("cards").select("id", { count: "exact", head: true }).eq("student_id", s.userId),
    s.supabase.from("cards").select("id, front, back").eq("student_id", s.userId).eq("kind", "mistake").order("created_at", { ascending: false }).limit(5),
  ]);
  const dueN = due ?? 0;

  if (!total) {
    return (
      <div className="flex flex-col items-center gap-5 py-12 text-center">
        <Mascot pose="think" size={150} float />
        <h1 className="text-2xl font-black">Nothing to practice yet</h1>
        <p className="max-w-sm font-bold text-stone-500">Phrases from your lessons come here, so you never forget them.</p>
        <Link href="/home" className={btn.green}>
          Go to a lesson
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Tile className="flex flex-col items-center gap-4 py-8 text-center sm:flex-row sm:text-left">
        <Mascot pose={dueN ? "wave" : "cheer"} size={120} float />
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
        <MascotSays pose="happy" size={64}>
          Talk with me at the end of each unit, and your fixes show up here.
        </MascotSays>
      )}
    </div>
  );
}
