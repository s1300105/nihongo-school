import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { canOpen } from "@/lib/roles";
import { checkTexts } from "@/lib/server/syllabus";

const Body = z.object({ text: z.string().min(1).max(20000), placeId: z.string().uuid() });

/** What a draft text uses before the syllabus teaches it, for a place (studio). */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  if (!canOpen("studio", s.roles)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { data: place } = await s.supabase.from("syllabus_places").select("rank, seq").eq("id", parsed.data.placeId).maybeSingle();
  if (!place) return NextResponse.json({ error: "no such place" }, { status: 404 });
  try {
    return NextResponse.json({ problems: await checkTexts(s, place.rank, [parsed.data.text], place.seq) });
  } catch (e) {
    console.error("syllabus check failed:", e);
    return NextResponse.json({ error: "check failed" }, { status: 500 });
  }
}
