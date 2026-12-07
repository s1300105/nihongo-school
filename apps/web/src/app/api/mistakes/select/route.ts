import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { adminClient } from "@/lib/server/admin";

const Body = z.object({ sessionId: z.string().uuid(), mistakeIds: z.array(z.string().uuid()).max(3) });

/** The learner picks up to 3 practice mistakes to turn into review cards. */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const db = adminClient();
  const { data: session } = await db
    .from("practice_sessions")
    .select("student_id, set_id, summary")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();
  if (!session || session.student_id !== s.userId) return NextResponse.json({ error: "not found" }, { status: 404 });
  const allowed: string[] = session.summary?.mistake_ids ?? [];
  const ids = parsed.data.mistakeIds.filter((m) => allowed.includes(m));
  const { count } = await db
    .from("mistakes")
    .select("id", { count: "exact", head: true })
    .eq("source_id", parsed.data.sessionId)
    .eq("student_selected", true);
  if ((count ?? 0) + ids.length > 3) return NextResponse.json({ error: "You can add up to 3." }, { status: 400 });
  const { data: mistakes } = await db.from("mistakes").select("*").in("id", ids).eq("student_id", s.userId);
  for (const m of mistakes ?? []) {
    await db.from("mistakes").update({ student_selected: true }).eq("id", m.id);
    // cards_mistake_unique is a partial index, so insert and ignore a duplicate instead of upserting.
    const { error } = await db.from("cards").insert({
      student_id: s.userId,
      kind: "mistake",
      set_id: session.set_id,
      mistake_id: m.id,
      front: `You said: ${m.said} Fix it.`,
      back: `${m.correct}\n${m.note_en}`,
    });
    if (error && error.code !== "23505") throw error;
  }
  return NextResponse.json({ added: (mistakes ?? []).length });
}
