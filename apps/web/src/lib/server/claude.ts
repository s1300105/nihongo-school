import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { costUsd } from "@/lib/env";
import { adminClient } from "@/lib/server/admin";

const FALLBACK_BETA = "server-side-fallback-2026-07-01";
let client: Anthropic | null = null;

export function model(): string {
  const m = process.env.ANTHROPIC_MODEL;
  if (!m) throw new Error("ANTHROPIC_MODEL is not set");
  return m;
}

export type ChatParams = {
  system: Anthropic.TextBlockParam[];
  messages: Anthropic.MessageParam[];
  maxTokens: number;
  effort: "low" | "medium" | "high";
};

/** Streams a reply. Returns an async iterator of text chunks and a promise of the final message. */
export function streamChat(p: ChatParams) {
  client ??= new Anthropic();
  const params = {
    model: model(),
    max_tokens: p.maxTokens,
    system: p.system,
    messages: p.messages,
    output_config: { effort: p.effort },
    // Caches the conversation so far; the system blocks carry their own breakpoint.
    cache_control: { type: "ephemeral" as const },
  };
  const stream =
    process.env.ANTHROPIC_FALLBACKS === "default"
      ? client.beta.messages.stream({ ...params, betas: [FALLBACK_BETA], fallbacks: "default" } as never)
      : client.messages.stream(params);
  return stream as unknown as AsyncIterable<{ type: string; delta?: { type: string; text?: string } }> & {
    finalMessage(): Promise<Anthropic.Message>;
  };
}

export function usageOf(m: Anthropic.Message) {
  const u = m.usage;
  return {
    input: u.input_tokens ?? 0,
    output: u.output_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0,
    cacheWrite: u.cache_creation_input_tokens ?? 0,
  };
}

export async function logCall(input: {
  jobType: string;
  promptVersion: string;
  message: Anthropic.Message;
  studentId: string | null;
  relatedId: string | null;
  latencyMs: number;
}) {
  const u = usageOf(input.message);
  await adminClient().from("ai_calls").insert({
    job_type: input.jobType,
    prompt_version: input.promptVersion,
    model: input.message.model || model(),
    student_id: input.studentId,
    input_tokens: u.input,
    output_tokens: u.output,
    cache_read_tokens: u.cacheRead,
    cache_write_tokens: u.cacheWrite,
    cost_usd: costUsd(u),
    latency_ms: input.latencyMs,
    related_id: input.relatedId,
  });
}

/** Today's AI spend (UTC day): overall and for one student. */
export async function spendToday(studentId: string) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { data } = await adminClient().from("ai_calls").select("cost_usd, student_id").gte("created_at", since.toISOString());
  let total = 0;
  let student = 0;
  for (const r of data ?? []) {
    total += Number(r.cost_usd);
    if (r.student_id === studentId) student += Number(r.cost_usd);
  }
  return { total, student };
}

export function textOf(m: Anthropic.Message): string {
  return m.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

/** One request whose reply follows the prompt's JSON schema. Logs the call; throws when there is no usable reply. */
export async function runJson<T>(input: {
  jobType: string;
  prompt: { version: string; system: string; effort: "low" | "medium" | "high"; maxTokens: number };
  schema: Record<string, unknown>;
  user: string;
  relatedId?: string | null;
}): Promise<T> {
  client ??= new Anthropic();
  const started = Date.now();
  const message = await client.messages.create({
    model: model(),
    max_tokens: input.prompt.maxTokens,
    system: [{ type: "text", text: input.prompt.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: input.user }],
    output_config: { effort: input.prompt.effort, format: { type: "json_schema", schema: input.schema } },
  });
  await logCall({
    jobType: input.jobType,
    promptVersion: input.prompt.version,
    message,
    studentId: null,
    relatedId: input.relatedId ?? null,
    latencyMs: Date.now() - started,
  });
  if (message.stop_reason === "refusal") throw new Error("the model declined this request");
  if (message.stop_reason === "max_tokens") throw new Error("the reply was cut off");
  return JSON.parse(textOf(message)) as T;
}
