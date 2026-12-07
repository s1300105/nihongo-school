import { NextResponse } from "next/server";
import { z } from "zod";
import { scoreDrill } from "@/lib/answers";
import { getSession } from "@/lib/auth";

const Body = z.object({ answers: z.array(z.string().max(300)).max(10) });

/** Checks drill answers against the accepted answers stored with the drill (no AI call). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { data: drill } = await s.supabase.from("drills").select("id, items, completed_at").eq("id", id).maybeSingle();
  if (!drill) return NextResponse.json({ error: "not found" }, { status: 404 });
  const items = drill.items as { accepted: string[] }[];
  const result = scoreDrill(parsed.data.answers, items);
  if (!drill.completed_at) {
    await s.supabase.from("drills").update({ score: result.score, completed_at: new Date().toISOString() }).eq("id", id);
  }
  return NextResponse.json({ ...result, accepted: items.map((i) => i.accepted[0] ?? "") });
}
