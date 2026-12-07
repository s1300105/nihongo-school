import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import type { Recall } from "@/lib/practice/session";
import { adminClient } from "@/lib/server/admin";
import { PracticeError, checkBudget, createSession } from "@/lib/server/practice";

const Body = z.object({ setCode: z.string().regex(/^S\d{3,}$/) });

/** Starts an AI practice session for this week's set. */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    // The user's own client: row level security only returns published sets.
    const { data: set } = await s.supabase.from("sets").select("id, status").eq("code", parsed.data.setCode).maybeSingle();
    if (!set || set.status !== "published") throw new PracticeError("Set not found", 404);
    const { data: student } = await s.supabase.from("students").select("status").eq("id", s.userId).maybeSingle();
    if (!student || student.status === "cancelled" || student.status === "paused") {
      throw new PracticeError("Your plan is not active.", 403);
    }
    await checkBudget(s.userId);
    const [{ data: prep }, { data: content }] = await Promise.all([
      s.supabase.from("prep_progress").select("known_positions").eq("student_id", s.userId).eq("set_id", set.id).maybeSingle(),
      adminClient().from("set_contents").select("practice").eq("set_id", set.id).single(),
    ]);
    const recall = ((content?.practice as { recall?: Recall[] })?.recall ?? []) as Recall[];
    const id = await createSession(s.userId, set.id, prep?.known_positions ?? [], recall);
    return NextResponse.json({ id });
  } catch (e) {
    if (e instanceof PracticeError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
