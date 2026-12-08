import { NextResponse } from "next/server";
import { z } from "zod";
import { describeDevice } from "@/lib/auth/login-link";
import { startRequest } from "@/lib/server/login-links";

const Body = z.object({ email: z.string().email().max(320), next: z.string().max(500).default("/home") });

/** The browser asking for an email link registers itself, so another device can sign it in. */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    const started = await startRequest(parsed.data.email, parsed.data.next, describeDevice(request.headers.get("user-agent")));
    return NextResponse.json(started ?? { code: null });
  } catch (e) {
    console.error("login link request failed:", e);
    return NextResponse.json({ code: null });
  }
}
