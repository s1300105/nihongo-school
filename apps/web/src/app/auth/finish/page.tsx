"use client";

import { useEffect } from "react";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/browser";

// Finishes an email-link sign-in: the link puts the session in the URL fragment.
export default function FinishSignIn() {
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    // Keep the tokens out of the address bar and history.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    const accessToken = fragment.get("access_token");
    const refreshToken = fragment.get("refresh_token");
    if (!accessToken || !refreshToken) {
      console.error("sign-in link failed:", fragment.get("error_code") ?? fragment.get("error") ?? "no session in link");
      window.location.replace("/login?error=1");
      return;
    }
    createClient()
      .auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error }) => {
        if (error) console.error("sign-in link failed:", error.code ?? error.message);
        window.location.replace(error ? "/login?error=1" : next);
      });
  }, []);
  return (
    <main className="mx-auto max-w-sm px-6 py-24 text-sm text-stone-600">
      <p>Signing you in…</p>
    </main>
  );
}
