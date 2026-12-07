import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { review } from "@/lib/fsrs";

const Body = z.object({ cardId: z.string().uuid(), grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]) });

/** Records a card review and schedules the next one (the student's own client; RLS limits it to their cards). */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { data: card } = await s.supabase.from("cards").select("id, fsrs, due_at").eq("id", parsed.data.cardId).maybeSingle();
  if (!card) return NextResponse.json({ error: "not found" }, { status: 404 });
  const now = new Date();
  const lastReview = card.fsrs?.lastReviewAt ? new Date(card.fsrs.lastReviewAt as string) : null;
  const next = await review(card.fsrs ?? {}, parsed.data.grade, now);
  const { error: e1 } = await s.supabase.from("cards").update({ fsrs: next.fsrs, due_at: next.dueAt }).eq("id", card.id);
  if (e1) return NextResponse.json({ error: e1.message }, { status: 400 });
  const { error: e2 } = await s.supabase.from("card_reviews").insert({
    card_id: card.id,
    rating: parsed.data.grade,
    reviewed_at: now.toISOString(),
    elapsed_days: lastReview ? (now.getTime() - lastReview.getTime()) / 86_400_000 : null,
    scheduled_days: next.scheduledDays,
  });
  if (e2) return NextResponse.json({ error: e2.message }, { status: 400 });
  return NextResponse.json({ dueAt: next.dueAt });
}
