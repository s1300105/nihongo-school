import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Roleplay } from "@/lib/practice/session";
import { Chat } from "./chat";

export default async function PracticePage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const s = await requireSession();
  const { data: session } = await s.supabase.from("practice_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (!session) notFound();
  const [{ data: messages }, { data: set }, { data: expressions }, { data: content }] = await Promise.all([
    s.supabase.from("practice_messages").select("id, role, content").eq("session_id", sessionId).order("created_at"),
    s.supabase.from("sets").select("code, title").eq("id", session.set_id).single(),
    s.supabase.from("set_expressions").select("position, expression, reading, meaning_en").eq("set_id", session.set_id).order("position"),
    s.supabase.from("set_contents").select("practice").eq("set_id", session.set_id).maybeSingle(),
  ]);
  const roleplays = ((content?.practice as { roleplays?: Roleplay[] })?.roleplays ?? []) as Roleplay[];
  let mistakes: { id: string; said: string; correct: string; note_en: string; student_selected: boolean }[] = [];
  const ids: string[] = session.summary?.mistake_ids ?? [];
  if (ids.length) {
    const { data } = await s.supabase.from("mistakes").select("id, said, correct, note_en, student_selected").in("id", ids);
    mistakes = data ?? [];
  }
  return (
    <Chat
      sessionId={sessionId}
      title={set?.title ?? ""}
      initialMessages={(messages ?? []).map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
      initial={{ status: session.status, step: session.step, roleplay: session.context?.roleplay ?? 0, summary: session.summary }}
      expressions={expressions ?? []}
      roleplays={roleplays}
      initialMistakes={mistakes}
    />
  );
}
