import { notFound } from "next/navigation";
import { type RankProgress, rankName } from "@/lib/rank";
import { Badge, Card, Empty, buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { MISTAKE_TYPE_JA, STATUS_JA } from "@/lib/labels";
import { formatDateTime } from "@/lib/week";
import { endorseRank } from "../../actions";
import { addMistake, finishApproval, pickForReview, reviewMistake, saveAttendance, unpickReview } from "./actions";
import { RecordingUpload } from "./recording-upload";

type ReviewPick = { card_id: string; student_id: string; kind: string; expression_position: number | null; front: string; back: string; pick_note: string | null };
type Brief = {
  students: { label: string; name?: string; student_id?: string; struggled: { expression: string; evidence: string; question_ja: string }[]; recurring_mistakes: string[]; not_prepared: string[] }[];
  group: { common_struggles: string[]; focus_ja: string };
};
type Guide = { variation_cards: { situation_en: string; model_exchange_ja: string }[]; questions: { kind: string; question_ja: string; model_answer_ja: string }[] };
const NOT_PREPARED: Record<string, string> = { prep: "予習", practice: "AI練習", review: "復習" };
const TYPES = Object.entries(MISTAKE_TYPE_JA);

export default async function LessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pick?: string }> }) {
  const { id } = await params;
  const { pick } = await searchParams;
  const s = await requireArea("teach");
  const { data: lesson } = await s.supabase
    .from("lessons")
    .select("id, starts_at, status, group_id, set_id, teacher_id, groups(name, level, zoom_url, timezone), sets(code, title)")
    .eq("id", id)
    .maybeSingle();
  if (!lesson) notFound();
  const g = lesson.groups as unknown as { name: string; level: string; zoom_url: string | null; timezone: string } | null;
  const set = lesson.sets as unknown as { code: string; title: string } | null;
  const [{ data: roster }, { data: brief }, { data: guideRow }, { data: attendance }, { data: recordings }, { data: mistakes }, { data: expressions }] =
    await Promise.all([
      s.supabase.rpc("group_roster", { gid: lesson.group_id }),
      s.supabase.from("lesson_briefs").select("content, generated_at").eq("lesson_id", id).maybeSingle(),
      lesson.set_id ? s.supabase.from("set_contents").select("lesson_guide").eq("set_id", lesson.set_id).maybeSingle() : Promise.resolve({ data: null }),
      s.supabase.from("lesson_attendance").select("student_id, attended, teacher_comment, good_moments").eq("lesson_id", id),
      s.supabase.from("recordings").select("id, participant_label, status, created_at").eq("lesson_id", id),
      s.supabase.from("mistakes").select("*").eq("source", "lesson").eq("source_id", id).order("created_at"),
      lesson.set_id ? s.supabase.from("set_expressions").select("position, expression, meaning_en").eq("set_id", lesson.set_id).order("position") : Promise.resolve({ data: [] }),
    ]);
  const { data: pickRows } = await s.supabase.rpc("lesson_review_picks", { p_lesson: id });
  const picks = (pickRows ?? []) as ReviewPick[];
  const students = (roster ?? []) as { student_id: string; display_name: string }[];
  // Each student's progress towards their rank's final test (teachers may read their own students').
  const ranks = await Promise.all(
    students.map(async (r) => {
      const { data } = await s.supabase.rpc("rank_progress", { p_student: r.student_id });
      return [r.student_id, ((data as RankProgress[] | null) ?? [])[0] ?? null] as const;
    }),
  );
  const nameOf = (sid: string) => students.find((r) => r.student_id === sid)?.display_name ?? "（退会）";
  const att = new Map((attendance ?? []).map((a) => [a.student_id, a]));
  const content = brief?.content as Brief | undefined;
  const guide = (guideRow as { lesson_guide: Guide } | null)?.lesson_guide;
  const pending = (mistakes ?? []).filter((m) => m.status === "pending");
  const st = STATUS_JA[lesson.status] ?? { label: lesson.status, tone: "stone" as const };
  const tz = g?.timezone ?? "Asia/Tokyo";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[1.75rem]">
          {g?.name} <span className="text-stone-400">·</span> {formatDateTime(lesson.starts_at, tz, "ja-JP")}
        </h1>
        <Badge tone={st.tone}>{st.label}</Badge>
        {g?.zoom_url ? (
          <a href={g.zoom_url} className={secondaryButtonClass} target="_blank" rel="noreferrer">
            Zoomを開く
          </a>
        ) : null}
      </div>
      <p className="text-sm text-stone-600">
        教材：{set ? `${set.code} ${set.title}` : "未設定"}
        {set ? (
          <>
            {" "}
            · <a className="link" href={`/sets/${set.code}/prep`}>生徒の予習画面</a>
          </>
        ) : null}
      </p>

      <Card title="授業前ブリーフ">
        {content ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-amber-50 p-3">
              <div className="font-medium">今日の重点：{content.group.focus_ja}</div>
              {content.group.common_struggles.length ? <div className="mt-1 text-stone-600">全体のつまずき：{content.group.common_struggles.join("、")}</div> : null}
            </div>
            {content.students.map((b) => (
              <div key={b.label} className="border-t border-stone-100 pt-3">
                <div className="font-semibold">
                  {b.name ?? b.label}{" "}
                  {b.not_prepared.map((n) => (
                    <Badge key={n} tone="red">
                      {NOT_PREPARED[n] ?? n}未完了
                    </Badge>
                  ))}
                </div>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {b.struggled.map((x, i) => (
                    <li key={i}>
                      <span className="jp font-medium">{x.expression}</span>：{x.evidence}
                      <div className="jp text-brand">→ 質問例：{x.question_ja}</div>
                    </li>
                  ))}
                </ul>
                {b.recurring_mistakes.length ? <div className="mt-1 text-stone-600">繰り返す誤り：{b.recurring_mistakes.join(" / ")}</div> : null}
              </div>
            ))}
            <p className="text-xs text-stone-400">生成：{formatDateTime(brief!.generated_at, tz, "ja-JP")}</p>
          </div>
        ) : (
          <Empty>授業の24時間前に自動で作られます。</Empty>
        )}
      </Card>

      {guide ? (
        <Card title="授業ガイド">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-1 font-medium">質問</h3>
              <ol className="jp list-decimal space-y-2 pl-5 text-sm">
                {guide.questions.map((q, i) => (
                  <li key={i}>
                    {q.question_ja}
                    <div className="text-stone-500">例：{q.model_answer_ja}</div>
                  </li>
                ))}
              </ol>
            </div>
            {guide.variation_cards.length ? (
              <div>
                <h3 className="mb-1 font-medium">ロールプレイ・カード</h3>
                <ul className="space-y-2 text-sm">
                  {guide.variation_cards.map((c, i) => (
                    <li key={i} className="rounded-lg bg-stone-50 p-2">
                      <div>{c.situation_en}</div>
                      <div className="jp whitespace-pre-line text-stone-600">{c.model_exchange_ja}</div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          {(expressions ?? []).length ? (
            <div className="jp mt-3 text-sm text-stone-600">
              今週の表現：{(expressions ?? []).map((e) => e.expression).join("、")}
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card
        title={<span id="picks" className="scroll-mt-24">復習に出す（先生のおすすめ）</span>}
        description="授業中でも授業後でも、生徒に復習してほしいものを選べます。選んだものは、生徒の次の復習で「Teacher's pick」として最初に出ます。"
      >
        {pick === "ok" ? (
          <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">復習に追加しました。</p>
        ) : pick === "empty" ? (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">生徒と、表現か自分で書くカードを選んでください。</p>
        ) : pick === "sides" ? (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">自分で書くカードは、表と裏の両方を書いてください。</p>
        ) : pick === "error" ? (
          <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">追加できませんでした。</p>
        ) : null}
        {lesson.set_id ? (
          <form action={pickForReview} className="space-y-4 text-sm">
            <input type="hidden" name="lessonId" value={id} />
            <fieldset>
              <legend className="mb-2 font-medium text-stone-700">だれに</legend>
              <div className="flex flex-wrap gap-2">
                {students.map((r) => (
                  <label key={r.student_id} className="flex cursor-pointer items-center gap-2 rounded-full border border-stone-200 px-3 py-1.5 has-checked:border-brand has-checked:bg-brand-soft">
                    <input type="checkbox" name="student" value={r.student_id} defaultChecked className="accent-[var(--color-brand)]" />
                    {r.display_name}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 font-medium text-stone-700">今週の表現から</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(expressions ?? []).map((e) => (
                  <label key={e.position} className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 has-checked:border-brand has-checked:bg-brand-soft">
                    <input type="checkbox" name="position" value={e.position} className="accent-[var(--color-brand)]" />
                    <span className="jp font-medium">{e.expression}</span>
                    <span className="truncate text-xs text-stone-500">{e.meaning_en}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="mb-2 font-medium text-stone-700">授業で出たことを自分で書く（任意）</legend>
              <input name="front" className={inputClass} placeholder="表：問い（英語）例 How do you say “check-out time”?" />
              <input name="back" lang="ja" className={`${inputClass} jp`} placeholder="裏：答え（日本語）例 チェックアウトは何時ですか" />
            </fieldset>
            <label className="block space-y-1">
              <span className="font-medium text-stone-700">生徒へのひとこと（任意・英語）</span>
              <input name="note" maxLength={200} className={inputClass} placeholder="例 Try to use this next class!" />
            </label>
            <button className={buttonClass}>選んだ生徒の復習に追加</button>
          </form>
        ) : (
          <Empty>この授業には教材がありません。</Empty>
        )}
        {picks.length ? (
          <div className="mt-6 border-t border-stone-100 pt-4">
            <p className="mb-2 text-sm font-medium text-stone-700">追加済み</p>
            <ul className="space-y-2 text-sm">
              {students
                .filter((r) => picks.some((p) => p.student_id === r.student_id))
                .map((r) => (
                  <li key={r.student_id} className="flex flex-wrap items-center gap-2">
                    <span className="w-28 shrink-0 font-medium">{r.display_name}</span>
                    {picks
                      .filter((p) => p.student_id === r.student_id)
                      .map((p) => (
                        <form key={p.card_id} action={unpickReview} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pr-1 pl-3 text-brand-strong ring-1 ring-brand-muted ring-inset">
                          <input type="hidden" name="lessonId" value={id} />
                          <input type="hidden" name="cardId" value={p.card_id} />
                          <span className="jp max-w-48 truncate" title={p.pick_note ?? undefined}>
                            {p.kind === "note" ? `✎ ${p.back}` : (p.back.split("（")[0] ?? p.front)}
                          </span>
                          <button className="rounded-full px-1.5 text-brand-strong/70 hover:bg-white hover:text-brand-strong" aria-label="取り消す" title="取り消す">
                            ×
                          </button>
                        </form>
                      ))}
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card title="出欠と一言コメント">
        <form action={saveAttendance} className="space-y-2 text-sm">
          <input type="hidden" name="lessonId" value={id} />
          {students.map((r) => {
            const a = att.get(r.student_id);
            return (
              <div key={r.student_id} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="studentId" value={r.student_id} />
                <label className="flex w-40 items-center gap-2">
                  <input type="checkbox" name={`attended:${r.student_id}`} defaultChecked={a ? a.attended : true} />
                  {r.display_name}
                </label>
                <input
                  name={`comment:${r.student_id}`}
                  defaultValue={a?.teacher_comment ?? ""}
                  placeholder="週間レポートに載る一言（英語）"
                  className={`${inputClass} flex-1`}
                />
              </div>
            );
          })}
          <button className={secondaryButtonClass}>保存</button>
        </form>
      </Card>

      <Card title="ランク（最終テストへの推薦）" description="時間・セット・覚えた語の条件がそろい、実力も十分だと判断した生徒を推薦してください。推薦がないと最終テストは受けられません。">
        <div className="-mx-1 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>生徒</th>
                <th>ランク</th>
                <th>期間</th>
                <th>完了セット</th>
                <th>覚えた語・文法</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {ranks.map(([sid, p]) => {
                if (!p) return null;
                const cell = (v: number, t: number) => (
                  <span className={v >= t ? "font-medium text-emerald-700" : "text-stone-600"}>
                    {v} / {t}
                  </span>
                );
                return (
                  <tr key={sid}>
                    <td className="font-medium">{nameOf(sid)}</td>
                    <td>
                      <Badge tone="blue">{rankName(p.rank)}</Badge>
                    </td>
                    <td className="tabular-nums">{cell(p.weeks, p.min_weeks)}週</td>
                    <td className="tabular-nums">{cell(p.sets_done, p.min_sets)}</td>
                    <td className="tabular-nums">{cell(p.acquired, p.min_acquired)}</td>
                    <td className="text-right">
                      {p.next_rank ? (
                        <form action={endorseRank} className="inline">
                          <input type="hidden" name="studentId" value={sid} />
                          <input type="hidden" name="lessonId" value={id} />
                          {p.teacher_ok ? (
                            <>
                              <Badge tone="green">推薦済み</Badge>{" "}
                              <button name="withdraw" value="1" className="text-xs text-stone-500 hover:text-stone-800">
                                取り消す
                              </button>
                            </>
                          ) : (
                            <button className={secondaryButtonClass}>推薦する</button>
                          )}
                        </form>
                      ) : (
                        <span className="text-xs text-stone-400">最上位</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="録音">
        <ul className="mb-3 space-y-1 text-sm">
          {(recordings ?? []).map((r) => (
            <li key={r.id}>
              {r.participant_label} <Badge tone={r.status === "transcribed" ? "green" : r.status === "failed" ? "red" : "blue"}>{r.status}</Badge>
            </li>
          ))}
        </ul>
        <RecordingUpload lessonId={id} students={students.map((r) => ({ id: r.student_id, name: r.display_name }))} />
      </Card>

      <Card title={`誤りリストの承認（未確認 ${pending.length}件）`}>
        {(mistakes ?? []).length === 0 ? (
          <Empty>{lesson.status === "processing" ? "解析中です。" : "まだありません。"}</Empty>
        ) : (
          <div className="space-y-3">
            {(mistakes ?? []).map((m) => (
              <form key={m.id} action={reviewMistake} className="rounded-lg border border-stone-200 p-3 text-sm">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="lessonId" value={id} />
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="font-medium">{nameOf(m.student_id)}</span>
                  <Badge tone={m.status === "pending" ? "amber" : m.status === "approved" ? "green" : "stone"}>{m.status}</Badge>
                  {m.maybe_asr_error ? <Badge tone="red">文字起こし誤りの可能性</Badge> : null}
                  {m.added_by_teacher ? <Badge tone="blue">手動追加</Badge> : null}
                </div>
                <div className="jp text-red-700">言った：{m.said}</div>
                <div className="mt-2 grid gap-2 md:grid-cols-[1fr_8rem]">
                  <input name="correct" defaultValue={m.correct} className={`${inputClass} jp`} disabled={m.status !== "pending"} />
                  <select name="type" defaultValue={m.type} className={inputClass} disabled={m.status !== "pending"}>
                    {TYPES.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <input name="note_en" defaultValue={m.note_en} className={`${inputClass} md:col-span-2`} disabled={m.status !== "pending"} />
                </div>
                {m.status === "pending" ? (
                  <div className="mt-2 flex gap-2">
                    <button name="decision" value="approve" className={buttonClass}>
                      承認
                    </button>
                    <button name="decision" value="reject" className={secondaryButtonClass}>
                      却下
                    </button>
                  </div>
                ) : null}
              </form>
            ))}
          </div>
        )}

        {lesson.status === "awaiting_approval" ? (
          <>
            <details className="mt-4">
              <summary className="cursor-pointer text-sm text-brand">誤りを手動で追加</summary>
              <form action={addMistake} className="mt-2 grid gap-2 text-sm md:grid-cols-2">
                <input type="hidden" name="lessonId" value={id} />
                <select name="studentId" className={inputClass} required>
                  {students.map((r) => (
                    <option key={r.student_id} value={r.student_id}>
                      {r.display_name}
                    </option>
                  ))}
                </select>
                <select name="type" className={inputClass}>
                  {TYPES.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <input name="said" required placeholder="言ったこと" className={`${inputClass} jp`} />
                <input name="correct" required placeholder="正しい形" className={`${inputClass} jp`} />
                <input name="note_en" required placeholder="理由（英語・1行）" className={`${inputClass} md:col-span-2`} />
                <div>
                  <button className={secondaryButtonClass}>追加</button>
                </div>
              </form>
            </details>
            <form action={finishApproval} className="mt-4">
              <input type="hidden" name="lessonId" value={id} />
              <button className={buttonClass} disabled={pending.length > 0}>
                承認を完了して生徒に送る
              </button>
              {pending.length ? <span className="ml-3 text-sm text-stone-500">未確認が残っています</span> : null}
            </form>
          </>
        ) : null}
      </Card>
    </>
  );
}
