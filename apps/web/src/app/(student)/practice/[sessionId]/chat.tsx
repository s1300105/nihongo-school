"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, buttonClass, Card, secondaryButtonClass } from "@/components/ui";
import { controlMessage, type Roleplay, usesExpression } from "@/lib/practice/session";

type Msg = { role: "user" | "assistant"; content: string };
type State = { status: string; step: number; roleplay: number; summary: Summary | null };
type Summary = {
  empty?: boolean;
  used_expressions: number[];
  struggled_expressions: number[];
  mistakes: { said: string; correct: string; note_en: string }[];
  more_natural: { said: string; natural: string; note_en: string }[];
  tip_en: string;
  mistake_ids?: string[];
};
type Expr = { position: number; expression: string; reading: string; meaning_en: string };
type Mistake = { id: string; said: string; correct: string; note_en: string; student_selected: boolean };

const STEP_NAMES = ["", "Quick recall", "Role-play", "Wrap-up"];

export function Chat(props: {
  sessionId: string;
  title: string;
  initialMessages: Msg[];
  initial: State;
  expressions: Expr[];
  roleplays: Roleplay[];
  initialMistakes: Mistake[];
}) {
  const [messages, setMessages] = useState<Msg[]>(props.initialMessages);
  const [state, setState] = useState<State>(props.initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState<Mistake[]>(props.initialMistakes);
  const [picked, setPicked] = useState<string[]>([]);
  const [added, setAdded] = useState(props.initialMistakes.some((m) => m.student_selected));
  const bottom = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/practice/${props.sessionId}`, { cache: "no-store" });
    if (res.ok) setState(await res.json());
  }, [props.sessionId]);

  const send = useCallback(
    async (payload: { content?: string; start?: boolean }) => {
      setBusy(true);
      setError(null);
      if (payload.content) setMessages((m) => [...m, { role: "user", content: payload.content! }]);
      const res = await fetch(`/api/practice/${props.sessionId}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Something went wrong.");
        setBusy(false);
        return;
      }
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: copy[copy.length - 1].content + chunk };
          return copy;
        });
      }
      await refresh();
      setBusy(false);
    },
    [props.sessionId, refresh],
  );

  useEffect(() => {
    if (!started.current && messages.length === 0 && state.status === "active") {
      started.current = true;
      void send({ start: true });
    }
  }, [messages.length, state.status, send]);

  // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect must not return one.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // After finishing, wait for the summary from the worker. After a while, point to Review (its cards are ready).
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (state.status === "active" || state.summary) return;
    const t = setInterval(async () => {
      await refresh();
    }, 2500);
    const s = setTimeout(() => setSlow(true), 30_000);
    return () => {
      clearInterval(t);
      clearTimeout(s);
    };
  }, [state.status, state.summary, refresh]);

  useEffect(() => {
    const ids = state.summary?.mistake_ids;
    if (!ids?.length || mistakes.length) return;
    // Mistake ids map 1:1 to summary.mistakes; read them back for the checkboxes.
    setMistakes(state.summary!.mistakes.map((m, i) => ({ id: ids[i], ...m, student_selected: false })));
  }, [state.summary, mistakes.length]);

  async function finish() {
    setBusy(true);
    await fetch(`/api/practice/${props.sessionId}/finish`, { method: "POST" });
    await refresh();
    setBusy(false);
  }

  async function addToReview() {
    const res = await fetch("/api/mistakes/select", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: props.sessionId, mistakeIds: picked }),
    });
    if (res.ok) setAdded(true);
    else setError((await res.json().catch(() => ({}))).error ?? "Could not add.");
  }

  // Role-play checklist: expressions used by the learner since the current role-play started.
  const rp = props.roleplays[state.roleplay];
  const startMarker = `(Start role-play ${state.roleplay + 1})`;
  const startIdx = messages.findIndex((m) => m.role === "user" && m.content === startMarker);
  const rpUserText = startIdx >= 0 ? messages.slice(startIdx + 1).filter((m) => m.role === "user").map((m) => m.content).join(" ") : "";
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")?.content ?? "";
  const waitingForRoleplayStart = state.step === 2 && startIdx < 0;

  if (state.status !== "active") {
    const s = state.summary;
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Practice summary</h1>
        {!s ? (
          slow ? (
            <Card>
              <p className="font-medium">Your phrases are ready to review.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/review" className={buttonClass}>
                  Review
                </Link>
                <Link href="/home" className={secondaryButtonClass}>
                  Home
                </Link>
              </div>
            </Card>
          ) : (
            <Card>Writing your summary… (about 20 seconds)</Card>
          )
        ) : s.empty ? (
          <Card>This session had no answers, so there is no summary. Try again next time!</Card>
        ) : (
          <>
            <Card title="✓ Expressions you used">
              <div className="jp flex flex-wrap gap-2">
                {s.used_expressions.map((p) => (
                  <Badge key={p} tone="green">{props.expressions.find((e) => e.position === p)?.expression}</Badge>
                ))}
                {s.used_expressions.length === 0 ? <span className="text-sm text-stone-500">None yet</span> : null}
              </div>
              {s.struggled_expressions.length ? (
                <>
                  <h3 className="mt-4 font-medium">△ Still tricky</h3>
                  <div className="jp mt-2 flex flex-wrap gap-2">
                    {s.struggled_expressions.map((p) => (
                      <Badge key={p} tone="amber">{props.expressions.find((e) => e.position === p)?.expression}</Badge>
                    ))}
                  </div>
                </>
              ) : null}
            </Card>
            <Card title="✎ Mistakes">
              {mistakes.length === 0 ? <p className="text-sm text-stone-500">No mistakes. Great!</p> : null}
              <ul className="space-y-3">
                {mistakes.map((m) => (
                  <li key={m.id} className="flex gap-3">
                    {!added ? (
                      <input
                        type="checkbox"
                        checked={picked.includes(m.id)}
                        disabled={!picked.includes(m.id) && picked.length >= 3}
                        onChange={() => setPicked((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))}
                      />
                    ) : null}
                    <div className="jp">
                      <div className="text-stone-500 line-through">{m.said}</div>
                      <div className="font-medium">{m.correct}</div>
                      <div className="text-sm text-stone-600">{m.note_en}</div>
                    </div>
                  </li>
                ))}
              </ul>
              {mistakes.length > 0 && !added ? (
                <button className={`${buttonClass} mt-4`} disabled={picked.length === 0} onClick={addToReview}>
                  Add {picked.length || ""} to my review cards
                </button>
              ) : null}
              {added ? <p className="mt-3 text-sm text-green-700">Added to your review cards.</p> : null}
            </Card>
            {s.more_natural.length ? (
              <Card title="↑ More natural">
                <ul className="jp space-y-2">
                  {s.more_natural.map((n, i) => (
                    <li key={i}>
                      {n.said} → <strong>{n.natural}</strong> <span className="text-sm text-stone-500">{n.note_en}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
            <Card title="Today's tip">
              <p>{s.tip_en}</p>
              <p className="mt-4 font-medium text-green-700">You're ready for the lesson! 🎌</p>
            </Card>
          </>
        )}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Link href="/home" className={secondaryButtonClass}>
          Back to this week
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
      <div className="flex min-h-[70vh] flex-col rounded-xl border border-stone-200 bg-white">
        <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
          <div>
            <div className="text-xs text-stone-500">{props.title}</div>
            <div className="font-medium">
              Step {state.step}: {STEP_NAMES[state.step]}
              {state.step === 2 && props.roleplays.length > 1 ? ` ${state.roleplay + 1}/${props.roleplays.length}` : ""}
            </div>
          </div>
          <button className={secondaryButtonClass} onClick={finish} disabled={busy}>
            Finish
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "text-right" : ""}>
              <div
                className={`jp inline-block max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-left ${
                  m.role === "user" ? "bg-brand text-white" : "bg-stone-100"
                }`}
              >
                {m.content ? <ChatText text={m.content} /> : "…"}
              </div>
            </div>
          ))}
          <div ref={bottom} />
        </div>
        {error ? <p className="px-4 text-sm text-red-600">{error}</p> : null}
        <div className="border-t border-stone-100 p-3">
          {waitingForRoleplayStart || state.step === 3 ? (
            <div className="flex gap-2">
              {waitingForRoleplayStart ? (
                <button className={buttonClass} disabled={busy} onClick={() => send({ content: controlMessage(2, state.roleplay) })}>
                  Start role-play {props.roleplays.length > 1 ? state.roleplay + 1 : ""}
                </button>
              ) : (
                <button className={buttonClass} disabled={busy} onClick={finish}>
                  See my summary
                </button>
              )}
            </div>
          ) : (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!input.trim() || busy) return;
                const text = input.trim();
                setInput("");
                void send({ content: text });
              }}
            >
              <input
                className="jp flex-1 rounded-lg border border-stone-300 px-3 py-2"
                placeholder="日本語で答えてください…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={busy}
                lang="ja"
              />
              {state.step === 2 ? (
                <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => send({ content: "HELP" })}>
                  Help
                </button>
              ) : null}
              <button className={buttonClass} disabled={busy || !input.trim()}>
                Send
              </button>
            </form>
          )}
        </div>
      </div>
      <aside className="space-y-4">
        {state.step === 2 && rp ? (
          <Card title="Role-play card">
            <p className="text-sm">{rp.situation_en}</p>
            <p className="mt-2 text-sm">
              <strong>You:</strong> {rp.learner_role}
              <br />
              <strong>Goal:</strong> {rp.goal_en}
            </p>
            <h3 className="mt-3 text-sm font-medium">Try to use</h3>
            <ul className="jp mt-1 space-y-1 text-sm">
              {rp.checklist_positions.map((p) => {
                const e = props.expressions.find((x) => x.position === p);
                if (!e) return null;
                const done = usesExpression(rpUserText, e.expression);
                return (
                  <li key={p} className={done ? "text-green-700" : ""}>
                    {done ? "☑" : "☐"} {e.expression} <span className="text-xs text-stone-500">{e.meaning_en}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          <Card title="Expressions">
            <ul className="jp space-y-1 text-sm">
              {props.expressions.map((e) => (
                <li key={e.position}>
                  {e.expression} <span className="text-xs text-stone-500">{e.meaning_en}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {lastAssistant.includes("Recall done!") && state.step === 2 ? (
          <p className="text-sm text-green-700">Recall finished — time for the role-play.</p>
        ) : null}
      </aside>
    </div>
  );
}

/** Renders **bold** (the tutor sometimes uses it for item numbers); everything else stays plain text. */
function ChatText({ text }: { text: string }) {
  const parts = text.replace(/\n{3,}/g, "\n\n").split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : p))}</>;
}
