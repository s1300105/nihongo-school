import "server-only";
import type { Session } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import type { BuiltCall, Caller } from "@/lib/syllabus/content";
import { loadPlaceLesson } from "./places";

/** Whether the student has finished a place (its third lesson), which opens the place's phone call. */
async function placeDone(s: Session, placeId: string) {
  const { count } = await s.supabase
    .from("place_runs")
    .select("id", { count: "exact", head: true })
    .eq("student_id", s.userId)
    .eq("place_id", placeId)
    .eq("lesson", 3)
    .not("finished_at", "is", null);
  return (count ?? 0) > 0;
}

/** A place's phone call (or, with `kind` "meet", the yokai met on the road after it), ready to play, with how its
 * Japanese is shown (kana not learned yet in romaji) and the words to tap. Null when the place has none, or the student
 * has not finished the place (an admin may always listen). */
export async function loadCall(s: Session, placeId: string, kind: Talk = "call") {
  const admin = isAdmin(s.roles);
  if (!admin && !(await placeDone(s, placeId))) return null;
  const loaded = await loadPlaceLesson(s, placeId, 3);
  const talk = kind === "call" ? loaded?.call : loaded?.meet;
  if (!loaded || !talk) return null;
  const exit = loaded.place.syllabus_towns.map ? `/home?town=${loaded.place.syllabus_towns.map}` : "/home";
  return { call: talk as BuiltCall, place: { id: placeId, name: loaded.place.scene_en }, gate: loaded.gate, glossary: loaded.glossary, exit, preview: admin };
}

/** A phone call, or a yokai met on the road (the same talk, face to face). */
export type Talk = "call" | "meet";
export type CallEntry = { placeId: string; from: Caller; about: string; place: string; seq: number; open: boolean; done: boolean };

/** Every place with a phone call (or a meeting), in order: open once the place is done, done once the student has
 * finished it. */
export async function listCalls(s: Session, kind: Talk = "call"): Promise<CallEntry[]> {
  const [{ data: rows }, { data: runs }, { data: calls }] = await Promise.all([
    s.supabase.from("syllabus_content").select(`place_id, call:content->${kind}, syllabus_places!inner(seq, scene_en)`).not(`content->${kind}`, "is", null),
    s.supabase.from("place_runs").select("place_id").eq("student_id", s.userId).eq("lesson", 3).not("finished_at", "is", null),
    s.supabase.from(kind === "call" ? "call_runs" : "meet_runs").select("place_id").eq("student_id", s.userId),
  ]);
  type Row = { place_id: string; call: BuiltCall | null; syllabus_places: { seq: number; scene_en: string } | { seq: number; scene_en: string }[] };
  const finished = new Set((runs ?? []).map((r) => r.place_id));
  const called = new Set((calls ?? []).map((r) => r.place_id));
  return ((rows ?? []) as unknown as Row[])
    .flatMap((r) => {
      const p = Array.isArray(r.syllabus_places) ? r.syllabus_places[0] : r.syllabus_places;
      if (!r.call || !p) return [];
      return [{ placeId: r.place_id, from: r.call.from, about: r.call.about, place: p.scene_en, seq: p.seq, open: finished.has(r.place_id), done: called.has(r.place_id) }];
    })
    .sort((a, b) => a.seq - b.seq);
}

/** The yokai waiting on the road in a town: the first of its places that is done and has a meeting the student has not
 * had yet. The map stops the next walk halfway for it. */
export async function pendingMeet(s: Session, placeIds: string[], opts: { any?: boolean } = {}): Promise<CallEntry | null> {
  if (!placeIds.length) return null;
  const meets = await listCalls(s, "meet");
  // (`any`: an admin trying it out meets the town's first yokai, whatever they have done)
  return meets.find((m) => placeIds.includes(m.placeId) && (opts.any || (m.open && !m.done))) ?? null;
}

/** What a call is about, for a line under the caller's name ("Tanuki calls: the shop is open!" → "The shop is open!"). */
export function aboutLine(c: Pick<CallEntry, "about">) {
  const m = c.about.match(/^\S+ calls: (.)(.*)$/);
  return m ? m[1].toUpperCase() + m[2] : c.about;
}
