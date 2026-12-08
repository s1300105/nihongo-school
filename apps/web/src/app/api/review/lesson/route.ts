import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { review } from "@/lib/fsrs";

const Body = z.object({ results: z.array(z.object({ cardId: z.string().uuid(), ok: z.boolean() })).max(60) });

/**
 * The end of a lesson review: each card it covered is scheduled from how it went (right: Good, wrong: Again).
 * RLS limits it to the student's own cards.
 */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const ids = parsed.data.results.map((r) => r.cardId);
  if (!ids.length) return NextResponse.json({ saved: 0 });
  const { data: cards } = await s.supabase.from("cards").select("id, fsrs").in("id", ids);
  const now = new Date();
  let saved = 0;
  for (const card of cards ?? []) {
    const grade = parsed.data.results.find((r) => r.cardId === card.id)!.ok ? 3 : 1;
    const lastReview = card.fsrs?.lastReviewAt ? new Date(card.fsrs.lastReviewAt as string) : null;
    const next = await review(card.fsrs ?? {}, grade, now);
    const { error: e1 } = await s.supabase.from("cards").update({ fsrs: next.fsrs, due_at: next.dueAt }).eq("id", card.id);
    if (e1) return NextResponse.json({ error: e1.message }, { status: 400 });
    const { error: e2 } = await s.supabase.from("card_reviews").insert({
      card_id: card.id,
      rating: grade,
      reviewed_at: now.toISOString(),
      elapsed_days: lastReview ? (now.getTime() - lastReview.getTime()) / 86_400_000 : null,
      scheduled_days: next.scheduledDays,
    });
    if (e2) return NextResponse.json({ error: e2.message }, { status: 400 });
    saved++;
  }
  return NextResponse.json({ saved });
}
