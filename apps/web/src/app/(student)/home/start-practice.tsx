"use client";

import { ArrowRight, Bot } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";

/** Starts an AI practice session for the set and opens it. */
export function StartPractice({ setCode, label, variant = "link" }: { setCode: string; label: string; variant?: "link" | "button" | "hero" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ setCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) router.push(`/practice/${data.id}`);
    else {
      setError(data.error ?? "Could not start");
      setBusy(false);
    }
  }
  const cls =
    variant === "hero"
      ? "inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft disabled:opacity-60"
      : variant === "button"
        ? buttonClass
        : "inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline underline-offset-4 disabled:opacity-50";
  return (
    <span>
      <button onClick={start} disabled={busy} className={cls}>
        {variant !== "link" ? <Bot className="size-4" aria-hidden /> : null}
        {busy ? "Starting…" : label}
        {variant === "link" ? <ArrowRight className="size-3.5" aria-hidden /> : null}
      </button>
      {error ? <span className="mt-1 block text-xs text-rose-200">{error}</span> : null}
    </span>
  );
}
