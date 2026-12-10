"use client";

import { Check, CircleHelp, Send, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { RewardScreens } from "@/components/play/reward";
import { speak } from "@/components/play/sound";
import type { Reward } from "@/lib/game";
import { MASCOT_NAME } from "@/lib/mascot";
import { controlMessage, type Roleplay, usesExpression } from "@/lib/practice/session";

type Msg = { role: "user" | "assistant"; content: string };
type State = { status: string; step: number; roleplay: number };
type Expr = { position: number; expression: string; reading: string; meaning_en: string };

const STEPS = ["Warm-up", "Role-play", "Wrap-up"];

/** A talk with the mascot: a warm-up, a role-play from the unit, a wrap-up; XP and cucumbers at the end. */
export function Talk(props: { sessionId: string; title: string; initialMessages: Msg[]; initial: State; expressions: Expr[]; roleplays: Roleplay[] }) {
  const [messages, setMessages] = useState<Msg[]>(props.initialMessages);
  const [state, setState] = useState<State>(props.initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reward, setReward] = useState<Reward | null>(null);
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

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function finish() {
    setBusy(true);
    const res = await fetch(`/api/practice/${props.sessionId}/finish`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (data.reward) setReward(data.reward as Reward);
    else setError("Could not finish. Try again.");
  }

  if (reward) return <RewardScreens reward={reward} accuracy={null} seconds={null} title="Great talk!" exitHref="/home" />;

  const rp = props.roleplays[state.roleplay];
  const startMarker = `(Start role-play ${state.roleplay + 1})`;
  const startIdx = messages.findIndex((m) => m.role === "user" && m.content === startMarker);
  const rpUserText = startIdx >= 0 ? messages.slice(startIdx + 1).filter((m) => m.role === "user").map((m) => m.content).join(" ") : "";
  const waitingForRoleplayStart = state.step === 2 && startIdx < 0;
  const replies = messages.filter((m) => m.role === "user" && !m.content.startsWith("(")).length;
  const checklist = rp ? rp.checklist_positions.map((p) => props.expressions.find((e) => e.position === p)).filter(Boolean) as Expr[] : [];
  const visible = messages.filter((m) => !(m.role === "user" && (m.content.startsWith("(") || m.content === "HELP")));

  return (
    <div className="flex h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 pt-5 pb-3">
        <Link href="/home" aria-label="Quit" className="rounded-xl p-1 text-stone-400 hover:bg-stone-100">
          <X className="size-7" strokeWidth={2.6} aria-hidden />
        </Link>
        <Mascot pose="wave" size={44} />
        <div className="min-w-0 flex-1">
          <p className="font-black">{MASCOT_NAME}</p>
          <p className="truncate text-sm font-bold text-stone-400">{props.title}</p>
        </div>
        <ol className="flex gap-1.5" aria-label={`Step ${state.step} of 3`}>
          {STEPS.map((s, i) => (
            <li key={s} className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${i + 1 === state.step ? "bg-kappa text-white" : i + 1 < state.step ? "bg-kappa-soft text-kappa-strong" : "bg-stone-100 text-stone-400"}`}>
              {s}
            </li>
          ))}
        </ol>
      </header>

      {state.step === 2 && rp ? (
        <div className="mx-auto w-full max-w-3xl px-4">
          <div className="rounded-2xl border-2 border-violet-200 bg-violet-50 px-4 py-3">
            <p className="text-sm font-bold text-violet-900">{rp.situation_en}</p>
            <p className="mt-0.5 text-sm font-semibold text-violet-700">
              You: {rp.learner_role} · Goal: {rp.goal_en}
            </p>
            {checklist.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {checklist.map((e) => {
                  const used = usesExpression(rpUserText, e.expression);
                  return (
                    <li key={e.position} className={`jp flex items-center gap-1 rounded-xl px-2 py-0.5 text-sm font-bold ${used ? "bg-kappa text-white" : "bg-white text-stone-600"}`} title={e.meaning_en}>
                      {used ? <Check className="size-3.5" strokeWidth={3.5} aria-hidden /> : null}
                      {e.expression}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {visible.map((m, i) =>
          m.role === "assistant" ? (
            <div key={i} className="flex items-end gap-2">
              <Mascot pose="happy" size={36} className="shrink-0" />
              <button
                type="button"
                onClick={() => speak(m.content)}
                className="jp max-w-[85%] rounded-2xl rounded-bl-md border-2 border-stone-200 bg-white px-4 py-2.5 text-left text-[17px] whitespace-pre-wrap"
              >
                {m.content ? <ChatText text={m.content} /> : <span className="animate-pulse text-stone-400">…</span>}
              </button>
            </div>
          ) : (
            <div key={i} className="flex justify-end">
              <p className="jp max-w-[85%] rounded-2xl rounded-br-md bg-kappa px-4 py-2.5 text-[17px] whitespace-pre-wrap text-white">{m.content}</p>
            </div>
          ),
        )}
        <div ref={bottom} />
      </main>

      {error ? <p className="mx-auto w-full max-w-3xl px-4 text-sm font-bold text-rose-600">{error}</p> : null}
      <footer className="border-t-2 border-stone-200">
        <div className="mx-auto w-full max-w-3xl px-4 py-4">
          {waitingForRoleplayStart ? (
            <button type="button" className={`${btn.green} w-full`} disabled={busy} onClick={() => send({ content: controlMessage(2, state.roleplay) })}>
              Start the role-play
            </button>
          ) : state.step === 3 ? (
            <button type="button" className={`${btn.gold} w-full`} disabled={busy} onClick={finish}>
              Finish and collect XP
            </button>
          ) : (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!input.trim() || busy) return;
                const text = input.trim();
                setInput("");
                void send({ content: text });
              }}
            >
              <input
                className="jp min-w-0 flex-1 rounded-2xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-[17px] focus:border-sky focus:outline-none"
                placeholder="日本語で…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={busy}
                lang="ja"
              />
              {state.step === 2 ? (
                <button type="button" aria-label="Help" className={`${btn.white} px-3`} disabled={busy} onClick={() => send({ content: "HELP" })}>
                  <CircleHelp className="size-5" aria-hidden />
                </button>
              ) : null}
              <button aria-label="Send" className={`${btn.green} px-4`} disabled={busy || !input.trim()}>
                <Send className="size-5" aria-hidden />
              </button>
            </form>
          )}
          {state.step !== 3 && replies >= 3 ? (
            <button type="button" onClick={finish} disabled={busy} className="mt-3 w-full text-center text-sm font-extrabold tracking-wide text-stone-400 uppercase hover:text-stone-600">
              Finish now
            </button>
          ) : null}
        </div>
      </footer>
    </div>
  );
}

/** Renders **bold** (the tutor sometimes uses it for item numbers); everything else stays plain text. */
function ChatText({ text }: { text: string }) {
  const parts = text.replace(/\n{3,}/g, "\n\n").split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : p))}</>;
}
