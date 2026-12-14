import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isAdmin, type Role, rolesFromClaims } from "@/lib/roles";

export type Session = {
  userId: string;
  roles: Role[];
  supabase: Awaited<ReturnType<typeof createClient>>;
};

/** The signed-in user and their roles (from the JWT's app_roles claim), or null. Read once per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  if (!claims?.sub) return null;
  let roles = rolesFromClaims(claims);
  if (roles.length === 0) {
    // The access token hook is not enabled (e.g. local development): read roles from the table.
    const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", claims.sub as string);
    roles = (rows ?? []).map((r) => r.role as Role);
  }
  return { userId: claims.sub as string, roles, supabase };
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

/** The signed-in admin; anyone else goes home. */
export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (!isAdmin(s.roles)) redirect("/home");
  return s;
}
