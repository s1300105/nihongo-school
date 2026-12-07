"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartPractice({ setCode, label }: { setCode: string; label: string }) {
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
  return (
    <span>
      <button onClick={start} disabled={busy} className="text-brand underline disabled:opacity-50">
        {busy ? "Starting…" : label}
      </button>
      {error ? <span className="block text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
