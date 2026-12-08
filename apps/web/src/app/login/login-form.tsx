"use client";

import { useEffect, useState } from "react";
import { buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { createClient, createLinkSender } from "@/lib/supabase/browser";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [code, setCode] = useState<string | null>(null);
  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    // Register this browser first, so it can be signed in when the link is opened on another device.
    const started = await fetch("/api/auth/link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, next }),
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ code: string | null }>) : { code: null }))
      .catch(() => ({ code: null }));
    setCode(started.code);
    const { error } = await createLinkSender().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    setState(error ? "error" : "sent");
  }

  async function google() {
    await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
  }

  // While the link is out, check whether another device has signed this browser in.
  useEffect(() => {
    if (state !== "sent" || !code) return;
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > 15 * 60_000) return clearInterval(timer);
      const r = await fetch("/api/auth/link/status", { cache: "no-store" }).catch(() => null);
      const body = r?.ok ? ((await r.json()) as { status: string; next?: string }) : null;
      if (body?.status === "signed_in") {
        clearInterval(timer);
        window.location.replace(body.next ?? next);
      } else if (body?.status === "expired" || body?.status === "none") clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [state, code, next]);

  if (state === "sent") {
    return (
      <div className="mt-6 space-y-4">
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800">Check your inbox for the sign-in link.</p>
        {code ? (
          <div className="rounded-lg border border-stone-200 p-4 text-center text-sm text-stone-700">
            <p>Opening the email on your phone? After you tap the link there, enter this number on the phone and this browser will sign in too.</p>
            <p className="mt-3 text-4xl font-bold tracking-widest text-stone-900" data-testid="link-code">
              {code}
            </p>
            <p className="mt-2 text-xs text-stone-500">Waiting… (valid for 15 minutes)</p>
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-4">
      <form onSubmit={sendLink} className="space-y-3">
        <input
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        <button className={`${buttonClass} w-full`} disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Email me a link"}
        </button>
        {state === "error" ? <p className="text-sm text-red-600">Could not send the link. Please try again.</p> : null}
      </form>
      <button onClick={google} className={`${secondaryButtonClass} w-full`}>
        Continue with Google
      </button>
    </div>
  );
}
