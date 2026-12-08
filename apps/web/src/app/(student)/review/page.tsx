import { BookOpenCheck, PenLine, SpellCheck, TextCursorInput, ThumbsUp, Video } from "lucide-react";
import Link from "next/link";
import { buttonClass, Empty, inputClass, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { drillOpen } from "@/lib/review-queue";
import { fallbackPack, type ReviewPack, type SetExpression } from "@/lib/review-pack";
import { adminClient } from "@/lib/server/admin";
import { RANKS, rankName } from "@/lib/rank";
import { loadPath } from "@/lib/server/path";
import { loadThisWeek } from "@/lib/student";
import { isWeekend } from "@/lib/week";
import { LessonNode, unitColor } from "../roadmap/path-view";
import { submitDiary } from "./actions";
import { DrillForm } from "./drill-form";
import { LessonReview, type Mistake, type Phrase, type TeacherCard } from "./lesson-review";
import { LiveReview } from "./live-review";
import { ReviewPicker } from "./review-picker";

type Mode = "review" | "fix" | "cloze" | "diary";
type Correction = { corrected_text: string; corrections: { said: string; correct: string; note_en: string }[]; good_points_en?: string[] };
type CardRow = { id: string; kind: string; expression_position: number | null; front: string; back: string; picked_by: string | null; pick_note: string | null };
type Detail = { card_id: string; said: string; correct: string; type: string; note_en: string; checked_by: string | null; made_at: string };

/**
 * Review, one lesson at a time: phrases with more examples and related words, the grammar point, the
 * teacher's corrections, a quiz and the results. It opens on the lesson done last; the row of lessons
 * at the bottom switches to another.
 */
export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ lesson?: string; live?: string; mode?: string; rank?: string; unit?: string }> }) {
  const sp = await searchParams;
  const s = await requireSession();
  const w = await loadThisWeek(s);
  if (sp.live) return <LiveReview s={s} tz={w.tz} lessonId={sp.live} mode={sp.mode} />;
  const rank = w.student?.level ?? "n5";
  const now = new Date();
  const [{ data: mine }, { data: drills }, { data: diary }] = await Promise.all([
    s.supabase.from("cards").select("set_id, due_at").eq("student_id", s.userId).not("set_id", "is", null).limit(5000),
    s.supabase.from("drills").select("id, kind, items, available_from, set_id").is("completed_at", null),
    s.supabase.from("diary_entries").select("id, text, correction, created_at").order("created_at", { ascending: false }).limit(3),
  ]);

  // Cards per set.
  const count = new Map<string, { total: number; due: number }>();
  for (const c of mine ?? []) {
    const v = count.get(c.set_id as string) ?? { total: 0, due: 0 };
    v.total++;
    if (new Date(c.due_at as string) <= now) v.due++;
    count.set(c.set_id as string, v);
  }
  // Ranks the student has been through (and the current one); each rank's path, loaded once.
  const doneRanks = RANKS.slice(0, RANKS.indexOf(rank as (typeof RANKS)[number]) + 1) as string[];
  const paths = new Map<string, ReturnType<typeof loadPath>>();
  const pathFor = (r: string) => {
    if (!paths.has(r)) paths.set(r, loadPath(s, { rank: r }));
    return paths.get(r)!;
  };
  const withCards = (units: Awaited<ReturnType<typeof loadPath>>) =>
    units.flatMap((u) => u.items.map((x) => ({ x, u }))).filter(({ x }) => x.set && count.has(x.set.id));

  // The lesson to review: the one asked for, else the last one the student worked on at the current rank.
  const current = withCards(await pathFor(rank));
  const last = current.filter(({ x }) => x.doneCount > 0).at(-1) ?? current.at(-1);
  let chosen = sp.lesson ? current.find(({ x }) => x.set!.code === sp.lesson) : undefined;
  let chosenRank = rank;
  if (sp.lesson && !chosen) {
    const { data: asked } = await s.supabase.from("sets").select("level").eq("code", sp.lesson).maybeSingle();
    if (asked && doneRanks.includes(asked.level)) {
      chosen = withCards(await pathFor(asked.level)).find(({ x }) => x.set!.code === sp.lesson);
      if (chosen) chosenRank = asked.level;
    }
  }
  chosen ??= last ?? undefined;

  if (!chosen) {
    return (
      <>
        <PageHeader title="Review" />
        <Empty icon={BookOpenCheck}>Your first lesson&apos;s review opens after the lesson.</Empty>
      </>
    );
  }
  const set = chosen.x.set!;
  // The "other lessons" row: a rank and a unit, chosen in the menus.
  const pickRank = sp.rank && doneRanks.includes(sp.rank) ? sp.rank : chosenRank;
  const pickUnits = await pathFor(pickRank);
  const unitHas = (u: (typeof pickUnits)[number]) => u.items.some((x) => x.set && count.has(x.set.id));
  const pickUnit =
    pickUnits.find((u) => u.id === sp.unit) ??
    (pickRank === chosenRank ? pickUnits.find((u) => u.id === chosen.u.id) : undefined) ??
    pickUnits.find(unitHas) ??
    pickUnits[0];
  const lessons = (pickUnit?.items ?? []).filter((x) => x.set && count.has(x.set.id)).map((x) => ({ x, u: pickUnit! }));
  const [{ data: exprs }, { data: grammar }, { data: packRow }, { data: cardRows }] = await Promise.all([
    s.supabase.from("set_expressions").select("position, expression, reading, meaning_en, example_ja, example_en").eq("set_id", set.id).order("position"),
    s.supabase.from("set_grammar").select("pattern, explanation_en, examples").eq("set_id", set.id).maybeSingle(),
    s.supabase.from("review_packs").select("content").eq("set_id", set.id).maybeSingle(),
    s.supabase.from("cards").select("id, kind, expression_position, front, back, picked_by, pick_note").eq("student_id", s.userId).eq("set_id", set.id),
  ]);
  const cards = (cardRows ?? []) as CardRow[];
  const mistakeCards = cards.filter((c) => c.kind === "mistake").map((c) => c.id);
  const [{ data: details }, audio] = await Promise.all([
    mistakeCards.length ? s.supabase.rpc("review_card_details", { p_cards: mistakeCards }) : Promise.resolve({ data: [] }),
    signedAudio(set.code, (exprs ?? []).length),
  ]);

  const setExprs = (exprs ?? []) as SetExpression[];
  const pack = (packRow?.content as ReviewPack | undefined) ?? null;
  const fallback = fallbackPack(setExprs);
  const extra = new Map((pack?.expressions ?? []).map((e) => [e.position, e]));
  const phrases: Phrase[] = setExprs
    .map((e) => {
      const card = cards.find((c) => c.kind === "expression" && c.expression_position === e.position);
      return {
        ...e,
        audio: audio[`expr-${e.position}`],
        exampleAudio: audio[`example-${e.position}`],
        cardId: card?.id,
        picked: !!card?.picked_by,
        pick: card?.picked_by ? card.pick_note : null,
        extra: extra.get(e.position),
      };
    })
    // The teacher's picks first.
    .sort((a, b) => Number(b.picked) - Number(a.picked) || a.position - b.position);
  const mistakes: Mistake[] = ((details ?? []) as Detail[]).map((d) => ({
    cardId: d.card_id,
    said: d.said,
    correct: d.correct,
    type: d.type,
    note: d.note_en,
    by: d.checked_by,
    at: d.made_at,
  }));
  const teacherCards: TeacherCard[] = cards.filter((c) => c.kind === "note").map((c) => ({ cardId: c.id, front: c.front, back: c.back, note: c.pick_note }));

  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: w.tz }).format(now);
  const open = (drills ?? []).filter((d) => d.set_id === set.id && drillOpen(d.available_from, todayStr));
  const fix = open.find((d) => d.kind === "fix");
  const cloze = open.find((d) => d.kind === "cloze");
  const weekend = isWeekend(now, w.tz);
  const modes: { id: Mode; label: string; icon: typeof PenLine }[] = [
    { id: "review", label: "Review", icon: BookOpenCheck },
    ...(fix ? [{ id: "fix" as const, label: "Fix", icon: SpellCheck }] : []),
    ...(cloze ? [{ id: "cloze" as const, label: "Fill in", icon: TextCursorInput }] : []),
    ...(weekend || (diary ?? []).length ? [{ id: "diary" as const, label: "Diary", icon: PenLine }] : []),
  ];
  const mode: Mode = modes.some((m) => m.id === sp.mode) ? (sp.mode as Mode) : "review";
  const keep = `${sp.rank ? `&rank=${pickRank}` : ""}${sp.unit && pickUnit ? `&unit=${pickUnit.id}` : ""}`;
  const href = (lesson: string, m: Mode = "review") => `/review?lesson=${lesson}${m === "review" ? "" : `&mode=${m}`}${keep}`;

  return (
    <>
      <PageHeader title="Review" />
      <section className="overflow-hidden rounded-[var(--radius-card)] border border-stone-200/80 bg-white shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <LessonNode x={chosen.x} color={unitColor(chosen.u)} size="sm" />
            <div className="min-w-0">
              <p className="text-sm text-stone-500">Lesson {chosen.x.number}</p>
              <h2 className="truncate text-lg font-bold tracking-tight">{set.title}</h2>
            </div>
          </div>
          {modes.length > 1 ? (
            <nav className="inline-flex rounded-xl border border-stone-200 bg-stone-100/70 p-1 text-sm" aria-label="What to do">
              {modes.map((m) => (
                <Link
                  key={m.id}
                  href={href(set.code, m.id)}
                  scroll={false}
                  aria-current={m.id === mode ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${m.id === mode ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
                >
                  <m.icon className="size-4" aria-hidden /> {m.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <div className="border-t border-stone-100 p-5 sm:p-6">
          {mode === "review" ? (
            <LessonReview
              key={set.code}
              phrases={phrases}
              grammar={grammar ? { pattern: grammar.pattern, explanation_en: grammar.explanation_en, examples: (grammar.examples ?? []) as { ja: string; en: string }[] } : null}
              drills={pack?.grammar_drill ?? []}
              quiz={pack?.quiz.length ? pack.quiz : fallback.quiz}
              mistakes={mistakes}
              teacherCards={teacherCards}
            />
          ) : mode === "fix" && fix ? (
            <DrillForm id={fix.id} kind={fix.kind} items={fix.items} />
          ) : mode === "cloze" && cloze ? (
            <DrillForm id={cloze.id} kind={cloze.kind} items={cloze.items} />
          ) : (
            <Diary weekend={weekend} setId={set.id} entries={(diary ?? []) as { id: string; text: string; correction: Correction | null }[]} />
          )}
        </div>

      </section>

      <section aria-labelledby="other-lessons">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="other-lessons" className="text-base font-semibold tracking-tight">
            Other lessons
          </h2>
          <ReviewPicker
            lesson={set.code}
            rank={pickRank}
            ranks={doneRanks.map((r) => ({ id: r, label: rankName(r) }))}
            unit={pickUnit?.id ?? ""}
            units={pickUnits.map((u) => ({ id: u.id, label: `Unit ${u.position} · ${u.title}`, empty: !unitHas(u) }))}
          />
        </div>
        {lessons.length || pickUnit?.live.state === "done" ? null : <Empty icon={BookOpenCheck}>No lessons to review in this unit yet.</Empty>}
        <ol className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-4">
          {lessons.map(({ x, u }) => {
            const c = count.get(x.set!.id)!;
            const on = chosen.x.key === x.key;
            return (
              <li key={x.key}>
                <Link
                  href={`/review?lesson=${x.set!.code}&rank=${pickRank}&unit=${pickUnit!.id}`}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={`relative flex w-full items-center gap-3 rounded-2xl border bg-white p-3 pr-4 transition ${
                    on ? "border-brand ring-2 ring-brand/20" : "border-stone-200/80 shadow-[var(--shadow-card)] hover:border-stone-300 hover:shadow-[var(--shadow-lift)]"
                  }`}
                >
                  <span className="shrink-0">
                    <LessonNode x={x} color={unitColor(u)} size="sm" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-stone-500">Lesson {x.number}</span>
                    <span className="block truncate font-medium text-stone-900">{x.set!.title}</span>
                  </span>
                  {c.due ? <Badge n={c.due} /> : null}
                </Link>
              </li>
            );
          })}
          {pickUnit?.live.state === "done" && pickUnit.live.booking ? (
            <li>
              <Link
                href={`/review?live=${pickUnit.live.booking.lessonId}`}
                className="relative flex w-full items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-3 pr-4 shadow-[var(--shadow-card)] transition hover:border-stone-300 hover:shadow-[var(--shadow-lift)]"
              >
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl text-white ${unitColor(pickUnit).node}`}>
                  <Video className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs text-stone-500">Unit {pickUnit.position}</span>
                  <span className="block truncate font-medium text-stone-900">Live</span>
                </span>
              </Link>
            </li>
          ) : null}
        </ol>
      </section>
    </>
  );
}

/** Signed links to the set's recordings: each expression and its example (private bucket, short-lived). */
async function signedAudio(code: string, n: number) {
  const names = Array.from({ length: n }, (_, i) => [`expr-${i + 1}`, `example-${i + 1}`]).flat();
  const out: Record<string, string> = {};
  if (!names.length) return out;
  const { data } = await adminClient()
    .storage.from("set-audio")
    .createSignedUrls(
      names.map((x) => `${code}/${x}.mp3`),
      3600,
    );
  data?.forEach((d, i) => d.signedUrl && !d.error && (out[names[i]] = d.signedUrl));
  return out;
}

function Badge({ n }: { n: number }) {
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-brand px-1 text-center text-[11px] leading-5 font-bold text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function Diary({ weekend, setId, entries }: { weekend: boolean; setId: string; entries: { id: string; text: string; correction: Correction | null }[] }) {
  return (
    <div className="space-y-4">
      {weekend ? (
        <form action={submitDiary} className="space-y-3">
          <input type="hidden" name="setId" value={setId} />
          <textarea name="text" rows={3} lang="ja" className={`${inputClass} jp`} placeholder="3 sentences, with 3 of this week's expressions" />
          <button className={buttonClass}>Send for correction</button>
        </form>
      ) : null}
      <ul className="space-y-3">
        {entries.map((d) => (
          <li key={d.id} className="jp rounded-xl bg-stone-50 p-4 text-sm">
            {d.correction ? (
              <>
                <p className="font-medium text-emerald-900">{d.correction.corrected_text}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {d.correction.corrections.map((c, i) => (
                    <li key={i} title={c.note_en} className="rounded-lg bg-white px-2 py-1 ring-1 ring-stone-200">
                      <span className="text-rose-700 line-through decoration-rose-300">{c.said}</span> → <span className="text-emerald-800">{c.correct}</span>
                    </li>
                  ))}
                </ul>
                {d.correction.good_points_en?.length ? (
                  <p className="mt-2 flex items-start gap-1.5 text-emerald-700">
                    <ThumbsUp className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {d.correction.good_points_en[0]}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p>{d.text}</p>
                <p className="mt-1 text-stone-500">Correction coming…</p>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
