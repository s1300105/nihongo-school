import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { adminClient, enqueue } from "@/lib/server/admin";

/** Ends the session and queues the summary. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const db = adminClient();
  const { data: session } = await db.from("practice_sessions").select("student_id, status").eq("id", id).maybeSingle();
  if (!session || session.student_id !== s.userId) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (session.status === "active") {
    await db.from("practice_sessions").update({ status: "finished", finished_at: new Date().toISOString() }).eq("id", id);
  }
  await enqueue("practice.summarize", { session_id: id }, `practice.summarize:${id}`);
  return NextResponse.json({ ok: true });
}
