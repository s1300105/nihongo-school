import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { limits } from "@/lib/env";
import {
  type Expression,
  type PracticeContext,
  type Recall,
  type Roleplay,
  type StoredMessage,
  type WeakItem,
  buildMessages,
  chooseRecall,
  kickoff,
  setBlock,
} from "@/lib/practice/session";
import { loadChatPrompt } from "@/lib/practice/prompt";
import { adminClient } from "@/lib/server/admin";
import { spendToday } from "@/lib/server/claude";

export class PracticeError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export async function checkBudget(studentId: string) {
  const spend = await spendToday(studentId);
  if (spend.total >= limits.budgetTotalUsd()) throw new PracticeError("AI practice is paused for today. Please try again tomorrow.", 429);
  if (spend.student >= limits.budgetPerStudentUsd()) throw new PracticeError("You've reached today's AI practice limit. Come back tomorrow!", 429);
}

/** Loads everything the chat needs for a session (service role; ownership checked by the caller). */
export async function loadSessionBundle(sessionId: string) {
  const db = adminClient();
  const { data: session } = await db.from("practice_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (!session) throw new PracticeError("Session not found", 404);
  const [{ data: set }, { data: content }, { data: expressions }, { data: grammar }, { data: messages }] = await Promise.all([
    db.from("sets").select("id, code, title, level").eq("id", session.set_id).single(),
    db.from("set_contents").select("practice").eq("set_id", session.set_id).single(),
    db.from("set_expressions").select("*").eq("set_id", session.set_id).order("position"),
    db.from("set_grammar").select("pattern, explanation_en").eq("set_id", session.set_id).maybeSingle(),
    db.from("practice_messages").select("role, content, created_at").eq("session_id", sessionId).order("created_at"),
  ]);
  const practice = (content?.practice ?? {}) as { recall?: Recall[]; roleplays?: Roleplay[] };
  return {
    session,
    set: set!,
    expressions: (expressions ?? []) as Expression[],
    grammar: grammar ?? null,
    recall: practice.recall ?? [],
    roleplays: practice.roleplays ?? [],
    messages: (messages ?? []) as (StoredMessage & { created_at: string })[],
  };
}

export type SessionBundle = Awaited<ReturnType<typeof loadSessionBundle>>;

export async function requestFor(b: SessionBundle, newUser?: { content: string; marker: string }) {
  const prompt = await loadChatPrompt();
  const system: Anthropic.TextBlockParam[] = [
    { type: "text", text: prompt.system },
    {
      type: "text",
      text: setBlock({
        title: b.set.title,
        level: b.set.level,
        expressions: b.expressions,
        grammar: b.grammar,
        recall: b.recall,
        roleplays: b.roleplays,
      }),
      cache_control: { type: "ephemeral" },
    },
  ];
  const ctx = (b.session.context ?? {}) as PracticeContext;
  const messages = buildMessages(
    kickoff(ctx),
    b.messages.map(({ role, content }) => ({ role, content })),
    newUser,
  );
  return { prompt, system, messages: messages as Anthropic.MessageParam[] };
}

/** Up to two expressions from earlier sets that the student missed in prep or struggled with in practice. */
export async function weakExpressions(studentId: string, currentSetId: string): Promise<WeakItem[]> {
  const db = adminClient();
  const positions: { set_id: string; position: number }[] = [];
  const { data: preps } = await db
    .from("prep_progress")
    .select("set_id, missed_positions, opened_at")
    .eq("student_id", studentId)
    .neq("set_id", currentSetId)
    .order("opened_at", { ascending: false })
    .limit(6);
  for (const p of preps ?? []) for (const pos of p.missed_positions ?? []) positions.push({ set_id: p.set_id, position: pos });
  const { data: sessions } = await db
    .from("practice_sessions")
    .select("set_id, summary")
    .eq("student_id", studentId)
    .neq("set_id", currentSetId)
    .not("summary", "is", null)
    .order("started_at", { ascending: false })
    .limit(6);
  for (const s of sessions ?? []) {
    for (const pos of (s.summary?.struggled_expressions ?? []) as number[]) positions.push({ set_id: s.set_id, position: pos });
  }
  const out: WeakItem[] = [];
  for (const p of positions) {
    if (out.length >= 2) break;
    const { data: e } = await db
      .from("set_expressions")
      .select("expression, reading, meaning_en")
      .eq("set_id", p.set_id)
      .eq("position", p.position)
      .maybeSingle();
    if (e && !out.some((o) => o.expression === e.expression)) out.push(e);
  }
  return out;
}

/**
 * Starts a talk. With `unitId` it is the talk at the end of that unit (on the set given, usually the unit's
 * last); those are limited only by the daily AI budget.
 */
export async function createSession(studentId: string, setId: string, knownPositions: number[], recall: Recall[], unitId: string | null = null) {
  const db = adminClient();
  if (!unitId) {
    const { count } = await db
      .from("practice_sessions")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId)
      .eq("set_id", setId);
    if ((count ?? 0) >= limits.practiceSessionsPerSet()) {
      throw new PracticeError("You've used all practice sessions for this set.", 429);
    }
  }
  const context: PracticeContext = {
    recall_positions: chooseRecall(recall, knownPositions),
    weak: await weakExpressions(studentId, setId),
    roleplay: 0,
  };
  const prompt = await loadChatPrompt();
  const { data, error } = await db
    .from("practice_sessions")
    .insert({ student_id: studentId, set_id: setId, unit_id: unitId, context, prompt_version: prompt.version })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}
