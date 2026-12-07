import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { LINK_COOKIE, LINK_TTL_SECONDS, MAX_ATTEMPTS, newCode, parseLinkCookie, sameEmail } from "@/lib/auth/login-link";
import { safeNext } from "@/lib/safe-next";
import { adminClient } from "@/lib/server/admin";
import { createClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  secret_hash: string;
  email: string;
  code: string;
  next: string;
  device: string | null;
  created_at: string;
  expires_at: string;
  failed_attempts: number;
  approved_by: string | null;
  approved_at: string | null;
  consumed_at: string | null;
};

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const open = (r: Row) => !r.consumed_at && new Date(r.expires_at) > new Date() && r.failed_attempts < MAX_ATTEMPTS;

/** The request this browser started (from its cookie), if the secret matches. */
async function ownRequest(): Promise<Row | null> {
  const c = parseLinkCookie((await cookies()).get(LINK_COOKIE)?.value);
  if (!c) return null;
  const { data } = await adminClient().from("login_links").select("*").eq("id", c.id).maybeSingle();
  return data && data.secret_hash === hash(c.secret) ? (data as Row) : null;
}

/** Called by the asking browser just before it sends the email link. */
export async function startRequest(email: string, next: string, device: string) {
  const db = adminClient();
  const since = new Date(Date.now() - LINK_TTL_SECONDS * 1000).toISOString();
  const { count } = await db.from("login_links").select("id", { count: "exact", head: true }).eq("email", email.trim().toLowerCase()).gte("created_at", since);
  if ((count ?? 0) >= 5) return null; // the email itself is rate limited too; this keeps the table small
  const secret = randomBytes(24).toString("base64url");
  const code = newCode();
  const { data, error } = await db
    .from("login_links")
    .insert({ secret_hash: hash(secret), email: email.trim().toLowerCase(), code, next: safeNext(next), device })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  (await cookies()).set(LINK_COOKIE, `${data.id}.${secret}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: LINK_TTL_SECONDS,
  });
  return { code };
}

/**
 * Polled by the asking browser. Once the request is approved on the other device, signs this
 * browser in (as the approved user, with a one-time token the server makes) exactly once.
 */
export async function pollRequest(): Promise<{ status: "none" | "waiting" | "expired" | "signed_in"; next?: string }> {
  const row = await ownRequest();
  if (!row) return { status: "none" };
  if (row.consumed_at) return { status: "expired" };
  if (!row.approved_at) return { status: open(row) ? "waiting" : "expired" };
  const db = adminClient();
  const { data: claimed } = await db
    .from("login_links")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return { status: "expired" };
  const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email: row.email });
  if (error || !link.properties?.hashed_token) throw new Error(error?.message ?? "no token");
  if (link.user?.id !== row.approved_by) throw new Error("approver does not match the email");
  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  if (verifyError) throw new Error(verifyError.message);
  (await cookies()).delete({ name: LINK_COOKIE, path: "/api/auth" });
  return { status: "signed_in", next: row.next };
}

/**
 * For a browser that has just signed in: an open request for its email from another browser.
 * If the request came from this same browser, it is closed instead (nothing to approve).
 */
export async function pendingFor(email: string) {
  const db = adminClient();
  const mine = await ownRequest();
  if (mine && open(mine) && sameEmail(mine.email, email)) {
    await db.from("login_links").update({ consumed_at: new Date().toISOString() }).eq("id", mine.id);
  }
  const { data } = await db
    .from("login_links")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .is("approved_at", null)
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  const row = (data?.[0] as Row | undefined) ?? null;
  return row && open(row) && row.id !== mine?.id ? { id: row.id, device: row.device, createdAt: row.created_at } : null;
}

/** The signed-in phone approves (with the number shown on the other browser) or refuses a request. */
export async function decide(userId: string, email: string, id: string, code: string | null) {
  const db = adminClient();
  const { data } = await db.from("login_links").select("*").eq("id", id).maybeSingle();
  const row = data as Row | null;
  if (!row || !open(row) || row.approved_at || !sameEmail(row.email, email)) return "gone" as const;
  if (code === null) {
    await db.from("login_links").update({ expires_at: new Date().toISOString() }).eq("id", id);
    return "refused" as const;
  }
  if (code.trim() !== row.code) {
    await db.from("login_links").update({ failed_attempts: row.failed_attempts + 1 }).eq("id", id);
    return row.failed_attempts + 1 >= MAX_ATTEMPTS ? ("gone" as const) : ("wrong" as const);
  }
  await db.from("login_links").update({ approved_by: userId, approved_at: new Date().toISOString() }).eq("id", id).is("approved_at", null);
  return "approved" as const;
}
