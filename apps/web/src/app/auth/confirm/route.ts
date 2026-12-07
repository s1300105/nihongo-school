import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// Sign-in link from the email templates ({{ .TokenHash }}). Unlike /auth/callback it does not need
// the browser that asked for the link, so it also works when the email is opened on another device.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), url.origin));
    console.error("auth confirm failed:", error.code ?? error.message);
  }
  return NextResponse.redirect(new URL("/login?error=1", url.origin));
}
