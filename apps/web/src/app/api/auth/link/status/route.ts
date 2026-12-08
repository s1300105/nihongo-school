import { NextResponse } from "next/server";
import { pollRequest } from "@/lib/server/login-links";

export const dynamic = "force-dynamic";

/** Polled by the browser that asked for the email link: signs it in once another device approves. */
export async function GET() {
  try {
    return NextResponse.json(await pollRequest(), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("login link sign-in failed:", e);
    return NextResponse.json({ status: "expired" }, { status: 500 });
  }
}
