import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Roleplay } from "@/lib/practice/session";
import { Talk } from "./talk";

/** A talk with the mascot (the end of a unit). */
export default async function TalkPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const s = await requireSession();
  const { data: session } = await s.supabase.from("practice_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (!session) notFound();
  const [{ data: messages }, { data: set }, { data: expressions }, { data: content }, { data: unit }] = await Promise.all([
    s.supabase.from("practice_messages").select("id, role, content").eq("session_id", sessionId).order("created_at"),
    s.supabase.from("sets").select("code, title").eq("id", session.set_id).single(),
    s.supabase.from("set_expressions").select("position, expression, reading, meaning_en").eq("set_id", session.set_id).order("position"),
    s.supabase.from("set_contents").select("practice").eq("set_id", session.set_id).maybeSingle(),
    session.unit_id ? s.supabase.from("units").select("title").eq("id", session.unit_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const roleplays = ((content?.practice as { roleplays?: Roleplay[] })?.roleplays ?? []) as Roleplay[];
  return (
    <Talk
      sessionId={sessionId}
      title={(unit as { title: string } | null)?.title ?? set?.title ?? ""}
      initialMessages={(messages ?? []).map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
      initial={{ status: session.status, step: session.step, roleplay: session.context?.roleplay ?? 0 }}
      expressions={expressions ?? []}
      roleplays={roleplays}
    />
  );
}
