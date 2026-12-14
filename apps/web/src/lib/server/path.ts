import "server-only";
import type { Session } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";

/** An admin can visit every town, place and lesson at once, to check them. Students unlock them in order, by
 * finishing what comes before. */
export const openAllFor = (s: Session) => isAdmin(s.roles);
