import { ArrowLeft, CalendarCheck, Check, Lock, Video } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { loadPath } from "@/lib/server/path";
import { loadThisWeek } from "@/lib/student";
import { fmtLive, LessonNode, unitColor } from "../../roadmap/path-view";
import { bookLive, cancelLive } from "./actions";

type Slot = { lesson_id: string; starts_at: string; teacher_name: string; capacity: number; booked: number; same_unit: boolean };

const ERRORS: Record<string, string> = {
  full: "That time just filled up. Pick another.",
  book: "That time could not be booked. Pick another.",
  cancel: "It is too late to cancel.",
};

/** Book the Live at the end of a unit: pick a time with a teacher. Others on the same unit may join it. */
export default async function LivePage({ params, searchParams }: { params: Promise<{ unit: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ unit: unitId }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(unitId)) notFound();
  const s = await requireSession();
  const w = await loadThisWeek(s);
  const { data: info } = await s.supabase.from("units").select("rank").eq("id", unitId).maybeSingle();
  if (!info || info.rank !== w.student?.level) notFound();
  const units = await loadPath(s, { rank: info.rank as string });
  const u = units.find((x) => x.id === unitId);
  if (!u) notFound();
  const c = unitColor(u);
  const { state, booking } = u.live;
  const { data: slots } = state === "ready" ? await s.supabase.rpc("open_lives", { p_unit: unitId }) : { data: [] };

  // Times by day, in the student's time zone.
  const days = new Map<string, Slot[]>();
  for (const t of (slots ?? []) as Slot[]) {
    const day = new Date(t.starts_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: w.tz });
    days.set(day, [...(days.get(day) ?? []), t]);
  }
  const time = (at: string) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: w.tz });

  return (
    <>
      <PageHeader title="Live" />
      <section className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[var(--shadow-lift)]">
        <div className={`bg-gradient-to-br ${c.banner} p-6 text-white sm:p-8`}>
          <div className="flex items-start gap-4">
            <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-[1.5rem] bg-white/20">
              <Video className="size-8" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white/80">Unit {u.position} Live</p>
              <h2 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{u.title}</h2>
              <p className="mt-1.5 text-white/90">{u.goal}</p>
              {u.focus.length ? (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {u.focus.map((f) => (
                    <li key={f} className="jp rounded-full bg-white/20 px-2 py-0.5 text-xs leading-5 font-medium">
                      {f}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
          {/* The unit's lessons: all done opens the Live. */}
          <ol className="mt-6 flex flex-wrap items-center gap-2" aria-label="Lessons">
            {u.items.map((x) => (
              <li key={x.key} className="rounded-full bg-white p-0.5">
                <LessonNode x={x} color={c} size="sm" />
              </li>
            ))}
            <li aria-hidden className="mx-1 h-0.5 w-6 rounded bg-white/50" />
            <li className={`flex h-11 w-16 items-center justify-center rounded-2xl ${state === "locked" ? "bg-white/20" : "bg-white"} ${c.text}`}>
              {state === "done" ? <Check className="size-5" strokeWidth={3} aria-hidden /> : state === "locked" ? <Lock className="size-5 text-white" aria-hidden /> : <Video className="size-5" aria-hidden />}
            </li>
          </ol>
        </div>

        <div className="p-5 sm:p-6">
          {sp.error && ERRORS[sp.error] ? <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">{ERRORS[sp.error]}</p> : null}

          {state === "locked" ? (
            <Empty icon={Lock}>
              {u.done}/{u.items.length} lessons
            </Empty>
          ) : state === "done" && booking ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="inline-flex items-center gap-2 text-lg font-semibold text-emerald-700">
                <Check className="size-5" strokeWidth={3} aria-hidden /> {fmtLive(booking.startsAt, w.tz)}
              </p>
              <Link href={`/review?live=${booking.lessonId}`} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong">
                Review
              </Link>
            </div>
          ) : state === "booked" && booking ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-2 text-xl font-bold text-stone-900">
                  <CalendarCheck className={`size-6 ${c.text}`} aria-hidden /> {fmtLive(booking.startsAt, w.tz)}
                </p>
                {booking.teacher ? <p className="mt-1 text-stone-600">{booking.teacher}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                {booking.meetingUrl ? (
                  <a href={booking.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong">
                    <Video className="size-4" aria-hidden /> Join
                  </a>
                ) : null}
                {new Date(booking.startsAt).getTime() - Date.now() > 3 * 3_600_000 ? (
                  <form action={cancelLive}>
                    <input type="hidden" name="unitId" value={u.id} />
                    <input type="hidden" name="lessonId" value={booking.lessonId} />
                    <button className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50">Cancel</button>
                  </form>
                ) : null}
              </div>
            </div>
          ) : days.size ? (
            <div className="space-y-6">
              {[...days].map(([day, list]) => (
                <section key={day} aria-label={day}>
                  <h3 className="mb-2 text-sm font-semibold text-stone-500">{day}</h3>
                  <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((t) => (
                      <li key={t.lesson_id}>
                        <form action={bookLive}>
                          <input type="hidden" name="unitId" value={u.id} />
                          <input type="hidden" name="lessonId" value={t.lesson_id} />
                          <button
                            className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-3 text-left transition hover:shadow-[var(--shadow-lift)] ${
                              t.same_unit ? `border-transparent ring-2 ${c.ring}` : "border-stone-200 hover:border-stone-300"
                            }`}
                          >
                            <span className="text-xl font-bold tabular-nums text-stone-900">{time(t.starts_at)}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-stone-800">{t.teacher_name}</span>
                              <Seats taken={t.booked} of={t.capacity} color={c.node} />
                            </span>
                            <span className={`rounded-lg px-2.5 py-1 text-sm font-semibold text-white ${c.node}`}>Book</span>
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <Empty icon={CalendarCheck}>No times yet. New ones come every week.</Empty>
          )}
        </div>
      </section>
      <Link href="/home" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> Home
      </Link>
    </>
  );
}

/** Seats as dots: filled ones are taken by classmates on the same unit. */
function Seats({ taken, of, color }: { taken: number; of: number; color: string }) {
  return (
    <span className="mt-1 flex gap-1" aria-label={`${taken} of ${of} seats taken`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`size-2 rounded-full ${i < taken ? color : "bg-stone-200"}`} />
      ))}
    </span>
  );
}
