import { NextResponse } from "next/server";
import { pendingFor } from "@/lib/server/login-links";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** For a browser that has just signed in: is another browser waiting to be signed in too? */
export async function GET() {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user?.email) return NextResponse.json({ pending: null });
  return NextResponse.json({ pending: await pendingFor(data.user.email) }, { headers: { "cache-control": "no-store" } });
}
