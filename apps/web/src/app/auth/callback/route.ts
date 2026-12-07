import { NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// Return path for sign-in.
// - Google (PKCE): exchanges the code using the verifier cookie set by this browser.
// - Email link (implicit): the session is in the URL fragment, which only the browser can read.
//   Redirecting keeps the fragment, so /auth/finish picks it up.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    console.error("auth callback failed:", error.code ?? error.message);
    return NextResponse.redirect(new URL("/login?error=1", url.origin));
  }
  const errorCode = url.searchParams.get("error_code") ?? url.searchParams.get("error");
  if (errorCode) {
    console.error("auth callback failed:", errorCode);
    return NextResponse.redirect(new URL("/login?error=1", url.origin));
  }
  return NextResponse.redirect(new URL(`/auth/finish?next=${encodeURIComponent(next)}`, url.origin));
}
