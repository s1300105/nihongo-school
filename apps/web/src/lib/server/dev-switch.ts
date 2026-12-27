import "server-only";
import type { DevAccounts } from "@/lib/dev-switch";
import { isAdmin, type Role } from "@/lib/roles";
import { adminClient } from "@/lib/server/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Development only: with DEV_SWITCH=1 there is no sign-in form. Anyone who opens the app picks an
 * account (a student or an admin) and is signed in as it at once, and can switch at any time.
 * It is on in production only for the trial period, while every account is a test one. Remove the
 * whole feature before the service opens to real students (see AGENTS.md).
 */
export const devSwitchOn = () => process.env.DEV_SWITCH === "1";

type Row = { id: string; display_name: string; user_roles: { role: Role }[]; students: { level: string | null } | { level: string | null }[] | null };

/**
 * The accounts to switch to, by seat: students who are only students, and admins. A seat with no such
 * account takes anyone who has the role.
 */
export async function devAccounts(): Promise<DevAccounts> {
  const { data } = await adminClient().from("profiles").select("id, display_name, user_roles(role), students(level)").order("display_name");
  const rows = (data ?? []) as unknown as Row[];
  const has = (r: Row, role: Role) => r.user_roles.some((x) => x.role === role);
  const roles = (r: Row) => r.user_roles.map((x) => x.role);
  const rank = (r: Row) => (Array.isArray(r.students) ? r.students[0] : r.students)?.level ?? null;
  const pick = (all: Row[], best: Row[]) => (best.length ? best : all).map((r) => ({ id: r.id, name: r.display_name || "—", rank: rank(r) }));
  const students = rows.filter((r) => has(r, "student"));
  const admins = rows.filter((r) => has(r, "admin"));
  return {
    student: pick(
      students,
      students.filter((r) => !isAdmin(roles(r))),
    ),
    admin: pick(admins, admins),
  };
}

/** Signs this browser in as the account, which must be one of devAccounts(). */
export async function devSignIn(userId: string) {
  if (!devSwitchOn()) throw new Error("DEV_SWITCH is off");
  const all = await devAccounts();
  if (![...all.student, ...all.admin].some((a) => a.id === userId)) throw new Error("not a switchable account");
  const db = adminClient();
  const { data: u, error } = await db.auth.admin.getUserById(userId);
  if (error || !u.user?.email) throw new Error(error?.message ?? "no email");
  const supabase = await createClient();
  // (a link stops working when another is made for the same account: two taps, or two people picking it at once. So once more)
  for (let again = true; ; again = false) {
    const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: "magiclink", email: u.user.email });
    if (linkError || !link.properties?.hashed_token) throw new Error(linkError?.message ?? "no token");
    const { error: verifyError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
    if (!verifyError) return;
    if (!again || verifyError.code !== "otp_expired") throw new Error(verifyError.message);
  }
}
