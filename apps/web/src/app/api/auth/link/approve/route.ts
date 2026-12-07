import { NextResponse } from "next/server";
import { z } from "zod";
import { decide } from "@/lib/server/login-links";
import { createClient } from "@/lib/supabase/server";

const Body = z.object({ id: z.string().uuid(), code: z.string().max(4).nullable() });

/** The signed-in device approves another browser's sign-in (code) or refuses it (code null). */
export async function POST(request: Request) {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user?.email) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  return NextResponse.json({ result: await decide(data.user.id, data.user.email, parsed.data.id, parsed.data.code) });
}
