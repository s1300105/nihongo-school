"use client";

import { useState } from "react";
import { buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";

export function ApproveForm({ id, next }: { id: string; next: string }) {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "wrong" | "approved" | "refused" | "gone">("idle");

  async function send(value: string | null) {
    setState("busy");
    const res = await fetch("/api/auth/link/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, code: value }),
    });
    const { result } = (await res.json().catch(() => ({ result: "gone" }))) as { result: typeof state };
    setState(result);
  }

  if (state === "approved" || state === "refused" || state === "gone") {
    return (
      <div className="mt-6 space-y-4">
        <p className={`rounded-lg p-4 text-sm ${state === "approved" ? "bg-green-50 text-green-800" : "bg-stone-100 text-stone-700"}`}>
          {state === "approved"
            ? "Done. The other browser will be signed in within a few seconds."
            : state === "refused"
              ? "OK. The other browser will not be signed in."
              : "That request has expired or was closed. Sign in on the other browser again if you need to."}
        </p>
        <a href={next} className={`${buttonClass} w-full`}>
          Continue here
        </a>
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(code);
        }}
        className="space-y-3"
      >
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{2}"
          maxLength={2}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="00"
          aria-label="Number shown on the other screen"
          className={`${inputClass} text-center text-3xl tracking-widest`}
        />
        {state === "wrong" ? <p className="text-sm text-red-600">That number does not match. Check the other screen and try again.</p> : null}
        <button className={`${buttonClass} w-full`} disabled={code.length !== 2 || state === "busy"}>
          Sign in the other browser
        </button>
      </form>
      <button onClick={() => send(null)} className={`${secondaryButtonClass} w-full`} disabled={state === "busy"}>
        It wasn&apos;t me
      </button>
      <a href={next} className="block text-center text-sm text-stone-500 underline">
        Skip
      </a>
    </div>
  );
}
