import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

/** Session state for the chat screen (row level security: only the owner can read it). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const { data: session } = await s.supabase
    .from("practice_sessions")
    .select("id, status, step, context, summary")
    .eq("id", id)
    .maybeSingle();
  if (!session) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({
    status: session.status,
    step: session.step,
    roleplay: session.context?.roleplay ?? 0,
    summary: session.summary,
  });
}
