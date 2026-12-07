import Link from "next/link";
import { Badge, Card, Empty, inputClass, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { STATUS_JA } from "@/lib/labels";
import { fitsAvailability, type OpenSubstitution } from "@/lib/substitutions";
import { formatDateTime } from "@/lib/week";
import { acceptSubstitute, addAvailability, cancelSubstitute, removeAvailability, requestSubstitute } from "./actions";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export default async function TeachPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await requireArea("teach");
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const until = new Date(Date.now() + 14 * 86_400_000).toISOString();
  const [{ data: mine }, { data: availability }, { data: payouts }, { data: me }, { data: openSubs }, { data: myGroups }] = await Promise.all([
    s.supabase
      .from("lessons")
      .select("id, starts_at, status, is_substitute, groups(name, level), sets(code, title)")
      .eq("teacher_id", s.userId)
      .gte("starts_at", since)
      .lte("starts_at", until)
      .order("starts_at"),
    s.supabase.from("teacher_availability").select("*").eq("teacher_id", s.userId).order("weekday"),
    s.supabase.from("teacher_payouts").select("month, lessons_count, amount_jpy, status").eq("teacher_id", s.userId).order("month", { ascending: false }).limit(6),
    s.supabase.from("teachers").select("timezone").eq("id", s.userId).maybeSingle(),
    s.supabase.rpc("open_substitutions"),
    s.supabase.from("groups").select("id").eq("teacher_id", s.userId),
  ]);
  // Lessons of my own classes that another teacher is covering.
  const groupIds = (myGroups ?? []).map((g) => g.id);
  const { data: covered } = groupIds.length
    ? await s.supabase
        .from("lessons")
        .select("id, starts_at, status, is_substitute, teacher_id, groups(name, level), sets(code, title)")
        .in("group_id", groupIds)
        .neq("teacher_id", s.userId)
        .gte("starts_at", since)
        .lte("starts_at", until)
    : { data: [] };
  const coveredIds = new Set((covered ?? []).map((l) => l.id));
  const lessons = [...(mine ?? []), ...(covered ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const open = (openSubs ?? []) as OpenSubstitution[];
  const myRequest = new Map(open.filter((o) => o.requested_by === s.userId).map((o) => [o.lesson_id, o.id]));
  const coverNeeded = open.filter((o) => o.requested_by !== s.userId);
  const tz = me?.timezone ?? "Asia/Tokyo";
  const waiting = (mine ?? []).filter((l) => l.status === "awaiting_approval");

  return (
    <>
      <h1 className="text-2xl font-bold">授業</h1>
      {error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {waiting.length ? (
        <Card title={`承認待ち（${waiting.length}件）`} className="border-amber-300">
          <p className="text-sm text-stone-600">授業後24時間以内に承認してください。承認すると生徒に復習カードが届きます。</p>
          <ul className="mt-2 space-y-1">
            {waiting.map((l) => (
              <li key={l.id}>
                <Link href={`/teach/lessons/${l.id}`} className="text-brand underline">
                  {formatDateTime(l.starts_at, tz, "ja-JP")} {(l.groups as unknown as { name: string })?.name}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {coverNeeded.length ? (
        <Card title={`代講の募集（${coverNeeded.length}件）`} className="border-blue-300">
          <ul className="space-y-2 text-sm">
            {coverNeeded.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{formatDateTime(o.starts_at, tz, "ja-JP")}</span>
                <span>
                  {o.group_name}（{o.level}・{o.duration_minutes}分）
                </span>
                <span className="text-stone-500">{o.set_code ? `${o.set_code} ${o.set_title}` : ""}</span>
                <span className="text-stone-500">依頼：{o.requested_by_name ?? "—"}</span>
                {fitsAvailability(o.starts_at, o.duration_minutes, availability ?? []) ? <Badge tone="green">担当できる時間内</Badge> : null}
                <form action={acceptSubstitute}>
                  <input type="hidden" name="id" value={o.id} />
                  <input type="hidden" name="lessonId" value={o.lesson_id} />
                  <button className={secondaryButtonClass}>引き受ける</button>
                </form>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-500">引き受けると、その授業の担当があなたに移り、生徒の情報と今日の注意点が見られるようになります。</p>
        </Card>
      ) : null}
      <Card title="前後2週間の授業">
        {lessons.length === 0 ? (
          <Empty>授業はありません。</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-stone-500">
              <tr>
                <th className="py-1">日時</th>
                <th>クラス</th>
                <th>教材</th>
                <th>状態</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((l) => {
                const g = l.groups as unknown as { name: string; level: string } | null;
                const set = l.sets as unknown as { code: string; title: string } | null;
                const st = STATUS_JA[l.status] ?? { label: l.status, tone: "stone" as const };
                return (
                  <tr key={l.id} className="border-t border-stone-100">
                    <td className="py-2">
                      <Link href={`/teach/lessons/${l.id}`} className="text-brand underline">
                        {formatDateTime(l.starts_at, tz, "ja-JP")}
                      </Link>
                    </td>
                    <td>
                      {g?.name} <span className="text-stone-500">({g?.level})</span>
                    </td>
                    <td>{set ? `${set.code} ${set.title}` : "—"}</td>
                    <td>
                      <Badge tone={st.tone}>{st.label}</Badge>{" "}
                      {coveredIds.has(l.id) ? <Badge tone="blue">他の講師が代講</Badge> : l.is_substitute ? <Badge tone="blue">代講</Badge> : null}
                    </td>
                    <td>
                      {coveredIds.has(l.id) ? null : myRequest.has(l.id) ? (
                        <form action={cancelSubstitute} className="flex items-center gap-1 text-xs">
                          <span className="text-blue-700">代講を募集中</span>
                          <input type="hidden" name="id" value={myRequest.get(l.id)} />
                          <button className="text-stone-500 underline">取り消す</button>
                        </form>
                      ) : l.status === "scheduled" && new Date(l.starts_at) > new Date() ? (
                        <form action={requestSubstitute}>
                          <input type="hidden" name="lessonId" value={l.id} />
                          <button className="text-xs text-stone-500 underline">代講を依頼</button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="担当できる時間">
          <ul className="mb-3 space-y-1 text-sm">
            {(availability ?? []).map((a) => (
              <li key={a.id} className="flex items-center gap-2">
                {WEEKDAYS[a.weekday]} {a.start_time.slice(0, 5)}–{a.end_time.slice(0, 5)} ({a.timezone})
                <form action={removeAvailability}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="text-xs text-red-600">削除</button>
                </form>
              </li>
            ))}
          </ul>
          <form action={addAvailability} className="flex flex-wrap items-end gap-2 text-sm">
            <select name="weekday" className={`${inputClass} w-20`}>
              {WEEKDAYS.map((w, i) => (
                <option key={i} value={i}>
                  {w}
                </option>
              ))}
            </select>
            <input type="time" name="start" required className={`${inputClass} w-28`} />
            <input type="time" name="end" required className={`${inputClass} w-28`} />
            <input name="timezone" defaultValue={tz} className={`${inputClass} w-36`} />
            <button className={secondaryButtonClass}>追加</button>
          </form>
        </Card>
        <Card title="報酬">
          {(payouts ?? []).length === 0 ? (
            <Empty>まだありません。</Empty>
          ) : (
            <ul className="space-y-1 text-sm">
              {(payouts ?? []).map((p) => (
                <li key={p.month}>
                  {p.month.slice(0, 7)}：{p.lessons_count}回 / ¥{p.amount_jpy.toLocaleString()}{" "}
                  <Badge tone={p.status === "paid" ? "green" : "stone"}>{p.status === "paid" ? "支払済" : p.status === "approved" ? "確定" : "計算済"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
