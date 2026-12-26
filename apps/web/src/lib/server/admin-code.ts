import "server-only";
import type { Session } from "@/lib/auth";
import { lessonCode, placeCode } from "@/lib/lesson/code";
import { isAdmin } from "@/lib/roles";
import type { SyllabusPlace } from "./syllabus";

/** The short name of a place, or of a lesson there, to show on a screen students have too: null for anyone but an admin.
 * Students never get to see one, nor is it sent to them (the user, 2026-12-26; lesson/code-admin-only.test.ts). */
export function adminCode(s: Pick<Session, "roles">, place: Pick<SyllabusPlace, "rank" | "number" | "practice"> & { town: { number: number } }, lesson?: number): string | null {
  if (!isAdmin(s.roles)) return null;
  const code = placeCode(place.rank, place.town.number, place.number);
  return lesson === undefined ? code : lessonCode(code, lesson, place.practice);
}
