import { NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// OAuth (Google) return path: exchanges the code using the verifier cookie set by this browser.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), url.origin));
    console.error("auth callback failed:", error.code ?? error.message);
  } else {
    console.error("auth callback failed: no code", url.searchParams.get("error_code") ?? "");
  }
  return NextResponse.redirect(new URL("/login?error=1", url.origin));
}
