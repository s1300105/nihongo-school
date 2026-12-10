import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { type CardRow, buildPractice } from "@/lib/practice-session";
import { finishPractice } from "./actions";
import { PracticePlayer } from "./practice-player";

/** Up to 10 review cards (the most overdue first; when none are due, the ones due soonest). */
export default async function PracticePlay() {
  const s = await requireSession();
  const now = new Date().toISOString();
  const [{ data: due }, { data: pool }] = await Promise.all([
    s.supabase.from("cards").select("id, kind, front, back, due_at").eq("student_id", s.userId).in("kind", ["expression", "mistake"]).order("due_at").limit(10),
    s.supabase.from("cards").select("id, kind, front, back").eq("student_id", s.userId).in("kind", ["expression", "mistake"]).limit(80),
  ]);
  const cards = (due ?? []) as (CardRow & { due_at: string })[];
  if (!cards.length) redirect("/practice");
  const seed = Math.floor(Date.now() / 60_000);
  const { exercises, cardOf } = buildPractice(cards.filter((c, i) => c.due_at <= now || i < 8), (pool ?? []) as CardRow[], seed);
  return <PracticePlayer exercises={exercises} cardOf={cardOf} finish={finishPractice} />;
}
