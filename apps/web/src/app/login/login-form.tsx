"use client";

import { Mail, MailCheck, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { APP_SCHEME, inNativeApp, nativePlugin } from "@/lib/native";
import { createClient, createLinkSender } from "@/lib/supabase/browser";

export function LoginForm({ next, native = false }: { next: string; native?: boolean }) {
  // App Review 4.8: an app that offers Google sign-in must also offer Sign in with Apple. Until the
  // Apple provider is set up, the iOS app offers only the email link.
  const apple = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === "1";
  const showGoogle = !native || apple;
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

  async function oauth(provider: "google" | "apple") {
    const browser = nativePlugin("Browser");
    if (inNativeApp() && browser) {
      // In the iOS app, Google refuses to sign in inside the app's web view. Sign in on Apple's
      // browser sheet instead; it comes back to the app's URL scheme, and the listener below hands
      // the code to /auth/callback here, where this web view's cookie holds the PKCE verifier.
      const { data } = await createClient().auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${APP_SCHEME}://auth/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true },
      });
      if (data?.url) await browser.open({ url: data.url, presentationStyle: "popover" });
      return;
    }
    await createClient().auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } });
  }
  const google = () => oauth("google");
  // Sign in with Apple: the App Store asks for it next to Google (guideline 4.8). Shown once the Apple
  // provider is set up in Supabase Auth and NEXT_PUBLIC_APPLE_SIGN_IN=1 is set.
  const signInWithApple = () => oauth("apple");

  // iOS app: the browser sheet opens nihongoschool://auth/callback?code=…; finish signing in here.
  useEffect(() => {
    const app = nativePlugin("App");
    if (!app) return;
    let handle: { remove(): Promise<void> } | null = null;
    let gone = false;
    // The bridge returns the handle itself (not a promise); Promise.resolve takes either.
    void Promise.resolve(
      app.addListener("appUrlOpen", ({ url }) => {
        if (!url.startsWith(`${APP_SCHEME}://auth/callback`)) return;
        void nativePlugin("Browser")?.close().catch(() => {});
        window.location.replace(`/auth/callback${new URL(url).search}`);
      }),
    ).then((h) => (gone ? void h.remove() : (handle = h)));
    return () => {
      gone = true;
      void handle?.remove();
    };
  }, []);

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
        <div className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <MailCheck className="size-5 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <p className="font-semibold">Check your inbox</p>
            <p className="mt-0.5 text-emerald-800">{email}</p>
          </div>
        </div>
        {code ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-5 text-center text-sm text-stone-600 shadow-[var(--shadow-card)]">
            <p className="inline-flex items-center gap-2 font-medium text-stone-800">
              <Smartphone className="size-4" aria-hidden /> On your phone? Enter this there
            </p>
            <p className="mx-auto mt-4 w-fit rounded-2xl bg-stone-100 px-6 py-3 font-mono text-4xl font-bold tracking-[0.3em] text-stone-900" data-testid="link-code">
              {code}
            </p>
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-stone-500">
              <span className="size-2 animate-pulse rounded-full bg-brand" aria-hidden /> Waiting…
            </p>
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <div className="mt-8 space-y-4">
      <form onSubmit={sendLink} className="space-y-3">
        <label htmlFor="email" className="text-sm font-medium text-stone-700">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        <button className={`${buttonClass} w-full py-3`} disabled={state === "sending"}>
          <Mail className="size-4" aria-hidden />
          {state === "sending" ? "Sending…" : "Email me a link"}
        </button>
        {state === "error" ? <p className="text-sm text-red-600">Could not send the link. Please try again.</p> : null}
      </form>
      {showGoogle || apple ? (
      <div className="flex items-center gap-3 text-xs text-stone-400">
        <span className="h-px flex-1 bg-stone-200" /> or <span className="h-px flex-1 bg-stone-200" />
      </div>
      ) : null}
      {showGoogle ? (
      <button onClick={google} className={`${secondaryButtonClass} w-full py-3`}>
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
          <path fill="#EA4335" d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z" />
        </svg>
        Continue with Google
      </button>
      ) : null}
      {apple ? (
        <button onClick={signInWithApple} className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3 text-sm font-semibold text-white hover:bg-stone-800">
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden fill="currentColor">
            <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1ZM13.9 4.9c.7-.8 1.2-2 1-3.2-1 .1-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4Z" />
          </svg>
          Continue with Apple
        </button>
      ) : null}
    </div>
  );
}
