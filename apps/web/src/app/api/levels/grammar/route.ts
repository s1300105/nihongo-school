import type { GrammarTags } from "@nihongo/schemas";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { runJson } from "@/lib/server/claude";
import { loadPrompt, loadSchema } from "@/lib/server/prompts";
import { canOpen } from "@/lib/roles";

const Body = z.object({
  text: z.string().min(1).max(8000),
  level: z.enum(["intro", "beginner", "intermediate"]),
  ownPattern: z.string().max(200).optional(),
  setId: z.string().uuid().optional(),
});

/** Grammar patterns a draft text uses, with their levels (AI, checked against the grammar list). */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  if (!canOpen("studio", s.roles)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!process.env.ANTHROPIC_MODEL) return NextResponse.json({ error: "AI is not configured" }, { status: 503 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { text, level, ownPattern, setId } = parsed.data;

  const { data: grammar } = await s.supabase
    .from("grammar")
    .select("pattern, jlpt, meaning_en")
    .order("jlpt", { ascending: false })
    .order("pattern")
    .limit(2000);
  const listing = (grammar ?? [])
    .map((g, i) => `${i + 1}. ${g.pattern}${g.jlpt ? ` (N${g.jlpt})` : ""}`)
    .join("\n");
  try {
    const prompt = await loadPrompt("set.grammar_tags");
    const result = await runJson<GrammarTags>({
      jobType: "levels.grammar",
      prompt,
      schema: await loadSchema(prompt.schema ?? "grammar_tags"),
      user: `Level: ${level}\nThe set's own grammar point: ${ownPattern || "none"}\n\nText:\n${text}\n\nGrammar list:\n${listing}`,
      relatedId: setId ?? null,
    });
    // Attach the list's meaning to each pattern the AI matched.
    const meaning = new Map((grammar ?? []).map((g) => [g.pattern, g.meaning_en]));
    return NextResponse.json({
      ...result,
      items: result.items.map((it) => ({ ...it, meaning_en: meaning.get(it.pattern) ?? null })),
    });
  } catch (e) {
    console.error("grammar check failed:", e);
    return NextResponse.json({ error: "grammar check failed" }, { status: 502 });
  }
}
