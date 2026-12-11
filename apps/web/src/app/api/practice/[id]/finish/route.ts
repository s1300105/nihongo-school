import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { adminClient, enqueue } from "@/lib/server/admin";

/**
 * Ends the talk, opens the set's review (a card per expression), queues the summary and returns the reward.
 * The cards are made here too, so review does not wait for the worker; it adds them the same way and skips
 * those that exist.
 */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const db = adminClient();
  const { data: session } = await db.from("practice_sessions").select("student_id, set_id, status").eq("id", id).maybeSingle();
  if (!session || session.student_id !== s.userId) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (session.status === "active") {
    await db.from("practice_sessions").update({ status: "finished", finished_at: new Date().toISOString() }).eq("id", id);
  }
  await openReview(db, s.userId, session.set_id as string);
  await enqueue("practice.summarize", { session_id: id }, `practice.summarize:${id}`);
  // The reward (XP, cucumbers) is decided in the database, with the student's own client.
  const { data: reward } = await s.supabase.rpc("finish_chat", { p_session: id });
  return NextResponse.json({ ok: true, reward });
}

async function openReview(db: ReturnType<typeof adminClient>, studentId: string, setId: string) {
  const [{ data: exprs }, { data: have }] = await Promise.all([
    db.from("set_expressions").select("position, expression, reading, meaning_en, example_ja").eq("set_id", setId),
    db.from("cards").select("expression_position").eq("student_id", studentId).eq("set_id", setId).eq("kind", "expression"),
  ]);
  const taken = new Set((have ?? []).map((c) => c.expression_position as number));
  const now = new Date().toISOString();
  const rows = (exprs ?? [])
    .filter((e) => !taken.has(e.position as number))
    .map((e) => ({
      student_id: studentId,
      kind: "expression",
      set_id: setId,
      expression_position: e.position,
      front: e.meaning_en,
      back: `${e.expression}（${e.reading}）\n${e.example_ja}`,
      due_at: now,
    }));
  if (rows.length) await db.from("cards").insert(rows);
}
