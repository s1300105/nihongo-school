export const ROLES = ["student", "teacher", "lead_teacher", "content_creator", "support", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: Role[] = ["teacher", "lead_teacher", "content_creator", "support", "admin"];

/** Which staff areas each role may open. Data access is enforced separately by RLS. */
export const AREA_ROLES: Record<string, Role[]> = {
  teach: ["teacher", "lead_teacher", "admin"],
  lead: ["lead_teacher", "admin"],
  studio: ["content_creator", "lead_teacher", "admin"],
  support: ["support", "admin"],
  admin: ["admin"],
};

export function canOpen(area: string, roles: readonly string[]): boolean {
  const allowed = AREA_ROLES[area];
  return !!allowed && roles.some((r) => (allowed as string[]).includes(r));
}

export function isStaff(roles: readonly string[]): boolean {
  return roles.some((r) => (STAFF_ROLES as string[]).includes(r));
}

export function rolesFromClaims(claims: Record<string, unknown> | null | undefined): Role[] {
  const raw = claims?.app_roles;
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is Role => (ROLES as readonly string[]).includes(r as string));
}
