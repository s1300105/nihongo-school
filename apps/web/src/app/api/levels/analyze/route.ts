import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { analyzeText } from "@/lib/server/levels";
import { canOpen } from "@/lib/roles";

const Body = z.object({ text: z.string().min(1).max(20000), level: z.enum(["intro", "beginner", "intermediate"]) });

/** Vocabulary and kanji levels of a draft text (studio). */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  if (!canOpen("studio", s.roles)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    return NextResponse.json(await analyzeText(s, parsed.data.text, parsed.data.level));
  } catch (e) {
    console.error("level analysis failed:", e);
    return NextResponse.json({ error: "analysis failed" }, { status: 500 });
  }
}
