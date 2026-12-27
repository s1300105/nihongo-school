import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { placeStops } from "../journey";
import { adminCode } from "../server/admin-code";

vi.mock("server-only", () => ({}));

const SRC = path.join(__dirname, "../..");
const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

/** The short names of lessons (n5-2-1-2) are the admins': no student may see one (the user, 2026-12-26). */
describe("the short names of lessons, kept from students", () => {
  const place = { rank: "n5", town: { number: 2 }, number: 1, practice: 7 };

  it("are given to an admin only", () => {
    expect([adminCode({ roles: ["admin"] }, place), adminCode({ roles: ["student", "admin"] }, place, 3)]).toEqual(["n5-2-1", "n5-2-1-10"]);
    expect([adminCode({ roles: ["student"] }, place), adminCode({ roles: ["student"] }, place, 3), adminCode({ roles: [] }, place, 3)]).toEqual([null, null, null]);
  });

  it("are not in the map's lessons unless asked for, even where every lesson is open", () => {
    const p = { id: "p", rank: "n5", seq: 1, town: 2, number: 1, name: "", hasContent: true, practice: 7, done: [] };
    const codes = (opts: Parameters<typeof placeStops>[2]) => placeStops([p], p, opts).flatMap((x) => x.lessons.map((l) => l.code));
    expect(codes({}).concat(codes({ openAll: true })).filter((c) => c !== null)).toEqual([]);
    expect(codes({ openAll: true, codes: true })).toContain("n5-2-1-10");
  });

  // A new file here can put a code before a student: give it one from adminCode (or keep it under /admin), then add it.
  it("are made and shown only in the files known to keep them from students", () => {
    const using = (what: RegExp) => sources.filter((f) => what.test(readFileSync(path.join(SRC, f), "utf8")) && !f.startsWith("app/(student)/admin/")).sort();
    expect(using(/lesson\/code"|\.\/code"/)).toEqual([
      "lib/admin-names.ts", // (the admins' list of names)
      "lib/journey.ts", // (the map's, with `codes`)
      "lib/server/admin-audio.ts",
      "lib/server/admin-code.ts",
      "lib/server/admin-pages.ts",
      "lib/syllabus/content.ts", // (what the check of the content says)
      "lib/syllabus/offline.ts",
      "lib/town-audio.ts", // (the admins' list of recordings)
    ]);
    expect(using(/lesson-code"/)).toEqual(["app/(play)/call/[id]/page.tsx", "app/(play)/meet/[id]/page.tsx", "app/(play)/place/[id]/page.tsx", "components/journey/map.tsx"]);
    expect(using(/admin-pages"|admin-audio"|admin-names"|town-audio"/).filter((f) => !/^lib\/(server\/admin-|admin-|find-names|listening|town-audio)/.test(f))).toEqual([]);
    expect(using(/codes: /).filter((f) => f.startsWith("app/"))).toEqual(["app/(student)/home/page.tsx"]);
    expect(readFileSync(path.join(SRC, "app/(student)/home/page.tsx"), "utf8")).toContain("codes: isAdmin(s.roles)");
  });
});
