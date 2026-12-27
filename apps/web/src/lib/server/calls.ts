import "server-only";
import type { Session } from "@/lib/auth";
import { byRankAndSeq } from "@/lib/journey";
import { isAdmin } from "@/lib/roles";
import type { BuiltCall, Caller } from "@/lib/syllabus/content";
import { adminCode } from "./admin-code";
import { loadPlaceLesson } from "./places";
import { allRows, must } from "./rows";
import { placeTalks } from "./syllabus";
import { walkedRank } from "./walking";

/** Whether the student has finished a place (its third lesson), which opens the place's phone call. */
async function placeDone(s: Session, placeId: string) {
  const { count } = await must(
    s.supabase
      .from("place_runs")
      .select("id", { count: "exact", head: true })
      .eq("student_id", s.userId)
      .eq("place_id", placeId)
      .eq("lesson", 3)
      .not("finished_at", "is", null),
  );
  return (count ?? 0) > 0;
}

/** A place's phone call (or, with `kind` "meet", the yokai met on the road after it), ready to play, with how its
 * Japanese is shown (kana not learned yet in romaji) and the words to tap. Null when the place has none, or the student
 * has not finished the place (an admin may always listen). `open`: the place is known to be finished. `first`: the
 * student has not talked with this yokai yet, so it is introduced in a line (docs/ゲームと学び方.md, 妖怪の紹介). */
export async function loadCall(s: Session, placeId: string, kind: Talk = "call", opts: { open?: boolean } = {}) {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(placeId)) return null; // (an address made up)
  const admin = isAdmin(s.roles);
  const [done, loaded, talked] = await Promise.all([admin || opts.open || placeDone(s, placeId), loadPlaceLesson(s, placeId, 3), talkedWith(s)]);
  if (!done) return null;
  const talk = kind === "call" ? loaded?.call : loaded?.meet;
  if (!loaded || !talk) return null;
  const exit = loaded.place.town.map ? `/home?town=${loaded.place.town.map}` : "/home";
  return { call: talk as BuiltCall, first: !talked.has(talk.from), gate: loaded.gate, glossary: loaded.glossary, exit, preview: admin, code: adminCode(s, loaded.place) };
}

/** Everyone the student has finished a talk with, on the phone or on the road. */
async function talkedWith(s: Session): Promise<Set<Caller>> {
  const of = async (kind: Talk) => {
    const [talks, { data: runs }] = await Promise.all([placeTalks(s, kind), must(s.supabase.from(kind === "call" ? "call_runs" : "meet_runs").select("place_id").eq("student_id", s.userId))]);
    const had = new Set((runs ?? []).map((r) => r.place_id));
    return talks.filter((t) => had.has(t.placeId)).map((t) => t.call.from);
  };
  return new Set((await Promise.all([of("call"), of("meet")])).flat());
}

/** A phone call, or a yokai met on the road (the same talk, face to face). */
export type Talk = "call" | "meet";
export type CallEntry = { placeId: string; from: Caller; about: string; town: string; rank: string; seq: number; open: boolean; done: boolean };

/** Every place with a phone call (or a meeting), in order: open once the place is done, done once the student has
 * finished it. */
export async function listCalls(s: Session, kind: Talk = "call"): Promise<CallEntry[]> {
  const [talks, { data: runs }, { data: calls }] = await Promise.all([
    placeTalks(s, kind),
    allRows<{ place_id: string }>((from, to) =>
      s.supabase.from("place_runs").select("place_id").eq("student_id", s.userId).eq("lesson", 3).not("finished_at", "is", null).order("id").range(from, to),
    ),
    must(s.supabase.from(kind === "call" ? "call_runs" : "meet_runs").select("place_id").eq("student_id", s.userId)),
  ]);
  const finished = new Set((runs ?? []).map((r) => r.place_id));
  const called = new Set((calls ?? []).map((r) => r.place_id));
  return talks
    .map((t) => ({ placeId: t.placeId, from: t.call.from, about: t.call.about, town: t.town, rank: t.rank, seq: t.seq, open: finished.has(t.placeId), done: called.has(t.placeId) }))
    .sort(byRankAndSeq);
}

/** The next phone call to open: the first not open yet in the region the student walks (one who started at N4 is not
 * told of the calls in N5's towns), or null once they are all open. `calls`: listCalls(s). */
export async function nextCall(s: Session, calls: readonly CallEntry[]): Promise<CallEntry | null> {
  const walking = await walkedRank(s, calls);
  return calls.find((c) => !c.open && c.rank === walking) ?? null;
}

/** The yokai waiting on the road in a town: the first of its places that is done and has a meeting the student has not
 * had yet (`meets`: listCalls(s, "meet")). The map stops the next walk halfway for it. */
export function pendingMeet(meets: readonly CallEntry[], placeIds: readonly string[], opts: { any?: boolean } = {}): CallEntry | null {
  // (`any`: an admin trying it out meets the town's first yokai, whatever they have done)
  return meets.find((m) => placeIds.includes(m.placeId) && (opts.any || (m.open && !m.done))) ?? null;
}

/** What a call is about, for a line under the caller's name ("Tanuki calls: the shop is open!" → "The shop is open!"). */
export function aboutLine(c: Pick<CallEntry, "about">) {
  const m = c.about.match(/^\S+ calls: (.)(.*)$/);
  return m ? m[1].toUpperCase() + m[2] : c.about;
}
