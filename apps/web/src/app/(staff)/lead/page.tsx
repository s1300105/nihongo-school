import Link from "next/link";
import { Badge, Card, Empty, inputClass, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { type AvailabilitySlot, fitsAvailability, type OpenSubstitution } from "@/lib/substitutions";
import { formatDateTime } from "@/lib/week";
import { assignSubstitute, cancelSubstituteRequest } from "./actions";

const pct = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(Number(n) * 100)}%`);

export default async function LeadPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await requireArea("lead");
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [{ data: late }, { data: quality }, { data: review }, { data: feedback }, { data: subs }, { data: teachers }, { data: slots }] = await Promise.all([
    s.supabase.from("lessons").select("id, starts_at, teacher_id, groups(name)").eq("status", "awaiting_approval").lt("starts_at", dayAgo).order("starts_at"),
    s.supabase
      .from("lesson_quality")
      .select("lesson_id, student_talk_ratio, brief_followthrough, approval_lag_minutes, computed_at, lessons(starts_at, teacher_id, groups(name))")
      .gte("computed_at", monthAgo)
      .order("computed_at", { ascending: false })
      .limit(50),
    s.supabase.from("sets").select("id, code, title, level").eq("status", "review").order("code"),
    s.supabase.from("lesson_feedback").select("rating, comment, created_at").gte("created_at", monthAgo).order("created_at", { ascending: false }).limit(100),
    s.supabase.rpc("open_substitutions"),
    s.supabase.from("teachers").select("id").neq("status", "inactive"),
    s.supabase.from("teacher_availability").select("teacher_id, weekday, start_time, end_time, timezone"),
  ]);
  const open = (subs ?? []) as OpenSubstitution[];
  const teacherIds = [...new Set([...(teachers ?? []).map((t) => t.id), ...(late ?? []).map((l) => l.teacher_id), ...(quality ?? []).map((q) => (q.lessons as unknown as { teacher_id: string } | null)?.teacher_id)].filter(Boolean))] as string[];
  const { data: names } = teacherIds.length ? await s.supabase.from("profiles").select("id, display_name").in("id", teacherIds) : { data: [] };
  const nameOf = (id: string | null | undefined) => names?.find((n) => n.id === id)?.display_name ?? "—";
  const slotsOf = (id: string) => (slots ?? []).filter((x) => x.teacher_id === id) as AvailabilitySlot[];
  const avg = (feedback ?? []).length ? (feedback ?? []).reduce((a, f) => a + f.rating, 0) / (feedback ?? []).length : null;

  return (
    <>
      <h1 className="text-2xl font-bold">品質</h1>
      {error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="承認の遅れ（24時間超）">
          <div className={`text-3xl font-bold ${(late ?? []).length ? "text-red-700" : ""}`}>{(late ?? []).length}</div>
        </Card>
        <Card title="生徒の授業評価（30日）">
          <div className="text-3xl font-bold">{avg ? avg.toFixed(2) : "—"}</div>
          <p className="text-xs text-stone-500">{(feedback ?? []).length}件</p>
        </Card>
        <Card title="レビュー待ちの教材">
          <div className="text-3xl font-bold">{(review ?? []).length}</div>
        </Card>
      </div>

      {(late ?? []).length ? (
        <Card title="承認が遅れている授業">
          <ul className="space-y-1 text-sm">
            {(late ?? []).map((l) => (
              <li key={l.id}>
                <Link className="text-brand underline" href={`/teach/lessons/${l.id}`}>
                  {formatDateTime(l.starts_at, "Asia/Tokyo", "ja-JP")} {(l.groups as unknown as { name: string })?.name}
                </Link>{" "}
                · {nameOf(l.teacher_id)}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="授業ごとの指標（30日）">
        {(quality ?? []).length === 0 ? (
          <Empty>まだデータがありません。</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-stone-500">
              <tr>
                <th>授業</th>
                <th>講師</th>
                <th>生徒の発話割合</th>
                <th>ブリーフ反映</th>
                <th>承認まで</th>
              </tr>
            </thead>
            <tbody>
              {(quality ?? []).map((q) => {
                const l = q.lessons as unknown as { starts_at: string; teacher_id: string; groups: { name: string } | null } | null;
                const talk = Number(q.student_talk_ratio ?? 0);
                return (
                  <tr key={q.lesson_id} className="border-t border-stone-100">
                    <td className="py-1">
                      <Link className="text-brand underline" href={`/teach/lessons/${q.lesson_id}`}>
                        {l ? formatDateTime(l.starts_at, "Asia/Tokyo", "ja-JP") : ""} {l?.groups?.name}
                      </Link>
                    </td>
                    <td>{nameOf(l?.teacher_id)}</td>
                    <td>
                      <Badge tone={talk >= 0.6 ? "green" : talk >= 0.4 ? "amber" : "red"}>{pct(q.student_talk_ratio)}</Badge>
                    </td>
                    <td>{pct(q.brief_followthrough)}</td>
                    <td>{q.approval_lag_minutes == null ? "—" : `${Math.round(q.approval_lag_minutes / 60)}時間`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-stone-500">目安：生徒の発話割合60%以上、ブリーフ反映70%以上、承認24時間以内。</p>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="レビュー待ちの教材">
          {(review ?? []).length === 0 ? (
            <Empty>なし</Empty>
          ) : (
            <ul className="space-y-1 text-sm">
              {(review ?? []).map((x) => (
                <li key={x.id}>
                  <Link className="text-brand underline" href={`/studio/sets/${x.id}`}>
                    {x.code} {x.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="代講の依頼">
          {open.length === 0 ? (
            <Empty>なし</Empty>
          ) : (
            <ul className="space-y-3 text-sm">
              {open.map((x) => {
                const candidates = (teachers ?? [])
                  .filter((t) => t.id !== x.requested_by)
                  .map((t) => ({ id: t.id, fits: fitsAvailability(x.starts_at, x.duration_minutes, slotsOf(t.id)) }))
                  .sort((a, b) => Number(b.fits) - Number(a.fits));
                return (
                  <li key={x.id}>
                    <div>
                      {formatDateTime(x.starts_at, "Asia/Tokyo", "ja-JP")} {x.group_name}（{x.duration_minutes}分）· 依頼：{x.requested_by_name ?? "—"}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <form action={assignSubstitute} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={x.id} />
                        <select name="teacherId" defaultValue="" className={`${inputClass} w-56`}>
                          <option value="">講師を選ぶ</option>
                          {candidates.map((c) => (
                            <option key={c.id} value={c.id}>
                              {nameOf(c.id)}
                              {c.fits ? "（担当できる時間内）" : ""}
                            </option>
                          ))}
                        </select>
                        <button className={`${secondaryButtonClass} whitespace-nowrap`}>割り当てる</button>
                      </form>
                      <form action={cancelSubstituteRequest}>
                        <input type="hidden" name="id" value={x.id} />
                        <button className="text-xs text-stone-500 underline">取り消す</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card title="生徒のコメント（最近）">
        <ul className="space-y-1 text-sm">
          {(feedback ?? [])
            .filter((f) => f.comment)
            .slice(0, 10)
            .map((f, i) => (
              <li key={i}>
                {"★".repeat(f.rating)} {f.comment}
              </li>
            ))}
        </ul>
      </Card>
    </>
  );
}
