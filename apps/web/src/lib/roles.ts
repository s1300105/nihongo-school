/**
 * Two roles: every account is a student; an admin also gets the admin pages (students, content, accounts) and
 * may go anywhere on the map at once. Data access is enforced separately by RLS.
 */
export const ROLES = ["student", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const isAdmin = (roles: readonly string[]) => roles.includes("admin");

export function rolesFromClaims(claims: Record<string, unknown> | null | undefined): Role[] {
  const raw = claims?.app_roles;
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is Role => (ROLES as readonly string[]).includes(r as string));
}
