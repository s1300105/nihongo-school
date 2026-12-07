import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { advance, stepMarker } from "@/lib/practice/session";
import { adminClient } from "@/lib/server/admin";
import { logCall, streamChat, textOf } from "@/lib/server/claude";
import { PracticeError, checkBudget, loadSessionBundle, requestFor } from "@/lib/server/practice";

const Body = z.object({ content: z.string().trim().min(1).max(1000).optional(), start: z.boolean().optional() });

/** Sends the learner's message (or starts the session) and streams the AI's reply as plain text. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.content && !parsed.data.start)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const db = adminClient();
  try {
    const b = await loadSessionBundle(id);
    if (b.session.student_id !== s.userId) throw new PracticeError("Session not found", 404);
    if (b.session.status !== "active") throw new PracticeError("This session has ended.", 409);
    if (b.messages.length >= limits.practiceMaxMessages()) throw new PracticeError("This session is full. Please finish it.", 409);
    if (parsed.data.start && b.messages.length > 0) throw new PracticeError("Already started", 409);
    await checkBudget(s.userId);

    const content = parsed.data.content;
    const roleplay = Number(b.session.context?.roleplay ?? 0);
    if (content) await db.from("practice_messages").insert({ session_id: id, role: "user", content });
    const req = await requestFor(b, content ? { content, marker: stepMarker(b.session.step, roleplay) } : undefined);
    const started = Date.now();
    const stream = streamChat({ system: req.system, messages: req.messages, maxTokens: req.prompt.maxTokens, effort: req.prompt.effort });

    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta" && ev.delta.text) {
              controller.enqueue(encoder.encode(ev.delta.text));
            }
          }
          const final = await stream.finalMessage();
          await logCall({ jobType: "practice.chat", promptVersion: req.prompt.version, message: final, studentId: s.userId, relatedId: id, latencyMs: Date.now() - started });
          if (final.stop_reason === "refusal") {
            controller.enqueue(encoder.encode("\n\nSorry, I can't continue with that. Let's get back to the practice."));
          } else {
            const reply = textOf(final);
            await db.from("practice_messages").insert({ session_id: id, role: "assistant", content: reply });
            const next = advance(b.session.step, roleplay, reply, Math.max(b.roleplays.length, 1));
            await db
              .from("practice_sessions")
              .update({ step: next.step, context: { ...b.session.context, roleplay: next.roleplay }, last_activity_at: new Date().toISOString() })
              .eq("id", id);
          }
        } catch (e) {
          controller.enqueue(encoder.encode("\n\n(Connection problem. Please send your message again.)"));
          console.error("practice stream failed", e instanceof Error ? e.message : e);
        } finally {
          controller.close();
        }
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof PracticeError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
